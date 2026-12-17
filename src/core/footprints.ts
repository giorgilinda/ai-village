import type { Facing, Point, Size } from './village';

/** The art is one strip per fade, fresh first: down, up, left and right, two feet each. */
const FEET = 2;
const COLUMN_OF: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };
const FADES = 3;
const FRAMES_PER_ROW = FEET * 4;
/** How far a foot lies to the side of the body's middle, when walking up or down, in map pixels. */
const FOOT_APART = 4;
/** How far a foot lies behind the other, when walking sideways. */
const FOOT_BEHIND = 3;

export interface FootprintsConfig {
  image: string;
  frame: Size;
  /** How far, in map pixels, a character walks between two prints. */
  stride: number;
  /** How long a print lasts, in milliseconds, from the moment it is made. */
  lifetimeMs: number;
  /** The most prints one character has on the ground at once. */
  max: number;
}

export interface Print extends Point {
  facing: Facing;
  foot: 0 | 1;
  ageMs: number;
}

export interface Trail {
  /** From the oldest to the newest. */
  prints: Print[];
  /** Where the feet were at the last step, or null when out of the snow. */
  last: Point | null;
  /** How far has been walked since the last print. */
  walked: number;
  foot: 0 | 1;
}

export const noTrail: Trail = { prints: [], last: null, walked: 0, foot: 0 };

/** A move longer than this, in strides, is a jump (such as coming back out of a room) and leaves no prints. */
const JUMP_STRIDES = 4;

/**
 * Ages the prints and, while the feet are on the snow and moving, makes a new one every stride.
 * `feet` is null when on no snow (indoors, on a path); standing still makes nothing.
 */
export function leaveTrail(trail: Trail, feet: Point | null, facing: Facing, dtMs: number, config: FootprintsConfig): Trail {
  const prints = trail.prints
    .map((print) => ({ ...print, ageMs: print.ageMs + dtMs }))
    .filter(({ ageMs }) => ageMs < config.lifetimeMs);
  if (!feet) return { ...trail, prints, last: null, walked: 0 };
  const { last } = trail;
  const distance = last ? Math.hypot(feet.x - last.x, feet.y - last.y) : 0;
  if (!last || distance > config.stride * JUMP_STRIDES) return { ...trail, prints, last: feet, walked: 0 };

  const walked = trail.walked + distance;
  if (walked < config.stride) return { ...trail, prints, last: feet, walked };
  const foot = trail.foot;
  const side = foot === 0 ? -1 : 1;
  const apart = facing === 'down' || facing === 'up';
  const print: Print = {
    x: feet.x + (apart ? side * FOOT_APART : 0),
    y: feet.y + (apart ? 0 : side * FOOT_BEHIND),
    facing,
    foot,
    ageMs: 0,
  };
  return {
    prints: [...prints, print].slice(-config.max),
    last: feet,
    walked: walked - config.stride,
    foot: foot === 0 ? 1 : 0,
  };
}

/** The frame of the strip: darker when fresh, lighter as it fades. */
export function printFrame({ facing, foot, ageMs }: Print, { lifetimeMs }: FootprintsConfig): number {
  const fade = Math.min(FADES - 1, Math.floor((ageMs / lifetimeMs) * FADES));
  return fade * FRAMES_PER_ROW + COLUMN_OF[facing] * FEET + foot;
}
