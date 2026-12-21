// Books found by author or by subject, with covers, and whether each can be read in the library, previewed, or neither. A server function, as the others.
// Open Library first, Google Books as the backup and for the preview. Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing.
// Google Books' key (GOOGLE_BOOKS_KEY) is held here (ADR 0005); without it only Open Library is asked, and the rest works the same.

type Language = 'it' | 'en';
type By = 'author' | 'subject';
type Availability = 'read' | 'preview' | 'none';

/** The books the library can give a passage of, as api/books.ts lists them (src/search-api.test.ts checks that they are the same). */
const READABLE: { title: string; surname: string; language: Language }[] = [
  { title: 'Le avventure di Pinocchio', surname: 'collodi', language: 'it' },
  { title: 'I Malavoglia', surname: 'verga', language: 'it' },
  { title: 'Il fu Mattia Pascal', surname: 'pirandello', language: 'it' },
  { title: 'Alice’s Adventures in Wonderland', surname: 'carroll', language: 'en' },
  { title: 'The Wonderful Wizard of Oz', surname: 'baum', language: 'en' },
];

/** Other titles the same books are known by, as Open Library may list them, with the title the library has. */
const ALSO_KNOWN_AS: Record<string, string> = {
  'adventures of pinocchio': 'Le avventure di Pinocchio',
  pinocchio: 'Le avventure di Pinocchio',
  'alice in wonderland': 'Alice’s Adventures in Wonderland',
  'wizard of oz': 'The Wonderful Wizard of Oz',
};

interface Found {
  title: string;
  author: string;
  year?: number;
  /** The address of the cover, when there is one. */
  cover?: string;
  description?: string;
  /** A few of its subjects, to narrow a list by. */
  subjects?: string[];
  availability: Availability;
  /** For a book the library can give a passage of: the language of that passage and its title there. */
  read?: { language: Language; title: string };
  /** Google Books' id of the book, when it can be previewed in its embedded viewer. */
  preview?: string;
  /** Open Library's id of the work, from which its description can be asked for. */
  work?: string;
  link: string;
}

const FETCH_MS = 5000;
const MOST = 20;
const HEADERS = { 'user-agent': 'VillageLibrary/1.0 (a book search service)' };
const failed = (status: number): Response => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

async function getJson(url: string): Promise<unknown> {
  const answer = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(FETCH_MS) });
  if (!answer.ok) throw new Error(`${answer.status}`);
  return answer.json();
}

/** Up to a few short subjects, as plain texts. */
const someSubjects = (values: unknown): string[] | undefined => {
  const subjects = Array.isArray(values) ? values.flatMap((value) => (typeof value === 'string' && value.trim() && value.length <= 40 ? [value.trim()] : [])) : [];
  return subjects.length ? [...new Set(subjects)].slice(0, 6) : undefined;
};

/** A title as it is compared: no case, accents, punctuation or leading article. */
const plain = (title: string): string =>
  title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(the|a|an|il|lo|la|le|l|i|gli|un|una) /, '');

const readableAs = (title: string, author: string): Found['read'] => {
  const known = ALSO_KNOWN_AS[plain(title)];
  // The author too, when it is known: another book may be called the same.
  const book = READABLE.find((each) => plain(each.title) === plain(known ?? title) && (!author || plain(author).includes(each.surname)));
  return book && { language: book.language, title: book.title };
};

const asText = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

// --- Open Library ---

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  subject?: string[];
}

async function fromOpenLibrary(by: By, q: string, language: Language): Promise<Found[]> {
  const search = new URLSearchParams({ [by]: q, limit: String(MOST), fields: 'key,title,author_name,cover_i,first_publish_year,subject', lang: language });
  const { docs } = (await getJson(`https://openlibrary.org/search.json?${search}`)) as { docs?: OpenLibraryDoc[] };
  if (!Array.isArray(docs)) throw new Error('no docs');
  return docs.flatMap((doc) => {
    const title = asText(doc.title);
    const work = /^\/works\/(OL\d+W)$/.exec(doc.key ?? '')?.[1];
    if (!title) return [];
    return [
      {
        title,
        author: asText(doc.author_name?.[0]) ?? '',
        ...(typeof doc.first_publish_year === 'number' ? { year: doc.first_publish_year } : {}),
        ...(typeof doc.cover_i === 'number' && doc.cover_i > 0 ? { cover: `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` } : {}),
        ...(someSubjects(doc.subject) ? { subjects: someSubjects(doc.subject) } : {}),
        availability: 'none' as const,
        ...(work ? { work } : {}),
        link: work ? `https://openlibrary.org/works/${work}` : 'https://openlibrary.org/',
      },
    ];
  });
}

// --- Google Books ---

interface GoogleItem {
  id?: string;
  volumeInfo?: { title?: string; authors?: string[]; description?: string; publishedDate?: string; categories?: string[]; imageLinks?: { thumbnail?: string; smallThumbnail?: string } };
  accessInfo?: { embeddable?: boolean; viewability?: string };
}


async function fromGoogleBooks(by: By, q: string, language: Language, key: string): Promise<Found[]> {
  const term = by === 'author' ? 'inauthor' : 'subject';
  const search = new URLSearchParams({ q: `${term}:"${q.replace(/"/g, '')}"`, maxResults: String(MOST), printType: 'books', langRestrict: language, key });
  const { items } = (await getJson(`https://www.googleapis.com/books/v1/volumes?${search}`)) as { items?: GoogleItem[] };
  return (items ?? []).flatMap((item) => {
    const title = asText(item.volumeInfo?.title);
    const id = item.id;
    if (!title || !id || !/^[\w-]+$/.test(id)) return [];
    const thumbnail = asText(item.volumeInfo?.imageLinks?.thumbnail ?? item.volumeInfo?.imageLinks?.smallThumbnail)?.replace(/^http:/, 'https:');
    const year = Number.parseInt(item.volumeInfo?.publishedDate ?? '', 10);
    const description = asText(item.volumeInfo?.description);
    const { embeddable, viewability } = item.accessInfo ?? {};
    const previewable = embeddable === true && (viewability === 'PARTIAL' || viewability === 'ALL_PAGES');
    return [
      {
        title,
        author: asText(item.volumeInfo?.authors?.[0]) ?? '',
        ...(Number.isFinite(year) ? { year } : {}),
        ...(thumbnail?.startsWith('https://') ? { cover: thumbnail } : {}),
        ...(description ? { description } : {}),
        ...(someSubjects(item.volumeInfo?.categories) ? { subjects: someSubjects(item.volumeInfo?.categories) } : {}),
        availability: 'none' as const,
        ...(previewable ? { preview: id } : {}),
        link: `https://books.google.com/books?id=${id}`,
      },
    ];
  });
}

// --- The results ---

/** The same book: its title, and its author when both are known, so that two books of one title are not mixed. */
const same = (a: Found, b: Found): boolean => plain(a.title) === plain(b.title) && (!a.author || !b.author || plain(a.author) === plain(b.author));

/** The books with what is known of each: the library's own readable ones first marked as such, then those with a preview. */
function merged(main: Found[], google: Found[]): Found[] {
  const seen = new Set<string>();
  const books: Found[] = [];
  for (const book of main) {
    const key = `${plain(book.title)}|${plain(book.author)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const other = google.find((candidate) => same(candidate, book));
    books.push({
      ...book,
      ...(book.cover ? {} : other?.cover ? { cover: other.cover } : {}),
      ...(other?.description ? { description: other.description } : {}),
      ...(book.subjects ? {} : other?.subjects ? { subjects: other.subjects } : {}),
      ...(other?.preview ? { preview: other.preview } : {}),
    });
  }
  return books.map((book) => {
    const read = readableAs(book.title, book.author);
    return { ...book, ...(read ? { read } : {}), availability: read ? 'read' : book.preview ? 'preview' : 'none' } as Found;
  });
}

/** The description of an Open Library work as plain text. */
async function describe(work: string): Promise<string | undefined> {
  const { description } = (await getJson(`https://openlibrary.org/works/${work}.json`)) as { description?: string | { value?: string } };
  const raw = typeof description === 'object' ? description?.value : description;
  if (typeof raw !== 'string') return undefined;
  // Open Library puts a rule before its notes, and its descriptions may carry markdown links.
  return asText(raw.split(/\r?\n-{3,}/)[0]!.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*{1,2}/g, '').replace(/<[^>]+>/g, ''));
}

/**
 * Books by `author` or `subject` (`q`), most relevant first; or, with `work`, the description of that Open Library work.
 * An answer with no `results` says the books cannot be had; one with an empty list says there are none.
 */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const answer = (body: unknown): Response => Response.json(body, { headers: { 'cache-control': 'no-store' } });
  const work = query.get('work');
  if (work !== null) {
    if (!/^OL\d+W$/.test(work)) return failed(400);
    try {
      return answer({ description: (await describe(work)) ?? null });
    } catch {
      return failed(502);
    }
  }
  const by = query.get('by');
  const q = (query.get('q') ?? '').trim().slice(0, 100);
  const language = query.get('language');
  if ((by !== 'author' && by !== 'subject') || !q || (language !== 'it' && language !== 'en')) return failed(400);
  const key = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.GOOGLE_BOOKS_KEY;
  const [open, google] = await Promise.allSettled([fromOpenLibrary(by, q, language), key ? fromGoogleBooks(by, q, language, key) : Promise.resolve<Found[]>([])]);
  const googleBooks = google.status === 'fulfilled' ? google.value : [];
  // Google Books gives the list when Open Library cannot.
  if (open.status === 'rejected' && (google.status === 'rejected' || !key)) return answer({ unavailable: true });
  const results = merged(open.status === 'fulfilled' && open.value.length ? open.value : googleBooks, googleBooks);
  return answer({ results });
}
