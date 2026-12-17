// Creatures sitting still on a tree or a roof: who is on a perch at a given moment. Pure, so the scene only draws what this says.
// Nothing is stored: what sits where follows from the seed, the perch and the time.

import { randoms } from './random';
import type { Point } from './village';

/** A place to sit, in map pixels. A sitting creature stands on it; a hanging one (a bat) hangs from it, head down. */
export interface PerchSpot extends Point {
  hang?: boolean;
}

/** The pictures of one kind of creature: a row for each kind, with the same frames in each. All face right. */
export interface Resting {
  image: string;
  frame: { width: number; height: number };
  /** How many rows of the sheet, so how many kinds. */
  kinds: number;
}

export interface Perched {
  /** Which row of the sheet. */
  kind: number;
  /** Which frame of the row. */
  frame: number;
  /** Facing left, so the picture is flipped. */
  flipped: boolean;
}

/** How long a creature stays, and how long it keeps one pose, in seconds. */
const STAY = 90;
const POSE = 2.5;
/** Of a creature's stays, the share it spends on the perch; the rest it is away. */
const HERE = 0.6;
/** Of its poses, the share spent at rest (the first frame). */
const AT_REST = 0.7;

/**
 * Who is on the perch of a slot `seconds` after the start, or none while it is empty. Time is cut into stays:
 * in each the perch is taken or not, by a kind facing one way, which now and then moves (a look, a blink)
 * and goes back to rest.
 */
export function perchedAt(resting: Pick<Resting, 'kinds'> & { frames: number }, slot: number, seed: number, seconds: number): Perched | null {
  const stay = Math.floor(seconds / STAY);
  const random = randoms(seed + slot * 7919 + stay * 104729);
  const taken = random() < HERE;
  const kind = Math.min(resting.kinds - 1, Math.floor(random() * resting.kinds));
  const flipped = random() < 0.5;
  if (!taken) return null;
  const pose = randoms(seed + slot * 15485863 + Math.floor(seconds / POSE) * 32452843);
  const frame = resting.frames < 2 || pose() < AT_REST ? 0 : 1 + Math.min(resting.frames - 2, Math.floor(pose() * (resting.frames - 1)));
  return { kind, frame, flipped };
}
