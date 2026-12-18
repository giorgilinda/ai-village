// The films showing in a country, from TMDB. A server function, so that TMDB's key stays out of the site (ADR 0005).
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
}

const failed = (status: number): Response => new Response(null, { status, headers: { 'cache-control': 'no-store' } });

const popularity = (entry: Entry): number => (typeof entry.popularity === 'number' ? entry.popularity : 0);

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const country = query.get('country') ?? '';
  const language = LANGUAGES[query.get('language') ?? ''];
  if (!/^[A-Z]{2}$/.test(country) || !language) return failed(400);
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) return failed(502);
  try {
    const answer = await fetch(`https://api.themoviedb.org/3/movie/now_playing?region=${country}&language=${language}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(PATIENCE_MS),
    });
    if (!answer.ok) return failed(502);
    const { results } = (await answer.json()) as { results: Entry[] };
    const films = results
      .filter((entry) => typeof entry.title === 'string')
      .sort((a, b) => popularity(b) - popularity(a))
      .map(({ title, poster_path: path }) => ({
        title,
        poster: typeof path === 'string' && /^\/[\w-]+\.(jpg|png)$/.test(path) ? `https://image.tmdb.org/t/p/w185${path}` : null,
      }));
    return Response.json({ films }, { headers: { 'cache-control': `public, s-maxage=${CACHE_SECONDS}` } });
  } catch {
    return failed(502);
  }
}
