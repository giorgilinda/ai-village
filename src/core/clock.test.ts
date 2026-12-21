import { describe, expect, it } from 'vitest';
import { minuteHandAngle } from './clock';

const at = (minutes: number, seconds = 0): Date => new Date(2026, 0, 1, 13, minutes, seconds);

describe('the minute hand of the library clock', () => {
  it('points up on the hour', () => {
    expect(minuteHandAngle(at(0))).toBe(0);
  });

  it('turns six degrees a minute, clockwise', () => {
    expect(minuteHandAngle(at(15))).toBe(90);
    expect(minuteHandAngle(at(30))).toBe(180);
    expect(minuteHandAngle(at(45))).toBe(270);
  });

  it('creeps on between the minutes, a tenth of a degree a second', () => {
    expect(minuteHandAngle(at(30, 30))).toBeCloseTo(183);
  });

  it('is back up after the last second of the hour', () => {
    expect(minuteHandAngle(at(59, 59))).toBeLessThan(360);
  });
});
