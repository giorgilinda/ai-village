// A passage from a real book, of about the length the player will read for, whichever source it came from. A server function, as the films one is.
// Wikisource first, and Project Gutenberg when that fails. Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing.
// It holds no key (ADR 0005): both sources are open.

type Language = 'it' | 'en';

interface Book {
  title: string;
  author: string;
  /** Wikisource's pages of the book, one per chapter in reading order, and about how many words each has. */
  wikisource: { chapters: string[]; wordsPerChapter: number };
  /** The book's number at Project Gutenberg, with what marks the start of a chapter (the whole of a paragraph) and, if need be, the end of the story. */
  gutenberg?: { id: number; heading: RegExp; end?: RegExp };
}

const numbered = (prefix: string, count: number, from = 1): string[] => Array.from({ length: count }, (_, i) => `${prefix}${i + from}`);
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];

/** The books to read from, by language: public domain, and with their chapters on Wikisource. */
const BOOKS: Record<Language, Book[]> = {
  it: [
    {
      title: 'Le avventure di Pinocchio',
      author: 'Carlo Collodi',
      wikisource: { chapters: numbered('Le avventure di Pinocchio/Capitolo ', 36), wordsPerChapter: 1100 },
      gutenberg: { id: 52484, heading: /^[IVXL]+\.$/, end: /^FINE\.?$/ },
    },
    {
      title: 'I Malavoglia',
      author: 'Giovanni Verga',
      wikisource: { chapters: ROMAN.map((numeral) => `I Malavoglia/Capitolo ${numeral}`), wordsPerChapter: 6000 },
    },
    {
      title: 'Il fu Mattia Pascal',
      author: 'Luigi Pirandello',
      wikisource: { chapters: numbered('Il fu Mattia Pascal/', 18), wordsPerChapter: 4500 },
    },
  ],
  en: [
    {
      title: 'Alice’s Adventures in Wonderland',
      author: 'Lewis Carroll',
      wikisource: { chapters: numbered('Alice\'s Adventures in Wonderland (1866)/Chapter ', 12), wordsPerChapter: 2400 },
      gutenberg: { id: 11, heading: /^CHAPTER [IVXL]+\.(?: |$)/, end: /^THE END$/ },
    },
    {
      title: 'The Wonderful Wizard of Oz',
      author: 'L. Frank Baum',
      wikisource: { chapters: numbered('The Wonderful Wizard of Oz/Chapter ', 24), wordsPerChapter: 1800 },
      gutenberg: { id: 55, heading: /^Chapter [IVXL]+(?: |$)/ },
    },
  ],
};

/** The words in a passage for each length the player can pick, at 200 words a minute. */
const WORDS: Record<string, number> = { '5': 1000, '10': 2000, '30': 6000 };

const CREDITS: Record<string, Record<Language, string>> = {
  wikisource: { it: 'Testo da Wikisource (CC BY-SA 4.0)', en: 'Text from Wikisource (CC BY-SA 4.0)' },
  gutenberg: { it: 'Testo da Project Gutenberg', en: 'Text from Project Gutenberg' },
};

const WIKISOURCE_MS = 4000;
const GUTENBERG_MS = 5000;
/** How many times Wikisource is asked for more chapters before the passage is taken as it is. */
const MOST_ASKS = 5;
/** How many chapters one request to Wikisource asks for, at most. */
const MOST_CHAPTERS = 6;
/** How much of the length asked for a passage must have, or it is not taken as one. */
const ENOUGH = 0.8;
/** Wikimedia and Project Gutenberg want to know who is asking. The village gives its role, and no more. */
const HEADERS = { 'user-agent': 'VillageLibrary/1.0 (a reading passage service)' };

const failed = (status: number): Response => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

// --- Wikisource ---

/** Tags whose content is never text of the book. */
const NOT_TEXT_TAGS = new Set(['style', 'script', 'table', 'figure', 'sup', 'audio', 'video', 'noscript']);
/** Classes of what a reader of the page sees but is not the book: page numbers, headers, navigation, notes. */
const NOT_TEXT_CLASSES = new Set(['pagenum', 'ws-pagenum', 'numeropagina', 'ws-noexport', 'noprint', 'ws-header', 'wst-header', 'reference', 'references', 'mw-editsection']);
const VOID_TAGS = new Set(['br', 'img', 'link', 'meta', 'hr', 'input', 'wbr']);
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (text: string): string =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = decimal ? Number(decimal) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** The text of a paragraph of the book: one line, with nothing of its page around it. */
const tidy = (text: string): string => text.replace(/[\u200b\u00ad]/g, '').replace(/\s+/g, ' ').trim();
/** A paragraph worth reading: it has letters in it, and is not just a line of asterisks. */
const readable = (text: string): boolean => /\p{L}/u.test(text);

/** Tags that end the text before them: a paragraph of the page is what lies between two of them. */
const BLOCK_TAGS = new Set(['p', 'div', 'table', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'blockquote', 'figure', 'pre', 'section', 'center', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

/** The paragraphs of a rendered Wikisource page, without its page numbers, headers, notes and pictures. A paragraph is a <p>, or text on its own between other blocks, as some pages have. */
function paragraphsOf(html: string): string[] {
  const found: string[] = [];
  const open: { name: string; skips: boolean }[] = [];
  let skipping = 0;
  let current: string | null = null;
  let inParagraph = false;
  const flush = () => {
    const text = current === null ? '' : tidy(current);
    if (readable(text)) found.push(text);
    current = null;
  };
  const tokens = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)|</g;
  for (const [, closing, rawName, attributes = '', text] of html.matchAll(tokens)) {
    if (text !== undefined) {
      if (!skipping) current = (current ?? '') + decode(text);
      continue;
    }
    if (!rawName) continue;
    const name = rawName.toLowerCase();
    // A block ends the loose text before it, a paragraph ends with its tag, and a new paragraph ends one that was left open.
    if (BLOCK_TAGS.has(name) && (!inParagraph || name === 'p')) {
      flush();
      inParagraph = false;
    }
    if (closing) {
      const at = open.map((entry) => entry.name).lastIndexOf(name);
      if (at < 0) continue;
      for (const entry of open.splice(at)) if (entry.skips) skipping--;
      continue;
    }
    if (VOID_TAGS.has(name) || attributes.endsWith('/')) {
      if (name === 'br' && !skipping && current !== null) current += ' ';
      continue;
    }
    const classes = /class\s*=\s*"([^"]*)"/.exec(attributes)?.[1]?.split(/\s+/) ?? [];
    const style = /style\s*=\s*"([^"]*)"/.exec(attributes)?.[1] ?? '';
    const skips = NOT_TEXT_TAGS.has(name) || classes.some((each) => NOT_TEXT_CLASSES.has(each)) || /display\s*:\s*none/i.test(style);
    if (skips) skipping++;
    open.push({ name, skips });
    if (name === 'p' && !skipping) {
      current = '';
      inParagraph = true;
    }
  }
  flush();
  return found;
}

/** The chapters of a book, as paragraphs each, as Wikisource renders them in one request. */
async function wikisourceChapters(language: Language, pages: string[]): Promise<string[][]> {
  const query = new URLSearchParams({
    action: 'parse',
    contentmodel: 'wikitext',
    prop: 'text',
    disablelimitreport: '1',
    format: 'json',
    formatversion: '2',
    // One request for several chapters: Wikisource rations those who ask often. Each page is shown on its own, as a chapter.
    text: pages.map((page) => `<div class="chapter-of-the-book">{{:${page}}}</div>`).join('\n'),
  });
  const answer = await fetch(`https://${language}.wikisource.org/w/api.php?${query}`, { headers: HEADERS, signal: AbortSignal.timeout(WIKISOURCE_MS) });
  if (!answer.ok) throw new Error(`${answer.status}`);
  const { parse } = (await answer.json()) as { parse?: { text?: unknown } };
  if (typeof parse?.text !== 'string') throw new Error('no text');
  return parse.text
    .split('<div class="chapter-of-the-book">')
    .slice(1)
    .map(paragraphsOf);
}

// --- Project Gutenberg ---

/** The chapters of books already had from Gutenberg, which a warm function keeps. The list of books is short, and so is this. */
const had = new Map<number, string[][]>();

/** The paragraphs of a plain text, in chapters from the first heading to the end of the story. */
function gutenbergChapters(raw: string, { heading, end }: NonNullable<Book['gutenberg']>): string[][] {
  const start = /\*\*\* ?START OF[^\n]*\n/.exec(raw);
  const stop = /\*\*\* ?END OF/.exec(raw);
  const body = raw.slice(start ? start.index + start[0].length : 0, stop?.index ?? raw.length);
  const chapters: string[][] = [];
  for (const block of body.split(/\r?\n[ \t]*\r?\n/)) {
    // A block is a paragraph in lines of its own. Its _emphasis_ is plain here.
    const paragraph = tidy(block.replace(/_/g, ''));
    if (end?.test(paragraph)) break;
    // A heading is a line or two. A list of them, as in the contents, is not a chapter.
    if (heading.test(paragraph) && block.split(/\r?\n/).filter((line) => line.trim()).length <= 2) chapters.push([]);
    // What comes before the first heading is the title page and the contents. What names Project Gutenberg is its own licence, credits or notes.
    if (!chapters.length || !readable(paragraph) || /gutenberg|^\[(illustration|transcriber|footnote)/i.test(paragraph)) continue;
    chapters.at(-1)!.push(paragraph);
  }
  return chapters.filter((paragraphs) => paragraphs.length);
}

async function gutenbergBook(book: Book): Promise<string[][]> {
  const { id } = book.gutenberg!;
  const kept = had.get(id);
  if (kept) return kept;
  // A mirror, as the site itself is for people alone: its rules turn automated access away from it.
  const answer = await fetch(`https://gutenberg.pglaf.org/cache/epub/${id}/pg${id}.txt`, { headers: HEADERS, signal: AbortSignal.timeout(GUTENBERG_MS) });
  if (!answer.ok) throw new Error(`${answer.status}`);
  const chapters = gutenbergChapters(await answer.text(), book.gutenberg!);
  if (!chapters.length) throw new Error('no chapters');
  had.set(id, chapters);
  return chapters;
}

// --- The passage ---

/** Paragraphs from the start, cut at the paragraph break that makes the length nearest to what was asked. */
function cut(paragraphs: string[], target: number): string[] {
  const taken: string[] = [];
  let total = 0;
  for (const paragraph of paragraphs) {
    const length = words(paragraph);
    if (taken.length && total + length > target && target - total < total + length - target) break;
    taken.push(paragraph);
    total += length;
    if (total >= target) break;
  }
  return taken;
}

/** The paragraphs as one text. A book that ends too soon, or a page with no text, does not make a passage. */
function passageOf(paragraphs: string[], target: number): string {
  const text = paragraphs.join('\n\n');
  if (words(text) < target * ENOUGH) throw new Error('too short');
  return text;
}

const pick = <T>(items: T[]): T => items[Math.min(items.length - 1, Math.floor(Math.random() * items.length))]!;

/** A passage of the book from Wikisource, starting at a chapter chosen so that the book does not end before the passage does. */
async function fromWikisource(language: Language, { wikisource }: Book, target: number): Promise<{ text: string; page: string }> {
  const { chapters, wordsPerChapter } = wikisource;
  const needed = Math.ceil(target / wordsPerChapter) + 1;
  const first = Math.floor(Math.random() * Math.max(1, chapters.length - needed + 1));
  const read: string[][] = [];
  let length = 0;
  for (let asks = 0; asks < MOST_ASKS && length < target && first + read.length < chapters.length; asks++) {
    const more = Math.min(MOST_CHAPTERS, Math.max(1, Math.ceil((target - length) / wordsPerChapter)));
    const got = await wikisourceChapters(language, chapters.slice(first + read.length, first + read.length + more));
    if (!got.length) break;
    read.push(...got);
    length = words(read.flat().join(' '));
  }
  const taken = cut(read.flat(), target);
  return { text: passageOf(taken, target), page: chapters[first]! };
}

/** A passage of the book from Gutenberg, starting at a chapter chosen so that it does not run out. */
async function fromGutenberg(book: Book, target: number): Promise<string> {
  const chapters = await gutenbergBook(book);
  const sizes = chapters.map((paragraphs) => words(paragraphs.join(' ')));
  const starts = chapters.map((_, at) => at).filter((at) => sizes.slice(at).reduce((sum, size) => sum + size, 0) >= target);
  const taken = cut(chapters.slice(pick(starts.length ? starts : [0])).flat(), target);
  return passageOf(taken, target);
}

const pageUrl = (language: Language, page: string) => `https://${language}.wikisource.org/wiki/${encodeURIComponent(page.replace(/ /g, '_')).replace(/%2F/g, '/')}`;

/** A passage in `language`, to read for `minutes` (5, 10 or 30), from the book named by `book`, or else from any book but `not`. Without a source to give it, the answer says it is unavailable. */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const language = query.get('language') as Language | null;
  const target = Object.hasOwn(WORDS, query.get('minutes') ?? '') ? WORDS[query.get('minutes')!] : undefined;
  if ((language !== 'it' && language !== 'en') || !target) return failed(400);
  // Another passage each time, so no answer is reused. (The books had from Gutenberg are, which is not the same.)
  const answer = (body: unknown): Response => Response.json(body, { headers: { 'cache-control': 'no-store' } });
  const passage = (chosen: Book, text: string, source: 'wikisource' | 'gutenberg', link: string): Response =>
    answer({ title: chosen.title, author: chosen.author, language, text, words: words(text), source, link, credit: CREDITS[source]![language] });
  // Not the book the player has just read, when there is another.
  const last = query.get('not');
  const others = BOOKS[language].filter(({ title }) => title !== last);
  // Or the book the player found by searching, when it is one of these.
  const wanted = BOOKS[language].find(({ title }) => title === query.get('book'));
  const book = wanted ?? pick(others.length ? others : BOOKS[language]);
  try {
    const { text, page } = await fromWikisource(language, book, target);
    return passage(book, text, 'wikisource', pageUrl(language, page));
  } catch {
    // Wikisource did not give it, so Gutenberg does, from the same book or, if it has no copy of that one, from another.
    const copied = book.gutenberg ? book : pick(BOOKS[language].filter((each) => each.gutenberg));
    try {
      const text = await fromGutenberg(copied, target);
      return passage(copied, text, 'gutenberg', `https://www.gutenberg.org/ebooks/${copied.gutenberg!.id}`);
    } catch {
      return answer({ unavailable: true });
    }
  }
}
