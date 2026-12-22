import type { VillageSettings } from './settings';
import { polarDayAt, sunAt } from './sun';
import { LANGUAGES, type Language } from './village';

/** What the village shows. Cloud and fog count as sun: the village stays calm. */
export type Weather = 'sun' | 'rain' | 'snow';

export const CALM_WEATHER: Weather = 'sun';

/** What the sky looks like, for the forecast screen; in the order of the frames of its icons. */
export const SKIES = ['clear', 'partly', 'cloudy', 'rain', 'storm', 'snow', 'fog', 'wind', 'night'] as const;
export type Sky = (typeof SKIES)[number];

/** What the village shows for a sky. */
export function weatherOf(sky: Sky): Weather {
  if (sky === 'snow') return 'snow';
  return sky === 'rain' || sky === 'storm' ? 'rain' : CALM_WEATHER;
}

/** What the air is doing now, each null when not known. */
export interface Air {
  windKmh: number | null;
  /** The direction the wind blows from, in degrees: 0 is north, 90 east. */
  windFrom: number | null;
  /** At sea level, in hectopascals. */
  hPa: number | null;
  /** What has fallen in the last hour, in millimetres. */
  rainMm: number | null;
}

/** One day's forecast. */
export interface Day {
  /** The day in the city, as 2026-12-17. */
  date: string;
  /** What the sky does that day: the worst of rain, snow and storm if any comes, else what it does most. */
  sky: Sky;
  minC: number;
  maxC: number;
  /** The rain or snow expected, in millimetres of water. */
  rainMm: number;
}

/** Today's sunrise and sunset in the city, in milliseconds since 1970. */
export interface Sun {
  sunrise: number;
  sunset: number;
}

/** What the sky is doing and how warm it is; the temperature is null when not known. */
export interface Conditions {
  weather: Weather;
  /** What the sky looks like now, which is more than the village shows. */
  sky: Sky;
  celsius: number | null;
  air: Air;
  /** Whether the sun is up in the city now, null when not known. */
  isDay: boolean | null;
  /** When the sun rises and sets today, null when not known. */
  sun: Sun | null;
  /** Today, from now on, and the days after it; fewer when the service does not say. */
  days: Day[];
}

const NO_AIR: Air = { windKmh: null, windFrom: null, hPa: null, rainMm: null };

export const CALM_CONDITIONS: Conditions = { weather: CALM_WEATHER, sky: 'clear', celsius: null, air: NO_AIR, isDay: null, sun: null, days: [] };

/** Whether the service said anything at all. */
export const isKnown = ({ celsius, days }: Conditions): boolean => celsius !== null || days.length > 0;

/** How many days the screen shows: today, and the five after it. */
const DAYS_AHEAD = 6;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

const DEGREE_M = 111_000;

/** Flat, which will do over the distances of a city, taken the short way round the world. */
export function metresBetween(a: Coordinates, b: Coordinates): number {
  const east = (((a.longitude - b.longitude + 540) % 360) - 180) * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(a.latitude - b.latitude, east) * DEGREE_M;
}

/** Fetches a URL and gives back its JSON. Injected, so the core needs no browser. */
export type GetJson = (url: string) => Promise<unknown>;

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** The value at a path of keys and indexes, or undefined at the first gap. */
function dig(value: unknown, ...path: (string | number)[]): unknown {
  return path.reduce<unknown>((at, key) => (isRecord(at) ? at[key] : undefined), value);
}

/** Where MET Norway keeps the first entry of its series, which is now. */
const MET_NOW = ['properties', 'timeseries', 0, 'data'];

/** Free and keyless; it turns a city name into places, the name being looked up in that language. */
export function geocodingUrl(city: string, language: Language): string {
  return `https://geocoding-api.open-meteo.com/v1/search?count=10&name=${encodeURIComponent(city)}&language=${language}`;
}

/** A place as the geocoder gives it. */
export interface Place {
  id?: unknown;
  name?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  country_code?: unknown;
  feature_code?: unknown;
  population?: unknown;
  country?: unknown;
  /** The region and, within it, the district. */
  admin1?: unknown;
  admin2?: unknown;
}

/** A place the player picked in the settings, kept whole so that it is never looked for by name again. */
export interface PickedPlace {
  /** The geocoder's, by which it gives the name in another language. */
  id: number;
  name: string;
  /** Two letters. */
  countryCode: string;
  latitude: number;
  longitude: number;
  region?: string;
  district?: string;
  country?: string;
}

/** The village's city: a picked place, or else only a name, as the player's location and old settings give it. */
export type City = string | PickedPlace;

export const cityName = (city: City): string => (typeof city === 'string' ? city : city.name);

export const isTown = ({ feature_code }: Place): boolean => String(feature_code).startsWith('PPL');

/** Orders places of one name, as the biggest is the one most often meant. */
export const biggestFirst = (a: Place, b: Place): number => (Number(b.population) || 0) - (Number(a.population) || 0);

/**
 * The place meant by the city in the settings. Its name is looked up in every language the village speaks, as the
 * geocoder finds Romania for Roma in English; the biggest town found is taken to be the one meant, and without any
 * town, the first place found.
 */
export async function findTown(getJson: GetJson, city: string): Promise<Place | undefined> {
  const answers = await Promise.all(LANGUAGES.map((language) => getJson(geocodingUrl(city, language))));
  const places = answers.flatMap((answer) => (answer as { results?: Place[] } | null)?.results ?? []);
  const towns = places.filter(isTown).sort(biggestFirst);
  return towns[0] ?? places[0];
}

/** Where the city is: a picked place says so itself, and a name is looked up. */
export async function townOf(getJson: GetJson, city: City): Promise<Place | undefined> {
  if (typeof city === 'string') return findTown(getJson, city);
  const { id, name, latitude, longitude, countryCode } = city;
  return { id, name, latitude, longitude, country_code: countryCode };
}

export function forecastUrl(service: VillageSettings['weather']['service'], { latitude, longitude }: Coordinates): string {
  // The browser does not let a page set its own User-Agent, which MET Norway asks for; its calls from a page still work.
  return service === 'met-norway'
    ? `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${latitude.toFixed(4)}&lon=${longitude.toFixed(4)}`
    : `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=weather_code,is_day,temperature_2m,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset&forecast_days=${DAYS_AHEAD}&timezone=auto`;
}

export function coordinatesFrom(place: Place | undefined): Coordinates | undefined {
  const { latitude, longitude } = place ?? {};
  return typeof latitude === 'number' && typeof longitude === 'number' ? { latitude, longitude } : undefined;
}

/** From a MET Norway symbol such as "lightrainshowers_day" or "heavysleetandthunder"; the time of day is left out. */
export function skyFromSymbol(symbol: unknown): Sky | undefined {
  if (typeof symbol !== 'string') return undefined;
  if (symbol.includes('snow') || symbol.includes('sleet')) return 'snow';
  if (symbol.includes('thunder')) return 'storm';
  if (symbol.includes('rain')) return 'rain';
  if (symbol.includes('fog')) return 'fog';
  if (symbol.startsWith('partlycloudy')) return 'partly';
  return symbol.startsWith('cloudy') ? 'cloudy' : 'clear';
}

/** From a WMO weather code, as Open-Meteo gives it. */
export function skyFromCode(code: unknown): Sky | undefined {
  if (typeof code !== 'number') return undefined;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86 || code === 56 || code === 57 || code === 66 || code === 67) return 'snow';
  if (code >= 95) return 'storm';
  if ((code >= 51 && code <= 65) || (code >= 80 && code <= 82)) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 2) return 'partly';
  return code === 3 ? 'cloudy' : 'clear';
}

/** A clear or partly cloudy sky looks different by night. */
const atNight = (sky: Sky, night: boolean): Sky => (night && (sky === 'clear' || sky === 'partly') ? 'night' : sky);

/** The sky now, by night or day. */
export function skyFrom(service: VillageSettings['weather']['service'], forecast: unknown): Sky | undefined {
  if (service === 'met-norway') {
    const symbol = dig(forecast, ...MET_NOW, 'next_1_hours', 'summary', 'symbol_code');
    const sky = skyFromSymbol(symbol);
    return sky && atNight(sky, typeof symbol === 'string' && symbol.endsWith('_night'));
  }
  const sky = skyFromCode(dig(forecast, 'current', 'weather_code'));
  return sky && atNight(sky, dig(forecast, 'current', 'is_day') === 0);
}

/** Whether the sun is up now, from MET Norway's symbol or Open-Meteo's is_day. */
export function isDayFrom(service: VillageSettings['weather']['service'], forecast: unknown): boolean | null {
  if (service === 'met-norway') {
    const symbol = dig(forecast, ...MET_NOW, 'next_1_hours', 'summary', 'symbol_code');
    // Only the clear and partly cloudy symbols say; the rest do not.
    if (typeof symbol !== 'string') return null;
    return symbol.endsWith('_night') ? false : symbol.endsWith('_day') ? true : null;
  }
  const isDay = dig(forecast, 'current', 'is_day');
  return isDay === 1 ? true : isDay === 0 ? false : null;
}

/** Today's sunrise and sunset: Open-Meteo's, whose times are the city's own clock, as 2026-12-17T07:52, with its offset from UTC. */
export function sunFrom(service: VillageSettings['weather']['service'], forecast: unknown, coordinates: Coordinates, nowMs: number): Sun | null {
  // MET Norway gives no sun times, so they are worked out from the place.
  if (service === 'met-norway') return sunAt(coordinates, nowMs);
  const offset = dig(forecast, 'utc_offset_seconds');
  const toMs = (local: unknown): number | null => {
    const ms = typeof local === 'string' && typeof offset === 'number' ? Date.parse(`${local}:00Z`) - offset * 1000 : NaN;
    return Number.isFinite(ms) ? ms : null;
  };
  const sunrise = toMs(dig(forecast, 'daily', 'sunrise', 0));
  const sunset = toMs(dig(forecast, 'daily', 'sunset', 0));
  return sunrise !== null && sunset !== null && sunrise < sunset ? { sunrise, sunset } : null;
}

type Reading = 'celsius' | keyof Air;

const MS_TO_KMH = 3.6;

/** Where each service keeps each reading, and what to multiply by to get the unit used here. */
const READINGS: Record<VillageSettings['weather']['service'], Record<Reading, { path: (string | number)[]; times?: number }>> = {
  'met-norway': {
    celsius: { path: [...MET_NOW, 'instant', 'details', 'air_temperature'] },
    windKmh: { path: [...MET_NOW, 'instant', 'details', 'wind_speed'], times: MS_TO_KMH },
    windFrom: { path: [...MET_NOW, 'instant', 'details', 'wind_from_direction'] },
    hPa: { path: [...MET_NOW, 'instant', 'details', 'air_pressure_at_sea_level'] },
    rainMm: { path: [...MET_NOW, 'next_1_hours', 'details', 'precipitation_amount'] },
  },
  'open-meteo': {
    celsius: { path: ['current', 'temperature_2m'] },
    windKmh: { path: ['current', 'wind_speed_10m'] },
    windFrom: { path: ['current', 'wind_direction_10m'] },
    hPa: { path: ['current', 'pressure_msl'] },
    rainMm: { path: ['current', 'precipitation'] },
  },
};

/** One reading now, or null when the forecast has none. */
export function readingFrom(service: VillageSettings['weather']['service'], forecast: unknown, reading: Reading): number | null {
  const { path, times = 1 } = READINGS[service][reading];
  const value = dig(forecast, ...path);
  return typeof value === 'number' && Number.isFinite(value) ? value * times : null;
}

/** What a day is remembered for, when it comes: the worst first. */
const PRECIPITATION: Sky[] = ['storm', 'snow', 'rain'];

/** The sky of a day from the skies of its hours: precipitation if any, else what lasts longest, the cloudier winning a tie. */
function skyOfDay(skies: Sky[]): Sky {
  const wet = PRECIPITATION.find((sky) => skies.includes(sky));
  if (wet) return wet;
  const hours = (sky: Sky) => skies.filter((one) => one === sky).length;
  return [...skies].sort((a, b) => hours(b) - hours(a) || SKIES.indexOf(b) - SKIES.indexOf(a))[0] ?? 'clear';
}

const numbers = (values: unknown[]): number[] => values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

/** Today and the days after it from MET Norway's series, a day being a calendar day in UTC. */
function daysFromMet(forecast: unknown): Day[] {
  const series = dig(forecast, 'properties', 'timeseries');
  if (!Array.isArray(series)) return [];
  const byDay = new Map<string, unknown[]>();
  for (const entry of series) {
    const time = dig(entry, 'time');
    if (typeof time !== 'string') continue;
    byDay.set(time.slice(0, 10), [...(byDay.get(time.slice(0, 10)) ?? []), entry]);
  }
  return [...byDay].slice(0, DAYS_AHEAD).flatMap(([date, entries]): Day[] => {
    const temperatures = numbers(entries.map((entry) => dig(entry, 'data', 'instant', 'details', 'air_temperature')));
    if (temperatures.length === 0) return [];
    // Soon the entries are an hour apart; later they are six, and say what the next six hours bring.
    const period = (entry: unknown) => dig(entry, 'data', 'next_1_hours') ?? dig(entry, 'data', 'next_6_hours');
    const skies = entries.flatMap((entry) => skyFromSymbol(dig(period(entry), 'summary', 'symbol_code')) ?? []);
    const rainMm = numbers(entries.map((entry) => dig(period(entry), 'details', 'precipitation_amount'))).reduce((a, b) => a + b, 0);
    return [{ date, sky: skyOfDay(skies), minC: Math.min(...temperatures), maxC: Math.max(...temperatures), rainMm }];
  });
}

/** Today and the days after it from Open-Meteo's daily series. */
function daysFromOpenMeteo(forecast: unknown): Day[] {
  return Array.from({ length: DAYS_AHEAD }, (_, index) => index).flatMap((index): Day[] => {
    const at = (key: string) => dig(forecast, 'daily', key, index);
    const date = at('time');
    const [minC, maxC] = numbers([at('temperature_2m_min'), at('temperature_2m_max')]);
    const sky = skyFromCode(at('weather_code'));
    if (typeof date !== 'string' || minC === undefined || maxC === undefined || !sky) return [];
    return [{ date, sky, minC, maxC, rainMm: numbers([at('precipitation_sum')])[0] ?? 0 }];
  });
}

export function daysFrom(service: VillageSettings['weather']['service'], forecast: unknown): Day[] {
  return service === 'met-norway' ? daysFromMet(forecast) : daysFromOpenMeteo(forecast);
}

/** The city's weather now. Anything that goes wrong gives the calm default, so the village keeps working. */
export async function fetchWeather(getJson: GetJson, { city, service }: { city: City; service: VillageSettings['weather']['service'] }, now: () => number = Date.now): Promise<Conditions> {
  try {
    const coordinates = coordinatesFrom(await townOf(getJson, city));
    if (!coordinates) return CALM_CONDITIONS;
    const forecast = await getJson(forecastUrl(service, coordinates));
    const read = (reading: Reading) => readingFrom(service, forecast, reading);
    const sky = skyFrom(service, forecast) ?? 'clear';
    return {
      weather: weatherOf(sky),
      sky,
      celsius: read('celsius'),
      air: { windKmh: read('windKmh'), windFrom: read('windFrom'), hPa: read('hPa'), rainMm: read('rainMm') },
      // MET Norway's symbols mostly do not say; at the poles the place does.
      isDay: isDayFrom(service, forecast) ?? (service === 'met-norway' ? polarDayAt(coordinates, now()) : null),
      sun: sunFrom(service, forecast, coordinates, now()),
      days: daysFrom(service, forecast),
    };
  } catch {
    return CALM_CONDITIONS;
  }
}
