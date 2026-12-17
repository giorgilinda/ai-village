// Fireflies drifting over the lawns on warm, dry nights. Pure, so the scene only draws what this says.

import { randoms } from './random';
import type { Point } from './village';
import type { Conditions } from './weather';

export interface FirefliesConfig {
  count: number;
  /** At or above this, in degrees Celsius, they come out; they stay in when it is colder. */
  minCelsius: number;
}

/** From the lawn spot where each lives, how far it wanders, in map pixels. */
const WANDER = 36;
/** How long a blink takes from one glow to the next, in seconds. */
const BLINK = { min: 2, max: 5 };
/** The part of a blink's period that it shines. */
const LIT = 0.6;
/** How long they take to come out or go in, in milliseconds. */
export const FIREFLY_FADE_MS = 4_000;
/** Of the night's dark, how much there must be before they come out, and how much for all of them. */
const FIRST = 0.5;
const FULL = 0.9;

export interface FireflyAt extends Point {
  /** How bright it shines now, from 0 (dark) to 1. */
  glow: number;
}

/** Whether they come out for these conditions, from 0 (none) to 1 (all), before the village's own fade. */
export function firefliesWanted(conditions: Pick<Conditions, 'weather' | 'celsius'>, dark: number, config: Pick<FirefliesConfig, 'minCelsius'>): number {
  if (conditions.weather !== 'sun') return 0;
  if (conditions.celsius !== null && conditions.celsius < config.minCelsius) return 0;
  return Math.min(1, Math.max(0, (dark - FIRST) / (FULL - FIRST)));
}

/** A step of the fade towards the number wanted. */
export function firefliesAfter(level: number, wanted: number, dtMs: number): number {
  const step = dtMs / FIREFLY_FADE_MS;
  return level < wanted ? Math.min(wanted, level + step) : Math.max(wanted, level - step);
}

/** Where each firefly lives: spots picked at random for the seed, which `usable` accepts. */
export function fireflyHomes(count: number, size: { width: number; height: number }, seed: number, usable: (at: Point) => boolean): Point[] {
  const random = randoms(seed);
  const homes: Point[] = [];
  for (let tries = 0; homes.length < count && tries < count * 200; tries++) {
    const at = { x: random() * size.width, y: random() * size.height };
    if (usable(at)) homes.push(at);
  }
  return homes;
}

/** Where a firefly is `seconds` after the start, wandering slowly round its home, and how brightly it shines. */
export function fireflyAt(home: Point, index: number, seed: number, seconds: number): FireflyAt {
  const random = randoms(seed + index * 7919);
  const rate = () => 0.05 + random() * 0.1;
  const [xRate, yRate, xPhase, yPhase] = [rate(), rate(), random() * Math.PI * 2, random() * Math.PI * 2];
  const period = BLINK.min + random() * (BLINK.max - BLINK.min);
  const blink = (seconds / period + random()) % 1;
  // Lit for part of each period, rising and falling smoothly; dark for the rest.
  const glow = blink < LIT ? Math.sin((blink / LIT) * Math.PI) ** 2 : 0;
  return {
    x: home.x + Math.sin(seconds * xRate * Math.PI * 2 + xPhase) * WANDER,
    y: home.y + Math.sin(seconds * yRate * Math.PI * 2 + yPhase) * WANDER * 0.6,
    glow,
  };
}
