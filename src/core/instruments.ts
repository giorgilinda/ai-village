import type { ImageName, Point, Rect, Size } from './village';
import type { Air, Weather } from './weather';

/** What a weather room shows: the forecast on its big screen, and the wall barometer's needle following the pressure. */
export interface RoomInstruments {
  screen: ScreenLayout;
  /** One frame for each pressure, as the barometer outside. */
  needle: Strip;
}

/** A sheet of square icons, one frame for each sky, in the order of the skies. */
interface IconSheet {
  image: ImageName;
  size: number;
}

/**
 * Where the forecast goes on the big screen, in the room's pixels. The art leaves the screen dark: the header,
 * the sky now with its temperature, and a card for each day after today are drawn over it.
 */
export interface ScreenLayout {
  /** Large for the sky now, small for the cards. */
  icons: { large: IconSheet; small: IconSheet };
  header: Rect;
  /** The top left of the city, and the top right of the date. */
  title: Point;
  date: Point;
  now: { icon: Point; temperature: Point; text: Point; wind: Point };
  /** The first card, how far the next one is from it, and where the label, the icon and the range sit below a card's top. */
  cards: { first: Rect; pitch: number; label: number; icon: number; range: number };
}

/** A strip of frames, side by side in one image, drawn over a building at a place in map pixels from its top left. */
export interface Strip {
  image: ImageName;
  frame: Size;
  at: Point;
}

/**
 * The instruments of a weather house, each drawn over the building where the art leaves it bare.
 * The thermometer, barometer, vane and gauge each show a frame for a reading; the cups spin with the
 * wind; the beacon has a dark frame then a lit one; one box on the board moves to the weather's cell.
 */
export interface Instruments {
  thermometer: Strip;
  barometer: Strip;
  vane: Strip;
  anemometer: Strip;
  rainGauge: Strip;
  beacon: Strip;
  board: Omit<Strip, 'at'> & { cells: Record<Weather, Point> };
}

/** How many frames each instrument's strip has. */
export const THERMOMETER_FRAMES = 12;
export const BAROMETER_FRAMES = 9;
export const VANE_FRAMES = 8;
export const ANEMOMETER_FRAMES = 6;
export const RAIN_GAUGE_FRAMES = 6;
/** The needle of the barometer on the wall of a weather room. */
export const ROOM_NEEDLE_FRAMES = 5;

/** The range each dial covers: the lowest frame at or under the first, the highest at or over the second. */
const THERMOMETER_RANGE_C = [-10, 40] as const;
const BAROMETER_RANGE_HPA = [970, 1050] as const;
/** The vane's first frame points east, and the frames turn clockwise from above. */
const VANE_FIRST_FROM_DEG = 90;
const DEGREES_PER_VANE_FRAME = 360 / VANE_FRAMES;
/** The cups turn at this many frames a second for each km/h of wind, as fast as the strip can be read at most. */
const SPIN_PER_KMH = 0.4;
const SPIN_MAX_FPS = 24;
/** A gauge frame for each half millimetre in the last hour. */
const RAIN_FRAME_MM = 0.5;

/** The frame, from 0, that a value falls on when [low, high] is spread over the frames. */
function spread(value: number, [low, high]: readonly [number, number], frames: number): number {
  const frame = Math.round(((value - low) / (high - low)) * (frames - 1));
  return Math.min(frames - 1, Math.max(0, frame));
}

export const thermometerFrame = (celsius: number | null): number | null =>
  celsius === null ? null : spread(celsius, THERMOMETER_RANGE_C, THERMOMETER_FRAMES);

export const barometerFrame = (hPa: number | null, frames = BAROMETER_FRAMES): number | null =>
  hPa === null ? null : spread(hPa, BAROMETER_RANGE_HPA, frames);

/** The arrow points into the wind, so it shows where the wind comes from. */
export function vaneFrame(windFrom: number | null): number | null {
  if (windFrom === null) return null;
  const turns = Math.round((windFrom - VANE_FIRST_FROM_DEG) / DEGREES_PER_VANE_FRAME);
  return ((turns % VANE_FRAMES) + VANE_FRAMES) % VANE_FRAMES;
}

/** How fast the cups turn, in frames a second: 0 when there is no wind or it is not known. */
export function spinFps(windKmh: number | null): number {
  return windKmh === null || windKmh <= 0 ? 0 : Math.min(SPIN_MAX_FPS, windKmh * SPIN_PER_KMH);
}

/** How full the gauge is; a rainy sky leaves a little in it even when the amount is not known. */
export function rainGaugeFrame({ rainMm }: Air, weather: Weather): number {
  const fallen = rainMm === null ? 0 : Math.ceil(rainMm / RAIN_FRAME_MM);
  const least = weather === 'rain' ? 1 : 0;
  return Math.min(RAIN_GAUGE_FRAMES - 1, Math.max(least, fallen));
}

/** The beacon blinks while the sky is not clear. */
export const beaconBlinks = (weather: Weather): boolean => weather !== 'sun';
