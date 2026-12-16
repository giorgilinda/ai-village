import type { VillageConfig } from './core/village';

/** The single source of truth for what is in the village. */
export const villageConfig: VillageConfig = {
  map: { width: 1200, height: 2400, color: 0x6ab04c },
  player: {
    nameKey: 'character.player',
    color: 0x2f6fdb,
    width: 40,
    height: 56,
    spawn: { x: 600, y: 1200 },
    speed: 220,
  },
  defaultLanguage: 'it',
  strings: {
    it: { 'character.player': 'Tu' },
    en: { 'character.player': 'You' },
  },
};
