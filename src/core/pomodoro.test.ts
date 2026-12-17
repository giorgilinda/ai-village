import { describe, expect, it } from 'vitest';
import { pomodoroAt, type PomodoroConfig } from './pomodoro';

const MIN = 60_000;
const config: PomodoroConfig = { workMinutes: 25, breakMinutes: 5, rounds: 4, longBreakMinutes: 15 };

describe('the pomodoro timer', () => {
  it('starts with 25 minutes of work', () => {
    expect(pomodoroAt(config, 0)).toEqual({ phase: 'work', round: 1, remainingMs: 25 * MIN, change: 0, done: false });
    expect(pomodoroAt(config, 10 * MIN)).toMatchObject({ phase: 'work', round: 1, remainingMs: 15 * MIN });
  });

  it('goes on to a 5 minute break, which counts as a change', () => {
    expect(pomodoroAt(config, 25 * MIN)).toEqual({ phase: 'break', round: 1, remainingMs: 5 * MIN, change: 1, done: false });
    expect(pomodoroAt(config, 30 * MIN)).toMatchObject({ phase: 'work', round: 2, change: 2 });
  });

  it('gives a 15 minute break after the fourth round', () => {
    // Three rounds of 30 minutes, then 25 of work.
    expect(pomodoroAt(config, 115 * MIN)).toMatchObject({ phase: 'longBreak', round: 4, remainingMs: 15 * MIN, change: 7 });
  });

  it('is done once the long break is over, and stays done', () => {
    expect(pomodoroAt(config, 130 * MIN)).toMatchObject({ done: true, remainingMs: 0, change: 8 });
    expect(pomodoroAt(config, 500 * MIN)).toMatchObject({ done: true, change: 8 });
  });

  it('takes its lengths from the configuration', () => {
    const short = { workMinutes: 1, breakMinutes: 1, rounds: 2, longBreakMinutes: 3 };
    expect(pomodoroAt(short, 3 * MIN)).toMatchObject({ phase: 'longBreak', round: 2, remainingMs: 3 * MIN });
    expect(pomodoroAt(short, 6 * MIN)).toMatchObject({ done: true });
  });
});
