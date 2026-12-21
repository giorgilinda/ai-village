// Finding books by author or subject, through the village's own server function (api/search.ts), and what the library director says about it.

import type { Reply } from './chat';
import type { GetJson } from './weather';
import type { Language } from './village';

export type SearchBy = 'author' | 'subject';

/** Whether a book can be read in the library, only previewed in Google Books' viewer, or neither. */
export type Availability = 'read' | 'preview' | 'none';

export interface FoundBook {
  title: string;
  author: string;
  year?: number;
  /** The address of the cover; a book without one gets a plain cover with its title and author. */
  cover?: string;
  description?: string;
  /** A few of its subjects. */
  subjects?: string[];
  availability: Availability;
  /** For a book the library can give a passage of: its language and its title there. */
  read?: { language: Language; title: string };
  /** Google Books' id, for the embedded viewer. */
  preview?: string;
  /** Open Library's id of the work, to ask for its description. */
  work?: string;
  link: string;
}

/** What the browsing of the shelves lists: the subject asked for, by language. */
export const BROWSE_SUBJECTS: Record<Language, string> = { it: 'letteratura italiana', en: 'classic literature' };

export const NO_BOOKS: Reply = {
  text: {
    it: 'Per ora non riesco a cercare tra i libri. Riprova più tardi.',
    en: 'I cannot search the books just now. Try again later.',
  },
};

export const OPENING_SEARCH: Reply = { text: { it: 'Ecco lo schedario: cerca per autore o per argomento.', en: 'Here is the card catalogue: search by author or by subject.' } };

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isWebAddress = (value: unknown): value is string => isText(value) && value.startsWith('https://');

function bookFrom(item: unknown): FoundBook | null {
  if (typeof item !== 'object' || item === null) return null;
  const { title, author, year, cover, description, subjects, availability, read, preview, work, link } = item as Record<string, unknown>;
  if (!isText(title) || typeof author !== 'string' || !isWebAddress(link)) return null;
  if (availability !== 'read' && availability !== 'preview' && availability !== 'none') return null;
  const readable = typeof read === 'object' && read !== null ? (read as { language?: unknown; title?: unknown }) : null;
  const bookRead: FoundBook['read'] | null =
    readable && (readable.language === 'it' || readable.language === 'en') && isText(readable.title) ? { language: readable.language, title: readable.title } : null;
  // Said to be readable, it must say how.
  if (availability === 'read' && !bookRead) return null;
  return {
    title,
    author,
    availability,
    ...(typeof year === 'number' ? { year } : {}),
    ...(isWebAddress(cover) ? { cover } : {}),
    ...(isText(description) ? { description } : {}),
    ...(Array.isArray(subjects) && subjects.some(isText) ? { subjects: subjects.filter(isText).slice(0, 6) } : {}),
    ...(bookRead ? { read: bookRead } : {}),
    ...(isText(preview) && /^[\w-]+$/.test(preview) ? { preview } : {}),
    ...(isText(work) && /^OL\d+W$/.test(work) ? { work } : {}),
    link,
  };
}

/** The books in an answer of the search function, or null when it is not one (including its saying they cannot be had). */
export function booksFrom(answer: unknown): FoundBook[] | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const { results } = answer as { results?: unknown };
  if (!Array.isArray(results)) return null;
  return results.map(bookFrom).filter((book): book is FoundBook => book !== null);
}

export interface BookSearch {
  /** Books by that author or on that subject, or null when they cannot be had; it never rejects. */
  find: (by: SearchBy, query: string, language: Language) => Promise<FoundBook[] | null>;
  /** The description of an Open Library work, or null when there is none to be had. */
  describe: (work: string) => Promise<string | null>;
}

export function bookSearch(getJson: GetJson): BookSearch {
  return {
    async find(by, query, language) {
      try {
        return booksFrom(await getJson(`/api/search?by=${by}&q=${encodeURIComponent(query)}&language=${language}`));
      } catch {
        return null;
      }
    },
    async describe(work) {
      try {
        const { description } = (await getJson(`/api/search?work=${encodeURIComponent(work)}`)) as { description?: unknown };
        return isText(description) ? description : null;
      } catch {
        return null;
      }
    },
  };
}

/** The address of Google Books' embedded viewer of a book. */
export const previewUrl = (id: string): string => `https://books.google.com/books?id=${encodeURIComponent(id)}&printsec=frontcover&output=embed`;
