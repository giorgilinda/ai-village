// The films showing in a country, and the details and trailer of one, from TMDB. A server function, so that TMDB's key stays out of the site (ADR 0005).
// Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing.

declare const process: { env: Record<string, string | undefined> };

/** TMDB's names of the languages the village speaks. */
const LANGUAGES: Record<string, string> = { it: 'it-IT', en: 'en-US' };
/** How long an answer is reused; TMDB allows up to six months. */
const CACHE_SECONDS = 3600;
const PATIENCE_MS = 7000;

interface Entry {
  title?: unknown;
  popularity?: unknown;
  poster_path?: unknown;
  id?: unknown;
  overview?: unknown;
  release_date?: unknown;
  vote_average?: unknown;
  vote_count?: unknown;
  original_language?: unknown;
}

interface Video {
  key?: unknown;
  site?: unknown;
  type?: unknown;
  iso_639_1?: unknown;
  official?: unknown;
}

const failed = (status: number): Response => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

const popularity = (entry: Entry): number => (typeof entry.popularity === 'number' ? entry.popularity : 0);

/** The age ratings, by country, of films a young child may see. A country or rating not here is not taken to be one. */
const CHILDREN_RATINGS: Record<string, readonly string[]> = {
  AT: ['0', '6'],
  AU: ['G'],
  BE: ['AL', 'TOUS', '6'],
  BR: ['L'],
  CA: ['G'],
  CH: ['0', '6'],
  DE: ['0', '6'],
  DK: ['A', '7'],
  ES: ['A', 'Ai', 'APTA', 'TP', '7', '7i'],
  FI: ['S', 'K-7'],
  FR: ['U', 'TP'],
  GB: ['U'],
  IE: ['G'],
  IN: ['U'],
  IT: ['T', '6', '6+'],
  JP: ['G'],
  KR: ['ALL'],
  MX: ['AA', 'A'],
  NL: ['AL', '6'],
  NO: ['A', '6'],
  NZ: ['G'],
  PT: ['Públicos', 'M/3', 'M/4', 'M/6'],
  SE: ['Btl', '7'],
  US: ['G'],
};
/** TMDB's number for its family genre. */
const FAMILY = 10751;

/** TMDB's own language codes: its Cantonese, and its "no language". */
const OWN_CODES: Record<string, string | null> = { cn: 'yue', xx: null };

const originalLanguage = (code: unknown): string | null => {
  if (typeof code !== 'string' || !/^[a-z]{2}$/.test(code)) return null;
  return code in OWN_CODES ? OWN_CODES[code]! : code;
};

const genresOf = ({ genres }: Movie): string[] => (genres ?? []).flatMap(({ name }) => (typeof name === 'string' ? [name] : []));

/** What the list is filtered by that only the film's own page has; `movie` is null when that could not be had. */
function filterFields(movie: Movie | null, country: string) {
  if (!movie) return { genres: [], rating: null, forChildren: false };
  const rating = ratingIn(country, movie);
  // The rating decides when there is one; without one, only a family film is taken to suit children.
  const forChildren = rating
    ? (CHILDREN_RATINGS[country]?.some((code) => code.toUpperCase() === rating.toUpperCase()) ?? false)
    : (movie.genres ?? []).some(({ id }) => id === FAMILY);
  return { genres: genresOf(movie), rating, forChildren };
}

const listable = (results: Entry[]) =>
  results
    .filter((entry) => typeof entry.id === 'number' && typeof entry.title === 'string')
    .sort((a, b) => popularity(b) - popularity(a))
    .map((entry) => {
      const { id, title, poster_path: path, overview, release_date: released, vote_average: average, vote_count: votes, original_language: original } = entry;
      return {
        id,
        title,
        poster: typeof path === 'string' && /^\/[\w-]+\.(jpg|png)$/.test(path) ? `https://image.tmdb.org/t/p/w185${path}` : null,
        overview: typeof overview === 'string' ? overview : '',
        released: typeof released === 'string' && released ? released : null,
        // A film nobody has voted on has no score, rather than a score of nothing.
        score: typeof average === 'number' && typeof votes === 'number' && votes > 0 ? Math.round(average * 10) / 10 : null,
        language: originalLanguage(original),
      };
    });

interface Movie {
  genres?: { id?: unknown; name?: unknown }[];
  runtime?: unknown;
  release_dates?: { results?: { iso_3166_1?: unknown; release_dates?: { certification?: unknown; type?: unknown }[] }[] };
  videos?: { results?: Video[] };
}

/** TMDB's number for a release in cinemas. */
const THEATRICAL = 3;

/** The age rating in a country: that of the release in cinemas if it has one, or of any other. */
function ratingIn(country: string, { release_dates: releases }: Movie): string | null {
  const here = releases?.results?.find((entry) => entry.iso_3166_1 === country)?.release_dates ?? [];
  const rated = here.filter(({ certification }) => typeof certification === 'string' && certification !== '' && certification !== 'NR');
  return ((rated.find(({ type }) => type === THEATRICAL) ?? rated[0])?.certification as string | undefined) ?? null;
}

/** The YouTube video to project: a trailer before a teaser, in the chosen language first, then an official one. */
function trailerOf(videos: Video[], language: string): string | null {
  const rank = ({ type, iso_639_1: spoken, official }: Video): number =>
    (type === 'Trailer' ? 4 : 0) + (spoken === language ? 2 : 0) + (official === true ? 1 : 0);
  const [best] = videos
    .filter(({ site, type, key }) => site === 'YouTube' && (type === 'Trailer' || type === 'Teaser') && typeof key === 'string' && /^[\w-]+$/.test(key))
    .sort((a, b) => rank(b) - rank(a));
  return (best?.key as string | undefined) ?? null;
}

const detailsOf = (movie: Movie, country: string, language: string) => ({
  genres: genresOf(movie),
  // TMDB says 0 for a running time it does not know.
  minutes: typeof movie.runtime === 'number' && movie.runtime > 0 ? movie.runtime : null,
  rating: ratingIn(country, movie),
  video: trailerOf(movie.videos?.results ?? [], language),
});

/** With `film`, that film's details and trailer; otherwise the films showing. Both are those of `country`. */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const film = query.get('film');
  const country = query.get('country') ?? '';
  const spoken = query.get('language') ?? '';
  const language = LANGUAGES[spoken];
  if (!/^[A-Z]{2}$/.test(country) || !language || (film !== null && !/^\d{1,9}$/.test(film))) return failed(400);
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) return failed(502);
  // One deadline for all that is asked, so that the village is answered before it gives up.
  const signal = AbortSignal.timeout(PATIENCE_MS);
  const ask = async (path: string): Promise<unknown> => {
    const answer = await fetch(`https://api.themoviedb.org/3/movie/${path}`, { headers: { authorization: `Bearer ${token}` }, signal });
    if (!answer.ok) throw new Error(`${answer.status}`);
    return answer.json();
  };
  const reused = (body: unknown, whole: boolean): Response =>
    Response.json(body, { headers: { 'cache-control': whole ? `public, s-maxage=${CACHE_SECONDS}` : 'no-store' } });
  try {
    if (film !== null) {
      const videos = [...new Set([spoken, 'en', 'null'])].join(',');
      const movie = (await ask(`${film}?language=${language}&append_to_response=release_dates,videos&include_video_language=${videos}`)) as Movie;
      return reused(detailsOf(movie, country, spoken), true);
    }
    const { results } = (await ask(`now_playing?region=${country}&language=${language}`)) as { results: Entry[] };
    let whole = true;
    const films = await Promise.all(
      listable(results).map(async (listed) => {
        // A film whose own page cannot be had is still listed.
        const movie = (await ask(`${listed.id}?language=${language}&append_to_response=release_dates`).catch(() => {
          whole = false;
          return null;
        })) as Movie | null;
        return { ...listed, ...filterFields(movie, country) };
      }),
    );
    return reused({ films }, whole);
  } catch {
    return failed(502);
  }
}
