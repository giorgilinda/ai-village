import type { Conditions } from './weather';

/** How long it must rain before the puddles are all there, in milliseconds. They start to show at once, and fade in. */
export const PUDDLE_FILL_MS = 120_000;

/** How long the puddles take to dry up completely once it stops raining, in milliseconds. */
export const PUDDLE_DRY_MS = 180_000;

/** The picture's rows, three sizes each, small to large: water, then the damp ground it leaves, then ice. */
const WATER_ROW = 0;
const DAMP_ROW = 3;
const ICE_ROW = 6;
const VARIANTS = 4;

export type PuddleSize = 0 | 1 | 2;
export type PuddleKind = 'water' | 'damp' | 'ice';

const ROW: Record<PuddleKind, number> = { water: WATER_ROW, damp: DAMP_ROW, ice: ICE_ROW };

export function raining({ weather }: Pick<Conditions, 'weather'>): boolean {
  return weather === 'rain';
}

/** How wet the ground is, from 0 (dry) to 1 (puddles everywhere): a step of the fade towards wet or dry. */
export function wetAfter(wet: number, rainingNow: boolean, dtMs: number): number {
  const next = wet + (rainingNow ? dtMs / PUDDLE_FILL_MS : -dtMs / PUDDLE_DRY_MS);
  return Math.min(1, Math.max(0, next));
}

/** The frame of the picture for a puddle of this size, kind and look (one of four). */
export function puddleFrame(size: PuddleSize, kind: PuddleKind, variant: number): number {
  return (ROW[kind] + size) * VARIANTS + (((variant % VARIANTS) + VARIANTS) % VARIANTS);
}

/** How opaque a puddle's parts are: the damp ground shows first and stays longest, the water or ice on top follows the wet. */
export function puddleAlpha(wet: number): { damp: number; top: number } {
  return { damp: Math.min(1, wet * 2), top: wet };
}

/** How many times a second the ripples on the water change. */
export const RIPPLE_FPS = 3;

/** Which of the four looks a puddle shows: its own while still, and one after another while rain ripples it. */
export function puddleLook(look: number, rippling: boolean, clockMs: number): number {
  return rippling ? look + Math.floor((clockMs / 1000) * RIPPLE_FPS) : look;
}
