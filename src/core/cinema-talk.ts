// What the cinema director says. Only a welcome until the films are in.

import type { Reply, ReplySource } from './chat';

/** The questions to ask, by the id the chat uses. */
export const CINEMA_QUESTIONS = ['cinema-hello'] as const;

const HELLO: Reply = {
  text: {
    it: 'Benvenuto in sala! I film non sono ancora arrivati: torna presto.',
    en: 'Welcome to the theatre! The films are not here yet: come back soon.',
  },
};

export const cinemaReplies = (): ReplySource => () => HELLO;
