import { mockReplies } from './core/chat';
import { applySettings, type VillageBase, type VillageSettings } from './core/settings';
import type { VillageConfig } from './core/village';

const strings: VillageConfig['strings'] = {
  it: {
    'character.player': 'Tu',
    'place.square': 'Piazza del villaggio',
    'building.townHall': 'Municipio',
    'building.comingSoon': 'Prossimamente',
    'language.label': 'Lingua',
    'chat.close': 'Chiudi',
    'chat.sample': 'Dati di esempio',
    'prompt.emails': 'Ci sono email importanti?',
    'prompt.unsubscribe': 'Da cosa posso disiscrivermi?',
    'prompt.calendar': 'Cosa ho in calendario oggi?',
    'reply.emails':
      'Due email sembrano importanti: la bolletta della luce in scadenza venerdì e Mario Rossi che chiede di spostare la riunione.',
    'reply.unsubscribe':
      'Tre newsletter che non apri da un mese: Offerte Lampo, Viaggi Sognati e Ricette del Giorno.',
    'reply.calendar': 'Oggi: 10:00 riunione di squadra, 13:00 pranzo con Giulia, 17:30 dentista.',
  },
  en: {
    'character.player': 'You',
    'place.square': 'Village Square',
    'building.townHall': 'Town hall',
    'building.comingSoon': 'Coming soon',
    'language.label': 'Language',
    'chat.close': 'Close',
    'chat.sample': 'Sample data',
    'prompt.emails': 'Any important emails?',
    'prompt.unsubscribe': 'What can I unsubscribe from?',
    'prompt.calendar': "What's in my calendar today?",
    'reply.emails':
      'Two emails look important: the electricity bill due on Friday, and Mario Rossi asking to move the meeting.',
    'reply.unsubscribe':
      "Three newsletters you haven't opened in a month: Flash Deals, Dream Trips and Recipe of the Day.",
    'reply.calendar': 'Today: 10:00 team meeting, 13:00 lunch with Giulia, 17:30 dentist.',
  },
};

/** What the settings do not decide: the map, the speeds and the texts. */
const base: VillageBase = {
  map: {
    width: 960,
    height: 1920,
    tile: 32,
    ground: { image: 'tileset.png', grass: [0, 1, 2], flowers: [3, 4], path: [5, 6, 7] },
    // From the town hall's door southwards; the next house goes at its end.
    paths: [{ column: 14, row: 24, columns: 2, rows: 12 }],
    // Halfway between the two buildings.
    square: {
      area: { column: 11, row: 27, columns: 8, rows: 6 },
      image: 'village-square.png',
      nameKey: 'place.square',
      fountain: {
        area: { column: 14, row: 29, columns: 2, rows: 2 },
        image: 'fountain.png',
      },
    },
    // Either side of the square.
    trees: {
      image: 'tree.png',
      at: [
        { column: 10, row: 26 },
        { column: 19, row: 32 },
      ],
    },
  },
  labelRange: 48,
  player: {
    nameKey: 'character.player',
    width: 32,
    height: 48,
    // In the square, just below the fountain.
    spawn: { x: 480, y: 1032 },
    speed: 176,
  },
  follower: {
    width: 32,
    height: 48,
    spawn: { x: 416, y: 1032 },
    speed: 220,
    distance: 64,
  },
  chat: {
    prompts: [
      { id: 'emails', textKey: 'prompt.emails' },
      { id: 'unsubscribe', textKey: 'prompt.unsubscribe' },
      { id: 'calendar', textKey: 'prompt.calendar' },
    ],
    // Made-up answers for now. Real ones come from another reply source here.
    replies: mockReplies(strings),
  },
  strings,
};

/** What the owner can change, and what it is until they do. */
export const defaultSettings: VillageSettings = {
  language: 'it',
  player: { sheet: 'player-walk.png' },
  // The chief of staff. To rename him, change the name here.
  follower: { name: 'Matt', sheet: 'follower-walk.png' },
  // No directors yet; add them here.
  directors: [],
  houses: [
    {
      id: 'town-hall',
      area: { column: 11, row: 18, columns: 8, rows: 6 },
      image: 'town-hall.png',
      nameKey: 'building.townHall',
      labelKey: 'building.comingSoon',
      purpose: 'coming-soon',
    },
  ],
  weather: { city: 'Rome', service: 'met-norway' },
  coldBelowC: 10,
};

/** The village, built from the settings saved in the browser over the defaults. */
export function villageConfigFrom(settings: VillageSettings): VillageConfig {
  return applySettings(base, settings);
}
