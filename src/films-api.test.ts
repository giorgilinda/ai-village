import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../api/films';

const request = (query: string) => new Request(`http://village.test/api/films?${query}`);
const tmdb = (body: unknown, status = 200) => {
  const fetched = vi.fn(async (_url: string, _init?: RequestInit) => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

describe('the films function', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('asks TMDB with the key, and gives back titles and posters, the most popular first', async () => {
    vi.stubEnv('TMDB_READ_TOKEN', 'secret');
    const fetched = tmdb({
      results: [
        { id: 1, title: 'Less', popularity: 1, poster_path: null },
        { id: 2, title: 'More', popularity: 9, poster_path: '/abc_1.jpg', overview: 'A story.', release_date: '2026-12-01', vote_average: 7.26, vote_count: 30 },
        { id: 3, popularity: 5 },
        { title: 'No id', popularity: 5 },
      ],
    });
    const response = await GET(request('country=IT&language=it'));

    expect(await response.json()).toEqual({
      films: [
        { id: 2, title: 'More', poster: 'https://image.tmdb.org/t/p/w185/abc_1.jpg', overview: 'A story.', released: '2026-12-01', score: 7.3 },
        { id: 1, title: 'Less', poster: null, overview: '', released: null, score: null },
      ],
    });
    const [url, init] = fetched.mock.calls[0]!;
    expect(url).toBe('https://api.themoviedb.org/3/movie/now_playing?region=IT&language=it-IT');
    expect(new Headers(init!.headers).get('authorization')).toBe('Bearer secret');
    expect(response.headers.get('cache-control')).toContain('s-maxage=3600');
  });

  const video = (key: string, over: object = {}) => ({ key, site: 'YouTube', type: 'Trailer', iso_639_1: 'en', official: true, ...over });
  const movie = (videos: object[], over: object = {}) => ({ genres: [], runtime: 0, release_dates: { results: [] }, videos: { results: videos }, ...over });

  it('gives a film’s genres, running time and age rating in the country, with its trailer', async () => {
    vi.stubEnv('TMDB_READ_TOKEN', 'secret');
    const fetched = tmdb(
      movie([video('abc')], {
        genres: [{ name: 'Commedia' }, { name: 'Dramma' }, {}],
        runtime: 112,
        release_dates: {
          results: [
            { iso_3166_1: 'US', release_dates: [{ certification: 'R', type: 3 }] },
            { iso_3166_1: 'IT', release_dates: [{ certification: '', type: 3 }, { certification: 'T', type: 4 }, { certification: '14+', type: 3 }] },
          ],
        },
      }),
    );
    const response = await GET(request('film=42&country=IT&language=it'));

    expect(await response.json()).toEqual({ genres: ['Commedia', 'Dramma'], minutes: 112, rating: '14+', video: 'abc' });
    expect(fetched.mock.calls[0]![0]).toBe('https://api.themoviedb.org/3/movie/42?language=it-IT&append_to_response=release_dates,videos&include_video_language=it,en,null');
    expect(response.headers.get('cache-control')).toContain('s-maxage=3600');
  });

  it('gives what little there is of a film', async () => {
    vi.stubEnv('TMDB_READ_TOKEN', 'secret');
    tmdb(movie([]));
    expect(await (await GET(request('film=42&country=IT&language=it'))).json()).toEqual({ genres: [], minutes: null, rating: null, video: null });
  });

  it.each([
    ['the one in the chosen language first', [video('english'), video('italian', { iso_639_1: 'it' })], 'italian'],
    ['an official one before another', [video('copy', { official: false }), video('studio')], 'studio'],
    ['a teaser when there is no trailer', [video('clip', { type: 'Clip' }), video('teaser', { type: 'Teaser' })], 'teaser'],
    ['a trailer before a teaser', [video('teaser', { type: 'Teaser', iso_639_1: 'it' }), video('trailer')], 'trailer'],
    ['none from another site, or with a strange key', [video('a', { site: 'Vimeo' }), video('b?x=1')], null],
  ])('picks the trailer of a film: %s', async (_, videos, key) => {
    vi.stubEnv('TMDB_READ_TOKEN', 'secret');
    tmdb(movie(videos));
    expect(await (await GET(request('film=42&country=IT&language=it'))).json()).toMatchObject({ video: key });
  });

  it.each(['film=abc&country=IT&language=it', 'film=4%2F2&country=IT&language=it', 'film=42&country=IT&language=xx', 'film=&country=IT&language=it', 'film=42&language=it'])(
    'turns down %j without asking TMDB',
    async (query) => {
      vi.stubEnv('TMDB_READ_TOKEN', 'secret');
      const fetched = tmdb({});
      expect((await GET(request(query))).status).toBe(400);
      expect(fetched).not.toHaveBeenCalled();
    },
  );

  it.each(['', 'country=italy&language=it', 'country=IT&language=xx', 'country=IT%26x&language=en'])('turns down %j without asking TMDB', async (query) => {
    vi.stubEnv('TMDB_READ_TOKEN', 'secret');
    const fetched = tmdb({});
    expect((await GET(request(query))).status).toBe(400);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('fails without saying why, and is not cached, when there is no key or TMDB refuses', async () => {
    vi.stubEnv('TMDB_READ_TOKEN', '');
    const fetched = tmdb({ results: [] });
    const unkeyed = await GET(request('country=IT&language=en'));
    expect(fetched).not.toHaveBeenCalled();

    vi.stubEnv('TMDB_READ_TOKEN', 'secret');
    tmdb({ status_message: 'Invalid API key' }, 401);
    for (const response of [unkeyed, await GET(request('country=IT&language=en'))]) {
      expect(response.status).toBe(502);
      expect(await response.text()).toBe('');
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
  });
});
