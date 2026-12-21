// What the library director says.

import { READING_MINUTES, type ReadRequest } from './books';
import type { Reply, ReplySource } from './chat';

/** The questions to ask, by the id the chat uses. */
export const LIBRARY_QUESTIONS = ['library-hello', 'library-search', ...READING_MINUTES.map((minutes) => `library-read-${minutes}`), ...READING_MINUTES.map((minutes) => `library-summary-${minutes}`)];

/** The prompts that ask for a passage or for summaries, and what each is for. */
export const LIBRARY_READINGS: Record<string, ReadRequest> = Object.fromEntries([
  ...READING_MINUTES.map((minutes) => [`library-read-${minutes}`, { minutes, kind: 'passage' }]),
  ...READING_MINUTES.map((minutes) => [`library-summary-${minutes}`, { minutes, kind: 'summary' }]),
]);

const HELLO: Reply = {
  text: {
    it: 'Benvenuto in biblioteca. Siediti dove vuoi: qui si parla piano.',
    en: 'Welcome to the library. Sit wherever you like: we speak softly here.',
  },
};

export const libraryReplies = (): ReplySource => () => HELLO;
