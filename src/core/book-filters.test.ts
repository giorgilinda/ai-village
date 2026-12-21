import { describe, expect, it } from 'vitest';
import { bookChoices, eraOf, matchingBooks } from './book-filters';
import type { FoundBook } from './book-search';

const book = (title: string, extra: Partial<FoundBook> = {}): FoundBook => ({ title, author: 'A', availability: 'none', link: 'https://x.example/', ...extra });
const books = [
  book('One', { author: 'Rowling', year: 1999, subjects: ['Magic', 'Schools'], availability: 'preview' }),
  book('Two', { author: 'Rowling', year: 2005, subjects: ['Magic'] }),
  book('Three', { author: 'Collodi', year: 1883, subjects: ['Puppets'], availability: 'read' }),
  book('Four', { author: 'Thorne' }),
];

describe('the periods of a book', () => {
  it.each([[1883, 'before1900'], [1899, 'before1900'], [1900, '1900s'], [1999, '1900s'], [2000, '2000s'], [undefined, null]])('%s is %s', (year, era) => {
    expect(eraOf(year)).toBe(era);
  });
});

describe('what a list of books can be narrowed by', () => {
  it('is what its books have, the commonest first', () => {
    expect(bookChoices(books)).toEqual({
      authors: ['Rowling', 'Collodi', 'Thorne'],
      subjects: ['Magic', 'Schools', 'Puppets'],
      eras: ['before1900', '1900s', '2000s'],
      availabilities: ['read', 'preview', 'none'],
    });
  });

  it('leaves out what has only one choice, which would narrow nothing', () => {
    expect(bookChoices([book('One', { year: 1990 }), book('Two', { year: 1991 })])).toEqual({ authors: [], subjects: [], eras: [], availabilities: [] });
  });

  it('offers at most eight authors', () => {
    const many = Array.from({ length: 12 }, (_, i) => book(`B${i}`, { author: `Author ${i}` }));
    expect(bookChoices(many).authors).toHaveLength(8);
  });
});

describe('the books that match', () => {
  const titles = (found: readonly FoundBook[]) => found.map(({ title }) => title);

  it('are all of them with no filters', () => {
    expect(matchingBooks(books, {})).toEqual(books);
  });

  it('keep what each filter allows, and what all of them allow together', () => {
    expect(titles(matchingBooks(books, { author: 'Rowling' }))).toEqual(['One', 'Two']);
    expect(titles(matchingBooks(books, { subject: 'Magic' }))).toEqual(['One', 'Two']);
    expect(titles(matchingBooks(books, { era: '2000s' }))).toEqual(['Two']);
    expect(titles(matchingBooks(books, { availability: 'read' }))).toEqual(['Three']);
    expect(titles(matchingBooks(books, { author: 'Rowling', era: '1900s' }))).toEqual(['One']);
    expect(matchingBooks(books, { author: 'Collodi', subject: 'Magic' })).toEqual([]);
  });
});
