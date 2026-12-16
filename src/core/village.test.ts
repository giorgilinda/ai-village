import { describe, expect, it } from 'vitest';
import { createVillage, step, type VillageConfig } from './village';

const config: VillageConfig = {
  map: { width: 1000, height: 2000, color: 0x000000 },
  player: { nameKey: 'player.name', color: 0x000000, width: 30, height: 40, spawn: { x: 500, y: 900 } },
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
});
