import { describe, expect, it } from 'vitest';
import { CALM_CONDITIONS, type Conditions } from './weather';
import { weatherReplies } from './weather-talk';

const real: Conditions = {
  weather: 'rain',
  sky: 'rain',
  celsius: 7.4,
  air: { windKmh: 18.2, windFrom: 200, hPa: 1008.4, rainMm: 1 },
  isDay: true,
  sun: null,
  days: [
    { date: '2026-12-17', sky: 'rain', minC: 5, maxC: 9, rainMm: 3.26 },
    { date: '2026-12-18', sky: 'cloudy', minC: 2, maxC: 12, rainMm: 0 },
  ],
};
const ask = (conditions: Conditions, question: string) => weatherReplies(() => conditions)(question).text;

describe('the weather director', () => {
  it('tells how it is now, in both languages', () => {
    expect(ask(real, 'weather-now').en).toBe('Now: rain, 7°C. Wind from the south at 18 km/h. Pressure 1008 hPa.');
    expect(ask(real, 'weather-now').it).toBe('Adesso: pioggia, 7°C. Vento da sud a 18 km/h. Pressione 1008 hPa.');
  });

  it('leaves out what it does not know', () => {
    const little = { ...real, celsius: null, air: { windKmh: null, windFrom: null, hPa: null, rainMm: null } };
    expect(ask(little, 'weather-now').en).toBe('Now: rain.');
  });

  it('tells today and tomorrow, with the rain when there is some', () => {
    expect(ask(real, 'weather-today').en).toBe('Today: rain, between 5° and 9°. About 3.3 mm of water will fall.');
    expect(ask(real, 'weather-tomorrow').it).toBe('Domani: nuvoloso, tra 2° e 12°.');
  });

  it('says so when a day has no forecast', () => {
    const only = { ...real, days: [real.days[0]!] };
    expect(ask(only, 'weather-tomorrow').en).toBe('I have no forecast for tomorrow.');
  });

  it('names the sky as the screen does', () => {
    const windy = { ...real, weather: 'sun' as const, sky: 'cloudy' as const, air: { ...real.air, windKmh: 50 } };
    expect(ask(windy, 'weather-now').en).toMatch(/^Now: windy, 7°C/);
    expect(ask({ ...real, days: [{ ...real.days[0]!, sky: 'storm' }, real.days[1]!] }, 'weather-today').it).toContain('temporale');
  });

  it('says whether to take an umbrella', () => {
    expect(ask(real, 'weather-umbrella').en).toBe('Yes, take it: there is rain today.');
    expect(ask({ ...real, weather: 'sun', sky: 'clear', days: [real.days[1]!] }, 'weather-umbrella').en).toBe('No, it stays dry today.');
  });

  it('says calmly that it cannot see the sky when nothing is known', () => {
    expect(ask(CALM_CONDITIONS, 'weather-now').en).toContain("can't see the sky");
    expect(ask(CALM_CONDITIONS, 'weather-umbrella').it).toContain('Non riesco');
  });

  it('follows the conditions as they change', () => {
    let conditions = CALM_CONDITIONS;
    const replies = weatherReplies(() => conditions);
    expect(replies('weather-now').text.en).toContain("can't see");
    conditions = real;
    expect(replies('weather-now').text.en).toContain('Now: rain');
  });
});
