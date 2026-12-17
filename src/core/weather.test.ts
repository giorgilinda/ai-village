import { describe, expect, it } from 'vitest';
import {
  coordinatesFrom,
  fetchWeather,
  forecastUrl,
  geocodingUrl,
  weatherFromCode,
  weatherFromSymbol,
  type GetJson,
} from './weather';

const rome = { results: [{ latitude: 41.89, longitude: 12.48 }] };
const met = (symbol: string) => ({ properties: { timeseries: [{ data: { next_1_hours: { summary: { symbol_code: symbol } } } }] } });
const openMeteo = (code: number) => ({ current: { weather_code: code } });

/** Answers each service by its address. */
const serving = (forecast: unknown, geocoding: unknown = rome): GetJson => async (url) =>
  url.includes('geocoding') ? geocoding : forecast;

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
    expect(forecastUrl('open-meteo', at)).toBe('https://api.open-meteo.com/v1/forecast?latitude=41.89&longitude=12.48&current=weather_code');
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

describe('fetchWeather', () => {
  it('gives the weather of the city from MET Norway', async () => {
    expect(await fetchWeather(serving(met('rain')), { city: 'Rome', service: 'met-norway' })).toBe('rain');
  });

  it('gives the weather of the city from Open-Meteo', async () => {
    expect(await fetchWeather(serving(openMeteo(73)), { city: 'Rome', service: 'open-meteo' })).toBe('snow');
  });

  it('stays calm when the service cannot be reached', async () => {
    const down: GetJson = async () => {
      throw new Error('offline');
    };
    expect(await fetchWeather(down, { city: 'Rome', service: 'met-norway' })).toBe('sun');
  });

  it('stays calm when the city is unknown or the answer is odd', async () => {
    expect(await fetchWeather(serving(met('rain'), { results: [] }), { city: 'Nowhere', service: 'met-norway' })).toBe('sun');
    expect(await fetchWeather(serving({ unexpected: true }), { city: 'Rome', service: 'met-norway' })).toBe('sun');
  });
});
