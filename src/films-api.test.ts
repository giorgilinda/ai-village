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
        { title: 'Less', popularity: 1, poster_path: null },
        { title: 'More', popularity: 9, poster_path: '/abc_1.jpg' },
        { popularity: 5 },
      ],
    });
    const response = await GET(request('country=IT&language=it'));

    expect(await response.json()).toEqual({
      films: [
        { title: 'More', poster: 'https://image.tmdb.org/t/p/w185/abc_1.jpg' },
        { title: 'Less', poster: null },
      ],
    });
    const [url, init] = fetched.mock.calls[0]!;
    expect(url).toBe('https://api.themoviedb.org/3/movie/now_playing?region=IT&language=it-IT');
    expect(new Headers(init!.headers).get('authorization')).toBe('Bearer secret');
    expect(response.headers.get('cache-control')).toContain('s-maxage=3600');
  });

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
