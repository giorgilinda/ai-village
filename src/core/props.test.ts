import { describe, expect, it } from 'vitest';
import { COLD_BELOW_C, HANDFUL_MS, HANDFULS, handfulFor, propsFor, seasonOf, summerHatFor } from './props';

describe('seasonOf', () => {
  it('follows the calendar months', () => {
    expect(seasonOf(new Date(2026, 0, 15))).toBe('winter');
    expect(seasonOf(new Date(2026, 2, 1))).toBe('spring');
    expect(seasonOf(new Date(2026, 4, 31))).toBe('spring');
    expect(seasonOf(new Date(2026, 5, 1))).toBe('summer');
    expect(seasonOf(new Date(2026, 7, 31))).toBe('summer');
    expect(seasonOf(new Date(2026, 8, 1))).toBe('autumn');
    expect(seasonOf(new Date(2026, 10, 30))).toBe('autumn');
    expect(seasonOf(new Date(2026, 11, 1))).toBe('winter');
  });
});

describe('summerHatFor', () => {
  it('is always the same for the same character', () => {
    expect(summerHatFor('matt')).toBe(summerHatFor('matt'));
  });

  it('gives both hats to someone', () => {
    const hats = new Set(['a', 'b', 'c', 'd'].map(summerHatFor));
    expect(hats).toEqual(new Set(['baseball-cap', 'straw-hat']));
  });
});

const sun = (celsius: number | null = null) => ({ weather: 'sun' as const, celsius });
const rain = (celsius: number | null = null) => ({ weather: 'rain' as const, celsius });
const snow = (celsius: number | null = null) => ({ weather: 'snow' as const, celsius });

describe('propsFor', () => {
  it('goes by the season when the temperature is not known', () => {
    for (const season of ['spring', 'summer'] as const) {
      expect(propsFor('matt', sun(), season, false)).toEqual([summerHatFor('matt')]);
    }
    for (const season of ['autumn', 'winter'] as const) {
      expect(propsFor('matt', sun(), season, false)).toEqual(['scarf', 'winter-hat']);
    }
  });

  it('goes by the temperature when it is known, whatever the season', () => {
    expect(propsFor('matt', sun(18), 'winter', false)).toEqual([summerHatFor('matt')]);
    expect(propsFor('matt', sun(3), 'summer', false)).toEqual(['scarf', 'winter-hat']);
    expect(propsFor('matt', sun(COLD_BELOW_C - 0.1), 'spring', false)).toEqual(['scarf', 'winter-hat']);
    expect(propsFor('matt', sun(COLD_BELOW_C), 'winter', false)).toEqual([summerHatFor('matt')]);
  });

  it('opens an umbrella in rain and snow, in front of the rest', () => {
    expect(propsFor('matt', rain(20), 'summer', false)).toEqual(['umbrella']);
    expect(propsFor('matt', snow(-2), 'winter', false)).toEqual(['scarf', 'winter-hat', 'umbrella']);
  });

  it('takes the hats, the scarf and the umbrella off indoors', () => {
    expect(propsFor('matt', rain(2), 'winter', true)).toEqual([]);
    expect(propsFor('matt', sun(25), 'summer', true)).toEqual([]);
  });
});

describe('handfulFor', () => {
  const turns = (celsius: number | null, seed = 1) => Array.from({ length: 400 }, (_, turn) => handfulFor('matt', turn * HANDFUL_MS, seed, celsius, 'summer'));

  it('gives now one thing, now another, and now nothing', () => {
    expect(new Set(turns(20))).toEqual(new Set([null, ...HANDFULS]));
  });

  it('keeps to one thing for a while', () => {
    let changes = 0;
    for (let ms = 1000; ms <= HANDFUL_MS * 10; ms += 1000) {
      if (handfulFor('matt', ms, 1, 20, 'summer') !== handfulFor('matt', ms - 1000, 1, 20, 'summer')) changes += 1;
    }
    expect(changes).toBeLessThanOrEqual(10);
  });

  it('differs from one visit to another, and from one character to another', () => {
    expect(turns(20, 2)).not.toEqual(turns(20, 1));
    const ids = ['player', 'follower', 'bodyguard', 'weather', 'spa', 'radio', 'cinema'];
    expect(new Set(ids.map((id) => handfulFor(id, 0, 1, 20, 'summer'))).size).toBeGreaterThan(1);
  });

  it('has no ice cream in the cold', () => {
    expect(turns(COLD_BELOW_C - 1)).not.toContain('icecream');
  });
});
