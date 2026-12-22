// Headlines of the last week about a city, from Google News' public feed, which a browser cannot read itself. A server
// function that only relays it. Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing.
// It holds no key (ADR 0005). Google allows the feed for personal, non-commercial use only; the owner has chosen it knowing that.

/** Google News' editions of the languages the village speaks. */
const EDITIONS: Record<string, { hl: string; gl: string; ceid: string }> = {
  it: { hl: 'it', gl: 'IT', ceid: 'IT:it' },
  en: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en' },
};
/** As the settings allow. */
const MAX_CITY_LENGTH = 60;
const HEADLINES = 6;
const CACHE_SECONDS = 1800;
const PATIENCE_MS = 7000;

interface Headline {
  title: string;
  source: string;
  link: string;
  published: string;
}

const failed = (status: number): Response => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name] ?? whole;
    const code = name[1]?.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** The text of the first element of that name, or '' when there is none. */
const textOf = (xml: string, name: string): string => decode(new RegExp(`<${name}(?:\\s[^>]*)?>([^<]*)</${name}>`).exec(xml)?.[1] ?? '').trim();

/** The headline in an entry of the feed, or null when something of it is missing. */
function headlineFrom(item: string): Headline | null {
  const source = textOf(item, 'source');
  // Google ends each title with the outlet's name, which is told apart here.
  const whole = textOf(item, 'title');
  const ending = ` - ${source}`;
  const title = whole.endsWith(ending) ? whole.slice(0, -ending.length) : whole;
  const link = textOf(item, 'link');
  const published = new Date(textOf(item, 'pubDate'));
  if (!title || !source || !link.startsWith('https://') || Number.isNaN(published.getTime())) return null;
  return { title, source, link, published: published.toISOString() };
}

/** The few headlines Google ranks first, each told once, the newest first. */
function headlinesFrom(feed: string): Headline[] {
  const ranked = feed
    .split('<item>')
    .slice(1)
    .flatMap((item) => headlineFrom(item) ?? []);
  return [...new Map(ranked.map((headline) => [headline.title, headline])).values()].slice(0, HEADLINES).sort((a, b) => b.published.localeCompare(a.published));
}

export async function GET(request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams;
  const city = (asked.get('city') ?? '').replaceAll('"', '').trim();
  const edition = EDITIONS[asked.get('language') ?? ''];
  if (!city || city.length > MAX_CITY_LENGTH || !edition) return failed(400);
  const query = new URLSearchParams({ q: `"${city}" when:7d`, ...edition });
  try {
    const answer = await fetch(`https://news.google.com/rss/search?${query}`, { signal: AbortSignal.timeout(PATIENCE_MS) });
    if (!answer.ok) return failed(502);
    const feed = await answer.text();
    // Something else, such as a page asking for consent, is a passing trouble, not to be kept.
    if (!feed.includes('<rss')) return failed(502);
    const headlines = headlinesFrom(feed);
    return Response.json(headlines.length ? { headlines } : { unavailable: true }, { headers: { 'cache-control': `public, s-maxage=${CACHE_SECONDS}` } });
  } catch {
    return failed(502);
  }
}
