import { describe, expect, it } from 'vitest';
import {
  coordinatesFrom,
  daysFrom,
  fetchWeather,
  isDayFrom,
  sunFrom,
  forecastUrl,
  geocodingUrl,
  readingFrom,
  skyFrom,
  skyFromCode,
  skyFromSymbol,
  weatherOf,
  type GetJson,
} from './weather';

const rome = { results: [{ latitude: 41.89, longitude: 12.48 }] };
const met = (symbol: string, celsius?: number, details: Record<string, number> = {}, rain?: number) => ({
  properties: {
    timeseries: [
      {
        data: {
          instant: { details: { air_temperature: celsius, ...details } },
          next_1_hours: { summary: { symbol_code: symbol }, details: { precipitation_amount: rain } },
        },
      },
    ],
  },
});
const openMeteo = (code: number, celsius?: number, more: Record<string, number> = {}) => ({
  current: { weather_code: code, temperature_2m: celsius, ...more },
});

/** Answers each service by its address. */
const serving = (forecast: unknown, geocoding: unknown = rome): GetJson => async (url) =>
  url.includes('geocoding') ? geocoding : forecast;

const noAir = { windKmh: null, windFrom: null, hPa: null, rainMm: null };
const calm = { weather: 'sun', sky: 'clear', celsius: null, air: noAir, isDay: null, sun: null, days: [] };

describe('skyFromSymbol', () => {
  it('reads the sky from MET Norway symbols, whatever the time of day', () => {
    expect(skyFromSymbol('lightrainshowers_day')).toBe('rain');
    expect(skyFromSymbol('heavyrainandthunder')).toBe('storm');
    expect(skyFromSymbol('snow')).toBe('snow');
    expect(skyFromSymbol('sleet')).toBe('snow');
    expect(skyFromSymbol('fog')).toBe('fog');
    expect(skyFromSymbol('partlycloudy_night')).toBe('partly');
    expect(skyFromSymbol('cloudy')).toBe('cloudy');
    expect(skyFromSymbol('clearsky_night')).toBe('clear');
    expect(skyFromSymbol('fair_day')).toBe('clear');
  });

  it('knows nothing of something that is not a symbol', () => {
    expect(skyFromSymbol(undefined)).toBeUndefined();
    expect(skyFromSymbol(3)).toBeUndefined();
  });
});

describe('skyFromCode', () => {
  it('reads the sky from WMO codes', () => {
    expect(skyFromCode(0)).toBe('clear');
    expect(skyFromCode(1)).toBe('clear');
    expect(skyFromCode(2)).toBe('partly');
    expect(skyFromCode(3)).toBe('cloudy');
    expect(skyFromCode(45)).toBe('fog');
    expect(skyFromCode(53)).toBe('rain');
    expect(skyFromCode(81)).toBe('rain');
    expect(skyFromCode(95)).toBe('storm');
    expect(skyFromCode(73)).toBe('snow');
    expect(skyFromCode(86)).toBe('snow');
    expect(skyFromCode(66)).toBe('snow');
  });

  it('knows nothing of something that is not a code', () => {
    expect(skyFromCode('73')).toBeUndefined();
  });
});

describe('weatherOf', () => {
  it('keeps the village calm for cloud, fog, wind and night, and rains for a storm', () => {
    expect(['clear', 'partly', 'cloudy', 'fog', 'wind', 'night'].map((sky) => weatherOf(sky as never))).toEqual(Array(6).fill('sun'));
    expect(weatherOf('rain')).toBe('rain');
    expect(weatherOf('storm')).toBe('rain');
    expect(weatherOf('snow')).toBe('snow');
  });
});

describe('skyFrom', () => {
  it('turns a clear or partly cloudy sky into a night sky at night, from each service', () => {
    expect(skyFrom('met-norway', met('clearsky_night'))).toBe('night');
    expect(skyFrom('met-norway', met('partlycloudy_night'))).toBe('night');
    expect(skyFrom('met-norway', met('clearsky_day'))).toBe('clear');
    expect(skyFrom('met-norway', met('rain_night'))).toBe('rain');
    expect(skyFrom('open-meteo', openMeteo(0, 5, { is_day: 0 }))).toBe('night');
    expect(skyFrom('open-meteo', openMeteo(0, 5, { is_day: 1 }))).toBe('clear');
    expect(skyFrom('open-meteo', openMeteo(61, 5, { is_day: 0 }))).toBe('rain');
  });
});

describe('addresses', () => {
  it('escapes the city', () => {
    expect(geocodingUrl('São Paulo & co', 'it')).toContain('name=S%C3%A3o%20Paulo%20%26%20co');
  });

  it('asks each service in its own way, with no key', () => {
    const at = { latitude: 41.89, longitude: 12.48 };
    expect(forecastUrl('met-norway', at)).toBe('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=41.8900&lon=12.4800');
    expect(forecastUrl('open-meteo', at)).toBe('https://api.open-meteo.com/v1/forecast?latitude=41.89&longitude=12.48&current=weather_code,is_day,temperature_2m,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,sunrise,sunset&forecast_days=6&timezone=auto');
  });
});

describe('coordinatesFrom', () => {
  it('takes the place’s latitude and longitude', () => {
    expect(coordinatesFrom(rome.results[0])).toEqual({ latitude: 41.89, longitude: 12.48 });
  });

  it('finds nothing for an unknown city or odd data', () => {
    expect(coordinatesFrom(undefined)).toBeUndefined();
    expect(coordinatesFrom({})).toBeUndefined();
    expect(coordinatesFrom({ latitude: '1' })).toBeUndefined();
  });
});

describe('readingFrom', () => {
  it('reads the temperature from each service', () => {
    expect(readingFrom('met-norway', met('cloudy', -1.5), 'celsius')).toBe(-1.5);
    expect(readingFrom('open-meteo', openMeteo(3, 12), 'celsius')).toBe(12);
  });

  it('reads the wind, the pressure and the rain, the wind in km/h', () => {
    const forecast = met('rain', 7, { wind_speed: 5, wind_from_direction: 200, air_pressure_at_sea_level: 1008 }, 1.2);
    expect(readingFrom('met-norway', forecast, 'windKmh')).toBeCloseTo(18);
    expect(readingFrom('met-norway', forecast, 'windFrom')).toBe(200);
    expect(readingFrom('met-norway', forecast, 'hPa')).toBe(1008);
    expect(readingFrom('met-norway', forecast, 'rainMm')).toBe(1.2);
    const other = openMeteo(61, 7, { wind_speed_10m: 18, wind_direction_10m: 200, pressure_msl: 1008, precipitation: 1.2 });
    expect(readingFrom('open-meteo', other, 'windKmh')).toBe(18);
    expect(readingFrom('open-meteo', other, 'windFrom')).toBe(200);
    expect(readingFrom('open-meteo', other, 'hPa')).toBe(1008);
    expect(readingFrom('open-meteo', other, 'rainMm')).toBe(1.2);
  });

  it('knows nothing of a missing or odd reading', () => {
    expect(readingFrom('met-norway', met('cloudy'), 'celsius')).toBeNull();
    expect(readingFrom('met-norway', met('cloudy'), 'hPa')).toBeNull();
    expect(readingFrom('open-meteo', { current: { temperature_2m: 'cold' } }, 'celsius')).toBeNull();
    expect(readingFrom('open-meteo', null, 'celsius')).toBeNull();
  });
});

describe('daysFrom', () => {
  const hour = (time: string, celsius: number, symbol: string, rain = 0) => ({
    time,
    data: { instant: { details: { air_temperature: celsius } }, next_1_hours: { summary: { symbol_code: symbol }, details: { precipitation_amount: rain } } },
  });

  it('sums up each day from MET Norway hours: the range, the sky and the rain', () => {
    const forecast = {
      properties: {
        timeseries: [
          hour('2026-12-17T18:00:00Z', 8, 'cloudy'),
          hour('2026-12-17T19:00:00Z', 6, 'lightrain', 0.4),
          hour('2026-12-17T20:00:00Z', 5, 'rain', 1.1),
          hour('2026-12-18T09:00:00Z', 4, 'clearsky_day'),
          hour('2026-12-18T15:00:00Z', 11, 'clearsky_day'),
          hour('2026-12-19T09:00:00Z', 1, 'snow', 3),
        ],
      },
    };
    const [today, tomorrow, third, ...others] = daysFrom('met-norway', forecast);
    expect(today).toEqual({ date: '2026-12-17', sky: 'rain', minC: 5, maxC: 8, rainMm: expect.closeTo(1.5) });
    expect(tomorrow).toEqual({ date: '2026-12-18', sky: 'clear', minC: 4, maxC: 11, rainMm: 0 });
    expect(third).toEqual({ date: '2026-12-19', sky: 'snow', minC: 1, maxC: 1, rainMm: 3 });
    expect(others).toEqual([]);
  });

  it('remembers a day for its rain or snow, else for the sky that lasts longest, the cloudier winning a tie', () => {
    const day = (skies: string[]) => ({ properties: { timeseries: skies.map((symbol, at) => hour(`2026-12-17T${String(at).padStart(2, '0')}:00:00Z`, 5, symbol)) } });
    expect(daysFrom('met-norway', day(['clearsky_day', 'clearsky_day', 'cloudy', 'lightrain', 'snow']))[0]?.sky).toBe('snow');
    expect(daysFrom('met-norway', day(['clearsky_day', 'cloudy', 'rainandthunder']))[0]?.sky).toBe('storm');
    expect(daysFrom('met-norway', day(['clearsky_day', 'clearsky_day', 'cloudy']))[0]?.sky).toBe('clear');
    expect(daysFrom('met-norway', day(['clearsky_day', 'cloudy']))[0]?.sky).toBe('cloudy');
  });

  it('reads the later days of MET Norway from the six hours each entry looks ahead, once the entries are no longer hourly', () => {
    const later = (time: string, symbol: string, rain: number) => ({
      time,
      data: { instant: { details: { air_temperature: 3 } }, next_6_hours: { summary: { symbol_code: symbol }, details: { precipitation_amount: rain } } },
    });
    const forecast = { properties: { timeseries: [later('2026-12-20T00:00:00Z', 'cloudy', 0), later('2026-12-20T06:00:00Z', 'rain', 2), later('2026-12-20T12:00:00Z', 'rain', 1)] } };
    expect(daysFrom('met-norway', forecast)).toEqual([{ date: '2026-12-20', sky: 'rain', minC: 3, maxC: 3, rainMm: 3 }]);
  });

  it('gives at most today and five days', () => {
    const days = Array.from({ length: 8 }, (_, at) => hour(`2026-12-${String(17 + at)}T12:00:00Z`, at, 'cloudy'));
    expect(daysFrom('met-norway', { properties: { timeseries: days } })).toHaveLength(6);
  });

  it('reads each day from Open-Meteo', () => {
    const forecast = {
      daily: {
        time: ['2026-12-17', '2026-12-18'],
        weather_code: [61, 73],
        temperature_2m_max: [9, 1],
        temperature_2m_min: [3, -4],
        precipitation_sum: [2.5, 6],
      },
    };
    expect(daysFrom('open-meteo', forecast)).toEqual([
      { date: '2026-12-17', sky: 'rain', minC: 3, maxC: 9, rainMm: 2.5 },
      { date: '2026-12-18', sky: 'snow', minC: -4, maxC: 1, rainMm: 6 },
    ]);
  });

  it('gives no days for a forecast without them, and leaves out a day that is incomplete', () => {
    expect(daysFrom('met-norway', {})).toEqual([]);
    expect(daysFrom('open-meteo', null)).toEqual([]);
    expect(daysFrom('open-meteo', { daily: { weather_code: [0], temperature_2m_max: [9] } })).toEqual([]);
  });
});

describe('fetchWeather', () => {
  it('gives the weather and the temperature of the city from MET Norway', async () => {
    expect(await fetchWeather(serving(met('rain', 7)), { city: 'Rome', service: 'met-norway' })).toEqual({ weather: 'rain', sky: 'rain', celsius: 7, air: noAir, isDay: null, sun: expect.objectContaining({ sunrise: expect.any(Number) }), days: [] });
  });

  it('gives the weather and the temperature of the city from Open-Meteo', async () => {
    expect(await fetchWeather(serving(openMeteo(73, -2)), { city: 'Rome', service: 'open-meteo' })).toEqual({ weather: 'snow', sky: 'snow', celsius: -2, air: noAir, isDay: null, sun: null, days: [] });
  });

  it('stays calm when the service cannot be reached', async () => {
    const down: GetJson = async () => {
      throw new Error('offline');
    };
    expect(await fetchWeather(down, { city: 'Rome', service: 'met-norway' })).toEqual(calm);
  });

  it('stays calm when the city is unknown or the answer is odd', async () => {
    expect(await fetchWeather(serving(met('rain'), { results: [] }), { city: 'Nowhere', service: 'met-norway' })).toEqual(calm);
    // The sun is the place's, not the service's, so it is still known.
    expect(await fetchWeather(serving({ unexpected: true }), { city: 'Rome', service: 'met-norway' })).toEqual({ ...calm, sun: expect.any(Object) });
  });
});

describe('isDayFrom', () => {
  it('reads is_day from Open-Meteo', () => {
    expect(isDayFrom('open-meteo', { current: { is_day: 1 } })).toBe(true);
    expect(isDayFrom('open-meteo', { current: { is_day: 0 } })).toBe(false);
  });

  it('reads the symbol of MET Norway', () => {
    const symbol = (code: string) => ({ properties: { timeseries: [{ data: { next_1_hours: { summary: { symbol_code: code } } } }] } });
    expect(isDayFrom('met-norway', symbol('clearsky_day'))).toBe(true);
    expect(isDayFrom('met-norway', symbol('rain'))).toBeNull();
    expect(isDayFrom('met-norway', symbol('clearsky_night'))).toBe(false);
  });

  it('is not known without them', () => {
    expect(isDayFrom('open-meteo', {})).toBeNull();
    expect(isDayFrom('met-norway', null)).toBeNull();
  });
});

describe('sunFrom', () => {
  const here = { latitude: 48.137, longitude: 11.575 };
  const daily = { sunrise: ['2026-12-17T07:52'], sunset: ['2026-12-17T16:30'] };

  it('turns the times of the city into moments, by its offset from UTC', () => {
    expect(sunFrom('open-meteo', { utc_offset_seconds: 3600, daily }, here, 0)).toEqual({
      sunrise: Date.UTC(2026, 11, 17, 6, 52),
      sunset: Date.UTC(2026, 11, 17, 15, 30),
    });
  });

  it('is not known without the times or the offset', () => {
    expect(sunFrom('open-meteo', { daily }, here, 0)).toBeNull();
    expect(sunFrom('open-meteo', { utc_offset_seconds: 0, daily: { sunrise: ['x'], sunset: ['y'] } }, here, 0)).toBeNull();
  });

  it('is worked out from the place for MET Norway, which gives none', () => {
    const sun = sunFrom('met-norway', {}, here, Date.UTC(2026, 11, 17, 21))!;
    expect(sun.sunset - sun.sunrise).toBeGreaterThan(7 * 3_600_000);
    expect(sun.sunset - sun.sunrise).toBeLessThan(10 * 3_600_000);
  });
});

describe('the town meant by the city setting', () => {
  it('is the biggest of that name in either language, not a country or a hamlet', async () => {
    const found = {
      it: [{ name: 'Roma', feature_code: 'PPLC', population: 2000000, latitude: 41.89, longitude: 12.51 }],
      en: [{ name: 'Romania', feature_code: 'PCLI', population: 19000000, latitude: 46, longitude: 25 }, { name: 'Roma', feature_code: 'PPLA2', population: 3000, latitude: 47.8, longitude: 26.6 }],
    };
    const asked: string[] = [];
    await fetchWeather(async (url) => (asked.push(url), url.includes('geocoding') ? { results: found[new URL(url).searchParams.get('language') as 'it' | 'en'] } : {}), { city: 'Roma', service: 'met-norway' });

    expect(asked.at(-1)).toContain('lat=41.8900&lon=12.5100');
  });
});
