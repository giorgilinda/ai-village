import { describe, expect, it } from 'vitest';
import { propsFor, seasonOf, summerHatFor } from './props';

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

describe('propsFor', () => {
  it('gives a summer hat in sun in spring and summer', () => {
    for (const season of ['spring', 'summer'] as const) {
      expect(propsFor('matt', 'sun', season, false)).toEqual([summerHatFor('matt')]);
    }
  });

  it('gives a scarf and a winter hat in autumn and winter, whatever the weather', () => {
    for (const season of ['autumn', 'winter'] as const) {
      expect(propsFor('matt', 'sun', season, false)).toEqual(['scarf', 'winter-hat']);
    }
  });

  it('opens an umbrella in rain and snow, in front of the rest', () => {
    expect(propsFor('matt', 'rain', 'summer', false)).toEqual(['umbrella']);
    expect(propsFor('matt', 'snow', 'winter', false)).toEqual(['scarf', 'winter-hat', 'umbrella']);
  });

  it('keeps the umbrella closed indoors', () => {
    expect(propsFor('matt', 'rain', 'winter', true)).toEqual(['scarf', 'winter-hat']);
  });
});
