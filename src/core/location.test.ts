import { describe, expect, it } from 'vitest';
import { cityOfVillage } from './location';
import type { VillageSettings } from './settings';

const byDefault: VillageSettings['weather'] = { city: 'Rome', service: 'met-norway', fromLocation: true };
const inMilan = { latitude: 45.46427, longitude: 9.18951 };

const town = (name: string, latitude: number, longitude: number) => ({ name, latitude, longitude, feature_code: 'PPL' });

/** A reverse lookup that names the place, and a geocoder that knows these towns. */
function services(named: unknown, towns: ReturnType<typeof town>[] = [town('Milano', 45.46, 9.19)]) {
  const asked: string[] = [];
  const getJson = async (url: string): Promise<unknown> => {
    asked.push(url);
    if (url.includes('reverse-geocode')) return named;
    const name = new URL(url).searchParams.get('name');
    return { results: towns.filter((one) => one.name === name) };
  };
  return { asked, getJson };
}

const never = () => new Promise<never>(() => {});

const cityWith = (given: Partial<Parameters<typeof cityOfVillage>[1]>, weather = byDefault) =>
  cityOfVillage(weather, {
    position: async () => inMilan,
    getJson: services({ city: 'Milano' }).getJson,
    language: 'it',
    wait: never,
    ...given,
  });

describe('the city of the village', () => {
  it('is the one the player is in, when the city was not chosen and the position is given', async () => {
    expect(await cityWith({})).toBe('Milano');
  });

  it('is the player’s choice, the position not even being asked for', async () => {
    let asked = false;
    const position = async () => {
      asked = true;
      return inMilan;
    };

    expect(await cityWith({ position }, { city: 'Oslo', service: 'met-norway' })).toBe('Oslo');
    expect(asked).toBe(false);
  });

  it('asks its name in the village language, sending the position only to about city level', async () => {
    const { asked, getJson } = services({ city: 'Milano' });

    await cityWith({ getJson });

    const url = new URL(asked[0]!);
    expect(url.origin + url.pathname).toBe('https://api.bigdatacloud.net/data/reverse-geocode-client');
    expect(Object.fromEntries(url.searchParams)).toEqual({ latitude: '45.5', longitude: '9.2', localityLanguage: 'it' });
  });

  it('is the locality when there is no city to be found', async () => {
    const { getJson } = services({ city: '', locality: 'Milano' });

    expect(await cityWith({ getJson })).toBe('Milano');
  });

  it.each([
    ['refused or unavailable', { position: async () => null }],
    ['failing', { position: () => Promise.reject(new Error('no')) }],
    ['slow', { position: never, wait: async () => {} }],
    ['nameless', { getJson: services({ city: '', locality: '' }).getJson }],
    ['unknown to the geocoder', { getJson: services({ city: 'Atlantide' }).getJson }],
    ['known only as a town far away', { getJson: services({ city: 'Milano' }, [town('Milano', 30.7, -96.9)]).getJson }],
    ['not to be asked about', { getJson: () => Promise.reject(new Error('offline')) }],
  ])('stays Rome when the location is %s', async (_, given) => {
    expect(await cityWith(given)).toBe('Rome');
  });
});
