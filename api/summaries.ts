// Summaries of real books, several put together to fill the time the player will read for. A server function, as the passages one is.
// The plot section of the book's Wikipedia article ("Trama" in Italian) first; Open Library's description, then Google Books', as shorter backups.
// Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing. It holds no key (ADR 0005): all three are open.

type Language = 'it' | 'en';
type Source = 'wikipedia' | 'openlibrary' | 'googlebooks';

interface Book {
  /** The title as the reader knows it, and the title of its article on Wikipedia in the language of the book. */
  title: string;
  author: string;
  article: string;
}

/** The books to summarise, by language. Any book will do, as only a summary of it is shown. */
const BOOKS: Record<Language, Book[]> = {
  it: [
    { title: 'Il nome della rosa', author: 'Umberto Eco', article: 'Il nome della rosa' },
    { title: 'Il Gattopardo', author: 'Giuseppe Tomasi di Lampedusa', article: 'Il Gattopardo' },
    { title: 'I promessi sposi', author: 'Alessandro Manzoni', article: 'I promessi sposi' },
    { title: 'Il barone rampante', author: 'Italo Calvino', article: 'Il barone rampante' },
    { title: 'Se questo è un uomo', author: 'Primo Levi', article: 'Se questo è un uomo' },
    { title: 'Il giardino dei Finzi-Contini', author: 'Giorgio Bassani', article: 'Il giardino dei Finzi-Contini' },
    { title: 'Il deserto dei Tartari', author: 'Dino Buzzati', article: 'Il deserto dei Tartari' },
    { title: 'Il fu Mattia Pascal', author: 'Luigi Pirandello', article: 'Il fu Mattia Pascal' },
    { title: 'Uno, nessuno e centomila', author: 'Luigi Pirandello', article: 'Uno, nessuno e centomila' },
    { title: 'I Malavoglia', author: 'Giovanni Verga', article: 'I Malavoglia' },
    { title: 'Il visconte dimezzato', author: 'Italo Calvino', article: 'Il visconte dimezzato' },
    { title: 'Il sentiero dei nidi di ragno', author: 'Italo Calvino', article: 'Il sentiero dei nidi di ragno' },
    { title: 'Il pendolo di Foucault', author: 'Umberto Eco', article: 'Il pendolo di Foucault' },
    { title: 'Cristo si è fermato a Eboli', author: 'Carlo Levi', article: 'Cristo si è fermato a Eboli' },
    { title: 'Il giorno della civetta', author: 'Leonardo Sciascia', article: 'Il giorno della civetta' },
    { title: 'Il piacere', author: 'Gabriele D’Annunzio', article: 'Il piacere' },
  ],
  en: [
    { title: 'Pride and Prejudice', author: 'Jane Austen', article: 'Pride and Prejudice' },
    { title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', article: 'The Great Gatsby' },
    { title: 'Frankenstein', author: 'Mary Shelley', article: 'Frankenstein' },
    { title: 'Animal Farm', author: 'George Orwell', article: 'Animal Farm' },
    { title: 'Nineteen Eighty-Four', author: 'George Orwell', article: 'Nineteen Eighty-Four' },
    { title: 'Jane Eyre', author: 'Charlotte Brontë', article: 'Jane Eyre' },
    { title: 'Wuthering Heights', author: 'Emily Brontë', article: 'Wuthering Heights' },
    { title: 'Great Expectations', author: 'Charles Dickens', article: 'Great Expectations' },
    { title: 'Moby-Dick', author: 'Herman Melville', article: 'Moby-Dick' },
    { title: 'To Kill a Mockingbird', author: 'Harper Lee', article: 'To Kill a Mockingbird' },
    { title: 'Brave New World', author: 'Aldous Huxley', article: 'Brave New World' },
    { title: 'The Hobbit', author: 'J. R. R. Tolkien', article: 'The Hobbit' },
    { title: 'Dracula', author: 'Bram Stoker', article: 'Dracula' },
    { title: 'The Picture of Dorian Gray', author: 'Oscar Wilde', article: 'The Picture of Dorian Gray' },
    { title: 'Of Mice and Men', author: 'John Steinbeck', article: 'Of Mice and Men' },
    { title: 'Lord of the Flies', author: 'William Golding', article: 'Lord of the Flies' },
    { title: 'Fahrenheit 451', author: 'Ray Bradbury', article: 'Fahrenheit 451' },
    { title: 'Treasure Island', author: 'Robert Louis Stevenson', article: 'Treasure Island' },
  ],
};

/** The words in the summaries for each length the player can pick, at 200 words a minute. */
const WORDS: Record<string, number> = { '5': 1000, '10': 2000, '30': 6000 };

const CREDITS: Record<Source, Record<Language, string>> = {
  wikipedia: { it: 'Testo da Wikipedia (CC BY-SA 4.0)', en: 'Text from Wikipedia (CC BY-SA 4.0)' },
  openlibrary: { it: 'Descrizione da Open Library', en: 'Description from Open Library' },
  googlebooks: { it: 'Descrizione da Google Libri', en: 'Description from Google Books' },
};

/** The headings of an article's plot section: only these are shown as a plot summary. */
const PLOT_HEADINGS: Record<Language, RegExp> = {
  it: /^(trama|riassunto|sintesi)$/i,
  en: /^(plot|plot summary|synopsis|summary)$/i,
};

const FETCH_MS = 5000;
/** How many books are asked of Wikipedia at once, how many times at most, and how long before no more is asked. */
const BATCH = 8;
const MOST_BATCHES = 3;
const GIVE_UP_MS = 6500;
/** How much of the length asked the summaries must have, from Wikipedia, before the backups are not asked for. */
const ENOUGH = 0.8;
/** The fewest words of a plot section, or of a description, worth showing. */
const SHORTEST_PLOT = 40;
const SHORTEST_DESCRIPTION = 15;
/** Wikimedia, Open Library and Google want to know who is asking. The village gives its role, and no more. */
const HEADERS = { 'user-agent': 'VillageLibrary/1.0 (a reading summary service)' };

interface Part {
  title: string;
  author: string;
  text: string;
  source: Source;
  link: string;
  credit: string;
}

const failed = (status: number): Response => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;

async function getJson(url: string): Promise<unknown> {
  const answer = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(FETCH_MS) });
  if (!answer.ok) throw new Error(`${answer.status}`);
  return answer.json();
}

// --- Wikipedia ---

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (text: string): string =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = decimal ? Number(decimal) : parseInt(hex!, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** The text of a piece of wikitext as a reader sees it: no notes, templates, pictures, tables, links or markup. */
function plainWikitext(wikitext: string): string[] {
  let text = wikitext
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<(gallery|math|timeline)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/\{\|[\s\S]*?\|\}/g, '');
  // Innermost first, so that a template or a link inside another goes before it.
  for (let pass = 0; pass < 20 && /\{\{[^{}]*\}\}/.test(text); pass++) text = text.replace(/\{\{[^{}]*\}\}/g, '');
  for (let pass = 0; pass < 10 && /\[\[[^[\]]*\]\]/.test(text); pass++) {
    text = text.replace(/\[\[([^[\]]*)\]\]/g, (_, link: string) => (/^(file|image|category|immagine|categoria|file):/i.test(link) ? '' : link.slice(link.lastIndexOf('|') + 1)));
  }
  text = text
    .replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1')
    .replace(/\[https?:\/\/[^\]\s]*\]/g, '')
    .replace(/'{2,}/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  const paragraphs: string[] = [];
  let current: string[] = [];
  const flush = () => {
    const paragraph = decode(current.join(' ')).replace(/\s+/g, ' ').trim();
    if (/\p{L}/u.test(paragraph) && words(paragraph) >= 3) paragraphs.push(paragraph);
    current = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    // A blank line ends a paragraph; a heading, a table row or a stray bracket is not text.
    if (!line) flush();
    else if (/^[={|!}]/.test(line)) flush();
    else current.push(line.replace(/^[*:#;]+\s*/, ''));
  }
  flush();
  return paragraphs;
}

/** The paragraphs of the plot section of an article's wikitext, and its heading, or null when it has none. */
function plotOf(wikitext: string, language: Language): { paragraphs: string[]; heading: string } | null {
  const headings = [...wikitext.matchAll(/^(={2,6})[ \t]*(.+?)[ \t]*\1[ \t]*$/gm)].map((match) => ({ level: match[1]!.length, name: match[2]!, start: match.index!, end: match.index! + match[0].length }));
  const at = headings.findIndex(({ level, name }) => level === 2 && PLOT_HEADINGS[language].test(name.replace(/'+/g, '').trim()));
  if (at < 0) return null;
  const after = headings.slice(at + 1).find(({ level }) => level <= 2);
  const paragraphs = plainWikitext(wikitext.slice(headings[at]!.end, after?.start ?? wikitext.length));
  return words(paragraphs.join(' ')) >= SHORTEST_PLOT ? { paragraphs, heading: headings[at]!.name } : null;
}

const articleUrl = (language: Language, article: string, section?: string) =>
  `https://${language}.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, '_'))}${section ? `#${encodeURIComponent(section.replace(/ /g, '_'))}` : ''}`;

/** The plot of each book that has one, from Wikipedia in one request, by the title of the book. */
async function wikipediaPlots(language: Language, books: Book[]): Promise<Map<string, Part>> {
  const found = new Map<string, Part>();
  const query = new URLSearchParams({
    action: 'query',
    prop: 'revisions',
    rvprop: 'content',
    rvslots: 'main',
    redirects: '1',
    format: 'json',
    formatversion: '2',
    titles: books.map(({ article }) => article).join('|'),
  });
  const answer = (await getJson(`https://${language}.wikipedia.org/w/api.php?${query}`)) as {
    query?: { pages?: { title?: string; revisions?: { slots?: { main?: { content?: string } } }[] }[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] };
  };
  const pages = answer.query?.pages ?? [];
  const renamed = new Map([...(answer.query?.normalized ?? []), ...(answer.query?.redirects ?? [])].map(({ from, to }) => [from, to]));
  for (const book of books) {
    let name = book.article;
    for (let hops = 0; hops < 3 && renamed.has(name); hops++) name = renamed.get(name)!;
    const content = pages.find((page) => page.title === name)?.revisions?.[0]?.slots?.main?.content;
    const plot = content ? plotOf(content, language) : null;
    if (plot) found.set(book.title, { title: book.title, author: book.author, text: plot.paragraphs.join('\n\n'), source: 'wikipedia', link: articleUrl(language, name, plot.heading), credit: CREDITS.wikipedia[language] });
  }
  return found;
}

// --- Backups ---

/** A description as plain text: no markup, no links, nothing after the rule that Open Library puts before its notes. */
function plainDescription(raw: string): string {
  const body = raw.split(/\r?\n-{3,}/)[0]!;
  return decode(body.replace(/<br\s*\/?>/gi, '\n\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\(\[[^\]]*\]\[\d+\]\)/g, '').replace(/\*{1,2}/g, ''))
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

const asPart = (book: Book, source: Source, language: Language, description: unknown, link: string): Part | null => {
  const text = typeof description === 'string' ? plainDescription(description) : '';
  return words(text) >= SHORTEST_DESCRIPTION ? { title: book.title, author: book.author, text, source, link, credit: CREDITS[source][language] } : null;
};

/** Open Library's description of the book. Its descriptions are in English, so it is asked for English books only. */
async function fromOpenLibrary(language: Language, book: Book): Promise<Part | null> {
  if (language !== 'en') return null;
  const search = new URLSearchParams({ title: book.title, author: book.author, limit: '1', fields: 'key' });
  const { docs } = (await getJson(`https://openlibrary.org/search.json?${search}`)) as { docs?: { key?: string }[] };
  const key = docs?.[0]?.key;
  if (!key || !/^\/works\/OL\w+$/.test(key)) return null;
  const { description } = (await getJson(`https://openlibrary.org${key}.json`)) as { description?: string | { value?: string } };
  return asPart(book, 'openlibrary', language, typeof description === 'object' ? description?.value : description, `https://openlibrary.org${key}`);
}

async function fromGoogleBooks(language: Language, book: Book): Promise<Part | null> {
  const search = new URLSearchParams({ q: `intitle:${book.title} inauthor:${book.author}`, maxResults: '1', langRestrict: language, printType: 'books' });
  const { items } = (await getJson(`https://www.googleapis.com/books/v1/volumes?${search}`)) as { items?: { id?: string; volumeInfo?: { description?: string } }[] };
  const [item] = items ?? [];
  return item?.id && /^[\w-]+$/.test(item.id) ? asPart(book, 'googlebooks', language, item.volumeInfo?.description, `https://books.google.com/books?id=${item.id}`) : null;
}

/** The shorter description of a book with no plot to show: Open Library's, and when it has none Google Books'. */
async function backupFor(language: Language, book: Book): Promise<Part | null> {
  for (const ask of [fromOpenLibrary, fromGoogleBooks]) {
    try {
      const part = await ask(language, book);
      if (part) return part;
    } catch {
      // That source did not answer, so the next one is asked.
    }
  }
  return null;
}

// --- The summaries ---

function shuffled<T>(items: T[]): T[] {
  const mixed = [...items];
  for (let at = mixed.length - 1; at > 0; at--) {
    const other = Math.floor(Math.random() * (at + 1));
    [mixed[at], mixed[other]] = [mixed[other]!, mixed[at]!];
  }
  return mixed;
}

/** Summaries in `language`, to read for `minutes` (5, 10 or 30), of books other than the ones named by `not`. Without any to give, the answer says it is unavailable. */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const language = query.get('language') as Language | null;
  const target = Object.hasOwn(WORDS, query.get('minutes') ?? '') ? WORDS[query.get('minutes')!] : undefined;
  if ((language !== 'it' && language !== 'en') || !target) return failed(400);
  const answer = (body: unknown): Response => Response.json(body, { headers: { 'cache-control': 'no-store' } });
  // Not the books the player has just read, as long as there are enough others.
  const read = new Set(query.getAll('not'));
  const fresh = BOOKS[language].filter(({ title }) => !read.has(title));
  const candidates = shuffled(fresh.length >= 3 ? fresh : BOOKS[language]);

  const parts: Part[] = [];
  let total = 0;
  /** Adds a summary unless it would take the total further from the length asked than it is now. */
  const add = (part: Part | undefined | null): void => {
    if (!part || total >= target) return;
    const length = words(part.text);
    if (parts.length && total + length > target && target - total < total + length - target) return;
    parts.push(part);
    total += length;
  };

  const started = Date.now();
  for (let batch = 0; batch < MOST_BATCHES && total < target * ENOUGH && Date.now() - started < GIVE_UP_MS; batch++) {
    const books = candidates.slice(batch * BATCH, (batch + 1) * BATCH);
    if (!books.length) break;
    let plots = new Map<string, Part>();
    try {
      plots = await wikipediaPlots(language, books);
    } catch {
      // Wikipedia did not answer, so these books are given by the backups.
    }
    for (const book of books) add(plots.get(book.title));
    if (total >= target * ENOUGH) break;
    // What Wikipedia gave is not enough: the books with no plot there are described by the backups, shorter as they are.
    const missing = books.filter(({ title }) => !plots.has(title));
    for (const part of await Promise.all(missing.map((book) => backupFor(language, book)))) add(part);
  }
  if (!parts.length) return answer({ unavailable: true });
  return answer({ kind: 'summary', language, parts });
}
