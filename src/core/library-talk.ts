// What the library director says.

import { READING_MINUTES } from './books';
import type { Reply, ReplySource } from './chat';

/** The questions to ask, by the id the chat uses. */
export const LIBRARY_QUESTIONS = ['library-hello', ...READING_MINUTES.map((minutes) => `library-read-${minutes}`)];

/** The prompts that ask for a passage, and the minutes each is for. */
export const LIBRARY_READINGS: Record<string, number> = Object.fromEntries(READING_MINUTES.map((minutes) => [`library-read-${minutes}`, minutes]));

const HELLO: Reply = {
  text: {
    it: 'Benvenuto in biblioteca. Siediti dove vuoi: qui si parla piano.',
    en: 'Welcome to the library. Sit wherever you like: we speak softly here.',
  },
};

export const libraryReplies = (): ReplySource => () => HELLO;
