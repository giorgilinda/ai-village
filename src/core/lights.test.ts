import { describe, expect, it } from 'vitest';
import { lightAt } from './lights';

describe('lightAt', () => {
  it('is off by day and while the dusk has hardly begun', () => {
    expect(lightAt(0)).toBe(0);
    expect(lightAt(0.1)).toBe(0);
  });

  it('comes on as the dusk deepens', () => {
    expect(lightAt(0.4)).toBeCloseTo(0.5);
    expect(lightAt(0.3)).toBeLessThan(lightAt(0.5));
  });

  it('is fully on well before it is fully dark, and all night', () => {
    expect(lightAt(0.6)).toBe(1);
    expect(lightAt(1)).toBe(1);
  });
});
