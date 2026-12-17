import { describe, expect, it } from 'vitest';
import { breathAt, breathCues, type BreathingPattern } from './breathing';

const relax: BreathingPattern = { id: 'relax', in: 4, holdIn: 4, out: 4, holdOut: 4 };
const sleep: BreathingPattern = { id: 'sleep', in: 4, holdIn: 7, out: 8, holdOut: 0 };
const focus: BreathingPattern = { id: 'focus', in: 5, holdIn: 0, out: 5, holdOut: 0 };

describe('the breathing circle', () => {
  it('starts small and grows on the breath in', () => {
    expect(breathAt(relax, 0)).toEqual({ word: 'in', scale: 0, secondsLeft: 4 });
    expect(breathAt(relax, 2000)).toMatchObject({ word: 'in', scale: 0.5, secondsLeft: 2 });
  });

  it('stays large while holding the breath in, then shrinks on the breath out', () => {
    expect(breathAt(relax, 4000)).toMatchObject({ word: 'hold', scale: 1 });
    expect(breathAt(relax, 7999)).toMatchObject({ word: 'hold', scale: 1 });
    expect(breathAt(relax, 10000)).toMatchObject({ word: 'out', scale: 0.5 });
  });

  it('stays small while holding the breath out, and then starts again', () => {
    expect(breathAt(relax, 12000)).toMatchObject({ word: 'hold', scale: 0 });
    expect(breathAt(relax, 16000)).toEqual({ word: 'in', scale: 0, secondsLeft: 4 });
  });

  it('follows 4-7-8 with no hold after the breath out', () => {
    expect(breathAt(sleep, 3999)).toMatchObject({ word: 'in' });
    expect(breathAt(sleep, 4000)).toMatchObject({ word: 'hold', secondsLeft: 7 });
    expect(breathAt(sleep, 11000)).toMatchObject({ word: 'out', scale: 1 });
    expect(breathAt(sleep, 19000)).toMatchObject({ word: 'in', scale: 0 });
  });

  it('follows 5-0-5 with no holds at all', () => {
    expect(breathAt(focus, 5000)).toMatchObject({ word: 'out', scale: 1 });
    expect(breathAt(focus, 10000)).toMatchObject({ word: 'in', scale: 0 });
  });

  it('counts the whole seconds left, rounded up', () => {
    expect(breathAt(relax, 1)).toMatchObject({ secondsLeft: 4 });
    expect(breathAt(relax, 3500)).toMatchObject({ secondsLeft: 1 });
  });
});

describe('the sounds of the breath', () => {
  it('has a chime on the breath in and another on the breath out, as long as each', () => {
    expect(breathCues(relax, 0, 16000)).toEqual([
      { cue: 'in', seconds: 4 },
      { cue: 'out', seconds: 4 },
    ]);
    expect(breathCues(sleep, 0, 19000)).toEqual([
      { cue: 'in', seconds: 4 },
      { cue: 'out', seconds: 8 },
    ]);
  });

  it('has them again at each round of breaths', () => {
    expect(breathCues(focus, 0, 30000).map(({ cue }) => cue)).toEqual(['in', 'out', 'in', 'out', 'in', 'out']);
  });

  it('counts each once, from the start of a stretch of time up to its end', () => {
    expect(breathCues(relax, 0, 1)).toEqual([{ cue: 'in', seconds: 4 }]);
    expect(breathCues(relax, 1, 8000)).toEqual([]);
    expect(breathCues(relax, 7999, 8000)).toEqual([]);
    expect(breathCues(relax, 7999, 8001)).toEqual([{ cue: 'out', seconds: 4 }]);
    expect(breathCues(relax, 8000, 8000)).toEqual([]);
  });
});
