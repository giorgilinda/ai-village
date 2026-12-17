// A koi swimming round a pond, as a place and a heading for each moment. The picture of the fish is the scene's.

/** The pond's middle, and how far its water reaches either way from it, in pixels. */
export interface Pond {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
}

export interface Swim {
  lapSeconds: number;
  /** How far round the pond it starts, from 0 to 1. */
  phase: number;
  /** Seen from above, with the pond's y growing downward. */
  clockwise: boolean;
}

export interface KoiPlace {
  x: number;
  y: number;
  /** The way the head points, in radians, where 0 is to the right and a quarter turn is downward. */
  heading: number;
}

/** Where a koi is after this many seconds; it starts at the right-hand end of the pond, plus its phase. */
export function koiAt(pond: Pond, { lapSeconds, phase, clockwise }: Swim, seconds: number): KoiPlace {
  const turn = 2 * Math.PI * (phase + seconds / lapSeconds) * (clockwise ? 1 : -1);
  const dx = pond.radiusX * Math.cos(turn);
  const dy = pond.radiusY * Math.sin(turn);
  // The way it is going is the slope of the path; going round the other way is the same, turned half a circle.
  const heading = Math.atan2(pond.radiusY * Math.cos(turn), -pond.radiusX * Math.sin(turn));
  return { x: pond.x + dx, y: pond.y + dy, heading: clockwise ? heading : heading + Math.PI };
}
