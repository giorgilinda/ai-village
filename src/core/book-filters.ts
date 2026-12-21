// Narrowing a list of books found: by author, subject, period or how it can be had. Pure, as the films' filters are.

import type { Availability, FoundBook } from './book-search';

/** The periods of a book's first publication a list can be narrowed to. */
export const ERAS = ['before1900', '1900s', '2000s'] as const;
export type Era = (typeof ERAS)[number];

export interface BookFilters {
  author?: string;
  subject?: string;
  era?: Era;
  availability?: Availability;
}

/** The most buttons a long row of choices offers: the commonest ones. */
const MOST_CHOICES = 8;

export const eraOf = (year: number | undefined): Era | null => (year === undefined ? null : year < 1900 ? 'before1900' : year < 2000 ? '1900s' : '2000s');

/** The values, commonest first, then in order of appearance. */
function commonest(values: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!).slice(0, MOST_CHOICES);
}

/** What a list can be narrowed by: only what its books have, and more than one choice of each. */
export function bookChoices(books: readonly FoundBook[]): { authors: string[]; subjects: string[]; eras: Era[]; availabilities: Availability[] } {
  const authors = commonest(books.map(({ author }) => author).filter(Boolean));
  const subjects = commonest(books.flatMap(({ subjects: each = [] }) => each));
  const eras = ERAS.filter((era) => books.some(({ year }) => eraOf(year) === era));
  const availabilities = (['read', 'preview', 'none'] as const).filter((each) => books.some(({ availability }) => availability === each));
  return {
    authors: authors.length > 1 ? authors : [],
    subjects,
    eras: eras.length > 1 ? [...eras] : [],
    availabilities: availabilities.length > 1 ? [...availabilities] : [],
  };
}

/** The books that have everything the filters ask for. */
export function matchingBooks(books: readonly FoundBook[], { author, subject, era, availability }: BookFilters): FoundBook[] {
  return books.filter(
    (book) =>
      (!author || book.author === author) &&
      (!subject || book.subjects?.includes(subject)) &&
      (!era || eraOf(book.year) === era) &&
      (!availability || book.availability === availability),
  );
}
