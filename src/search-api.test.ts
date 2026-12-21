import books from '../api/books.ts?raw';
import search from '../api/search.ts?raw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const GET = async (asked: Request) => (await import('../api/search')).GET(asked);
const request = (query: string) => new Request(`http://village.test/api/search?${query}`);

interface World {
  /** Open Library's documents, or a status for it to fail with. */
  open?: object[] | number;
  /** Google Books' items, or a status. */
  google?: object[] | number;
  description?: string | { value: string };
}

const world = ({ open = [], google = [], description }: World = {}) => {
  const fetched = vi.fn(async (url: string, _init?: RequestInit) => {
    const asked = new URL(url);
    if (asked.host === 'openlibrary.org' && asked.pathname === '/search.json') return typeof open === 'number' ? new Response(null, { status: open }) : Response.json({ docs: open });
    if (asked.host === 'openlibrary.org') return Response.json({ description });
    if (asked.host === 'www.googleapis.com') return typeof google === 'number' ? new Response(null, { status: google }) : Response.json({ items: google });
    return new Response(null, { status: 404 });
  });
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

const doc = (title: string, extra: object = {}) => ({ key: '/works/OL1W', title, author_name: ['Someone'], cover_i: 7, first_publish_year: 1900, ...extra });
const item = (title: string, extra: object = {}, access: object = { embeddable: true, viewability: 'PARTIAL' }) => ({
  id: 'g1',
  volumeInfo: { title, authors: ['Someone'], description: 'A story.', imageLinks: { thumbnail: 'http://books.google.com/c.jpg' }, publishedDate: '1999-01-01', ...extra },
  accessInfo: access,
});

beforeEach(() => {
  // Whatever key the machine has, a test has none until it sets one.
  vi.stubEnv('GOOGLE_BOOKS_KEY', '');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('the search function', () => {
  it('searches Open Library by author or by subject, with covers', async () => {
    const fetched = world({ open: [doc('Il barone rampante')] });
    const author = await (await GET(request('by=author&q=Calvino&language=it'))).json();
    await GET(request('by=subject&q=sea&language=en'));

    expect(author.results).toEqual([
      { title: 'Il barone rampante', author: 'Someone', year: 1900, cover: 'https://covers.openlibrary.org/b/id/7-M.jpg', availability: 'none', work: 'OL1W', link: 'https://openlibrary.org/works/OL1W' },
    ]);
    expect(new URL(fetched.mock.calls[0]![0]).searchParams.get('author')).toBe('Calvino');
    expect(new URL(fetched.mock.calls[1]![0]).searchParams.get('subject')).toBe('sea');
  });

  it('says a book can be read here when the library has its text, whatever the case, accents or article', async () => {
    world({ open: [doc('Le avventure di Pinocchio', { author_name: ['Carlo Collodi'] }), doc('PINOCCHIO', { author_name: ['Collodi'] }), doc('The wonderful wizard of Oz', { author_name: ['L. Frank Baum'] }), doc('Moby-Dick')] });
    const { results } = await (await GET(request('by=author&q=x&language=en'))).json();

    expect(results.map((book: { availability: string }) => book.availability)).toEqual(['read', 'read', 'read', 'none']);
    expect(results[2].read).toEqual({ language: 'en', title: 'The Wonderful Wizard of Oz' });
  });

  it('asks Google Books too with its key, which only the function holds, and offers a preview where its viewer can embed the book', async () => {
    vi.stubEnv('GOOGLE_BOOKS_KEY', 'secret');
    const fetched = world({ open: [doc('Dracula'), doc('Emma')], google: [item('Dracula'), item('Emma', {}, { embeddable: false, viewability: 'PARTIAL' })] });
    const { results } = await (await GET(request('by=author&q=x&language=en'))).json();

    expect(results.map((book: { availability: string }) => book.availability)).toEqual(['preview', 'none']);
    expect(results[0]).toMatchObject({ preview: 'g1', description: 'A story.' });
    expect(fetched.mock.calls.some(([url]) => new URL(url).searchParams.get('key') === 'secret')).toBe(true);
  });

  it('asks only Open Library without a key', async () => {
    const fetched = world({ open: [doc('Dracula')] });
    await GET(request('by=author&q=x&language=en'));
    expect(fetched.mock.calls.map(([url]) => new URL(url).host)).toEqual(['openlibrary.org']);
  });

  it('is given by Google Books when Open Library cannot, with a cover made secure', async () => {
    vi.stubEnv('GOOGLE_BOOKS_KEY', 'secret');
    world({ open: 503, google: [item('Dracula')] });
    const { results } = await (await GET(request('by=author&q=x&language=en'))).json();

    expect(results).toEqual([expect.objectContaining({ title: 'Dracula', cover: 'https://books.google.com/c.jpg', availability: 'preview', link: 'https://books.google.com/books?id=g1' })]);
  });

  it('says the books cannot be had when nothing answers, and gives an empty list for no books', async () => {
    world({ open: 503 });
    expect(await (await GET(request('by=author&q=x&language=en'))).json()).toEqual({ unavailable: true });
    world({ open: [] });
    expect(await (await GET(request('by=author&q=x&language=en'))).json()).toEqual({ results: [] });
  });

  it('gives the description of a work, as plain text', async () => {
    world({ description: { value: 'A [tale](https://x.example) of **fear**.\r\n-----\nNotes' } });
    expect(await (await GET(request('work=OL12W'))).json()).toEqual({ description: 'A tale of fear.' });
  });

  it.each(['by=author&language=en', 'by=title&q=x&language=en', 'by=author&q=x&language=fr', 'work=../x'])('refuses %s', async (query) => {
    world();
    expect((await GET(request(query))).status).toBe(400);
  });
});

describe('the books the search says can be read', () => {
  it('are those api/books.ts has', async () => {
    const readable = [...search.matchAll(/\{ title: '([^']+)', surname: '[a-z]+', language: '(it|en)' \}/g)].map((match) => match[1]!);
    const listed = [...books.matchAll(/^\s+title: '([^']+)',$/gm)].map((match) => match[1]!);

    expect(readable.sort()).toEqual(listed.sort());
  });
});

describe('the search function, matching books', () => {
  it('knows the library’s books by their other titles, and does not give a book the description of another of the same title', async () => {
    vi.stubEnv('GOOGLE_BOOKS_KEY', 'secret');
    world({
      open: [doc('The Adventures of Pinocchio', { author_name: ['Carlo Collodi'] }), doc('Emma', { author_name: ['Jane Austen'] })],
      google: [item('Emma', { authors: ['Someone Else'], description: 'Not hers.' })],
    });
    const { results } = await (await GET(request('by=author&q=x&language=en'))).json();

    expect(results[0]).toMatchObject({ availability: 'read', read: { language: 'it', title: 'Le avventure di Pinocchio' } });
    expect(results[1].description).toBeUndefined();
  });

  it('does not say another author’s book of the same title can be read', async () => {
    world({ open: [doc('The Adventures of Pinocchio', { author_name: ['Stephanie Spinner'] })] });
    const { results } = await (await GET(request('by=author&q=x&language=en'))).json();
    expect(results[0].availability).toBe('none');
  });
});
