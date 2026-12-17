import { describe, expect, it } from 'vitest';
import { leaveTrail, noTrail, printFrame, type FootprintsConfig, type Trail } from './footprints';
import type { Facing, Point } from './village';

const config: FootprintsConfig = { image: 'footprints.png', frame: { width: 12, height: 12 }, stride: 10, lifetimeMs: 3000, max: 5 };

/** Walks the feet through these points, a tenth of a second apart. */
function walk(points: Point[], facing: Facing = 'down', from: Trail = noTrail): Trail {
  return points.reduce((trail, feet) => leaveTrail(trail, feet, facing, 100, config), from);
}

const along = (count: number, step = 5): Point[] => Array.from({ length: count + 1 }, (_, i) => ({ x: 0, y: i * step }));

describe('leaveTrail', () => {
  it('leaves a print every stride walked', () => {
    // 40 pixels in steps of 5: the first point only marks the start.
    const trail = walk(along(8));

    expect(trail.prints.map(({ y }) => y)).toEqual([10, 20, 30, 40]);
  });

  it('leaves nothing while standing still', () => {
    const trail = walk(Array.from({ length: 30 }, () => ({ x: 50, y: 50 })));

    expect(trail.prints).toEqual([]);
  });

  it('puts the feet one after the other, either side of the middle', () => {
    const trail = walk(along(4));

    expect(trail.prints.map(({ foot, x }) => [foot, x])).toEqual([[0, -4], [1, 4]]);
  });

  it('puts the feet one behind the other when walking sideways', () => {
    const trail = walk([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }], 'right');

    expect(trail.prints.map(({ y }) => y)).toEqual([-3, 3]);
  });

  it('fades the oldest first and removes each after its lifetime', () => {
    const walked = walk(along(4));
    expect(walked.prints).toHaveLength(2);

    // Nobody moves any more: the prints still go, the first one first.
    const later = leaveTrail(walked, null, 'down', 2000, config);
    expect(later.prints).toHaveLength(2);
    const afterOne = leaveTrail({ ...later, prints: [{ ...later.prints[0]!, ageMs: 2900 }, later.prints[1]!] }, null, 'down', 200, config);
    expect(afterOne.prints.map(({ foot }) => foot)).toEqual([1]);
    expect(leaveTrail(afterOne, null, 'down', 3000, config).prints).toEqual([]);
  });

  it('removes the prints of someone who stands still, in the end', () => {
    const still = Array.from({ length: 31 }, () => ({ x: 0, y: 20 }));

    expect(walk(still, 'down', walk(along(4))).prints).toEqual([]);
  });

  it('keeps only the newest prints up to the maximum', () => {
    const trail = walk(along(40));

    expect(trail.prints).toHaveLength(config.max);
    expect(trail.prints.at(-1)!.y).toBe(200);
  });

  it('leaves none off the snow, and none for a jump such as coming out of a room', () => {
    const started = walk(along(2));
    const off = leaveTrail(started, null, 'down', 100, config);
    expect(off.last).toBeNull();

    // Back on the snow far away: the first point marks the start again.
    const back = walk([{ x: 900, y: 900 }, { x: 905, y: 900 }], 'right', off);
    expect(back.prints).toHaveLength(off.prints.length);
    expect(walk([{ x: 0, y: 0 }, { x: 500, y: 0 }]).prints).toEqual([]);
  });
});

describe('printFrame', () => {
  const print = (facing: Facing, foot: 0 | 1, ageMs: number) => ({ x: 0, y: 0, facing, foot, ageMs });

  it('picks the pair of the direction walked, and the foot', () => {
    expect(printFrame(print('down', 0, 0), config)).toBe(0);
    expect(printFrame(print('down', 1, 0), config)).toBe(1);
    expect(printFrame(print('up', 0, 0), config)).toBe(2);
    expect(printFrame(print('left', 1, 0), config)).toBe(5);
    expect(printFrame(print('right', 0, 0), config)).toBe(6);
  });

  it('goes to a lighter row as the print ages', () => {
    expect(printFrame(print('down', 0, 1100), config)).toBe(8);
    expect(printFrame(print('down', 0, 2900), config)).toBe(16);
  });
});
