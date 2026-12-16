import type { VillageConfig } from './core/village';

/** The single source of truth for what is in the village. */
export const villageConfig: VillageConfig = {
  map: {
    width: 1200,
    height: 2400,
    color: 0x6ab04c,
    tile: 40,
    // From the town hall's door to the email and calendar house.
    paths: [{ column: 14, row: 24, columns: 2, rows: 12 }],
    pathColor: 0xd9c08c,
  },
  buildings: [
    {
      id: 'town-hall',
      area: { column: 11, row: 18, columns: 8, rows: 6 },
      color: 0xb5523b,
      nameKey: 'building.townHall',
      labelKey: 'building.comingSoon',
    },
    {
      id: 'mail-house',
      area: { column: 12, row: 36, columns: 6, rows: 5 },
      color: 0x7d5ba6,
      nameKey: 'building.mailHouse',
      labelKey: 'building.comingSoon',
    },
  ],
  labelRange: 60,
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
    it: {
      'character.player': 'Tu',
      'building.townHall': 'Municipio',
      'building.mailHouse': 'Casa di email e calendario',
      'building.comingSoon': 'Prossimamente',
    },
    en: {
      'character.player': 'You',
      'building.townHall': 'Town hall',
      'building.mailHouse': 'Email and calendar house',
      'building.comingSoon': 'Coming soon',
    },
  },
};
