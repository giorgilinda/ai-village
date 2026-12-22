import type { Facing, Point } from './village';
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
export const HANDFULS = ['coffee', 'mug', 'icecream', 'book'] as const;
export type Handful = (typeof HANDFULS)[number];

/** The sheet of a thing held while walking, or while sitting, drawn like the phone's. */
export function handfulImage(item: Handful, sitting = false): string {
  return sitting ? `hold-sit-${item}.png` : `hold-${item}.png`;
}

/**
 * How far from where it is drawn something held is put, in the sheet's pixels, so that it is in the hand; or nothing from
 * behind, where no hand is seen. The phone's and every handful's sheets have the thumb on the same pixels. From the side
 * the hand is left showing under what it holds.
 */
export function heldOffset(facing: Facing, sitting: boolean): Point | null {
  if (facing === 'up') return null;
  // The sitting sheets have the raised hand lower down, seen from the front.
  if (facing === 'down') return { x: -9, y: sitting ? 4 : 8 };
  return { x: facing === 'left' ? -3 : 3, y: -3 };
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
 * What a character has in hand, `ms` into a visit, or nothing, as it is about three times in four. It looks random: the visit's
 * seed changes it from one visit to the next, and each character changes at a time of their own. No ice cream when it
 * is cold.
 */
export function handfulFor(id: string, ms: number, seed: number, celsius: number | null, season: Season): Handful | null {
  const turn = Math.floor((ms + (hash(id) % HANDFUL_MS)) / HANDFUL_MS);
  const draw = hash(`${seed}:${turn}:${id}`);
  // The high bits, which are the better mixed.
  if ((draw >>> 16) % 4 !== 0) return null;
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

/** The colours that hats and scarves come in, each from its lightest tone to its darkest. */
export const DYES = {
  red: ['#f55550', '#c44440', '#b03d39', '#9c3633'],
  orange: ['#f59a4c', '#d4722a', '#bb6322', '#9d521b'],
  yellow: ['#f8da62', '#d9b02c', '#c19c24', '#a3831c'],
  teal: ['#60b8c0', '#328c96', '#2a777f', '#22626c'],
  blue: ['#7891d7', '#6074ac', '#53649a', '#465587'],
  green: ['#86c46c', '#569444', '#49803a', '#3c6c30'],
  purple: ['#a985d6', '#805cab', '#715196', '#624681'],
  pink: ['#ee8fb0', '#c8648a', '#b05879', '#984c68'],
} as const;
export type Dye = keyof typeof DYES;

/**
 * The colours in each prop's art that take a dye, and the tone each of them is. The rest, such as the scarf's cream
 * stripes and the hat's straw, stays as drawn.
 */
export const DYED_PARTS: Partial<Record<Prop, Readonly<Record<string, number>>>> = {
  scarf: { '#c44440': 1, '#9c3633': 3 },
  'winter-hat': { '#f55550': 0, '#c44440': 1 },
  'baseball-cap': { '#60b8c0': 0, '#328c96': 1, '#2a777f': 2, '#22626c': 3 },
  // The band.
  'straw-hat': { '#7891d7': 0, '#6074ac': 1 },
};

/** A character's colour for the day, the same for hat and scarf; it looks random, and may change from day to day. */
export function dyeFor(id: string, date: Date): Dye {
  const dyes = Object.keys(DYES) as Dye[];
  const day = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  return dyes[(hash(`${day}:${id}`) >>> 16) % dyes.length]!;
}

/** Changes colours in pixels of four bytes each. */
function swapColours(pixels: Uint8ClampedArray, colours: readonly (readonly [from: string, to: string])[]): void {
  const rgb = (colour: string): number => Number.parseInt(colour.slice(1), 16);
  const swaps = new Map(colours.map(([from, to]) => [rgb(from), rgb(to)]));
  for (let at = 0; at < pixels.length; at += 4) {
    const to = swaps.get((pixels[at]! << 16) | (pixels[at + 1]! << 8) | pixels[at + 2]!);
    if (to === undefined) continue;
    pixels[at] = to >> 16;
    pixels[at + 1] = (to >> 8) & 255;
    pixels[at + 2] = to & 255;
  }
}

/** Puts a dye on the pixels of a prop's sheet, four bytes to a pixel. */
export function dyePixels(pixels: Uint8ClampedArray, prop: Prop, dye: Dye): void {
  swapColours(pixels, Object.entries(DYED_PARTS[prop] ?? {}).map(([from, tone]) => [from, DYES[dye][tone]!] as const));
}

/** The colour of the thumb drawn on what is held. */
const THUMB = '#e2b28c';

/** Gives that thumb the holder's skin colour. */
export function skinPixels(pixels: Uint8ClampedArray, skin: string, thumb = THUMB): void {
  swapColours(pixels, [[thumb, skin]]);
}
