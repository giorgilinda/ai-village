import { describe, expect, it } from 'vitest';
import { filmSource } from './films';

const geocoding = { results: [{ country_code: 'FR' }] };
const answers = (films: unknown, asked: string[] = []) => async (url: string) => {
  asked.push(url);
  return url.startsWith('/api/') ? films : geocoding;
};

describe('the films showing', () => {
  it('are asked for in the country of the chosen city, in the chosen language', async () => {
    const asked: string[] = [];
    const films = [{ title: 'Uno', poster: 'https://image.tmdb.org/t/p/w185/a.jpg' }, { title: 'Due', poster: null }];
    expect(await filmSource(answers({ films }, asked), 'Lyon')('it')).toEqual(films);
    expect(asked[0]).toContain('name=Lyon');
    expect(asked[1]).toBe('/api/films?country=FR&language=it');
  });

  it.each([{ films: [] }, {}, null, { films: [{ poster: null }] }])('are not to be had from the answer %j', async (answer) => {
    expect(await filmSource(answers(answer), 'Lyon')('en')).toBeNull();
  });

  it('are not to be had for an unknown city, or when a request fails', async () => {
    expect(await filmSource(async () => ({}), 'Nowhere')('en')).toBeNull();
    expect(await filmSource(() => Promise.reject(new Error('offline')), 'Lyon')('en')).toBeNull();
  });
});
