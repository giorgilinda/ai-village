// Headlines of the last week about a city, from Google News' public feed, which a browser cannot read itself. A server
// function that only relays it. Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing.
// It holds no key (ADR 0005). Google allows the feed for personal, non-commercial use only; the owner has chosen it knowing that.

/** Google News' editions of the languages the village speaks, and the gentle topics asked for in each. */
const EDITIONS: Record<string, { hl: string; gl: string; ceid: string; topics: string }> = {
  it: { hl: 'it', gl: 'IT', ceid: 'IT:it', topics: 'mostra OR museo OR festa OR concerto OR teatro OR biblioteca OR scuola OR parco' },
  en: { hl: 'en-GB', gl: 'GB', ceid: 'GB:en', topics: 'exhibition OR museum OR festival OR concert OR theatre OR library OR school OR park' },
};
/**
 * Children may be reading, so a headline with one of these is left out: violence, death, sex, crime, drugs and
 * accidents. Each is the start of a word, or the whole word where it ends in \b, without accents, in Italian and then
 * in English. Both are looked for in either edition. A list of words cannot catch everything.
 */
const NOT_FOR_CHILDREN = new RegExp(
  `\\b(?:${[
    // Violence and death.
    'uccis', 'uccid', 'ammazz', 'omicid', 'femminicid', 'assassin', 'delitt', 'strage', 'massacr', 'mort[aeio]\\b', 'muor', 'decess', 'cadaver', 'funeral', 'impicca', 'decapit', 'tortur',
    'perso la vita', 'perde la vita', 'sparat', 'sparo\\b', 'spari\\b', 'accoltell', 'coltell', 'aggred', 'aggress', 'violen', 'rissa\\b', 'risse\\b', 'pugn[oi]\\b', 'calci\\b', 'botte\\b', 'picchia',
    'minacc', 'bomba\\b', 'bombe\\b', 'bombard', 'esplos', 'esplod', 'attentat', 'terror', 'guerr', 'missil', 'arm[ai]\\b', 'armat[aio]\\b', 'pistol', 'fucil[ei]\\b', 'ferit', 'sangue\\b', 'sanguinos', 'suicid',
    'kill(?:s|ed|ing|er|ers)?\\b', 'murder', 'dead\\b', 'death', 'die[ds]?\\b', 'dying', 'body found', 'hanged', 'shot\\b', 'shoot', 'stab(?:s|bed|bing)?\\b', 'knife', 'attack', 'assault', 'beaten',
    'fight(?:s|ing)?\\b', 'bombs?\\b', 'bombing', 'explosi', 'explode', 'war\\b', 'wars\\b', 'weapon', 'guns?\\b', 'gunm[ae]n', 'gunfire', 'blood', 'injur',
    // Sex.
    'stupr', 'abus', 'molest', 'pedofil', 'paedophil', 'pedophil', 'rape', 'groom(?:ed|ing)\\b', 'sess[ou]\\b', 'sessual', 'sex\\b', 'sexual', 'sexy', 'porn', 'erotic', 'nud[aeio]\\b', 'nude', 'naked', 'topless',
    'prostitu', 'escort', 'festini', 'spogliarell', 'strip(?:tease)?\\b', 'orgi[ae]\\b',
    // Crime, drugs and bullying.
    'rapin', 'rapit', 'sequestr', 'furt[oi]\\b', 'ladr[oi]', 'scipp', 'vandal', 'baby gang', 'bull(?:o|i|ismo)\\b', 'bully', 'drog', 'spaccio', 'cocain', 'cannabis', 'marijuana', 'overdose', 'drug', 'arrest', 'carcer',
    'truff', 'mafi', 'camorr', 'robb(?:ed|er|ers|ery|eries|ing)\\b', 'theft', 'thie(?:f|ves)\\b', 'kidnap', 'jail', 'prison', 'fraud', 'scam(?:s|med|mer|mers)?\\b',
    // Accidents and disasters.
    'incident', 'vittim', 'traged', 'tragic', 'travolt', 'investit', 'schianto', 'scontro frontale', 'annega', 'incendi', 'crash', 'fatal', 'victim', 'drown', 'blaze',
  ].join('|')})`,
);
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

const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether a headline is fit for children. The city's own name is not held against it, as Killarney has "kill". */
const forChildren = ({ title }: Headline, city: string): boolean => !NOT_FOR_CHILDREN.test(plain(title).replaceAll(plain(city), ' '));

/** The few headlines Google ranks first that children may read, each told once, the newest first. */
function headlinesFrom(feed: string, city: string): Headline[] {
  const ranked = feed
    .split('<item>')
    .slice(1)
    .flatMap((item) => headlineFrom(item) ?? [])
    .filter((headline) => forChildren(headline, city));
  return [...new Map(ranked.map((headline) => [headline.title, headline])).values()].slice(0, HEADLINES).sort((a, b) => b.published.localeCompare(a.published));
}

export async function GET(request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams;
  const city = (asked.get('city') ?? '').replaceAll('"', '').trim();
  const edition = EDITIONS[asked.get('language') ?? ''];
  if (!city || city.length > MAX_CITY_LENGTH || !edition) return failed(400);
  const { topics, ...editionParams } = edition;
  const query = new URLSearchParams({ q: `"${city}" (${topics}) when:7d`, ...editionParams });
  try {
    const answer = await fetch(`https://news.google.com/rss/search?${query}`, { signal: AbortSignal.timeout(PATIENCE_MS) });
    if (!answer.ok) return failed(502);
    const feed = await answer.text();
    // Something else, such as a page asking for consent, is a passing trouble, not to be kept.
    if (!feed.includes('<rss')) return failed(502);
    const headlines = headlinesFrom(feed, city);
    return Response.json(headlines.length ? { headlines } : { unavailable: true }, { headers: { 'cache-control': `public, s-maxage=${CACHE_SECONDS}` } });
  } catch {
    return failed(502);
  }
}
