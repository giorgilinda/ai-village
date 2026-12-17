import { describe, expect, it } from 'vitest';
import { firefliesAfter, firefliesWanted, fireflyAt, fireflyHomes, FIREFLY_FADE_MS } from './fireflies';

const config = { minCelsius: 12 };
const mild = { weather: 'sun' as const, celsius: 18 };

describe('firefliesWanted', () => {
  it('has none by day and all of them in the dark of a warm, dry night', () => {
    expect(firefliesWanted(mild, 0, config)).toBe(0);
    expect(firefliesWanted(mild, 0.5, config)).toBe(0);
    expect(firefliesWanted(mild, 1, config)).toBe(1);
  });

  it('brings them out as the dark deepens', () => {
    const early = firefliesWanted(mild, 0.6, config);
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(firefliesWanted(mild, 0.8, config));
  });

  it('keeps them in while it rains or snows, or when it is cold', () => {
    expect(firefliesWanted({ ...mild, weather: 'rain' }, 1, config)).toBe(0);
    expect(firefliesWanted({ ...mild, weather: 'snow' }, 1, config)).toBe(0);
    expect(firefliesWanted({ ...mild, celsius: 5 }, 1, config)).toBe(0);
    expect(firefliesWanted({ ...mild, celsius: 12 }, 1, config)).toBe(1);
  });

  it('lets them out when the temperature is not known', () => {
    expect(firefliesWanted({ ...mild, celsius: null }, 1, config)).toBe(1);
  });
});

describe('firefliesAfter', () => {
  it('moves towards what is wanted and stops there', () => {
    expect(firefliesAfter(0, 1, FIREFLY_FADE_MS / 2)).toBeCloseTo(0.5);
    expect(firefliesAfter(0.9, 1, FIREFLY_FADE_MS)).toBe(1);
    expect(firefliesAfter(1, 0, FIREFLY_FADE_MS / 4)).toBeCloseTo(0.75);
    expect(firefliesAfter(0.1, 0, FIREFLY_FADE_MS)).toBe(0);
    expect(firefliesAfter(0.4, 0.4, 1000)).toBe(0.4);
  });
});

describe('fireflyHomes', () => {
  const size = { width: 960, height: 1920 };

  it('is the same for the same seed and differs between seeds', () => {
    expect(fireflyHomes(10, size, 3, () => true)).toEqual(fireflyHomes(10, size, 3, () => true));
    expect(fireflyHomes(10, size, 3, () => true)).not.toEqual(fireflyHomes(10, size, 4, () => true));
  });

  it('keeps to the spots that are usable, and to the map', () => {
    const homes = fireflyHomes(20, size, 3, ({ x }) => x < 100);
    expect(homes).toHaveLength(20);
    for (const { x, y } of homes) {
      expect(x).toBeLessThan(100);
      expect(y).toBeLessThan(1920);
    }
  });

  it('gives up with fewer when almost nowhere is usable', () => {
    expect(fireflyHomes(20, size, 3, () => false)).toEqual([]);
  });
});

describe('fireflyAt', () => {
  const home = { x: 300, y: 400 };

  it('is the same for the same home, index, seed and time', () => {
    expect(fireflyAt(home, 1, 9, 50)).toEqual(fireflyAt(home, 1, 9, 50));
  });

  it('wanders near its home without leaving it far behind', () => {
    for (let second = 0; second < 600; second += 3) {
      const { x, y } = fireflyAt(home, 2, 9, second);
      expect(Math.abs(x - home.x)).toBeLessThanOrEqual(40);
      expect(Math.abs(y - home.y)).toBeLessThanOrEqual(40);
    }
  });

  it('blinks: bright at times and dark at others, always between 0 and 1', () => {
    const glows = Array.from({ length: 300 }, (_, i) => fireflyAt(home, 4, 9, i * 0.25).glow);
    expect(glows.some((glow) => glow > 0.9)).toBe(true);
    expect(glows.some((glow) => glow === 0)).toBe(true);
    expect(glows.every((glow) => glow >= 0 && glow <= 1)).toBe(true);
  });

  it('moves each firefly differently', () => {
    expect(fireflyAt(home, 0, 9, 20)).not.toEqual(fireflyAt(home, 1, 9, 20));
  });
});
