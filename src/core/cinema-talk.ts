// What the cinema director says on their own; what they say about the films is in films.ts, and about
// the cinemas in cinemas.ts.

import type { Reply, ReplySource } from './chat';

/** The questions to ask, by the id the chat uses. */
export const CINEMA_QUESTIONS = ['cinema-hello', 'cinema-showing', 'cinema-trailer', 'cinema-nearby'] as const;

const HELLO: Reply = {
  text: {
    it: 'Benvenuto in sala! Chiedimi cosa danno e ti mostro i film.',
    en: 'Welcome to the theatre! Ask me what is showing and I will show you the films.',
  },
};

export const cinemaReplies = (): ReplySource => () => HELLO;
