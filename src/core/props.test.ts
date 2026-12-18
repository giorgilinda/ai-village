import { describe, expect, it } from 'vitest';
import { COLD_BELOW_C, DYES, dyeFor, dyePixels, HANDFUL_MS, HANDFULS, handfulFor, heldOffset, propsFor, skinPixels, seasonOf, summerHatFor } from './props';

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

  it('has empty hands most of the time', () => {
    const empty = turns(20).filter((item) => item === null).length / turns(20).length;
    expect(empty).toBeGreaterThan(0.65);
    expect(empty).toBeLessThan(0.85);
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
    expect(new Set(ids.map((id) => Array.from({ length: 20 }, (_, turn) => handfulFor(id, turn * HANDFUL_MS, 1, 20, 'summer')).join())).size).toBeGreaterThan(1);
  });

  it('has no ice cream in the cold', () => {
    expect(turns(COLD_BELOW_C - 1)).not.toContain('icecream');
  });
});

describe('dyeFor', () => {
  const days = Array.from({ length: 200 }, (_, day) => new Date(2027, 0, 1 + day));

  it('keeps the colour for a day, and brings all of them in time', () => {
    expect(dyeFor('matt', new Date(2027, 0, 1, 8))).toBe(dyeFor('matt', new Date(2027, 0, 1, 23)));
    expect(new Set(days.map((day) => dyeFor('matt', day)))).toEqual(new Set(Object.keys(DYES)));
  });

  it('differs from one character to another', () => {
    expect(days.map((day) => dyeFor('matt', day))).not.toEqual(days.map((day) => dyeFor('player', day)));
  });
});

describe('dyePixels', () => {
  it('changes the coloured parts and leaves the rest', () => {
    // A red, a dark red and the cream of the scarf.
    const pixels = new Uint8ClampedArray([0xc4, 0x44, 0x40, 255, 0x9c, 0x36, 0x33, 255, 0xf0, 0xe6, 0xcc, 255]);
    dyePixels(pixels, 'scarf', 'blue');
    expect([...pixels]).toEqual([0x60, 0x74, 0xac, 255, 0x46, 0x55, 0x87, 255, 0xf0, 0xe6, 0xcc, 255]);
  });
});

describe('heldOffset', () => {
  // The sheets have the thumb at (24, 22) from the front and (8, 29) from the left; sitting, at (24, 30) and (8, 33).
  it('brings what is held to the raised hand, seen from the front', () => {
    expect(heldOffset('down', false)).toEqual({ x: -9, y: 8 });
    expect(heldOffset('down', true)).toEqual({ x: -9, y: 4 });
  });

  it('holds it up and forward from the side, so that the hand shows under it', () => {
    for (const sitting of [false, true]) {
      expect(heldOffset('left', sitting)).toEqual({ x: -3, y: -3 });
      expect(heldOffset('right', sitting)).toEqual({ x: 3, y: -3 });
    }
  });

  it('shows nothing from behind, where no hand is seen', () => {
    expect(heldOffset('up', false)).toBeNull();
    expect(heldOffset('up', true)).toBeNull();
  });
});

describe('skinPixels', () => {
  it('gives the thumb on what is held the skin of its holder, and leaves the rest', () => {
    const pixels = new Uint8ClampedArray([0xe2, 0xb2, 0x8c, 255, 0x2f, 0x26, 0x32, 255]);
    skinPixels(pixels, '#966850');
    expect([...pixels]).toEqual([0x96, 0x68, 0x50, 255, 0x2f, 0x26, 0x32, 255]);
  });
});
