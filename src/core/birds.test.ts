import { describe, expect, it } from 'vitest';
import { birdAt, type Flight } from './birds';

const flight: Flight = { kind: 0, y: 100, speed: 100, start: 0, direction: 'right' };

describe('birdAt', () => {
  it('starts off the left edge and moves right at its speed', () => {
    expect(birdAt(flight, 1000, 0)).toEqual({ x: -40, y: 100, flipped: false });
    expect(birdAt(flight, 1000, 2).x).toBe(160);
  });

  it('comes back in from the other side after leaving', () => {
    // The way across is 1080 pixels long, including the margins.
    expect(birdAt(flight, 1000, 10.8).x).toBe(-40);
    expect(birdAt(flight, 1000, 11).x).toBe(-20);
  });

  it('flies the other way, flipped, when it goes left', () => {
    const left = birdAt({ ...flight, direction: 'left' }, 1000, 2);
    expect(left).toEqual({ x: 840, y: 100, flipped: true });
  });

  it('starts part of the way along, so that birds are spread out', () => {
    expect(birdAt({ ...flight, start: 0.5 }, 1000, 0).x).toBe(500);
  });
});
