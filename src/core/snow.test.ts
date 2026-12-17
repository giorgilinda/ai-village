import { describe, expect, it } from 'vitest';
import { coverAfter, snowy, SNOW_FADE_MS } from './snow';

describe('snowy', () => {
  it('is snowy at freezing or below, whatever falls', () => {
    expect(snowy({ weather: 'sun', celsius: 0 })).toBe(true);
    expect(snowy({ weather: 'rain', celsius: -4 })).toBe(true);
  });

  it('is snowy while it snows, even above freezing', () => {
    expect(snowy({ weather: 'snow', celsius: 1 })).toBe(true);
    expect(snowy({ weather: 'snow', celsius: null })).toBe(true);
  });

  it('is not snowy when warmer, or when the temperature is not known and nothing falls', () => {
    expect(snowy({ weather: 'sun', celsius: 0.5 })).toBe(false);
    expect(snowy({ weather: 'rain', celsius: 10 })).toBe(false);
    expect(snowy({ weather: 'sun', celsius: null })).toBe(false);
  });
});

describe('coverAfter', () => {
  it('settles slowly, a little at a time', () => {
    expect(coverAfter(0, true, SNOW_FADE_MS / 4)).toBe(0.25);
    expect(coverAfter(0.25, true, SNOW_FADE_MS / 4)).toBe(0.5);
  });

  it('melts slowly too', () => {
    expect(coverAfter(1, false, SNOW_FADE_MS / 2)).toBe(0.5);
  });

  it('stays between none and all', () => {
    expect(coverAfter(0.9, true, SNOW_FADE_MS)).toBe(1);
    expect(coverAfter(0.1, false, SNOW_FADE_MS)).toBe(0);
    expect(coverAfter(0, false, 100)).toBe(0);
  });
});
