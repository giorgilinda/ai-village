// A session in the spa room: a breathing pattern for a few minutes, or the pomodoro. It runs from the time it
// started, and is dropped when the player leaves the room, so nothing here keeps time on its own.

import { breathAt, breathCues, type BreathCue, type BreathingPattern, type BreathWord } from './breathing';
import { pomodoroAt, type PomodoroConfig, type PomodoroPhase } from './pomodoro';

export const POMODORO = 'pomodoro';

export interface SpaConfig {
  /** How long one breathing session lasts. */
  sessionMinutes: number;
  patterns: BreathingPattern[];
  pomodoro: PomodoroConfig;
}

/** What is running: a breathing pattern's id or POMODORO, and when it started, in the clock's milliseconds. */
export interface Session {
  what: string;
  startedMs: number;
}

export type SpaView =
  | { kind: 'breathing'; pattern: string; word: BreathWord; scale: number; remainingMs: number; done: boolean }
  | { kind: 'pomodoro'; phase: PomodoroPhase; round: number; remainingMs: number; done: boolean };

const MINUTE = 60_000;

export const startSession = (what: string, startedMs: number): Session => ({ what, startedMs });

/** What to show now, or nothing for a session of something the spa does not have. */
export function spaView(config: SpaConfig, { what, startedMs }: Session, nowMs: number): SpaView | null {
  const elapsed = Math.max(0, nowMs - startedMs);
  if (what === POMODORO) {
    const { phase, round, remainingMs, done } = pomodoroAt(config.pomodoro, elapsed);
    return { kind: 'pomodoro', phase, round, remainingMs, done };
  }
  const pattern = config.patterns.find(({ id }) => id === what);
  if (!pattern) return null;
  const length = config.sessionMinutes * MINUTE;
  const { word, scale } = breathAt(pattern, elapsed);
  return { kind: 'breathing', pattern: what, word, scale, remainingMs: Math.max(0, length - elapsed), done: elapsed >= length };
}

/** How many bells ring between two moments: one at the end of a breathing session, one at each change of the pomodoro. */
export function bellsBetween(config: SpaConfig, { what, startedMs }: Session, fromMs: number, toMs: number): number {
  const at = (ms: number): number => Math.max(0, ms - startedMs);
  if (what === POMODORO) {
    return pomodoroAt(config.pomodoro, at(toMs)).change - pomodoroAt(config.pomodoro, at(fromMs)).change;
  }
  const end = config.sessionMinutes * MINUTE;
  return at(fromMs) < end && at(toMs) >= end ? 1 : 0;
}


/** The chimes of the breaths between two moments, for a breathing session and only while it lasts. */
export function cuesBetween(config: SpaConfig, { what, startedMs }: Session, fromMs: number, toMs: number): BreathCue[] {
  const pattern = config.patterns.find(({ id }) => id === what);
  if (!pattern) return [];
  const at = (ms: number): number => Math.max(0, ms - startedMs);
  return breathCues(pattern, at(fromMs), Math.min(at(toMs), config.sessionMinutes * MINUTE));
}

/** Which mat to lie on for a breathing session, counted from the first pattern; the pomodoro has none. */
export function matOf(config: SpaConfig, { what }: Session): number | null {
  const index = config.patterns.findIndex(({ id }) => id === what);
  return index >= 0 ? index : null;
}
