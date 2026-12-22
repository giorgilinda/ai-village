import { describe, expect, it } from 'vitest';
import { newsSource } from './news';

const headline = { title: 'A Roma nevica', source: 'Il Post', link: 'https://news.google.com/rss/articles/abc', published: '2026-12-22T09:00:00.000Z' };

const place = (id: number, name: string, feature_code = 'PPL', population = 1000) => ({ id, name, feature_code, population });

/** Answers the geocoder, by language, with places, and the news function with what is given. */
function village(news: unknown, places: Record<string, unknown[]> = { it: [place(1, 'Roma')], en: [place(1, 'Rome')] }, city = 'Rome', byId: unknown = null) {
  const asked: string[] = [];
  const getJson = async (url: string) => {
    asked.push(url);
    if (url.startsWith('/api/')) return news;
    if (url.includes('/v1/get')) return byId;
    return { results: places[new URL(url).searchParams.get('language')!] ?? [] };
  };
  return { asked, source: newsSource(getJson, city) };
}

describe('the city’s news', () => {
  it('are asked for by the city’s name in the village language', async () => {
    const { asked, source } = village({ headlines: [headline] }, undefined, 'Rome', { name: 'Roma' });

    expect(await source('it')).toEqual({ city: 'Roma', headlines: [headline] });
    expect(asked).toContain('https://geocoding-api.open-meteo.com/v1/search?count=10&name=Rome&language=it');
    expect(asked.at(-1)).toBe('/api/news?city=Roma&language=it');
  });

  it('are of the biggest town of that name, not a country or a hamlet', async () => {
    const places = { it: [place(1, 'Roma', 'PPLC', 2000000)], en: [place(2, 'Romania', 'PCLI', 19000000), place(3, 'Roma', 'PPLA2', 3000)] };
    const { asked, source } = village({ headlines: [headline] }, places, 'Roma', { name: 'Rome' });

    expect(await source('en')).toMatchObject({ city: 'Rome' });
    expect(asked).toContain('https://geocoding-api.open-meteo.com/v1/get?id=1&language=en');
  });

  it('are asked for by the city as typed when no town is found', async () => {
    const { asked, source } = village({ headlines: [headline] }, {});

    expect(await source('en')).toMatchObject({ city: 'Rome' });
    expect(asked.at(-1)).toBe('/api/news?city=Rome&language=en');
  });

  it('leave out an entry with no outlet or an insecure link', async () => {
    const { source } = village({ headlines: [{ ...headline, source: '' }, { ...headline, link: 'http://x.example/' }, headline] });

    expect((await source('it'))!.headlines).toEqual([headline]);
  });

  it.each([
    ['there are none', { unavailable: true }],
    ['the answer is not news', 'nonsense'],
    ['no entry is complete', { headlines: [{ title: 'Sola' }] }],
  ])('are not available when %s', async (_, news) => {
    expect(await village(news).source('it')).toBeNull();
  });

  it('are not available when nothing can be reached', async () => {
    const source = newsSource(async () => Promise.reject(new Error('offline')), 'Rome');

    expect(await source('it')).toBeNull();
  });
});
