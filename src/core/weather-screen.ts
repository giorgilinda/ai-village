// What the big screen of the weather room shows: the city's sky now and the days ahead, as text and icons.

import type { Language } from './village';
import { isKnown, type Conditions, type Sky } from './weather';

/** A day after today, as a card on the screen. */
export interface ScreenCard {
  label: string;
  sky: Sky;
  /** The warmest and the coldest, as 6/-1. */
  range: string;
}

export interface Screen {
  /** The city, in capitals. */
  title: string;
  date: string;
  /** The sky now; missing when nothing is known. */
  now?: { sky: Sky; temperature: string; text: string; wind: string };
  cards: ScreenCard[];
  /** What the screen says instead, when nothing is known. */
  message?: string;
}

/** How many days after today the screen has room for. */
export const CARDS = 5;

/** From this speed, in km/h, a sky that is otherwise calm looks windy. */
const WINDY_KMH = 40;

/** The words for each sky, which the director uses as well. */
export const SKY_TEXT: Record<Language, Record<Sky, string>> = {
  it: { clear: 'Sereno', partly: 'Poco nuvoloso', cloudy: 'Nuvoloso', rain: 'Pioggia', storm: 'Temporale', snow: 'Neve', fog: 'Nebbia', wind: 'Ventoso', night: 'Notte serena' },
  en: { clear: 'Clear', partly: 'Partly cloudy', cloudy: 'Cloudy', rain: 'Rain', storm: 'Storm', snow: 'Snow', fog: 'Fog', wind: 'Windy', night: 'Clear night' },
};

const WEEKDAYS: Record<Language, string[]> = {
  it: ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const MONTHS: Record<Language, string[]> = {
  it: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

const NO_SIGNAL: Record<Language, string> = { it: 'Nessun segnale', en: 'No signal' };

/** The parts of a day written as 2026-12-17, or nothing for anything else. */
function parts(date: string): { weekday: number; day: number; month: number } | undefined {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) ?? [];
  if (!year || !month || !day) return undefined;
  return { weekday: new Date(Date.UTC(+year, +month - 1, +day)).getUTCDay(), day: +day, month: +month - 1 };
}

const weekday = (language: Language, date: string): string => WEEKDAYS[language][parts(date)?.weekday ?? NaN] ?? '';

function dateText(language: Language, date: string): string {
  const at = parts(date);
  return at ? `${weekday(language, date)} ${at.day} ${MONTHS[language][at.month]}` : '';
}

const degrees = (celsius: number): string => `${Math.round(celsius)}`;

/** The sky now; a calm one looks windy when the wind is strong. */
export function skyNow({ sky, air }: Conditions): Sky {
  const calm = sky === 'clear' || sky === 'partly' || sky === 'cloudy';
  return calm && air.windKmh !== null && air.windKmh >= WINDY_KMH ? 'wind' : sky;
}

export function screenFrom(conditions: Conditions, city: string, language: Language): Screen {
  const title = city.toUpperCase();
  if (!isKnown(conditions)) return { title, date: '', cards: [], message: NO_SIGNAL[language] };
  const { celsius, air, days } = conditions;
  const sky = skyNow(conditions);
  return {
    title,
    date: dateText(language, days[0]?.date ?? ''),
    now: {
      sky,
      temperature: celsius === null ? '' : `${degrees(celsius)}°C`,
      text: SKY_TEXT[language][sky],
      wind: air.windKmh === null ? '' : `${language === 'it' ? 'vento' : 'wind'} ${Math.round(air.windKmh)} km/h`,
    },
    cards: days.slice(1, 1 + CARDS).map(({ date, sky: daySky, minC, maxC }) => ({
      label: weekday(language, date),
      sky: daySky,
      range: `${degrees(maxC)}/${degrees(minC)}`,
    })),
  };
}
