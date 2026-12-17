import { describe, expect, it } from 'vitest';
import {
  celsiusFrom,
  coordinatesFrom,
  fetchWeather,
  forecastUrl,
  geocodingUrl,
  weatherFromCode,
  weatherFromSymbol,
  type GetJson,
} from './weather';

const rome = { results: [{ latitude: 41.89, longitude: 12.48 }] };
const met = (symbol: string, celsius?: number) => ({
  properties: {
    timeseries: [{ data: { instant: { details: { air_temperature: celsius } }, next_1_hours: { summary: { symbol_code: symbol } } } }],
  },
});
const openMeteo = (code: number, celsius?: number) => ({ current: { weather_code: code, temperature_2m: celsius } });

/** Answers each service by its address. */
const serving = (forecast: unknown, geocoding: unknown = rome): GetJson => async (url) =>
  url.includes('geocoding') ? geocoding : forecast;

const calm = { weather: 'sun', celsius: null };

describe('weatherFromSymbol', () => {
  it('reads rain, snow and sun from MET Norway symbols', () => {
    expect(weatherFromSymbol('lightrainshowers_day')).toBe('rain');
    expect(weatherFromSymbol('heavyrainandthunder')).toBe('rain');
    expect(weatherFromSymbol('snow')).toBe('snow');
    expect(weatherFromSymbol('sleet')).toBe('snow');
    expect(weatherFromSymbol('clearsky_night')).toBe('sun');
    expect(weatherFromSymbol('cloudy')).toBe('sun');
  });

  it('knows nothing of something that is not a symbol', () => {
    expect(weatherFromSymbol(undefined)).toBeUndefined();
    expect(weatherFromSymbol(3)).toBeUndefined();
  });
});

describe('weatherFromCode', () => {
  it('reads rain, snow and sun from WMO codes', () => {
    expect(weatherFromCode(0)).toBe('sun');
    expect(weatherFromCode(45)).toBe('sun');
    expect(weatherFromCode(53)).toBe('rain');
    expect(weatherFromCode(81)).toBe('rain');
    expect(weatherFromCode(95)).toBe('rain');
    expect(weatherFromCode(73)).toBe('snow');
    expect(weatherFromCode(86)).toBe('snow');
    expect(weatherFromCode(66)).toBe('snow');
  });

  it('knows nothing of something that is not a code', () => {
    expect(weatherFromCode('73')).toBeUndefined();
  });
});

describe('addresses', () => {
  it('escapes the city', () => {
    expect(geocodingUrl('São Paulo & co')).toContain('name=S%C3%A3o%20Paulo%20%26%20co');
  });

  it('asks each service in its own way, with no key', () => {
    const at = { latitude: 41.89, longitude: 12.48 };
    expect(forecastUrl('met-norway', at)).toBe('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=41.8900&lon=12.4800');
    expect(forecastUrl('open-meteo', at)).toBe('https://api.open-meteo.com/v1/forecast?latitude=41.89&longitude=12.48&current=weather_code,temperature_2m');
  });
});

describe('coordinatesFrom', () => {
  it('takes the first result', () => {
    expect(coordinatesFrom(rome)).toEqual({ latitude: 41.89, longitude: 12.48 });
  });

  it('finds nothing for an unknown city or odd data', () => {
    expect(coordinatesFrom({})).toBeUndefined();
    expect(coordinatesFrom({ results: [] })).toBeUndefined();
    expect(coordinatesFrom({ results: [{ latitude: '1' }] })).toBeUndefined();
    expect(coordinatesFrom(null)).toBeUndefined();
  });
});

describe('celsiusFrom', () => {
  it('reads the temperature from each service', () => {
    expect(celsiusFrom('met-norway', met('cloudy', -1.5))).toBe(-1.5);
    expect(celsiusFrom('open-meteo', openMeteo(3, 12))).toBe(12);
  });

  it('knows nothing of a missing or odd temperature', () => {
    expect(celsiusFrom('met-norway', met('cloudy'))).toBeNull();
    expect(celsiusFrom('open-meteo', { current: { temperature_2m: 'cold' } })).toBeNull();
    expect(celsiusFrom('open-meteo', null)).toBeNull();
  });
});

describe('fetchWeather', () => {
  it('gives the weather and the temperature of the city from MET Norway', async () => {
    expect(await fetchWeather(serving(met('rain', 7)), { city: 'Rome', service: 'met-norway' })).toEqual({ weather: 'rain', celsius: 7 });
  });

  it('gives the weather and the temperature of the city from Open-Meteo', async () => {
    expect(await fetchWeather(serving(openMeteo(73, -2)), { city: 'Rome', service: 'open-meteo' })).toEqual({ weather: 'snow', celsius: -2 });
  });

  it('stays calm when the service cannot be reached', async () => {
    const down: GetJson = async () => {
      throw new Error('offline');
    };
    expect(await fetchWeather(down, { city: 'Rome', service: 'met-norway' })).toEqual(calm);
  });

  it('stays calm when the city is unknown or the answer is odd', async () => {
    expect(await fetchWeather(serving(met('rain'), { results: [] }), { city: 'Nowhere', service: 'met-norway' })).toEqual(calm);
    expect(await fetchWeather(serving({ unexpected: true }), { city: 'Rome', service: 'met-norway' })).toEqual(calm);
  });
});
