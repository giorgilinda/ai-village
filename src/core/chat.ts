// The chat with the follower: prompts to tap, and replies from a replaceable source.

import type { ReadRequest } from './books';
import type { Language, TranslationKey } from './village';

export interface PromptConfig {
  id: string;
  textKey: TranslationKey;
}

export interface Reply {
  /** In every language, so that switching also translates the history. */
  text: Record<Language, string>;
}

/** Answers a prompt, given by its id. Swap it to change where replies come from. */
export type ReplySource = (prompt: string) => Reply;

export interface ChatConfig {
  prompts: PromptConfig[];
  replies: ReplySource;
  /** The id of the prompt that asks for a quiz question, for one who offers a quiz. */
  quizPrompt?: string;
  /** The id of the prompt that asks for a list of films, for one who has it. */
  listPrompt?: string;
  /** The id of the prompt that asks them to recommend a film of that list and project its trailer. */
  pickPrompt?: string;
  /** The prompts that ask for a passage or summaries to read, by id, and what each one is for. */
  readPrompts?: Record<string, ReadRequest>;
  /** The id of the prompt that opens the search for books, for a director who has the card catalogue. */
  searchPrompt?: string;
  /** The id of the prompt that asks for the day's headlines, for a director who tells them. */
  headlinesPrompt?: string;
  /** The id of the prompt that asks for the newspaper, for a director who hands it out. */
  paperPrompt?: string;
  /** The id of the prompt that asks to order, for a director who serves from a menu. */
  orderPrompt?: string;
  /** The id of the prompt that asks for the city's cinemas, for a director who can list them. */
  cinemasPrompt?: string;
}

/** Puts a name where the text has `{name}`. */
export function fill(text: string, name = ''): string {
  // As a function, so that a "$" in the name is only a "$".
  return text.replace('{name}', () => name);
}

/** A player's line may name someone, where its text has `{name}`. */
export type ChatEntry = { from: 'player'; textKey: TranslationKey; name?: string } | { from: 'follower'; reply: Reply };

/** What the chat panel shows, in the active language. */
export interface ChatView {
  name: string;
  close: string;
  prompts: { id: string; text: string }[];
  messages: { from: ChatEntry['from']; author: string; text: string }[];
  /** Whom to credit for what is shown, as links. */
  credit?: { text: string; url: string }[];
}

/** The panel's content; the names and the translating are the village's. */
export function chatView(
  { prompts }: ChatConfig,
  history: readonly ChatEntry[],
  village: {
    player: string;
    follower: string;
    language: Language;
    translate: (key: TranslationKey) => string;
    /** Prompts that are not in the chat's configuration, as they depend on the village. */
    extra?: { id: string; text: string }[];
  },
): ChatView {
  const { player, follower, language, translate, extra = [] } = village;
  return {
    name: follower,
    close: translate('chat.close'),
    prompts: [...prompts.map(({ id, textKey }) => ({ id, text: translate(textKey) })), ...extra],
    messages: history.map((entry) =>
      entry.from === 'player'
        ? { from: entry.from, author: player, text: fill(translate(entry.textKey), entry.name) }
        : {
            from: entry.from,
            author: follower,
            text: entry.reply.text[language],
          },
    ),
  };
}

/** Made-up replies, written in the dictionaries under "reply." and the prompt's id. */
export function mockReplies(strings: Record<Language, Record<TranslationKey, string>>): ReplySource {
  return (prompt) => {
    const key = `reply.${prompt}`;
    return { text: { it: strings.it[key] ?? key, en: strings.en[key] ?? key } };
  };
}

/** The history with a prompt and its reply added, or unchanged for an unknown prompt. */
export function ask({ prompts, replies }: ChatConfig, history: readonly ChatEntry[], id: string): readonly ChatEntry[] {
  const prompt = prompts.find((candidate) => candidate.id === id);
  if (!prompt) return history;
  return [...history, { from: 'player', textKey: prompt.textKey }, { from: 'follower', reply: replies(prompt.id) }];
}
