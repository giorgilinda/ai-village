// A stream of random numbers that is the same for the same seed, so that what looks random can be tested.

export interface Range {
  min: number;
  max: number;
}

/** A stream of numbers from 0 up to 1, the same for the same seed. */
export function randoms(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** The number a share of the way, from 0 to 1, between the ends of a range. */
export const between = ({ min, max }: Range, share: number): number => min + (max - min) * share;

/** A seed for what comes after this stream, so that the choices go on from where they left off. */
export const nextSeed = (random: () => number): number => Math.floor(random() * 4294967296);
