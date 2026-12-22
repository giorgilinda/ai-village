import { describe, expect, it } from 'vitest';
import { boxAround, cinemaSource, cinemasFrom, cinemasUrl, type Cinema } from './cinemas';
import type { KeyValueStorage } from './language';

const centre = { latitude: 45.75, longitude: 4.85 };
const geocoding = { results: [centre] };
const place = (name: string, extratags: Record<string, string | undefined> = {}, lat = 45.75, lon = 4.85) => ({
  category: 'amenity', type: 'cinema', name, lat: String(lat), lon: String(lon), extratags,
});
const found = [place('Lumière', { website: 'https://lumiere.example/' })];
const lumiere: Cinema = { name: 'Lumière', website: 'https://lumiere.example/', search: false };
const noWait = async () => {};

const memory = (): KeyValueStorage => {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
};
const answering = (answer: unknown, asked: string[] = []) => async (url: string) => {
  asked.push(url);
  return url.includes('geocoding') ? geocoding : answer;
};
const offline = () => Promise.reject(new Error('offline'));
const source = (getJson: (url: string) => Promise<unknown>, city = 'Lyon', storage: () => KeyValueStorage | null = () => null) =>
  cinemaSource(getJson, city, storage, noWait);

describe('the cinemas of the chosen city', () => {
  it('are asked of OpenStreetMap around the city, with no key, a quarter at a time and a second apart', async () => {
    const asked: string[] = [];
    const waits: number[] = [];
    expect(await cinemaSource(answering(found, asked), 'Lyon', () => null, async (ms) => void waits.push(ms))()).toEqual([lumiere]);
    expect(asked[0]).toContain('name=Lyon');
    const urls = asked.filter((url) => !url.includes('geocoding')).map((url) => new URL(url));
    expect(urls.map((url) => url.searchParams.get('viewbox'))).toEqual([
      '4.72089,45.65991,4.85000,45.75000',
      '4.85000,45.65991,4.97911,45.75000',
      '4.72089,45.75000,4.85000,45.84009',
      '4.85000,45.75000,4.97911,45.84009',
    ]);
    for (const url of urls) {
      expect(url.host).toBe('nominatim.openstreetmap.org');
      expect(url.searchParams.get('amenity')).toBe('cinema');
      expect(url.searchParams.get('bounded')).toBe('1');
    }
    expect(waits).toHaveLength(3);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(1000);
  });

  it('are those of all the quarters together', async () => {
    let asked = 0;
    const getJson = async (url: string) => (url.includes('geocoding') ? geocoding : [place(`Sala ${++asked}`)]);
    expect((await source(getJson)())!.map(({ name }) => name)).toEqual(['Sala 1', 'Sala 2', 'Sala 3', 'Sala 4']);
  });

  it('are not to be had when a quarter cannot be, rather than listed in part', async () => {
    let asked = 0;
    const getJson = async (url: string) => (url.includes('geocoding') ? geocoding : ++asked < 3 ? found : offline());
    expect(await source(getJson)()).toBeNull();
  });

  const listed = (places: unknown[]) => cinemasFrom(places, 'Lyon', centre);

  it('are listed by name, leaving out what has none, is no cinema or is too far', () => {
    const board = { ...place('Cartello'), type: 'board' };
    const places = [place('Zola'), place(''), board, place('Lontano', {}, 45.839, 4.97), place('Astoria'), place('Zola')];
    expect(listed(places).map(({ name }) => name)).toEqual(['Astoria', 'Zola']);
  });

  it('are two when the same name is in two places, and one when mapped twice in one', () => {
    expect(listed([place('UCI'), place('UCI', { website: 'https://uci.example/' }, 45.7501)])).toEqual([{ name: 'UCI', website: 'https://uci.example/', search: false }]);
    expect(listed([place('UCI'), place('UCI', {}, 45.79)])).toHaveLength(2);
  });

  it('are none where the map has none', async () => {
    expect(await source(answering([]))()).toEqual([]);
  });

  it.each([
    [{ website: 'https://a.example/x' }, 'https://a.example/x'],
    [{ 'contact:website': 'http://b.example/' }, 'http://b.example/'],
    [{ website: 'www.c.example' }, 'https://www.c.example'],
    [{ website: 'https://d.example/;https://e.example/' }, 'https://d.example/'],
  ])('link to the website listed as %j', (tags, website) => {
    expect(listed([place('Uno', tags)])).toEqual([{ name: 'Uno', website, search: false }]);
  });

  it.each([{}, { website: 'javascript:alert(1)' }, { website: 'ask at the desk' }])('link to a web search for the name when the website is %j', (tags) => {
    const [cinema] = listed([place('Roxy & Co', tags)]);
    expect(cinema!.search).toBe(true);
    expect(new URL(cinema!.website).searchParams.get('q')).toBe('Roxy & Co cinema Lyon');
  });

  it('are remembered, and given from memory when they cannot be had', async () => {
    const storage = memory();
    await source(answering(found), 'Lyon', () => storage)();
    expect(await source(offline, 'Lyon', () => storage)()).toEqual([lumiere]);
    expect(await source(answering([]), 'Lyon', () => storage)()).toEqual([lumiere]);
  });

  it('are not given from the memory of another city', async () => {
    const storage = memory();
    await source(answering(found), 'Lyon', () => storage)();
    expect(await source(offline, 'Paris', () => storage)()).toBeNull();
  });

  it('are not to be had when nothing answers and nothing usable is remembered', async () => {
    const broken: KeyValueStorage = { getItem: () => '{', setItem: () => { throw new Error('full'); } };
    expect(await source(offline, 'Lyon', () => broken)()).toBeNull();
    expect(await source(async () => ({}), 'Nowhere')()).toBeNull();
    // Storage that cannot be written to does not lose the answer.
    expect(await source(answering(found), 'Lyon', () => broken)()).toEqual([lumiere]);
  });

  it('are not to be had from a strange answer', async () => {
    expect(await source(answering({ error: 'busy' }))()).toBeNull();
    expect(cinemasUrl(boxAround(centre))).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/search\?/);
  });
});
