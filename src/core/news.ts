// The headlines of the chosen city, from the village's own server function (api/news.ts), for the newspaper.

import type { Reply } from './chat';
import type { Language } from './village';
import { cityName, townOf, type City, type GetJson, type Place } from './weather';

export interface Headline {
  title: string;
  /** The outlet that wrote it, to be credited. */
  source: string;
  link: string;
  /** When it came out, as 2026-12-22T09:00:00.000Z. */
  published: string;
}

/** One edition of the newspaper. */
export interface News {
  /** The city's name in the language of the edition. */
  city: string;
  /** A few, the newest first. */
  headlines: Headline[];
}

export const NO_NEWSPAPER: Reply = {
  text: {
    it: 'Il giornale non è disponibile.',
    en: 'The newspaper is not available.',
  },
};

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** The headlines in an answer of the news function: the entries that are whole, with a secure link. */
function headlinesFrom(answer: unknown): Headline[] {
  const list = (answer as { headlines?: unknown } | null)?.headlines;
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const { title, source, link, published } = (entry ?? {}) as Record<string, unknown>;
    if (!isText(title) || !isText(source) || !isText(link) || !link.startsWith('https://') || !isText(published)) return [];
    return [{ title, source, link, published }];
  });
}

/** Gives the city's news at each call, or null when the newspaper is not available; it never rejects. */
export function newsSource(getJson: GetJson, city: City): (language: Language) => Promise<News | null> {
  /** The city as the language calls it, as Rome is Roma in Italian, or as it is when that cannot be had. */
  const nameIn = async (language: Language): Promise<string> => {
    try {
      const town = await townOf(getJson, city);
      if (!town) return cityName(city);
      const named = (await getJson(`https://geocoding-api.open-meteo.com/v1/get?id=${Number(town.id)}&language=${language}`)) as Place | null;
      return isText(named?.name) ? named.name : cityName(city);
    } catch {
      return cityName(city);
    }
  };
  return async (language) => {
    try {
      const name = await nameIn(language);
      const headlines = headlinesFrom(await getJson(`/api/news?city=${encodeURIComponent(name)}&language=${language}`));
      return headlines.length ? { city: name, headlines } : null;
    } catch {
      return null;
    }
  };
}
