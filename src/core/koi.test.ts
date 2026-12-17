import { describe, expect, it } from 'vitest';
import { koiAt, type Pond } from './koi';

const pond: Pond = { x: 100, y: 50, radiusX: 20, radiusY: 4 };

describe('a koi in a pond', () => {
  it('swims round the pond, back where it began after a lap', () => {
    const start = koiAt(pond, { lapSeconds: 10, phase: 0, clockwise: true }, 0);
    const lap = koiAt(pond, { lapSeconds: 10, phase: 0, clockwise: true }, 10);
    expect(lap.x).toBeCloseTo(start.x);
    expect(lap.y).toBeCloseTo(start.y);
  });

  it('stays inside the pond', () => {
    for (let seconds = 0; seconds < 20; seconds += 0.5) {
      const { x, y } = koiAt(pond, { lapSeconds: 10, phase: 0.3, clockwise: false }, seconds);
      expect(((x - pond.x) / pond.radiusX) ** 2 + ((y - pond.y) / pond.radiusY) ** 2).toBeCloseTo(1);
    }
  });

  it('heads right where it is at the top of a clockwise lap, and left at the bottom', () => {
    // A quarter lap in, clockwise from the right-hand end, it is at the bottom of the pond, heading left.
    expect(Math.cos(koiAt(pond, { lapSeconds: 8, phase: 0, clockwise: true }, 2).heading)).toBeLessThan(0);
    expect(Math.cos(koiAt(pond, { lapSeconds: 8, phase: 0, clockwise: true }, 6).heading)).toBeGreaterThan(0);
  });

  it('goes the other way round when it is not clockwise', () => {
    const turning = koiAt(pond, { lapSeconds: 8, phase: 0, clockwise: true }, 1);
    const against = koiAt(pond, { lapSeconds: 8, phase: 0, clockwise: false }, 1);
    expect(against.y).toBeCloseTo(2 * pond.y - turning.y);
  });

  it('starts a lap part of the way round by its phase, so that two koi are not together', () => {
    const one = koiAt(pond, { lapSeconds: 10, phase: 0, clockwise: true }, 0);
    const other = koiAt(pond, { lapSeconds: 10, phase: 0.5, clockwise: true }, 0);
    expect(other.x).toBeCloseTo(2 * pond.x - one.x);
  });
});
