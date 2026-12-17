import { describe, expect, it } from 'vitest';
import { birdAt, type BirdsConfig } from './birds';

const config: BirdsConfig = {
  image: 'birds.png',
  frame: { width: 16, height: 14 },
  framesPerSecond: 10,
  slots: 3,
  kinds: 2,
  speed: { min: 30, max: 50 },
  wait: { min: 0, max: 60 },
  sky: { min: 100, max: 400 },
};
const sightings = (slot: number, seed: number) =>
  Array.from({ length: 2000 }, (_, second) => birdAt(config, 1000, slot, seed, second));

describe('birdAt', () => {
  it('is the same for the same seed, slot and time', () => {
    expect(sightings(0, 7)).toEqual(sightings(0, 7));
  });

  it('differs between seeds and between slots', () => {
    expect(sightings(0, 7)).not.toEqual(sightings(0, 8));
    expect(sightings(0, 7)).not.toEqual(sightings(1, 7));
  });

  it('is away part of the time and in the sky part of it', () => {
    const seen = sightings(0, 7).filter((bird) => bird !== null);
    expect(seen.length).toBeGreaterThan(100);
    expect(seen.length).toBeLessThan(1900);
  });

  it('flies at a height, a kind and a side within the bounds', () => {
    for (const bird of sightings(2, 3).filter((seen) => seen !== null)) {
      expect(bird.y).toBeGreaterThanOrEqual(100);
      expect(bird.y).toBeLessThanOrEqual(400);
      expect([0, 1]).toContain(bird.kind);
      expect(bird.x).toBeGreaterThanOrEqual(-40);
      expect(bird.x).toBeLessThanOrEqual(1040);
    }
  });

  it('moves one way across the map and is flipped when it goes left', () => {
    const seen = sightings(0, 7).filter((bird) => bird !== null);
    const [first, second] = seen;
    expect(first!.flipped).toBe(second!.x < first!.x);
    expect(second!.x).not.toBe(first!.x);
  });

  it('uses both directions and both kinds over time', () => {
    const seen = [0, 1, 2].flatMap((slot) => sightings(slot, 5)).filter((bird) => bird !== null);
    expect(new Set(seen.map((bird) => bird.flipped))).toEqual(new Set([true, false]));
    expect(new Set(seen.map((bird) => bird.kind))).toEqual(new Set([0, 1]));
  });
});
