// The chat with the follower: prompts to tap, and replies from a replaceable source.

import type { Language, TranslationKey } from './village';

export interface PromptConfig {
  id: string;
  textKey: TranslationKey;
}

export interface Reply {
  /** In every language, so that switching also translates the history. */
  text: Record<Language, string>;
  /** Made up, and to be marked as such. */
  sample: boolean;
}

/** Answers a prompt, given by its id. Swap it to change where replies come from. */
export type ReplySource = (prompt: string) => Reply;

export interface ChatConfig {
  prompts: PromptConfig[];
  replies: ReplySource;
}

export type ChatEntry = { from: 'player'; textKey: TranslationKey } | { from: 'follower'; reply: Reply };

/** What the chat panel shows, in the active language. */
export interface ChatView {
  name: string;
  close: string;
  prompts: { id: string; text: string }[];
  messages: { from: ChatEntry['from']; author: string; text: string; sampleLabel: string | null }[];
}

/** The panel's content; the names and the translating are the village's. */
export function chatView(
  { prompts }: ChatConfig,
  history: readonly ChatEntry[],
  village: { player: string; follower: string; language: Language; translate: (key: TranslationKey) => string },
): ChatView {
  const { player, follower, language, translate } = village;
  return {
    name: follower,
    close: translate('chat.close'),
    prompts: prompts.map(({ id, textKey }) => ({ id, text: translate(textKey) })),
    messages: history.map((entry) =>
      entry.from === 'player'
        ? { from: entry.from, author: player, text: translate(entry.textKey), sampleLabel: null }
        : {
            from: entry.from,
            author: follower,
            text: entry.reply.text[language],
            sampleLabel: entry.reply.sample ? translate('chat.sample') : null,
          },
    ),
  };
}

/** Sample replies, written in the dictionaries under "reply." and the prompt's id. */
export function mockReplies(strings: Record<Language, Record<TranslationKey, string>>): ReplySource {
  return (prompt) => {
    const key = `reply.${prompt}`;
    return { text: { it: strings.it[key] ?? key, en: strings.en[key] ?? key }, sample: true };
  };
}

/** The history with a prompt and its reply added, or unchanged for an unknown prompt. */
export function ask({ prompts, replies }: ChatConfig, history: readonly ChatEntry[], id: string): readonly ChatEntry[] {
  const prompt = prompts.find((candidate) => candidate.id === id);
  if (!prompt) return history;
  return [...history, { from: 'player', textKey: prompt.textKey }, { from: 'follower', reply: replies(prompt.id) }];
}
