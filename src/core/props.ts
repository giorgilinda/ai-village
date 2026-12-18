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
  const cold = celsius !== null ? celsius < COLD_BELOW_C : season === 'autumn' || season === 'winter';
  if (cold) props.push('scarf', 'winter-hat');
  else if (weather === 'sun') props.push(summerHatFor(id));
  if (weather !== 'sun') props.push('umbrella');
  return props;
}
