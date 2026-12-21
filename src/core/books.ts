// A passage of a real book to read, from the village's own server function (api/books.ts), and what the library
// director says about it.

import type { Reply } from './chat';
import type { GetJson } from './weather';
import type { Language } from './village';

/** The lengths the player can read for, in minutes. */
export const READING_MINUTES = [5, 10, 30] as const;

/** The paragraphs of a passage, in reading order. */
export const paragraphsOf = ({ text }: Passage): string[] =>
  text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

export interface Passage {
  title: string;
  author: string;
  language: Language;
  /** Paragraphs, divided by a blank line. */
  text: string;
  words: number;
  /** Where the text came from, with its page, and what its licence asks to be said. */
  source: 'wikisource' | 'gutenberg';
  link: string;
  credit: string;
  /** The address of the book's cover, for a book that has one. */
  cover?: string;
}

export const LOOKING_FOR_PASSAGE: Reply = { text: { it: 'Cerco un passo da leggere…', en: 'Let me find something to read…' } };

export const PASSAGE_FOUND: Reply = { text: { it: 'Buona lettura.', en: 'Enjoy your reading.' } };

export const NO_PASSAGE: Reply = {
  text: {
    it: 'Per ora non riesco ad avere un testo. Riprova più tardi.',
    en: 'I cannot get a text just now. Try again later.',
  },
};

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** Only a secure web address goes into a link or a picture. */
const isWebAddress = (value: unknown): value is string => isText(value) && value.startsWith('https://');

/** The passage in an answer of the server function, or null when it is not one. */
export function passageFrom(answer: unknown): Passage | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const { title, author, language, text, words, source, link, credit, cover } = answer as Record<string, unknown>;
  if (!isText(title) || !isText(author) || (language !== 'it' && language !== 'en') || !isText(text) || !isWebAddress(link) || !isText(credit)) return null;
  if (source !== 'wikisource' && source !== 'gutenberg') return null;
  return {
    title, author, language, text, words: typeof words === 'number' ? words : text.split(/\s+/).length, source, link, credit,
    ...(isWebAddress(cover) ? { cover } : {}),
  };
}

/** Gives a passage to read for that many minutes at each call, or null when none can be had; it never rejects. */
export function passageSource(getJson: GetJson): (language: Language, minutes: number) => Promise<Passage | null> {
  /** The title of the last book given, to ask for another one next. */
  let last = '';
  return async (language, minutes) => {
    try {
      const not = last ? `&not=${encodeURIComponent(last)}` : '';
      const passage = passageFrom(await getJson(`/api/books?language=${language}&minutes=${minutes}${not}`));
      if (passage) last = passage.title;
      return passage;
    } catch {
      return null;
    }
  };
}
