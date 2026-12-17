// What Eirene says: she greets the player, suggests the breathing that suits the moment, and offers the pomodoro for work.

import type { Reply, ReplySource } from './chat';
import { patternLabel, type BreathingPattern } from './breathing';
import type { Language } from './village';
import type { SpaConfig } from './spa';

/** The questions to ask, by the id the chat uses. */
export const SPA_QUESTIONS = ['spa-hello', 'spa-tense', 'spa-sleep', 'spa-focus', 'spa-work'] as const;

/** Each pattern is named in both languages, and suits one moment. */
const NAMES: Record<string, Record<Language, string>> = {
  relax: { it: 'Relax', en: 'Relax' },
  sleep: { it: 'Sonno', en: 'Sleep' },
  focus: { it: 'Concentrazione', en: 'Concentration' },
};

const both = (text: (language: Language) => string): Reply => ({ text: { it: text('it'), en: text('en') } });

const nameOf = (id: string, language: Language): string => NAMES[id]?.[language] ?? id;

/** The pattern to suggest, if the spa has it. */
function suggest(patterns: BreathingPattern[], id: string, lead: Record<Language, string>): Reply {
  const pattern = patterns.find((candidate) => candidate.id === id);
  return both((language) => {
    if (!pattern) return lead[language];
    const it = language === 'it';
    return `${lead[language]} ${it ? 'Prova il respiro' : 'Try the breathing'} «${nameOf(id, language)}» (${patternLabel(pattern)}).`;
  });
}

const HELLO: Reply = {
  text: {
    it: 'Benvenuto. Qui si respira piano. Dimmi come ti senti, e ti consiglio un respiro.',
    en: 'Welcome. Here we breathe slowly. Tell me how you feel, and I will suggest a breath.',
  },
};

const UNKNOWN: Reply = {
  text: { it: 'Facciamo un respiro insieme: scegli un esercizio qui nella stanza.', en: "Let's take a breath together: choose an exercise here in the room." },
};

/** Answers for the spa director; the numbers come from the configuration, so changing it changes what she says. */
export function spaReplies({ patterns, pomodoro }: SpaConfig): ReplySource {
  return (question) => {
    switch (question) {
      case 'spa-hello':
        return HELLO;
      case 'spa-tense':
        return suggest(patterns, 'relax', { it: 'Quando sei teso, rallenta il corpo.', en: 'When you are tense, slow your body down.' });
      case 'spa-sleep':
        return suggest(patterns, 'sleep', { it: 'Per dormire serve un respiro lungo in uscita.', en: 'To fall asleep, a long breath out helps.' });
      case 'spa-focus':
        return suggest(patterns, 'focus', { it: 'Per concentrarti serve un respiro regolare.', en: 'To focus, keep the breath even.' });
      case 'spa-work':
        return both((language) => {
          const { workMinutes, breakMinutes, rounds, longBreakMinutes } = pomodoro;
          return language === 'it'
            ? `Per lavorare, usa il pomodoro: ${workMinutes} minuti di lavoro e ${breakMinutes} di pausa; dopo ${rounds} giri, una pausa di ${longBreakMinutes} minuti.`
            : `For work, use the pomodoro: ${workMinutes} minutes of work and a ${breakMinutes} minute break; after ${rounds} rounds, a ${longBreakMinutes} minute break.`;
        });
      default:
        return UNKNOWN;
    }
  };
}
