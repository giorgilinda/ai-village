import { describe, expect, it } from 'vitest';
import { bellsBetween, cuesBetween, isBreathing, spaView, startSession, type SpaConfig } from './spa';

const MIN = 60_000;
const config: SpaConfig = {
  sessionMinutes: 5,
  patterns: [
    { id: 'relax', in: 4, holdIn: 4, out: 4, holdOut: 4 },
    { id: 'sleep', in: 4, holdIn: 7, out: 8, holdOut: 0 },
    { id: 'focus', in: 5, holdIn: 0, out: 5, holdOut: 0 },
  ],
  pomodoro: { workMinutes: 25, breakMinutes: 5, rounds: 4, longBreakMinutes: 15 },
};

describe('a spa session', () => {
  it('shows the breathing circle with the time left of the five minutes', () => {
    const view = spaView(config, startSession('relax', 1000), 1000 + 2000);
    expect(view).toEqual({ kind: 'breathing', pattern: 'relax', word: 'in', scale: 0.5, remainingMs: 5 * MIN - 2000, done: false });
  });

  it('ends after five minutes', () => {
    expect(spaView(config, startSession('sleep', 0), 5 * MIN)).toMatchObject({ done: true, remainingMs: 0 });
  });

  it('shows the pomodoro with its phase, round and time left', () => {
    const view = spaView(config, startSession('pomodoro', 0), 26 * MIN);
    expect(view).toEqual({ kind: 'pomodoro', phase: 'break', round: 1, remainingMs: 4 * MIN, done: false });
  });

  it('knows nothing of a pattern it does not have', () => {
    expect(spaView(config, startSession('nonsense', 0), 0)).toBeNull();
  });

  it('rings once when a breathing session ends, and not before', () => {
    const session = startSession('focus', 0);
    expect(bellsBetween(config, session, 0, 5 * MIN - 1)).toBe(0);
    expect(bellsBetween(config, session, 5 * MIN - 1, 5 * MIN)).toBe(1);
    expect(bellsBetween(config, session, 5 * MIN, 6 * MIN)).toBe(0);
  });

  it('rings at each change of the pomodoro, and at its end', () => {
    const session = startSession('pomodoro', 0);
    expect(bellsBetween(config, session, 0, 24 * MIN)).toBe(0);
    expect(bellsBetween(config, session, 24 * MIN, 26 * MIN)).toBe(1);
    expect(bellsBetween(config, session, 24 * MIN, 131 * MIN)).toBe(8);
  });
});

describe('the chimes of a breathing session', () => {
  it('sound with each breath in and out while it lasts', () => {
    const session = startSession('relax', 1000);
    expect(cuesBetween(config, session, 1000, 1000 + 9000)).toEqual([
      { cue: 'in', seconds: 4 },
      { cue: 'out', seconds: 4 },
    ]);
  });

  it('stop at the end of the five minutes, where the bell rings instead', () => {
    const session = startSession('focus', 0);
    expect(cuesBetween(config, session, 5 * MIN - 1000, 5 * MIN + 10_000)).toEqual([]);
    expect(cuesBetween(config, session, 5 * MIN - 6000, 5 * MIN)).toEqual([{ cue: 'out', seconds: 5 }]);
  });

  it('are not part of the pomodoro', () => {
    expect(cuesBetween(config, startSession('pomodoro', 0), 0, 10_000)).toEqual([]);
  });

  it('are not there for a pattern the spa does not have', () => {
    expect(cuesBetween(config, startSession('nap', 0), 0, 10_000)).toEqual([]);
  });
});

describe('lying on a mat', () => {
  it('is for the breathing sessions', () => {
    expect(isBreathing(config, startSession('focus', 0))).toBe(true);
  });

  it('is not for the pomodoro, which is work, nor for a pattern the spa does not have', () => {
    expect(isBreathing(config, startSession('pomodoro', 0))).toBe(false);
    expect(isBreathing(config, startSession('nap', 0))).toBe(false);
  });
});
