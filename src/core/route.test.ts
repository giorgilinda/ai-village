import { describe, expect, it } from 'vitest';
import { clearBetween } from './follower';
import { routeTo } from './route';

const body = { width: 32, height: 16 };
const map = { width: 320, height: 320 };
const tile = 32;

describe('routeTo', () => {
  it('goes straight where nothing is in the way', () => {
    expect(routeTo(body, { x: 48, y: 48 }, { x: 240, y: 48 }, [], map, tile)).toEqual([{ x: 240, y: 48 }]);
  });

  it('goes around a wall that is in the way, ending where it was asked to', () => {
    const wall = { x: 128, y: 0, width: 32, height: 224 };
    const from = { x: 48, y: 48 };
    const to = { x: 240, y: 48 };
    const route = routeTo(body, from, to, [wall], map, tile)!;
    expect(route.length).toBeGreaterThan(1);
    expect(route.at(-1)).toEqual(to);
    // Every leg of it is clear.
    [from, ...route].slice(1).forEach((point, index) => {
      expect(clearBetween(body, [from, ...route][index]!, point, [wall])).toBe(true);
    });
  });

  it('is none when the way is shut', () => {
    const wall = { x: 128, y: 0, width: 32, height: 320 };
    expect(routeTo(body, { x: 48, y: 48 }, { x: 240, y: 48 }, [wall], map, tile)).toBeNull();
  });

  it('is none for a place inside a wall', () => {
    const wall = { x: 192, y: 0, width: 128, height: 320 };
    expect(routeTo(body, { x: 48, y: 48 }, { x: 240, y: 48 }, [wall], map, tile)).toBeNull();
  });

  it('squeezes through a gap one tile wide', () => {
    const walls = [
      { x: 128, y: 0, width: 32, height: 128 },
      { x: 128, y: 160, width: 32, height: 160 },
    ];
    const route = routeTo(body, { x: 48, y: 48 }, { x: 240, y: 48 }, walls, map, tile);
    expect(route).not.toBeNull();
  });
});
