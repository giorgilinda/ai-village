import { describe, expect, it } from 'vitest';
import { darknessAfter, darknessAt, DARK_EASE_MS, DUSK_MS } from './night';

const HOUR = 60 * 60_000;
const sun = { sunrise: 8 * HOUR, sunset: 17 * HOUR };
const city = { sun, isDay: null };

describe('darknessAt', () => {
  it('is day between sunrise and sunset', () => {
    expect(darknessAt(city, 12 * HOUR)).toBe(0);
    expect(darknessAt(city, 8 * HOUR)).toBe(0);
  });

  it('is night in the small hours and late in the evening', () => {
    expect(darknessAt(city, 3 * HOUR)).toBe(1);
    expect(darknessAt(city, 22 * HOUR)).toBe(1);
  });

  it('darkens slowly after sunset', () => {
    expect(darknessAt(city, 17 * HOUR)).toBe(0);
    expect(darknessAt(city, 17 * HOUR + DUSK_MS / 2)).toBe(0.5);
    expect(darknessAt(city, 17 * HOUR + DUSK_MS)).toBe(1);
  });

  it('lightens slowly up to sunrise', () => {
    expect(darknessAt(city, 8 * HOUR - DUSK_MS / 2)).toBe(0.5);
    expect(darknessAt(city, 8 * HOUR - DUSK_MS)).toBe(1);
  });

  it('follows the same hours on the days after the one the times are for', () => {
    expect(darknessAt(city, 24 * HOUR + 12 * HOUR)).toBe(0);
    expect(darknessAt(city, 24 * HOUR + 22 * HOUR)).toBe(1);
    expect(darknessAt(city, 24 * HOUR + 8 * HOUR - DUSK_MS / 2)).toBe(0.5);
  });

  it('goes by whether it is day when there are no sun times', () => {
    expect(darknessAt({ sun: null, isDay: false }, 12 * HOUR)).toBe(1);
    expect(darknessAt({ sun: null, isDay: true }, 3 * HOUR)).toBe(0);
  });

  it('is day when nothing is known', () => {
    expect(darknessAt({ sun: null, isDay: null }, 3 * HOUR)).toBe(0);
  });
});

describe('darknessAfter', () => {
  it('darkens and lightens a little at a time', () => {
    expect(darknessAfter(0, 1, DARK_EASE_MS / 4)).toBe(0.25);
    expect(darknessAfter(1, 0, DARK_EASE_MS / 2)).toBe(0.5);
  });

  it('stops at the dark it should have', () => {
    expect(darknessAfter(0.9, 1, DARK_EASE_MS)).toBe(1);
    expect(darknessAfter(0.1, 0, DARK_EASE_MS)).toBe(0);
    expect(darknessAfter(0.4, 0.4, 100)).toBe(0.4);
  });
});
