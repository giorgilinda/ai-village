// What the library director says.

import type { Reply, ReplySource } from './chat';

/** The questions to ask, by the id the chat uses. */
export const LIBRARY_QUESTIONS = ['library-hello'] as const;

const HELLO: Reply = {
  text: {
    it: 'Benvenuto in biblioteca. Siediti dove vuoi: qui si parla piano.',
    en: 'Welcome to the library. Sit wherever you like: we speak softly here.',
  },
};

export const libraryReplies = (): ReplySource => () => HELLO;
