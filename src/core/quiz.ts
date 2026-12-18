// The music quiz: questions from Open Trivia DB (CC BY-SA 4.0, no key), and what is said about them.

import type { Reply } from './chat';
import type { GetJson } from './weather';
import { LANGUAGES, type Language } from './village';

export interface Question {
  /** In English only, as the service has it. */
  text: string;
  /** In the order to show them. */
  choices: Record<Language, string>[];
  /** The index of the right one. */
  correct: number;
}

/** Credit the license asks for, shown with the questions. */
export const QUIZ_CREDIT = [
  { text: 'Open Trivia DB', url: 'https://opentdb.com/' },
  { text: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
];

const API = 'https://opentdb.com';
const MUSIC = 12;
/** The service takes one question request every five seconds; a little over, to be safe. */
const SPACING_MS = 5100;
const ATTEMPTS = 3;

/** The service's response codes that another try can get past. */
const TOKEN_UNKNOWN = 3;
const TOKEN_USED_UP = 4;
const TOO_SOON = 5;

interface Timing {
  now: () => number;
  wait: (ms: number) => Promise<void>;
  random: () => number;
}

interface Answer {
  response_code?: unknown;
  token?: unknown;
  results?: { type?: unknown; question?: unknown; correct_answer?: unknown; incorrect_answers?: unknown }[];
}

const same = (text: string): Record<Language, string> => Object.fromEntries(LANGUAGES.map((language) => [language, text])) as Record<Language, string>;

const TRUE_FALSE: Question['choices'] = [
  { it: 'Vero', en: 'True' },
  { it: 'Falso', en: 'False' },
];

/** Throws on anything that is not a question. */
function questionFrom(answer: Answer, random: () => number): Question {
  const { type, question, correct_answer, incorrect_answers } = answer.results![0]!;
  const decode = (value: unknown): string => {
    if (typeof value !== 'string') throw new Error('not a text');
    return decodeURIComponent(value);
  };
  const text = decode(question);
  const right = decode(correct_answer);
  if (type === 'boolean') return { text, choices: TRUE_FALSE, correct: right === 'True' ? 0 : 1 };
  const choices = [right, ...(incorrect_answers as unknown[]).map(decode)];
  // Fisher-Yates.
  for (let last = choices.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [choices[last], choices[other]] = [choices[other]!, choices[last]!];
  }
  return { text, choices: choices.map(same), correct: choices.indexOf(right) };
}

/**
 * Gives a new question at each call, or null when none can be had. A session token, kept for the visit, avoids
 * repeats until the questions run out.
 */
export function quizSource(getJson: GetJson, { now, wait, random }: Timing): () => Promise<Question | null> {
  let token: string | null = null;
  let askedAt = -Infinity;
  const ask = async (path: string): Promise<Answer> => (await getJson(`${API}/${path}`)) as Answer;

  return async () => {
    try {
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        if (!token) {
          const given = (await ask('api_token.php?command=request')).token;
          if (typeof given !== 'string') return null;
          token = given;
        }
        await wait(Math.max(0, askedAt + SPACING_MS - now()));
        askedAt = now();
        const answer = await ask(`api.php?amount=1&category=${MUSIC}&encode=url3986&token=${token}`);
        switch (answer.response_code) {
          case 0:
            return questionFrom(answer, random);
          case TOKEN_UNKNOWN:
            token = null;
            break;
          case TOKEN_USED_UP:
            await ask(`api_token.php?command=reset&token=${token}`);
            break;
          case TOO_SOON:
            break;
          default:
            return null;
        }
      }
    } catch {
      // Unreachable, or not what was expected: the director says so.
    }
    return null;
  };
}

const reply = (it: string, en: string): Reply => ({ text: { it, en } });

export const LOOKING_FOR_QUESTION = reply('Un attimo, pesco una domanda in inglese…', 'One moment, picking a question…');

export const NO_QUESTION = reply('Ora non riesco a pescare una domanda. Riproviamo tra un po’.', "I can't get a question right now. Let's try again in a little while.");

export function asked({ text }: Question): Reply {
  return { text: same(text) };
}

export function verdict({ choices, correct }: Question, chosen: number): Reply {
  if (chosen === correct) return reply('Esatto! Ne vuoi un’altra?', 'Right! Would you like another?');
  const right = choices[correct]!;
  return reply(`No, la risposta giusta era “${right.it}”. Ne vuoi un’altra?`, `No, the right answer was “${right.en}”. Would you like another?`);
}
