import { describe, expect, it } from 'vitest';
import { createVillage, step, type VillageConfig, type VillageEvent } from './village';

const config: VillageConfig = {
  map: { width: 1000, height: 2000, color: 0x000000 },
  player: { nameKey: 'player.name', color: 0x000000, width: 30, height: 40, speed: 100, spawn: { x: 500, y: 900 } },
  defaultLanguage: 'it',
  strings: {
    it: { 'player.name': 'Giocatrice di prova' },
    en: { 'player.name': 'Test player' },
  },
};

describe('village core', () => {
  it('places the player at the spawn point, named by the configuration', () => {
    const state = step(config, createVillage(config), [{ type: 'tick', dtMs: 16 }]);

    expect(state.language).toBe('it');
    expect(state.player).toEqual({ x: 500, y: 900, name: 'Giocatrice di prova' });
  });

  describe('movement', () => {
    it('moves the player along the movement vector at the configured speed', () => {
      const state = run({ type: 'move', x: -1, y: 0 }, { type: 'tick', dtMs: 500 });

      expect(state.player).toMatchObject({ x: 450, y: 900 });
    });

    it('keeps moving on later ticks until the vector returns to zero', () => {
      const state = run(
        { type: 'move', x: 0, y: 1 },
        { type: 'tick', dtMs: 100 },
        { type: 'tick', dtMs: 100 },
        { type: 'move', x: 0, y: 0 },
        { type: 'tick', dtMs: 100 },
      );

      expect(state.player).toMatchObject({ x: 500, y: 920 });
    });

    it('is no faster on diagonals, and slower when the joystick is barely pushed', () => {
      const diagonal = run({ type: 'move', x: 1, y: 1 }, { type: 'tick', dtMs: 1000 });
      const gentle = run({ type: 'move', x: 0.5, y: 0 }, { type: 'tick', dtMs: 1000 });

      expect(diagonal.player.x).toBeCloseTo(500 + 100 / Math.SQRT2);
      expect(diagonal.player.y).toBeCloseTo(900 + 100 / Math.SQRT2);
      expect(gentle.player.x).toBeCloseTo(550);
    });
  });

  describe('map bounds', () => {
    // The player is 30 x 40, so its centre stops half a body from each edge.
    it.each([
      ['left', -1, 0, { x: 15, y: 900 }],
      ['right', 1, 0, { x: 985, y: 900 }],
      ['top', 0, -1, { x: 500, y: 20 }],
      ['bottom', 0, 1, { x: 500, y: 1980 }],
    ])('keeps the whole player inside the %s edge', (_edge, x, y, stop) => {
      const state = run({ type: 'move', x, y }, { type: 'tick', dtMs: 60_000 });

      expect(state.player).toMatchObject(stop);
    });
  });

  describe('camera', () => {
    const viewport: VillageEvent = { type: 'viewport', width: 400, height: 800 };

    it('follows the player', () => {
      const state = run(viewport, { type: 'move', x: 1, y: 0 }, { type: 'tick', dtMs: 1000 });

      expect(state.camera).toEqual({ x: 600, y: 900, zoom: 1 });
    });

    it.each([
      ['top left', -1, { x: 200, y: 400 }],
      ['bottom right', 1, { x: 800, y: 1600 }],
    ])('stops at the %s corner of the map', (_corner, direction, stop) => {
      const state = run(
        viewport,
        { type: 'move', x: direction, y: 0 },
        { type: 'tick', dtMs: 60_000 },
        { type: 'move', x: 0, y: direction },
        { type: 'tick', dtMs: 60_000 },
      );

      expect(state.camera).toMatchObject(stop);
    });

    it('zooms in rather than show beyond the map on a screen larger than it', () => {
      const state = run({ type: 'viewport', width: 1500, height: 800 });

      // 1000 map pixels stretched over 1500 screen pixels leaves 1000 x 533 of the map in view.
      expect(state.camera).toEqual({ x: 500, y: 900, zoom: 1.5 });
    });
  });
});

function run(...events: VillageEvent[]) {
  return step(config, createVillage(config), events);
}
