// Birds crossing the sky: where each one is at a given moment. Pure, so the scene only draws what this says.
// Nothing is stored: a bird's whole day follows from the seed, its slot and the time.

import type { Animation, Point } from './village';

export interface Range {
  min: number;
  max: number;
}

/** The sheet has a row of frames for each kind of bird, all facing right. */
export interface BirdsConfig extends Animation {
  /** How many birds, each in a slot of its own. */
  slots: number;
  /** How many rows of the sheet, so how many kinds of bird. */
  kinds: number;
  /** Map pixels per second. */
  speed: Range;
  /** Seconds a slot's bird stays away between one crossing and the next. */
  wait: Range;
  /** The heights, in map pixels, a bird may fly at. */
  sky: Range;
}

export interface BirdAt extends Point {
  /** Which row of the sheet. */
  kind: number;
  /** Facing left, so the picture is flipped. */
  flipped: boolean;
}

/** How far past each edge of the map a bird goes before it is gone, so that it enters and leaves unseen. */
const MARGIN = 40;

/** A stream of numbers from 0 up to 1, the same for the same seed. */
function randoms(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const between = ({ min, max }: Range, random: number): number => min + (max - min) * random;

/**
 * Where the bird of a slot is `seconds` after the start, or none while it is away. Time is cut into turns
 * as long as the longest wait plus the slowest crossing. In each turn the bird waits a while, then picks a
 * kind, a height, a direction and a speed, and flies across the map once.
 */
export function birdAt(config: BirdsConfig, mapWidth: number, slot: number, seed: number, seconds: number): BirdAt | null {
  const span = mapWidth + 2 * MARGIN;
  const turn = config.wait.max + span / config.speed.min;
  const count = Math.floor(seconds / turn);
  const random = randoms(seed + slot * 7919 + count * 104729);
  const wait = between({ min: 0, max: config.wait.max }, random());
  const speed = between(config.speed, random());
  const kind = Math.min(config.kinds - 1, Math.floor(random() * config.kinds));
  const y = between(config.sky, random());
  const right = random() < 0.5;
  const along = (seconds - count * turn - wait) * speed;
  if (along < 0 || along > span) return null;
  return { x: (right ? along : span - along) - MARGIN, y, kind, flipped: !right };
}
