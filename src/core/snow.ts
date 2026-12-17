import type { Conditions } from './weather';

/** How long snow takes to settle completely, or to melt completely, in milliseconds. */
export const SNOW_FADE_MS = 20_000;

/** At or below this, in degrees Celsius, snow lies. */
const FREEZING_C = 0;

/** Snow lies at freezing or below, or while it falls. */
export function snowy({ weather, celsius }: Pick<Conditions, 'weather' | 'celsius'>): boolean {
  return weather === 'snow' || (celsius !== null && celsius <= FREEZING_C);
}

/** How much of the village is covered, from 0 (none) to 1 (all): a step of the fade towards covered or bare. */
export function coverAfter(cover: number, snowing: boolean, dtMs: number): number {
  const next = cover + (snowing ? dtMs : -dtMs) / SNOW_FADE_MS;
  return Math.min(1, Math.max(0, next));
}
