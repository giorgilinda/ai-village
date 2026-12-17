import type { Conditions } from './weather';

/** Dusk and dawn each take this long, in milliseconds: the dark comes in after sunset and goes out up to sunrise. */
export const DUSK_MS = 30 * 60_000;

const DAY_MS = 24 * 60 * 60_000;

/** How fast the village follows the dark it should have, in milliseconds from none to all: gentle, but quick enough to try. */
export const DARK_EASE_MS = 8_000;

/** How dark it should be at this moment, from 0 (day) to 1 (night). By the city's sun when known, else by whether it is day there, else day. */
export function darknessAt({ sun, isDay }: Pick<Conditions, 'sun' | 'isDay'>, nowMs: number): number {
  if (sun) {
    // The sun times are today's; the same hours serve for the days around it.
    const days = Math.floor((nowMs - sun.sunrise) / DAY_MS);
    const sunrise = sun.sunrise + days * DAY_MS;
    const sunset = sun.sunset + days * DAY_MS;
    if (nowMs < sunset) return nowMs >= sunrise ? 0 : clamp((sunrise - nowMs) / DUSK_MS);
    // Past sunset, and before the next sunrise a day on.
    const toDawn = sunrise + DAY_MS - nowMs;
    return Math.min(clamp((nowMs - sunset) / DUSK_MS), clamp(toDawn / DUSK_MS));
  }
  return isDay === false ? 1 : 0;
}

/** A step of the village's dark towards the dark it should have. */
export function darknessAfter(dark: number, target: number, dtMs: number): number {
  const step = dtMs / DARK_EASE_MS;
  return target > dark ? Math.min(target, dark + step) : Math.max(target, dark - step);
}

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
