// A passage of a real book to read, from the village's own server function (api/books.ts), and what the library
// director says about it.

import type { Reply } from './chat';
import type { GetJson } from './weather';
import type { Language } from './village';

/** The lengths the player can read for, in minutes. */
export const READING_MINUTES = [5, 10, 30] as const;

/** What the player reads: a piece of a book, or summaries of several. */
export type ReadingKind = 'passage' | 'summary';

/** One book's summary, as a part of a summary reading. */
export interface SummaryPart {
  title: string;
  author: string;
  text: string;
  source: 'wikipedia' | 'openlibrary' | 'googlebooks';
  link: string;
  credit: string;
}

/** What a prompt that asks for something to read is for. */
export interface ReadRequest {
  minutes: number;
  kind: ReadingKind;
}

/** The paragraphs of a passage, in reading order. */
export const paragraphsOf = ({ text }: { text: string }): string[] =>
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
  source: 'wikisource' | 'gutenberg' | SummaryPart['source'];
  link: string;
  credit: string;
  /** For summaries only: the summary of each book, with its own source, link and credit. Title and author then name them all. */
  parts?: readonly SummaryPart[];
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

const SUMMARY_SOURCES: readonly unknown[] = ['wikipedia', 'openlibrary', 'googlebooks'];

/** The summary of a book in an answer of the summaries function, or null when it is not one. */
function summaryPartFrom(part: unknown): SummaryPart | null {
  if (typeof part !== 'object' || part === null) return null;
  const { title, author, text, source, link, credit } = part as Record<string, unknown>;
  if (!isText(title) || !isText(author) || !isText(text) || !isWebAddress(link) || !isText(credit) || !SUMMARY_SOURCES.includes(source)) return null;
  return { title, author, text, source: source as SummaryPart['source'], link, credit };
}

/** The summaries in an answer of the summaries function, as one reading, or null when it has none. */
function summariesFrom(answer: Record<string, unknown>): Passage | null {
  const { language, parts } = answer;
  if ((language !== 'it' && language !== 'en') || !Array.isArray(parts)) return null;
  const summaries = parts.map(summaryPartFrom);
  if (!summaries.length || summaries.some((part) => part === null)) return null;
  const found = summaries as SummaryPart[];
  const text = found.map((part) => part.text).join('\n\n');
  return {
    title: found.map((part) => part.title).join(' · '),
    author: [...new Set(found.map((part) => part.author))].join(', '),
    language,
    text,
    words: text.split(/\s+/).length,
    source: found[0]!.source,
    link: found[0]!.link,
    credit: found[0]!.credit,
    parts: found,
  };
}

/** The passage, or the summaries, in an answer of a server function, or null when it is not one. */
export function passageFrom(answer: unknown): Passage | null {
  if (typeof answer !== 'object' || answer === null) return null;
  if ((answer as { kind?: unknown }).kind === 'summary') return summariesFrom(answer as Record<string, unknown>);
  const { title, author, language, text, words, source, link, credit, cover } = answer as Record<string, unknown>;
  if (!isText(title) || !isText(author) || (language !== 'it' && language !== 'en') || !isText(text) || !isWebAddress(link) || !isText(credit)) return null;
  if (source !== 'wikisource' && source !== 'gutenberg') return null;
  return {
    title, author, language, text, words: typeof words === 'number' ? words : text.split(/\s+/).length, source, link, credit,
    ...(isWebAddress(cover) ? { cover } : {}),
  };
}

/** Gives a passage, or summaries, to read for that many minutes at each call, or null when none can be had; it never rejects. */
export function passageSource(getJson: GetJson): (language: Language, minutes: number, kind?: ReadingKind, book?: string) => Promise<Passage | null> {
  /** The titles of the books last given, of each kind, to ask for others next. */
  const last: Record<ReadingKind, string[]> = { passage: [], summary: [] };
  return async (language, minutes, kind = 'passage', book) => {
    try {
      // A book found by searching is asked for by its title; otherwise not the ones given last.
      const not = book ? `&book=${encodeURIComponent(book)}` : last[kind].map((title) => `&not=${encodeURIComponent(title)}`).join('');
      const path = kind === 'summary' ? 'summaries' : 'books';
      const passage = passageFrom(await getJson(`/api/${path}?language=${language}&minutes=${minutes}${not}`));
      if (passage) last[kind] = passage.parts ? passage.parts.map((part) => part.title) : [passage.title];
      return passage;
    } catch {
      return null;
    }
  };
}
