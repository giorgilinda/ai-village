import { describe, expect, it } from 'vitest';
import { polarDayAt, sunAt } from './sun';

const MINUTE = 60_000;
const munich = { latitude: 48.137, longitude: 11.575 };

describe('sunAt', () => {
  it('gives the sunrise and sunset of Munich in mid December, in UTC', () => {
    const sun = sunAt(munich, Date.UTC(2026, 11, 17, 21, 24))!;
    expect(Math.abs(sun.sunrise - Date.UTC(2026, 11, 17, 6, 44))).toBeLessThan(20 * MINUTE);
    expect(Math.abs(sun.sunset - Date.UTC(2026, 11, 17, 15, 23))).toBeLessThan(20 * MINUTE);
  });

  it('gives the longer days of summer', () => {
    const sun = sunAt(munich, Date.UTC(2026, 5, 21, 12))!;
    expect(Math.abs(sun.sunrise - Date.UTC(2026, 5, 21, 3, 15))).toBeLessThan(20 * MINUTE);
    expect(Math.abs(sun.sunset - Date.UTC(2026, 5, 21, 19, 30))).toBeLessThan(20 * MINUTE);
  });

  it('gives nothing where the sun does not set', () => {
    expect(sunAt({ latitude: 78.2, longitude: 15.6 }, Date.UTC(2026, 5, 21, 12))).toBeNull();
    expect(sunAt({ latitude: 78.2, longitude: 15.6 }, Date.UTC(2026, 11, 21, 12))).toBeNull();
  });
});

describe('polarDayAt', () => {
  const svalbard = { latitude: 78.2, longitude: 15.6 };

  it('says whether the sun is up all day or not at all, where it does not rise and set', () => {
    expect(polarDayAt(svalbard, Date.UTC(2026, 5, 21, 12))).toBe(true);
    expect(polarDayAt(svalbard, Date.UTC(2026, 11, 21, 12))).toBe(false);
  });

  it('says nothing where the sun rises and sets', () => {
    expect(polarDayAt(munich, Date.UTC(2026, 11, 17, 12))).toBeNull();
  });
});
