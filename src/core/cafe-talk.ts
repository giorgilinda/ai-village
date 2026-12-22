// What the café director says.

import type { Reply, ReplySource } from './chat';
import { NO_NEWSPAPER, type News } from './news';

/** The questions to ask, by the id the chat uses. */
export const CAFE_QUESTIONS = ['cafe-hello', 'cafe-headlines', 'cafe-newspaper', 'cafe-order'];

/** What is answered to someone who wants to order, as the menu opens. */
export const OPENING_MENU: Reply = { text: { it: 'Certo, scegli pure.', en: 'Of course, take your pick.' } };

/** What is answered to someone who asks for the newspaper in the café. */
export const HERE_IS_THE_PAPER: Reply = { text: { it: 'Eccolo, buona lettura.', en: 'Here you are, enjoy your read.' } };

/** What is answered, away from the café, to someone who asks for what is only to be had there. */
export const COME_FOR_THE_PAPER: Reply = { text: { it: 'Passa al caffè e te ne do una copia.', en: 'Come by the café and I will give you a copy.' } };
export const COME_TO_ORDER: Reply = { text: { it: 'Passa al caffè e te lo preparo.', en: 'Come to the café and I will make it for you.' } };

export const LOOKING_FOR_HEADLINES: Reply = { text: { it: 'Vediamo cosa c’è di nuovo…', en: 'Let me see what is new…' } };

/** How many headlines are told in the chat; the newspaper has them all. */
const TOLD = 3;

/** The headlines, each with its outlet, a line for each; the titles are those of the edition asked for. */
export function telling(news: News | null): Reply {
  if (!news) return NO_NEWSPAPER;
  const lines = news.headlines.slice(0, TOLD).map(({ title, source }) => `\n• ${title} (${source})`).join('');
  return { text: { it: `Le notizie di ${news.city}:${lines}`, en: `The news from ${news.city}:${lines}` } };
}

const HELLO: Reply = {
  text: {
    it: 'Benvenuto al caffè. Siediti pure dove vuoi: io sto qui al banco.',
    en: 'Welcome to the café. Sit wherever you like: I am here at the counter.',
  },
};

export const cafeReplies = (): ReplySource => () => HELLO;
