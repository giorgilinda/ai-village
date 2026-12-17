import type { Weather } from './weather';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** What a character wears or carries, from the back to the front, each drawn over the walking figure. */
export const PROPS = ['scarf', 'baseball-cap', 'straw-hat', 'winter-hat', 'umbrella'] as const;
export type Prop = (typeof PROPS)[number];

/** The sheet of a prop, drawn on the same frames as a walk sheet. */
export function propImage(prop: Prop): string {
  return prop === 'winter-hat' ? 'prop-hat.png' : `prop-${prop}.png`;
}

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

/**
 * The props of a character, from the back to the front.
 * Warm clothes in autumn and winter; a hat against the sun in spring and summer; an umbrella in rain and snow.
 */
export function propsFor(id: string, weather: Weather, season: Season, indoors: boolean): Prop[] {
  const props: Prop[] = [];
  if (season === 'autumn' || season === 'winter') props.push('scarf', 'winter-hat');
  else if (weather === 'sun') props.push(summerHatFor(id));
  if (weather !== 'sun' && !indoors) props.push('umbrella');
  return props;
}
