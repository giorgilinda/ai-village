import type { Conditions } from './weather';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** What a character wears or carries, from the back to the front, each drawn over the walking figure. */
export const PROPS = ['scarf', 'baseball-cap', 'straw-hat', 'winter-hat', 'phone', 'umbrella'] as const;
export type Prop = (typeof PROPS)[number];

/** The sheet of a prop, drawn on the same frames as a walk sheet. */
export function propImage(prop: Prop): string {
  return prop === 'winter-hat' ? 'prop-hat.png' : `prop-${prop}.png`;
}

/** The phone of someone sitting, drawn on the frames of the sitting sheet with the arm raised. */
export const SITTING_PHONE = 'hold-sit-phone.png';

/** What a character may carry about, for no other reason than to have something in hand. */
export const HANDFULS = ['coffee', 'mug', 'icecream', 'book', 'tablet'] as const;
export type Handful = (typeof HANDFULS)[number];

/** The sheet of a thing held while walking, or while sitting, drawn like the phone's. */
export function handfulImage(item: Handful, sitting = false): string {
  return sitting ? `hold-sit-${item}.png` : `hold-${item}.png`;
}

/** How long a character goes on with the same thing, or with empty hands. */
export const HANDFUL_MS = 90_000;

const SUMMER_HATS = ['baseball-cap', 'straw-hat'] as const;

/** By the calendar of the northern hemisphere, as the browser's date gives it. */
export function seasonOf(date: Date): Season {
  const month = date.getMonth();
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}

/** A character always has the same summer hat: the same id, the same hat. */
export function summerHatFor(id: string): (typeof SUMMER_HATS)[number] {
  let sum = 0;
  for (const letter of id) sum += letter.charCodeAt(0);
  return SUMMER_HATS[sum % SUMMER_HATS.length]!;
}

/** Below this, in degrees Celsius, characters wrap up. */
export const COLD_BELOW_C = 10;

function isCold(celsius: number | null, season: Season): boolean {
  return celsius !== null ? celsius < COLD_BELOW_C : season === 'autumn' || season === 'winter';
}

/** FNV-1a: the same text always gives the same number, and near texts give far ones. */
function hash(text: string): number {
  let sum = 2166136261;
  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619);
  return sum >>> 0;
}

/**
 * What a character has in hand, `ms` into a visit, or nothing, about half of the time. It looks random: the visit's
 * seed changes it from one visit to the next, and each character changes at a time of their own. No ice cream when it
 * is cold.
 */
export function handfulFor(id: string, ms: number, seed: number, celsius: number | null, season: Season): Handful | null {
  const turn = Math.floor((ms + (hash(id) % HANDFUL_MS)) / HANDFUL_MS);
  const draw = hash(`${seed}:${turn}:${id}`);
  // The high bits, which are the better mixed.
  if ((draw >>> 16) % 2 === 0) return null;
  const items = isCold(celsius, season) ? HANDFULS.filter((item) => item !== 'icecream') : HANDFULS;
  return items[(draw >>> 20) % items.length]!;
}

/**
 * The props of a character, from the back to the front.
 * A scarf and a winter hat when it is cold; a hat against the sun when it is not; an umbrella in rain and snow.
 * Without a temperature, the season says whether it is cold: autumn and winter. The phone is never among them:
 * it is held only while phoning, which is not the weather's to say. Indoors there are none: the hats and the scarf come
 * off and the umbrella is put away.
 */
export function propsFor(id: string, { weather, celsius }: Pick<Conditions, 'weather' | 'celsius'>, season: Season, indoors: boolean): Prop[] {
  const props: Prop[] = [];
  if (indoors) return props;
  if (isCold(celsius, season)) props.push('scarf', 'winter-hat');
  else if (weather === 'sun') props.push(summerHatFor(id));
  if (weather !== 'sun') props.push('umbrella');
  return props;
}
