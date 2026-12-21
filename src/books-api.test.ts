import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The function, new for each test: it keeps the books it has had from Gutenberg, and one test's must not be another's. */
const GET = async (asked: Request) => (await import('../api/books')).GET(asked);

const request = (query: string) => new Request(`http://village.test/api/books?${query}`);

/** A paragraph of `count` words, each starting with `tag`, so that a test can tell where it came from. */
const sentence = (tag: string, count = 100) => Array.from({ length: count }, (_, i) => `${tag}w${i}`).join(' ');

/** A chapter as Wikisource renders it: with its header, page numbers, a note and a picture around the paragraphs. */
const chapterHtml = (n: number, paragraphs: number) => `
<div class="mw-content-ltr mw-parser-output"><style>.x{color:red}</style>
<div class="ws-header wst-header ws-noexport noprint"><span>Chapter ${n} header</span></div>
<table class="ws-noexport"><tr><td>Listen to this text</td></tr></table>
<div class="prp-pages-output">
<span><span class="pagenum ws-pagenum" id="${n}"><span class="pagenum-inner ws-noexport">&#8203;</span></span></span>
<figure><img src="a.jpg"><figcaption><p>A picture caption</p></figcaption></figure>
<p><span style="display:none">Layout 2</span></p>
<p>CHAPTER ${n}.</p>
${Array.from({ length: paragraphs }, (_, p) => `<p>${sentence(`c${n}p${p}`)}<sup class="reference">[1]</sup>&#32;<span class="numeropagina">[p. 7]</span></p>`).join('\n')}
<p><br />\n<span>*&#160;&#160;*&#160;&#160;*</span></p>
</div></div>`;

interface Wiki {
  /** Wikisource's answer for the chapters asked for, by the page names. */
  render?: (pages: string[]) => string;
  status?: number;
}

/** Wikisource and the Gutenberg mirror answering, or failing. */
const sources = ({ wiki = {}, mirror }: { wiki?: Wiki | 'down'; mirror?: string | number | 'down' }) => {
  const fetched = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.includes('wikisource.org')) {
      if (wiki === 'down') throw new Error('network');
      if (wiki.status) return new Response('Too many requests', { status: wiki.status });
      const text = new URL(url).searchParams.get('text')!;
      const pages = [...text.matchAll(/\{\{:([^}]*)\}\}/g)].map((match) => match[1]!);
      // As long as the book's chapters are said to be: Pinocchio's 1,100 words, Alice's 2,400.
      const long = (name: string) => (name.startsWith('Le avventure') ? 11 : 24);
      const render = wiki.render ?? ((names) => names.map((name, i) => `<div class="chapter-of-the-book">${chapterHtml(i + 1, long(name))}</div>`).join('\n'));
      return Response.json({ parse: { text: render(pages) } });
    }
    if (mirror === 'down') throw new Error('network');
    if (typeof mirror === 'number') return new Response(null, { status: mirror });
    return new Response(mirror ?? '', { status: 200 });
  });
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

/** The plain text of a Gutenberg book: licence, title page and contents, 8 chapters of 800 words, and a closing licence. */
const gutenberg = (heading = (c: number) => `CHAPTER ${ROMAN[c]}.\nTitle ${c}`, tail = '') => {
  const chapter = (c: number) =>
    [heading(c), '[Illustration: a rabbit]']
      .concat(
        Array.from({ length: 16 }, (_, p) => {
          const lines = sentence(`g${c}p${p}`, 50).match(/(?:\S+ ?){1,7}/g)!.map((line) => line.trim());
          // Hard-wrapped, with an _emphasis_ in it.
          return lines.join('\n').replace(/w1\b/, '_w1_');
        }),
      )
      .join('\n\n');
  return `The Project Gutenberg eBook of Some Book

This eBook is for the use of anyone anywhere.

*** START OF THE PROJECT GUTENBERG EBOOK SOME BOOK ***

Some Book

CONTENTS

CHAPTER I.     One
CHAPTER II.    Two
CHAPTER III.   Three

Produced by Someone at Project Gutenberg

${Array.from({ length: 8 }, (_, c) => chapter(c)).join('\n\n')}

${tail}

*** END OF THE PROJECT GUTENBERG EBOOK SOME BOOK ***

Start of the licence. Project Gutenberg is a trademark.`;
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

describe('the books function', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(Math, 'random').mockReturnValue(0);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['en', '5', 1000],
    ['en', '10', 2000],
    ['en', '30', 6000],
    ['it', '5', 1000],
    ['it', '10', 2000],
    ['it', '30', 6000],
  ])('gives %s text of about %s minutes from Wikisource, cut at a paragraph break', async (language, minutes, target) => {
    const fetched = sources({});
    const response = await GET(request(`language=${language}&minutes=${minutes}`));
    const answer = (await response.json()) as { text: string; words: number; source: string; language: string };

    expect(answer).toMatchObject({ source: 'wikisource', language });
    expect(Math.abs(answer.words - target)).toBeLessThanOrEqual(50);
    expect(answer.text.split(/\s+/).length).toBe(answer.words);
    // Every paragraph is whole: it ends on its last word.
    for (const paragraph of answer.text.split('\n\n').filter((each) => /w\d+$/.test(each) || !/^CHAPTER/.test(each))) {
      expect(paragraph).toMatch(/w99$/);
    }
    expect(new URL(fetched.mock.calls[0]![0]).host).toBe(`${language}.wikisource.org`);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('never gives the book named as the last one, while there is another', async () => {
    for (const [language, last, other] of [['en', 'Alice’s Adventures in Wonderland', 'The Wonderful Wizard of Oz'], ['en', 'The Wonderful Wizard of Oz', 'Alice’s Adventures in Wonderland']] as const) {
      for (let times = 0; times < 6; times++) {
        sources({});
        const body = await (await GET(request(`language=${language}&minutes=5&not=${encodeURIComponent(last)}`))).json();
        expect(body.title).toBe(other);
      }
    }
  });

  it('asks for the chapters of one book, in order, and for no more than it needs', async () => {
    const fetched = sources({});
    await GET(request('language=en&minutes=30'));
    const asked = fetched.mock.calls.map(([url]) => [...new URL(url).searchParams.get('text')!.matchAll(/\{\{:([^}]*)\}\}/g)].map((match) => match[1]));
    // 6,000 words are 2.5 chapters of Alice, so 3 are asked for, and no more.
    expect(asked).toEqual([['Alice\'s Adventures in Wonderland (1866)/Chapter 1', 'Alice\'s Adventures in Wonderland (1866)/Chapter 2', 'Alice\'s Adventures in Wonderland (1866)/Chapter 3']]);
  });

  it('asks again for more chapters when the first were shorter than said', async () => {
    const fetched = sources({ wiki: { render: (names) => names.map((_, i) => `<div class="chapter-of-the-book">${chapterHtml(i + 1, 10)}</div>`).join('') } });
    const answer = (await (await GET(request('language=en&minutes=30'))).json()) as { words: number };
    expect(fetched.mock.calls.length).toBeGreaterThan(1);
    expect(Math.abs(answer.words - 6000)).toBeLessThanOrEqual(50);
  });

  it('leaves out the page furniture: headers, page numbers, notes, pictures, hidden text and asterisks', async () => {
    sources({});
    const { text } = (await (await GET(request('language=en&minutes=5'))).json()) as { text: string };
    for (const furniture of ['header', 'Listen', '[1]', '[p. 7]', 'caption', 'Layout', '*', 'color:red', '&#']) expect(text).not.toContain(furniture);
    expect(text).toContain('CHAPTER 1.');
    expect(text.split('\n\n').every((paragraph) => paragraph === paragraph.trim() && !/\s{2}/.test(paragraph))).toBe(true);
  });

  it('keeps a paragraph that stands on its own between blocks, and one with its drop capital in a span', async () => {
    const page = `<div class="chapter-of-the-book"><table><tr><td>An image should appear here</td></tr></table><span class="dropinitial"><span>Even</span></span> WITH EYES protected, they were dazzled.
<p>There were many people,&#32;<span class="pagenum"></span>walking about.</p><figure><img></figure>HE Lord St. Simon came.<p>Last one.</p></div>`;
    sources({ wiki: { render: () => page } });
    const { text } = (await (await GET(request('language=en&minutes=5'))).json()) as { text?: string };
    // Too short for a passage, so it is Gutenberg's turn: the paragraphs are checked by asking for the page's own text.
    expect(text).toBeUndefined();
    sources({ wiki: { render: () => page.repeat(80) }, mirror: 'x' });
    const answer = (await (await GET(request('language=en&minutes=5'))).json()) as { text: string };
    expect(answer.text.split('\n\n').slice(0, 4)).toEqual([
      'Even WITH EYES protected, they were dazzled.',
      'There were many people, walking about.',
      'HE Lord St. Simon came.',
      'Last one.',
    ]);
    expect(answer.text).not.toContain('image should appear');
  });

  it('names the book, its author, the source, a link to it and its credit', async () => {
    sources({});
    const answer = await (await GET(request('language=it&minutes=5'))).json();
    expect(answer).toMatchObject({
      title: 'Le avventure di Pinocchio',
      author: 'Carlo Collodi',
      source: 'wikisource',
      link: expect.stringMatching(/^https:\/\/it\.wikisource\.org\/wiki\/Le_avventure_di_Pinocchio\/Capitolo_\d+$/),
      credit: 'Testo da Wikisource (CC BY-SA 4.0)',
    });
  });

  it('tries Gutenberg, from its mirror, when Wikisource fails, and cleans the text', async () => {
    const fetched = sources({ wiki: { status: 429 }, mirror: gutenberg() });
    const response = await GET(request('language=en&minutes=5'));
    const answer = (await response.json()) as { text: string; words: number; source: string; link: string; credit: string };

    expect(answer).toMatchObject({ source: 'gutenberg', link: 'https://www.gutenberg.org/ebooks/11', credit: 'Text from Project Gutenberg', title: 'Alice’s Adventures in Wonderland' });
    expect(fetched.mock.calls.at(-1)![0]).toBe('https://gutenberg.pglaf.org/cache/epub/11/pg11.txt');
    expect(Math.abs(answer.words - 1000)).toBeLessThanOrEqual(50);
    // Not the licence, the credits, the contents, a picture, the lines' breaks or the underscores.
    for (const furniture of ['Gutenberg', 'Produced', 'CONTENTS', 'Illustration', '_', '\n ']) expect(answer.text).not.toContain(furniture);
    // From the first chapter, not the contents above it.
    expect(answer.text.startsWith('CHAPTER I. Title 0\n\n')).toBe(true);
    expect(answer.text).not.toContain('Two');
    expect(answer.text).not.toMatch(/[^\n]\n[^\n]/);
  });

  it.each([['down' as const], [{ status: 503 }], [{ render: () => '<div class="chapter-of-the-book"><p>Too short</p></div>' }]])(
    'turns to Gutenberg when Wikisource fails: %j',
    async (wiki) => {
      sources({ wiki, mirror: gutenberg() });
      expect(await (await GET(request('language=en&minutes=5'))).json()).toMatchObject({ source: 'gutenberg' });
    },
  );

  it('gives a Gutenberg book of the language when the chosen one has none there', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const fetched = sources({ wiki: 'down', mirror: gutenberg((c) => `${ROMAN[c]}.`) });
    const answer = await (await GET(request('language=it&minutes=5'))).json();
    expect(answer).toMatchObject({ source: 'gutenberg', title: 'Le avventure di Pinocchio', credit: 'Testo da Project Gutenberg' });
    expect(fetched.mock.calls.at(-1)![0]).toContain('/52484/');
  });

  it('stops a book at its end marker, and keeps a book it has had', async () => {
    const fetched = sources({ wiki: 'down', mirror: gutenberg(undefined, 'THE END\n\nAn index of the book\n\nCHAPTER IX.\n\nIndexed') });
    const first = (await (await GET(request('language=en&minutes=30'))).json()) as { text: string };
    expect(first.text).not.toContain('Indexed');
    await GET(request('language=en&minutes=5'));
    expect(fetched.mock.calls.filter(([url]) => url.includes('gutenberg')).length).toBe(1);
  });

  it('says it is unavailable, with no error page, when neither source gives a passage', async () => {
    for (const mirror of ['down' as const, 500, 'No chapters in this']) {
      sources({ wiki: 'down', mirror });
      const response = await GET(request('language=it&minutes=10'));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ unavailable: true });
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
  });

  it('starts at a chapter chosen at random, with room left for the passage', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const fetched = sources({});
    await GET(request('language=en&minutes=30'));
    const text = new URL(fetched.mock.calls[0]![0]).searchParams.get('text')!;
    // The last book, Oz, has 24 chapters of about 1,800 words, so a passage of 6,000 words may begin in any of the first 20.
    expect(text).toContain('The Wonderful Wizard of Oz/Chapter 20}}');
  });

  it.each(['', 'language=fr&minutes=5', 'language=it', 'language=it&minutes=7', 'minutes=5', 'language=it&minutes=05', 'language=it&minutes=constructor'])(
    'turns down %j without asking anyone',
    async (query) => {
      const fetched = sources({});
      const response = await GET(request(query));
      expect(response.status).toBe(400);
      expect(fetched).not.toHaveBeenCalled();
    },
  );

  it('sends no key, and says who asks without naming the village', async () => {
    const fetched = sources({});
    await GET(request('language=en&minutes=5'));
    const headers = new Headers(fetched.mock.calls[0]![1]!.headers);
    expect(headers.get('authorization')).toBeNull();
    expect(headers.get('user-agent')).toMatch(/^VillageLibrary\//);
  });
});
