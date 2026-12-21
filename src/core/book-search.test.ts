import { describe, expect, it } from 'vitest';
import { bookSearch, booksFrom, previewUrl } from './book-search';

const book = { title: 'Dracula', author: 'Bram Stoker', availability: 'none', link: 'https://openlibrary.org/works/OL1W' };

describe('the books found', () => {
  it('keep what they have and nothing they should not', () => {
    const [found] = booksFrom({ results: [{ ...book, year: 1897, cover: 'https://c.example/a.jpg', preview: 'g-1', work: 'OL1W', description: 'A count.' }] })!;
    expect(found).toEqual({ ...book, year: 1897, cover: 'https://c.example/a.jpg', preview: 'g-1', work: 'OL1W', description: 'A count.' });
  });

  it('lose a cover that is not secure, and a bad preview or work id', () => {
    const [found] = booksFrom({ results: [{ ...book, cover: 'http://c.example/a.jpg', preview: 'a b&c', work: '../x' }] })!;
    expect(found).toEqual(book);
  });

  it('are dropped when malformed, or said to be readable without saying how', () => {
    expect(booksFrom({ results: [book, { ...book, title: '' }, { ...book, link: 'http://x' }, { ...book, availability: 'read' }, { ...book, availability: 'maybe' }] })).toEqual([book]);
    expect(booksFrom({ results: [{ ...book, availability: 'read', read: { language: 'en', title: 'Dracula' } }] })![0]!.read).toEqual({ language: 'en', title: 'Dracula' });
  });

  it.each([['unavailable', { unavailable: true }], ['nothing', null], ['no list', { results: 3 }]])('are none for %s', (_, answer) => {
    expect(booksFrom(answer)).toBeNull();
  });

  it('may be an empty list', () => {
    expect(booksFrom({ results: [] })).toEqual([]);
  });
});

describe('the search', () => {
  it('asks the search function, with the words safely written', async () => {
    const urls: string[] = [];
    const search = bookSearch(async (url) => (urls.push(url), { results: [book] }));
    expect(await search.find('author', 'Dante & co', 'it')).toEqual([book]);
    expect(urls).toEqual(['/api/search?by=author&q=Dante%20%26%20co&language=it']);
  });

  it('gives null, and never rejects, when books or a description cannot be had', async () => {
    const down = bookSearch(async () => {
      throw new Error('offline');
    });
    expect(await down.find('subject', 'sea', 'en')).toBeNull();
    expect(await down.describe('OL1W')).toBeNull();
    expect(await bookSearch(async () => ({ description: null })).describe('OL1W')).toBeNull();
    expect(await bookSearch(async () => ({ description: 'A count.' })).describe('OL1W')).toBe('A count.');
  });

  it('gives the preview viewer address of a book', () => {
    expect(previewUrl('g-1')).toBe('https://books.google.com/books?id=g-1&printsec=frontcover&output=embed');
  });
});
