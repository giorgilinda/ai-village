import { describe, expect, it } from 'vitest';
import { cinemaSource } from './cinemas';
import { filmSource } from './films';
import { cityOfVillage } from './location';
import { newsSource } from './news';
import { placeLabels, searchPlaces } from './places';
import { findStations } from './radio';
import { fetchWeather, type PickedPlace } from './weather';

const found = (id: number, name: string, admin1: string, country: string, more: object = {}) => ({
  id,
  name,
  admin1,
  country,
  country_code: country.slice(0, 2).toUpperCase(),
  latitude: id,
  longitude: -id,
  feature_code: 'PPL',
  population: 1000,
  ...more,
});

/** A geocoder that answers each language with its places. */
const geocoder = (it: unknown[], en: unknown[] = it) => async (url: string) => ({
  results: new URL(url).searchParams.get('language') === 'it' ? it : en,
});

describe('searching for a place', () => {
  it('lists the places of that name, the biggest first, with what is needed to tell and find them', async () => {
    const getJson = geocoder([
      found(1, 'Springfield', 'Missouri', 'United States', { population: 5 }),
      found(2, 'Springfield', 'Illinois', 'United States', { population: 9 }),
    ]);

    const places = await searchPlaces(getJson, 'Springfield', 'en');

    expect(places[0]).toEqual({ id: 2, name: 'Springfield', region: 'Illinois', country: 'United States', countryCode: 'UN', latitude: 2, longitude: -2 });
    expect(places.map(({ region }) => region)).toEqual(['Illinois', 'Missouri']);
  });

  it('asks in both languages, naming each place once, in the village’s', async () => {
    const getJson = geocoder([found(1, 'Roma', 'Lazio', 'Italia')], [found(1, 'Rome', 'Latium', 'Italy'), found(2, 'Rome', 'Georgia', 'United States')]);

    expect((await searchPlaces(getJson, 'Rome', 'it')).map(({ name, region }) => `${name}, ${region}`)).toEqual(['Roma, Lazio', 'Rome, Georgia']);
  });

  it('lists towns only, unless there is none of that name', async () => {
    const lake = found(1, 'Como', 'Lombardia', 'Italia', { feature_code: 'LK' });

    expect((await searchPlaces(geocoder([lake, found(2, 'Como', 'Lombardia', 'Italia')]), 'Como', 'it')).map(({ id }) => id)).toEqual([2]);
    expect((await searchPlaces(geocoder([lake]), 'Como', 'it')).map(({ id }) => id)).toEqual([1]);
  });

  it('finds nothing when nothing matches, and fails when the search cannot be made', async () => {
    expect(await searchPlaces(async () => ({}), 'Qwzx', 'it')).toEqual([]);
    await expect(searchPlaces(() => Promise.reject(new Error('offline')), 'Roma', 'it')).rejects.toThrow('offline');
  });

  it('tells each by region and country, and by district too when those are the same', () => {
    const place = { id: 1, countryCode: 'IT', latitude: 0, longitude: 0, country: 'Italia' };

    expect(
      placeLabels([
        { ...place, name: 'Castro', region: 'Lombardia', district: 'Bergamo' },
        { ...place, name: 'Castro', region: 'Lombardia', district: 'Como' },
        { ...place, name: 'Molise', region: 'Molise', district: 'Campobasso' },
      ]),
    ).toEqual(['Castro, Bergamo, Lombardia, Italia', 'Castro, Como, Lombardia, Italia', 'Molise, Italia']);
  });
});

describe('a picked place', () => {
  const lyon: PickedPlace = { id: 7, name: 'Lyon', countryCode: 'FR', latitude: 45.75, longitude: 4.85 };

  /** Answers nothing useful, keeping what was asked. */
  const asking = () => {
    const asked: string[] = [];
    return { asked, getJson: async (url: string): Promise<unknown> => (asked.push(url), {}) };
  };

  it('is used as it is for the weather, the films, the cinemas and the radio, never looked up by name', async () => {
    const { asked, getJson } = asking();

    await fetchWeather(getJson, { city: lyon, service: 'open-meteo' });
    await filmSource(getJson, lyon)('it');
    await cinemaSource(getJson, lyon, () => null, async () => {})();
    await findStations(getJson, lyon, null, true);

    expect(asked.filter((url) => url.includes('geocoding'))).toEqual([]);
    expect(asked[0]).toContain('latitude=45.75&longitude=4.85');
    expect(asked[1]).toContain('country=FR');
  });

  it('gives the news its name in the edition’s language, by its id', async () => {
    const { asked, getJson } = asking();

    await newsSource(getJson, lyon)('it');

    expect(asked).toEqual(['https://geocoding-api.open-meteo.com/v1/get?id=7&language=it', '/api/news?city=Lyon&language=it']);
  });

  it('is the city of the village, the position not being asked for', async () => {
    const position = () => Promise.reject(new Error('not to be asked'));

    const city = await cityOfVillage({ city: 'Lyon', place: lyon, service: 'met-norway' }, { position, getJson: asking().getJson, language: 'it', wait: async () => {} });

    expect(city).toBe(lyon);
  });
});
