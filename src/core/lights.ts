/** The dark at which the lights begin to come on, from 0 (day) to 1 (night); they go out on the way back at the same point. */
const FIRST = 0.2;
/** And the dark at which they are fully on. */
const FULL = 0.6;

/** How brightly windows and lamps shine for a dark, from 0 (off) to 1 (on): lit early in the dusk, out late in the dawn. */
export function lightAt(dark: number): number {
  return Math.min(1, Math.max(0, (dark - FIRST) / (FULL - FIRST)));
}
