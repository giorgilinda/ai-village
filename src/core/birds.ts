// Birds crossing the sky: where each one is at a given moment. Pure, so the scene only draws what this says.

import type { Animation, Point } from './village';

/** One bird, flying back and forth in a straight line along a lane. */
export interface Flight {
  /** Which row of the sheet: the kind of bird. */
  kind: number;
  /** The height of its lane, in map pixels. */
  y: number;
  /** Map pixels per second. */
  speed: number;
  /** How far along its way it is at time zero, from 0 to 1, so that the birds do not fly together. */
  start: number;
  direction: 'left' | 'right';
}

/** The sheet has a row of frames for each kind of bird, all facing right. */
export interface BirdsConfig extends Animation {
  flights: Flight[];
}

export interface BirdAt extends Point {
  /** Facing left, so the picture is flipped. */
  flipped: boolean;
}

/** How far past each edge of the map a bird goes before it comes back round, so that it enters and leaves unseen. */
const MARGIN = 40;

/** The bird's place `seconds` after the start. It flies across the map, then starts over at the other side. */
export function birdAt(flight: Flight, mapWidth: number, seconds: number): BirdAt {
  const span = mapWidth + 2 * MARGIN;
  const along = (((flight.start * span + flight.speed * seconds) % span) + span) % span;
  const right = flight.direction === 'right';
  return { x: (right ? along : span - along) - MARGIN, y: flight.y, flipped: !right };
}
