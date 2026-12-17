// The breathing circle: a circle that grows on the breath in, holds, shrinks on the breath out and holds.

/** One breath, in seconds. A hold of 0 is left out. */
export interface BreathingPattern {
  id: string;
  in: number;
  holdIn: number;
  out: number;
  holdOut: number;
}

export type BreathWord = 'in' | 'hold' | 'out';

export interface Breath {
  /** What to say inside the circle. */
  word: BreathWord;
  /** The circle's size, from 0 (small) to 1 (large). */
  scale: number;
  /** Whole seconds left of this part of the breath, rounded up. */
  secondsLeft: number;
}

/** The pattern as numbers, such as 4-7-8, with the last hold only where there is one. */
export function patternLabel({ in: breathIn, holdIn, out, holdOut }: BreathingPattern): string {
  return [breathIn, holdIn, out, ...(holdOut > 0 ? [holdOut] : [])].join('-');
}

/** Where the breath is after this long, going round and round. */
export function breathAt(pattern: BreathingPattern, elapsedMs: number): Breath {
  const parts = [
    { word: 'in', seconds: pattern.in, from: 0, to: 1 },
    { word: 'hold', seconds: pattern.holdIn, from: 1, to: 1 },
    { word: 'out', seconds: pattern.out, from: 1, to: 0 },
    { word: 'hold', seconds: pattern.holdOut, from: 0, to: 0 },
  ] as const;
  const cycleMs = parts.reduce((sum, part) => sum + part.seconds * 1000, 0);
  let at = ((elapsedMs % cycleMs) + cycleMs) % cycleMs;
  for (const { word, seconds, from, to } of parts) {
    const ms = seconds * 1000;
    if (ms === 0) continue;
    if (at < ms) return { word, scale: from + ((to - from) * at) / ms, secondsLeft: Math.ceil((ms - at) / 1000) };
    at -= ms;
  }
  // Only reached by a pattern with no length at all.
  return { word: 'in', scale: 0, secondsLeft: 0 };
}

/** A chime that marks the start of a breath in, or of a breath out, as long as that breath. */
export interface BreathCue {
  cue: 'in' | 'out';
  seconds: number;
}

/** The chimes that sound from one moment up to, but not including, another; each pattern's first is at its start. */
export function breathCues(pattern: BreathingPattern, fromMs: number, toMs: number): BreathCue[] {
  const cycleMs = (pattern.in + pattern.holdIn + pattern.out + pattern.holdOut) * 1000;
  if (cycleMs <= 0 || toMs <= fromMs) return [];
  const marks: { cue: BreathCue['cue']; at: number; seconds: number }[] = [
    { cue: 'in', at: 0, seconds: pattern.in },
    { cue: 'out', at: (pattern.in + pattern.holdIn) * 1000, seconds: pattern.out },
  ];
  const cues: BreathCue[] = [];
  for (let round = Math.max(0, Math.floor(fromMs / cycleMs)); round * cycleMs < toMs; round += 1) {
    for (const { cue, at, seconds } of marks) {
      const ms = round * cycleMs + at;
      if (seconds > 0 && ms >= fromMs && ms < toMs) cues.push({ cue, seconds });
    }
  }
  return cues;
}
