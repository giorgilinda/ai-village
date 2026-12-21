import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const GET = async (asked: Request) => (await import('../api/summaries')).GET(asked);
const request = (query: string) => new Request(`http://village.test/api/summaries?${query}`);

/** A paragraph of `count` words, each starting with `tag`. */
const sentence = (tag: string, count: number) => Array.from({ length: count }, (_, i) => `${tag}w${i}`).join(' ');

/** An article's wikitext: its lead, a plot section made of paragraphs with the markup Wikipedia has, and what follows it. */
const article = (heading: string | null, plot: string, level = '==') => `Lead of the article.

${heading ? `${level}${heading}${level}\n${plot}\n` : ''}
==Themes==
${sentence('theme', 300)}
`;

/** The plot as written in wikitext: a note, a template, a picture with a link in its caption, links and italics, around 150 words. */
const markedUp = (tag: string) => `{{Hatnote|Spoilers}}
[[File:A.jpg|thumb|A [[caption]] with a link]]
${sentence(tag, 60)} [[Rome|the city]] and ''italic'' and '''bold'''.<ref name="x">A note</ref><ref name="y"/>{{sfn|Smith|2001}}<!-- hidden -->

===A part===
* ${sentence(`${tag}b`, 50)} [http://example.org a site] &nbsp;end.

${sentence(`${tag}c`, 50)}`;

interface World {
  /** The wikitext of each article, by title; a title that is missing has no page. */
  wiki?: Record<string, string> | ((title: string) => string | undefined);
  wikiStatus?: number;
  /** Open Library: the description by the title searched for, and Google Books' by the same. */
  openLibrary?: Record<string, string | { value: string }>;
  google?: Record<string, string>;
}

const world = ({ wiki = {}, wikiStatus, openLibrary = {}, google = {} }: World) => {
  const fetched = vi.fn(async (url: string, _init?: RequestInit) => {
    const asked = new URL(url);
    if (asked.host.endsWith('wikipedia.org')) {
      if (wikiStatus) return new Response('Too many requests', { status: wikiStatus });
      const titles = asked.searchParams.get('titles')!.split('|');
      const content = (title: string) => (typeof wiki === 'function' ? wiki(title) : wiki[title]);
      return Response.json({ query: { pages: titles.filter((title) => content(title) !== undefined).map((title) => ({ title, revisions: [{ slots: { main: { content: content(title) } } }] })) } });
    }
    if (asked.host === 'openlibrary.org' && asked.pathname === '/search.json') {
      const title = asked.searchParams.get('title')!;
      return Response.json({ docs: title in openLibrary ? [{ key: `/works/OL${title.length}W` }] : [] });
    }
    if (asked.host === 'openlibrary.org') {
      const title = Object.keys(openLibrary).find((each) => `/works/OL${each.length}W.json` === asked.pathname)!;
      return Response.json({ description: openLibrary[title] });
    }
    if (asked.host === 'www.googleapis.com') {
      const title = /intitle:(.*) inauthor/.exec(asked.searchParams.get('q')!)![1]!;
      return Response.json(title in google ? { items: [{ id: 'abc123', volumeInfo: { description: google[title] } }] } : {});
    }
    return new Response(null, { status: 404 });
  });
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

/** Every book has a plot of that many words, under the heading. */
const everyPlot = (plotWords: number, heading: string) => (title: string) => article(heading, sentence(title.replace(/\W/g, ''), plotWords));

const IT = ['Il nome della rosa', 'Il Gattopardo', 'I promessi sposi', 'Il barone rampante', 'Se questo è un uomo', 'Il giardino dei Finzi-Contini', 'Il deserto dei Tartari', 'Il fu Mattia Pascal'];
const EN = ['Pride and Prejudice', 'The Great Gatsby', 'Frankenstein', 'Animal Farm', 'Nineteen Eighty-Four', 'Jane Eyre', 'Wuthering Heights', 'Great Expectations'];

describe('the summaries function', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(Math, 'random').mockReturnValue(0);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['it', '5', 1000, 'Trama'],
    ['it', '10', 2000, 'Trama'],
    ['it', '30', 6000, 'Trama'],
    ['en', '5', 1000, 'Plot'],
    ['en', '10', 2000, 'Plot summary'],
    ['en', '30', 6000, 'Plot'],
  ])('puts together %s plots of about %s minutes: %i words', async (language, minutes, target, heading) => {
    world({ wiki: everyPlot(450, heading) });
    const response = await GET(request(`language=${language}&minutes=${minutes}`));
    const answer = (await response.json()) as { kind: string; parts: { text: string; source: string; link: string; credit: string }[] };

    const total = answer.parts.reduce((sum, part) => sum + part.text.split(/\s+/).length, 0);
    expect(answer.kind).toBe('summary');
    expect(Math.abs(total - target)).toBeLessThanOrEqual(225);
    expect(answer.parts.length).toBeGreaterThan(1);
    for (const part of answer.parts) {
      expect(part.source).toBe('wikipedia');
      expect(part.link).toMatch(new RegExp(`^https://${language}\\.wikipedia\\.org/wiki/.+#(Trama|Plot(_summary)?)$`));
      expect(part.credit).toContain('CC BY-SA 4.0');
    }
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('credits Wikipedia in the language asked for', async () => {
    world({ wiki: everyPlot(700, 'Trama') });
    const { parts } = (await (await GET(request('language=it&minutes=5'))).json()) as { parts: { credit: string }[] };
    expect(parts[0]!.credit).toBe('Testo da Wikipedia (CC BY-SA 4.0)');
  });

  it('shows the plot section only, without markup, notes, templates, pictures or the headings inside it', async () => {
    world({ wiki: { [EN[0]!]: article('Plot', markedUp('q')) } });
    const { parts } = (await (await GET(request('language=en&minutes=5'))).json()) as { parts: { text: string }[] };
    const text = parts[0]!.text;

    expect(text).toContain('the city and italic and bold.');
    expect(text).toContain('a site end.');
    expect(text).not.toMatch(/[[\]{}<>=']|Hatnote|caption|hidden|note|sfn|theme|Lead/);
    expect(text.split('\n\n')).toHaveLength(3);
  });

  it('ends the plot at the next section, and does not show an article with no plot section as a plot', async () => {
    world({ wiki: { [EN[0]!]: article(null, ''), [EN[1]!]: article('Themes and plot hints', sentence('x', 300)), [EN[2]!]: article('Plot', sentence('plot', 80)) } });
    const { parts } = (await (await GET(request('language=en&minutes=5'))).json()) as { parts: { title: string; text: string }[] };

    expect(parts.map(({ title }) => title)).toEqual(['Frankenstein']);
    expect(parts[0]!.text).toBe(sentence('plot', 80));
  });

  it('does not show a plot of a few words', async () => {
    world({ wiki: { [EN[0]!]: article('Plot', 'Too short.') } });
    expect(await (await GET(request('language=en&minutes=5'))).json()).toEqual({ unavailable: true });
  });

  it('gives books Wikipedia has no plot for from Open Library, then from Google Books, with their own source and credit', async () => {
    const description = (tag: string) => `${sentence(tag, 40)}\n\n----------\nContains: [Source][1]`;
    world({ wiki: (title) => (title === EN[2] ? article('Plot', sentence('plot', 300)) : undefined), openLibrary: { [EN[0]!]: description('ol'), [EN[1]!]: { value: `${sentence('ob', 40)} ([source][1])` } }, google: { [EN[3]!]: `<p>${sentence('gb', 40)}</p>` } });
    const { parts } = (await (await GET(request('language=en&minutes=30'))).json()) as { parts: { title: string; text: string; source: string; link: string; credit: string }[] };

    const bySource = (source: string) => parts.filter((part) => part.source === source).map(({ title }) => title);
    expect(bySource('wikipedia')).toEqual(['Frankenstein']);
    expect(bySource('openlibrary').sort()).toEqual(['Pride and Prejudice', 'The Great Gatsby']);
    expect(bySource('googlebooks')).toEqual(['Animal Farm']);
    const ol = parts.find(({ source }) => source === 'openlibrary')!;
    expect(ol.text).not.toMatch(/Contains|source|-{3}/);
    expect(ol).toMatchObject({ link: expect.stringMatching(/^https:\/\/openlibrary\.org\/works\/OL\w+$/), credit: 'Description from Open Library' });
    expect(parts.find(({ source }) => source === 'googlebooks')).toMatchObject({ text: sentence('gb', 40), link: 'https://books.google.com/books?id=abc123', credit: 'Description from Google Books' });
  });

  it('asks the backups only when the plots do not fill the time, and Open Library for English books only', async () => {
    const fetched = world({ wiki: everyPlot(700, 'Plot'), openLibrary: {}, google: {} });
    await GET(request('language=en&minutes=5'));
    expect(fetched.mock.calls.every(([url]) => new URL(url).host.endsWith('wikipedia.org'))).toBe(true);

    const italian = world({ wiki: {}, openLibrary: { x: 'y' }, google: { [`Il nome della rosa`]: sentence('gb', 40) } });
    const { parts } = (await (await GET(request('language=it&minutes=5'))).json()) as { parts: { source: string }[] };
    expect(parts).toHaveLength(1);
    expect(parts[0]!.source).toBe('googlebooks');
    expect(italian.mock.calls.some(([url]) => new URL(url).host === 'openlibrary.org')).toBe(false);
    expect(italian.mock.calls.find(([url]) => new URL(url).host === 'www.googleapis.com')![0]).toContain('langRestrict=it');
  });

  it('uses the backups when Wikipedia does not answer', async () => {
    world({ wikiStatus: 429, google: { [IT[0]!]: sentence('gb', 40) } });
    const { parts } = (await (await GET(request('language=it&minutes=5'))).json()) as { parts: { source: string }[] };
    expect(parts.map(({ source }) => source)).toEqual(['googlebooks']);
  });

  it('says it is unavailable, with no error page, when nothing can be fetched', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network'); }));
    const response = await GET(request('language=en&minutes=10'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ unavailable: true });
  });

  it('leaves out the books named as read, while enough others are left', async () => {
    world({ wiki: everyPlot(900, 'Trama') });
    const read = IT.slice(0, 5);
    const query = `language=it&minutes=30&${read.map((title) => `not=${encodeURIComponent(title)}`).join('&')}`;
    const { parts } = (await (await GET(request(query))).json()) as { parts: { title: string }[] };
    expect(parts.length).toBeGreaterThan(0);
    for (const { title } of parts) expect(read).not.toContain(title);
  });

  it('refuses a language or a length it has none for, and holds no key', async () => {
    const fetched = world({ wiki: everyPlot(700, 'Trama') });
    expect((await GET(request('language=fr&minutes=5'))).status).toBe(400);
    expect((await GET(request('language=it&minutes=7'))).status).toBe(400);
    await GET(request('language=it&minutes=5'));
    for (const [url, init] of fetched.mock.calls) {
      expect(url).not.toMatch(/key=|token|secret/i);
      expect(JSON.stringify(init?.headers)).not.toMatch(/authorization|key/i);
      expect((init?.headers as Record<string, string>)['user-agent']).toBe('VillageLibrary/1.0 (a reading summary service)');
    }
  });
});
