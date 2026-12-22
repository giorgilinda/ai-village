// What the café director says.

import type { Reply, ReplySource } from './chat';

/** The questions to ask, by the id the chat uses. */
export const CAFE_QUESTIONS = ['cafe-hello'];

const HELLO: Reply = {
  text: {
    it: 'Benvenuto al caffè. Siediti pure dove vuoi: io sto qui al banco.',
    en: 'Welcome to the café. Sit wherever you like: I am here at the counter.',
  },
};

export const cafeReplies = (): ReplySource => () => HELLO;
