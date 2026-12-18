// The films showing in a country, and the details and trailer of one, from TMDB. A server function, so that TMDB's key stays out of the site (ADR 0005).
// Vercel runs it, and vite.config.ts stands in for it in development. It imports nothing.

declare const process: { env: Record<string, string | undefined> };

/** TMDB's names of the languages the village speaks. */
const LANGUAGES: Record<string, string> = { it: 'it-IT', en: 'en-US' };
/** How long an answer is reused; TMDB allows up to six months. */
const CACHE_SECONDS = 3600;
const PATIENCE_MS = 8000;

interface Entry {
  title?: unknown;
  popularity?: unknown;
  poster_path?: unknown;
  id?: unknown;
  overview?: unknown;
  release_date?: unknown;
  vote_average?: unknown;
  vote_count?: unknown;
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

const nowShowing = (results: Entry[]) => ({
  films: results
    .filter((entry) => typeof entry.id === 'number' && typeof entry.title === 'string')
    .sort((a, b) => popularity(b) - popularity(a))
    .map((entry) => {
      const { id, title, poster_path: path, overview, release_date: released, vote_average: average, vote_count: votes } = entry;
      return {
        id,
        title,
        poster: typeof path === 'string' && /^\/[\w-]+\.(jpg|png)$/.test(path) ? `https://image.tmdb.org/t/p/w185${path}` : null,
        overview: typeof overview === 'string' ? overview : '',
        released: typeof released === 'string' && released ? released : null,
        // A film nobody has voted on has no score, rather than a score of nothing.
        score: typeof average === 'number' && typeof votes === 'number' && votes > 0 ? Math.round(average * 10) / 10 : null,
      };
    }),
});

interface Movie {
  genres?: { name?: unknown }[];
  runtime?: unknown;
  release_dates?: { results?: { iso_3166_1?: unknown; release_dates?: { certification?: unknown; type?: unknown }[] }[] };
  videos?: { results?: Video[] };
}

/** TMDB's number for a release in cinemas. */
const THEATRICAL = 3;

/** The age rating in a country: that of the release in cinemas if it has one, or of any other. */
function ratingIn(country: string, { release_dates: releases }: Movie): string | null {
  const here = releases?.results?.find((entry) => entry.iso_3166_1 === country)?.release_dates ?? [];
  const rated = here.filter(({ certification }) => typeof certification === 'string' && certification !== '');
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
  genres: (movie.genres ?? []).flatMap(({ name }) => (typeof name === 'string' ? [name] : [])),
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
  const asked =
    film === null
      ? `now_playing?region=${country}&language=${language}`
      : `${film}?language=${language}&append_to_response=release_dates,videos&include_video_language=${[...new Set([spoken, 'en', 'null'])].join(',')}`;
  try {
    const answer = await fetch(`https://api.themoviedb.org/3/movie/${asked}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    if (!answer.ok) return failed(502);
    const found = (await answer.json()) as Movie & { results: Entry[] };
    const body = film === null ? nowShowing(found.results) : detailsOf(found, country, spoken);
    return Response.json(body, { headers: { 'cache-control': `public, s-maxage=${CACHE_SECONDS}` } });
  } catch {
    return failed(502);
  }
}
