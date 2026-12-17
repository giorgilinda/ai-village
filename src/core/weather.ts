import type { VillageSettings } from './settings';

/** What the village shows. Cloud and fog count as sun: the village stays calm. */
export type Weather = 'sun' | 'rain' | 'snow';

export const CALM_WEATHER: Weather = 'sun';

/** What the sky is doing and how warm it is; the temperature is null when not known. */
export interface Conditions {
  weather: Weather;
  celsius: number | null;
}

export const CALM_CONDITIONS: Conditions = { weather: CALM_WEATHER, celsius: null };

interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Fetches a URL and gives back its JSON. Injected, so the core needs no browser. */
export type GetJson = (url: string) => Promise<unknown>;

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

/** The value at a path of keys and indexes, or undefined at the first gap. */
function dig(value: unknown, ...path: (string | number)[]): unknown {
  return path.reduce<unknown>((at, key) => (isRecord(at) ? at[key] : undefined), value);
}

/** Free and keyless; it turns a city name into coordinates for both services. */
export function geocodingUrl(city: string): string {
  return `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city)}`;
}

export function forecastUrl(service: VillageSettings['weather']['service'], { latitude, longitude }: Coordinates): string {
  // The browser does not let a page set its own User-Agent, which MET Norway asks for; its calls from a page still work.
  return service === 'met-norway'
    ? `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${latitude.toFixed(4)}&lon=${longitude.toFixed(4)}`
    : `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=weather_code,temperature_2m`;
}

export function coordinatesFrom(geocoding: unknown): Coordinates | undefined {
  const latitude = dig(geocoding, 'results', 0, 'latitude');
  const longitude = dig(geocoding, 'results', 0, 'longitude');
  return typeof latitude === 'number' && typeof longitude === 'number' ? { latitude, longitude } : undefined;
}

/** From a MET Norway symbol such as "lightrainshowers_day" or "heavysleetandthunder". */
export function weatherFromSymbol(symbol: unknown): Weather | undefined {
  if (typeof symbol !== 'string') return undefined;
  if (symbol.includes('snow') || symbol.includes('sleet')) return 'snow';
  if (symbol.includes('rain')) return 'rain';
  return CALM_WEATHER;
}

/** From a WMO weather code, as Open-Meteo gives it. */
export function weatherFromCode(code: unknown): Weather | undefined {
  if (typeof code !== 'number') return undefined;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86 || code === 56 || code === 57 || code === 66 || code === 67) return 'snow';
  if ((code >= 51 && code <= 65) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
  return CALM_WEATHER;
}

export function weatherFrom(service: VillageSettings['weather']['service'], forecast: unknown): Weather | undefined {
  return service === 'met-norway'
    ? weatherFromSymbol(dig(forecast, 'properties', 'timeseries', 0, 'data', 'next_1_hours', 'summary', 'symbol_code'))
    : weatherFromCode(dig(forecast, 'current', 'weather_code'));
}

/** The temperature now, in degrees Celsius, or null when the forecast has none. */
export function celsiusFrom(service: VillageSettings['weather']['service'], forecast: unknown): number | null {
  const celsius =
    service === 'met-norway'
      ? dig(forecast, 'properties', 'timeseries', 0, 'data', 'instant', 'details', 'air_temperature')
      : dig(forecast, 'current', 'temperature_2m');
  return typeof celsius === 'number' && Number.isFinite(celsius) ? celsius : null;
}

/** The city's weather now. Anything that goes wrong gives the calm default, so the village keeps working. */
export async function fetchWeather(getJson: GetJson, { city, service }: VillageSettings['weather']): Promise<Conditions> {
  try {
    const coordinates = coordinatesFrom(await getJson(geocodingUrl(city)));
    if (!coordinates) return CALM_CONDITIONS;
    const forecast = await getJson(forecastUrl(service, coordinates));
    return { weather: weatherFrom(service, forecast) ?? CALM_WEATHER, celsius: celsiusFrom(service, forecast) };
  } catch {
    return CALM_CONDITIONS;
  }
}
