import { describe, expect, it } from 'vitest';
import { perchedAt } from './perching';

const resting = { kinds: 2, frames: 4 };
const sightings = (slot: number, seed: number, step = 1) =>
  Array.from({ length: 4000 }, (_, i) => perchedAt(resting, slot, seed, i * step));

describe('perchedAt', () => {
  it('is the same for the same seed, slot and time', () => {
    expect(sightings(0, 7)).toEqual(sightings(0, 7));
  });

  it('differs between seeds and between slots', () => {
    expect(sightings(0, 7)).not.toEqual(sightings(0, 8));
    expect(sightings(0, 7)).not.toEqual(sightings(1, 7));
  });

  it('is empty part of the time and taken part of it', () => {
    const taken = sightings(0, 7, 10).filter((seen) => seen !== null);
    expect(taken.length).toBeGreaterThan(1000);
    expect(taken.length).toBeLessThan(3500);
  });

  it('keeps to the kinds and frames it has, mostly at rest', () => {
    const taken = sightings(3, 5).filter((seen) => seen !== null);
    for (const { kind, frame } of taken) {
      expect([0, 1]).toContain(kind);
      expect([0, 1, 2, 3]).toContain(frame);
    }
    expect(taken.filter(({ frame }) => frame === 0).length).toBeGreaterThan(taken.length / 2);
    expect(taken.some(({ frame }) => frame > 0)).toBe(true);
  });

  it('stays on one kind and one side during a stay', () => {
    const during = Array.from({ length: 80 }, (_, second) => perchedAt(resting, 0, 7, 90 + second)).filter((seen) => seen !== null);
    expect(new Set(during.map(({ kind, flipped }) => `${kind}${flipped}`)).size).toBeLessThanOrEqual(1);
  });

  it('has only the resting frame when the sheet has one', () => {
    const seen = Array.from({ length: 500 }, (_, i) => perchedAt({ kinds: 1, frames: 1 }, 0, 1, i)).filter((s) => s !== null);
    expect(seen.every(({ frame }) => frame === 0)).toBe(true);
  });
});
