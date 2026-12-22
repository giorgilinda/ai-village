import { describe, expect, it } from 'vitest';
import { detailsSource, filmChoices, filmSource, matchingFilms, showtimesUrl, topPosters, wholePoster, type Film } from './films';

const geocoding = { results: [{ country_code: 'FR' }] };
const answers = (films: unknown, asked: string[] = []) => async (url: string) => {
  asked.push(url);
  return url.startsWith('/api/') ? films : geocoding;
};

describe('the films showing', () => {
  it('are asked for in the country of the chosen city, in the chosen language', async () => {
    const asked: string[] = [];
    const films = [
      { id: 1, title: 'Uno', poster: 'https://image.tmdb.org/t/p/w185/a.jpg', overview: 'A story.', released: '2026-12-01', score: 7.3, genres: ['Drama'], language: 'fr', rating: '14+', forChildren: false },
      { id: 2, title: 'Due', poster: null, overview: '', released: null, score: null, genres: [], language: null, rating: null, forChildren: true },
    ];
    expect(await filmSource(answers({ films }, asked), 'Lyon')('it')).toEqual(films);
    expect(asked[0]).toContain('name=Lyon');
    expect(asked.at(-1)).toBe('/api/films?country=FR&language=it');
  });

  it.each([{ films: [] }, {}, null, { films: [{ poster: null }] }])('are not to be had from the answer %j', async (answer) => {
    expect(await filmSource(answers(answer), 'Lyon')('en')).toBeNull();
  });

  it('are not to be had for an unknown city, or when a request fails', async () => {
    expect(await filmSource(async () => ({}), 'Nowhere')('en')).toBeNull();
    expect(await filmSource(() => Promise.reject(new Error('offline')), 'Lyon')('en')).toBeNull();
  });
});

describe('the showtimes of a film', () => {
  it.each([
    ['it', 'Tom & Jerry orari cinema Forlì'],
    ['en', 'Tom & Jerry cinema showtimes Forlì'],
  ] as const)('are searched for on the web in the chosen city, in %s', (language, query) => {
    const url = new URL(showtimesUrl('Tom & Jerry', 'Forlì', language));
    expect(url.searchParams.get('q')).toBe(query);
  });
});

describe('the details of a film', () => {
  const details = { genres: ['Comedy'], minutes: 112, rating: '14+', video: 'abc' };

  it('are asked for by the film, in the country of the chosen city and the chosen language', async () => {
    const asked: string[] = [];
    expect(await detailsSource(answers(details, asked), 'Lyon')(42, 'it')).toEqual(details);
    expect(asked.at(-1)).toBe('/api/films?film=42&country=FR&language=it');
  });

  it('are not to be had from a strange answer, or when a request fails', async () => {
    expect(await detailsSource(answers({}), 'Lyon')(42, 'en')).toBeNull();
    expect(await detailsSource(() => Promise.reject(new Error('offline')), 'Lyon')(42, 'en')).toBeNull();
  });
});

const film = (id: number, over: Partial<Film> = {}): Film => ({
  id, title: 'Film', poster: null, overview: '', released: null, score: null, genres: [], language: null, rating: null, forChildren: false, ...over,
});

describe('the filters of the films', () => {
  const films = [
    film(1, { genres: ['Drama', 'Comedy'], language: 'it', score: 8, rating: '14+' }),
    film(2, { genres: ['Comedy'], language: 'en', score: 6.9, rating: 'T', forChildren: true }),
    film(3),
  ];

  it.each([
    [{}, [1, 2, 3]],
    [{ genre: 'Comedy' }, [1, 2]],
    [{ language: 'en' }, [2]],
    [{ score: 7 }, [1]],
    [{ score: 6 }, [1, 2]],
    [{ rating: '14+' }, [1]],
    [{ forChildren: true as const }, [2]],
    [{ genre: 'Comedy', language: 'it' }, [1]],
    [{ genre: 'Drama', forChildren: true as const }, []],
  ])('keep the films that match %j, in their order', (filters, found) => {
    expect(matchingFilms(films, filters).map(({ id }) => id)).toEqual(found);
  });

  it('offer the genres, languages and ratings the films have, each once, in order', () => {
    expect(filmChoices(films)).toEqual({ genres: ['Comedy', 'Drama'], languages: ['en', 'it'], ratings: ['14+', 'T'] });
  });
});

describe('the posters of the village', () => {
  const films = ['a.jpg', null, 'c.jpg', 'd.jpg'].map((poster, id) => film(id, { poster }));

  it('are those of the top films that have one, most popular first', () => {
    expect(topPosters(films, 2)).toEqual(['a.jpg', 'c.jpg']);
  });

  it('are none with no films, which leaves the drawn ones', () => {
    expect(topPosters(null, 2)).toEqual([]);
  });

  it.each([
    [{ x: 30, y: 50, w: 52, h: 80 }, { x: 30, y: 51, w: 52, h: 78 }],
    [{ x: 156, y: 133, w: 16, h: 26 }, { x: 156, y: 134, w: 16, h: 24 }],
    [{ x: 0, y: 0, w: 40, h: 30 }, { x: 10, y: 0, w: 20, h: 30 }],
  ])('are shown whole, in the middle of the frame %j', (frame, fitted) => {
    const { x, y, w, h } = frame;
    expect(wholePoster({ width: 185, height: 278 }, { x, y, width: w, height: h })).toEqual({ x: fitted.x, y: fitted.y, width: fitted.w, height: fitted.h });
  });
});
