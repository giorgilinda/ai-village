import { mockReplies } from './core/chat';
import type { VillageConfig } from './core/village';

const strings: VillageConfig['strings'] = {
  it: {
    'character.player': 'Tu',
    'place.square': 'Piazza del villaggio',
    'building.townHall': 'Municipio',
    'building.mailHouse': 'Casa di email e calendario',
    'building.comingSoon': 'Prossimamente',
    'building.mailHouse.label': 'Qui lavora Iris',
    'language.label': 'Lingua',
    'chat.close': 'Chiudi',
    'chat.sample': 'Dati di esempio',
    'prompt.emails': 'Ci sono email importanti?',
    'prompt.unsubscribe': 'Da cosa posso disiscrivermi?',
    'prompt.calendar': 'Cosa ho in calendario oggi?',
    'prompt.briefing': 'Com\'è il briefing di oggi?',
    'reply.emails':
      'Due email sembrano importanti: la bolletta della luce in scadenza venerdì e Mario Rossi che chiede di spostare la riunione.',
    'reply.unsubscribe':
      'Tre newsletter che non apri da un mese: Offerte Lampo, Viaggi Sognati e Ricette del Giorno.',
    'reply.calendar': 'Oggi: 10:00 riunione di squadra, 13:00 pranzo con Giulia, 17:30 dentista.',
    'reply.briefing':
      'Due email importanti: la bolletta della luce in scadenza venerdì e Mario Rossi che chiede di spostare la riunione. In calendario: 10:00 riunione di squadra, 13:00 pranzo con Giulia, 17:30 dentista. Nota suggerita: ricordare la bolletta.',
  },
  en: {
    'character.player': 'You',
    'place.square': 'Village Square',
    'building.townHall': 'Town hall',
    'building.mailHouse': 'Email and calendar house',
    'building.comingSoon': 'Coming soon',
    'building.mailHouse.label': 'Iris works here',
    'language.label': 'Language',
    'chat.close': 'Close',
    'chat.sample': 'Sample data',
    'prompt.emails': 'Any important emails?',
    'prompt.unsubscribe': 'What can I unsubscribe from?',
    'prompt.calendar': "What's in my calendar today?",
    'prompt.briefing': "What's in today's briefing?",
    'reply.emails':
      'Two emails look important: the electricity bill due on Friday, and Mario Rossi asking to move the meeting.',
    'reply.unsubscribe':
      "Three newsletters you haven't opened in a month: Flash Deals, Dream Trips and Recipe of the Day.",
    'reply.calendar': 'Today: 10:00 team meeting, 13:00 lunch with Giulia, 17:30 dentist.',
    'reply.briefing':
      'Two important emails: the electricity bill due on Friday, and Mario Rossi asking to move the meeting. On the calendar: 10:00 team meeting, 13:00 lunch with Giulia, 17:30 dentist. Suggested note: remember the bill.',
  },
};

/** The single source of truth for what is in the village. */
export const villageConfig: VillageConfig = {
  map: {
    width: 960,
    height: 1920,
    tile: 32,
    ground: { image: 'tileset.png', grass: [0, 1, 2], flowers: [3, 4], path: [5, 6, 7] },
    // From the town hall's door to the email and calendar house.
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
  buildings: [
    {
      id: 'town-hall',
      area: { column: 11, row: 18, columns: 8, rows: 6 },
      image: 'town-hall.png',
      nameKey: 'building.townHall',
      labelKey: 'building.comingSoon',
    },
    {
      id: 'mail-house',
      area: { column: 12, row: 36, columns: 6, rows: 5 },
      image: 'mail-house.png',
      nameKey: 'building.mailHouse',
      labelKey: 'building.mailHouse.label',
    },
  ],
  // Iris stands just below the mail house, which faces south.
  directors: [
    {
      id: 'iris',
      name: 'Iris',
      sheet: 'mail-director-walk.png',
      width: 32,
      height: 48,
      position: { x: 480, y: 1352 },
      chat: {
        prompts: [{ id: 'briefing', textKey: 'prompt.briefing' }],
        // Made up for now. The real briefing replaces this reply source.
        replies: mockReplies(strings),
      },
    },
  ],
  labelRange: 48,
  player: {
    nameKey: 'character.player',
    sheet: 'player-walk.png',
    width: 32,
    height: 48,
    // In the square, just below the fountain.
    spawn: { x: 480, y: 1032 },
    speed: 176,
  },
  // The chief of staff. To rename him, change the name here.
  follower: {
    name: 'Matt',
    sheet: 'follower-walk.png',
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
  defaultLanguage: 'it',
  strings,
};
