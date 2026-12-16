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
    // Halfway between the two buildings.
    square: {
      area: { column: 11, row: 27, columns: 8, rows: 6 },
      color: 0xb9b2a3,
      nameKey: 'place.square',
      fountain: {
        area: { column: 14, row: 29, columns: 2, rows: 2 },
        color: 0x7f776a,
        water: 0x4fb3d9,
      },
    },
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
    // In the square, just below the fountain.
    spawn: { x: 600, y: 1290 },
    speed: 220,
  },
  // The chief of staff. To rename him, change the name here.
  follower: {
    name: 'Matt',
    color: 0xe07a1f,
    width: 40,
    height: 56,
    spawn: { x: 520, y: 1290 },
    speed: 275,
    distance: 80,
  },
  defaultLanguage: 'it',
  strings: {
    it: {
      'character.player': 'Tu',
      'place.square': 'Piazza del villaggio',
      'building.townHall': 'Municipio',
      'building.mailHouse': 'Casa di email e calendario',
      'building.comingSoon': 'Prossimamente',
    },
    en: {
      'character.player': 'You',
      'place.square': 'Village Square',
      'building.townHall': 'Town hall',
      'building.mailHouse': 'Email and calendar house',
      'building.comingSoon': 'Coming soon',
    },
  },
};
