import { describe, expect, it } from 'vitest';
import { defaultSettings, villageConfigFrom } from '../config';
import { lawnAt } from './village';
import { CALM_CONDITIONS } from './weather';
import { PUDDLE_DRY_MS, PUDDLE_FILL_MS, puddleAlpha, puddleFrame, puddleLook, raining, wetAfter } from './puddles';

describe('raining', () => {
  it('is only while it rains', () => {
    expect(raining({ weather: 'rain' })).toBe(true);
    expect(raining({ weather: 'sun' })).toBe(false);
    expect(raining({ weather: 'snow' })).toBe(false);
  });
});

describe('wetAfter', () => {
  it('fills slowly while it rains, to the full in the time set', () => {
    expect(wetAfter(0, true, PUDDLE_FILL_MS / 4)).toBe(0.25);
    expect(wetAfter(0.75, true, PUDDLE_FILL_MS)).toBe(1);
  });

  it('dries slowly, more slowly than it fills', () => {
    expect(wetAfter(1, false, PUDDLE_DRY_MS / 2)).toBe(0.5);
    expect(wetAfter(0.2, false, PUDDLE_DRY_MS)).toBe(0);
    expect(PUDDLE_DRY_MS).toBeGreaterThan(PUDDLE_FILL_MS);
  });
});

describe('puddleFrame', () => {
  it('counts four looks to a row, three sizes to a kind', () => {
    expect(puddleFrame(0, 'water', 0)).toBe(0);
    expect(puddleFrame(2, 'water', 3)).toBe(11);
    expect(puddleFrame(0, 'damp', 0)).toBe(12);
    expect(puddleFrame(1, 'ice', 2)).toBe(30);
  });

  it('keeps any look within the four', () => {
    expect(puddleFrame(0, 'water', 5)).toBe(1);
    expect(puddleFrame(0, 'water', -1)).toBe(3);
  });
});

describe('puddleLook', () => {
  it('stays as it is while still', () => {
    expect(puddleLook(2, false, 5000)).toBe(2);
  });

  it('moves on to the next look while it rains, each puddle from its own', () => {
    expect(puddleLook(2, true, 0)).toBe(2);
    expect(puddleLook(2, true, 400)).toBe(3);
    expect(puddleLook(0, true, 400)).toBe(1);
    expect(puddleFrame(0, 'water', puddleLook(3, true, 400))).toBe(0);
  });
});

describe('puddleAlpha', () => {
  it('shows the damp ground first, and the water over it', () => {
    expect(puddleAlpha(0.25)).toEqual({ damp: 0.5, top: 0.25 });
    expect(puddleAlpha(1)).toEqual({ damp: 1, top: 1 });
    expect(puddleAlpha(0)).toEqual({ damp: 0, top: 0 });
  });
});

describe('the village puddles', () => {
  const config = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);

  it('lie wholly on free grass, so that they are never under a path, a building or a tree', () => {
    const { puddles, tile } = config.map;
    expect(puddles?.at.length).toBeGreaterThan(0);
    for (const { x, y } of puddles!.at) {
      const { width, height } = puddles!.frame;
      for (const corner of [{ x: x - width / 2, y: y - height / 2 }, { x: x + width / 2 - 1, y: y + height / 2 - 1 }, { x, y }]) {
        expect(lawnAt(config, corner), `${x},${y} (tile ${tile})`).toBe(true);
      }
    }
  });
});
