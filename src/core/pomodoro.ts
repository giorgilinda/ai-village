// The pomodoro timer: work, then a short break; after the last round, a long break, and it is done.

export interface PomodoroConfig {
  workMinutes: number;
  breakMinutes: number;
  rounds: number;
  longBreakMinutes: number;
}

export type PomodoroPhase = 'work' | 'break' | 'longBreak';

export interface Pomodoro {
  phase: PomodoroPhase;
  /** From 1. */
  round: number;
  remainingMs: number;
  /** How many times the phase has changed so far, for ringing at each one. */
  change: number;
  done: boolean;
}

const MINUTE = 60_000;

/** The phases in order, each with its round and length. */
function schedule({ workMinutes, breakMinutes, rounds, longBreakMinutes }: PomodoroConfig): { phase: PomodoroPhase; round: number; ms: number }[] {
  return Array.from({ length: rounds }, (_, index) => {
    const round = index + 1;
    const last = round === rounds;
    return [
      { phase: 'work' as const, round, ms: workMinutes * MINUTE },
      { phase: last ? ('longBreak' as const) : ('break' as const), round, ms: (last ? longBreakMinutes : breakMinutes) * MINUTE },
    ];
  }).flat();
}

export function pomodoroAt(config: PomodoroConfig, elapsedMs: number): Pomodoro {
  const phases = schedule(config);
  let at = Math.max(0, elapsedMs);
  for (const [change, { phase, round, ms }] of phases.entries()) {
    if (at < ms) return { phase, round, remainingMs: ms - at, change, done: false };
    at -= ms;
  }
  const last = phases[phases.length - 1]!;
  return { phase: last.phase, round: last.round, remainingMs: 0, change: phases.length, done: true };
}

/** How many times the phase changes in all, the last being the end. */
export function pomodoroChanges(config: PomodoroConfig): number {
  return schedule(config).length;
}
