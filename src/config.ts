import { mockReplies } from './core/chat';
import { applySettings, type VillageBase, type VillageSettings } from './core/settings';
import type { InteriorConfig, TableKit } from './core/interior';
import type { VillageConfig } from './core/village';

const strings: VillageConfig['strings'] = {
  it: {
    'character.player': 'Tu',
    'building.townHall': 'Municipio',
    'language.label': 'Lingua',
    'chat.close': 'Chiudi',
    'settings.open': 'Impostazioni',
    'settings.title': 'Impostazioni',
    'settings.apply': 'Applica',
    'settings.reset': 'Ripristina',
    'settings.close': 'Chiudi',
    'settings.player': 'Il tuo nome (vuoto: "Tu")',
    'settings.follower': 'Nome del sindaco (capo di gabinetto)',
    'settings.city': 'Città del meteo',
    'settings.service': 'Servizio meteo',
    'settings.language': 'Lingua',
    'settings.joystick': 'Joystick',
    'settings.showNames': 'Mostra i nomi al tocco',
    'settings.left': 'Sinistra',
    'settings.right': 'Destra',
    'settings.houses': 'Case',
    'settings.show': 'Mostra la casa',
    'settings.director': 'Direttore',
    'settings.error.empty': 'Non può essere vuoto.',
    'settings.error.tooLong': 'È troppo lungo.',
    'settings.error.unknown': 'Scelta non valida.',
    'service.met-norway': 'MET Norway',
    'service.open-meteo': 'Open-Meteo',
    'prompt.guard-who': 'Chi sei?',
    'prompt.guard-doing': 'Cosa fai qui?',
    'prompt.guard-quiet': 'Tutto tranquillo?',
    'prompt.guard-exit': 'Posso uscire?',
    'reply.guard-who': 'Bruno. Guardia.',
    'reply.guard-doing': 'Guardo il cancello.',
    'reply.guard-quiet': 'Finora.',
    'reply.guard-exit': 'Non oggi.',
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
    'building.townHall': 'Town hall',
    'language.label': 'Language',
    'chat.close': 'Close',
    'settings.open': 'Settings',
    'settings.title': 'Settings',
    'settings.apply': 'Apply',
    'settings.reset': 'Reset',
    'settings.close': 'Close',
    'settings.player': 'Your name (empty: "You")',
    'settings.follower': 'Name of the mayor (chief of staff)',
    'settings.city': 'Weather city',
    'settings.service': 'Weather service',
    'settings.language': 'Language',
    'settings.joystick': 'Joystick',
    'settings.showNames': 'Show names when tapped',
    'settings.left': 'Left',
    'settings.right': 'Right',
    'settings.houses': 'Houses',
    'settings.show': 'Show the house',
    'settings.director': 'Director',
    'settings.error.empty': 'This cannot be empty.',
    'settings.error.tooLong': 'This is too long.',
    'settings.error.unknown': 'This choice is not valid.',
    'service.met-norway': 'MET Norway',
    'service.open-meteo': 'Open-Meteo',
    'prompt.guard-who': 'Who are you?',
    'prompt.guard-doing': 'What are you doing here?',
    'prompt.guard-quiet': 'All quiet?',
    'prompt.guard-exit': 'Can I go out?',
    'reply.guard-who': 'Bruno. Guard.',
    'reply.guard-doing': 'Watching the gate.',
    'reply.guard-quiet': 'So far.',
    'reply.guard-exit': 'Not today.',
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
    // From the town hall's door southwards, down to the gate; the next house goes beside it.
    paths: [
      { column: 14, row: 24, columns: 2, rows: 36 },
      // The last stretch, as wide as the gate's opening.
      { column: 14, row: 55, columns: 3, rows: 5 },
    ],
    // Halfway between the two buildings.
    square: {
      area: { column: 11, row: 27, columns: 8, rows: 6 },
      image: 'village-square.png',
      fountain: {
        area: { column: 14, row: 29, columns: 2, rows: 2 },
        image: 'fountain-6f.png',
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
    // Around the whole map, from the third row so that the fence's top is not cut off by the map's edge.
    fence: { area: { column: 0, row: 2, columns: 30, rows: 58 } },
    // Fades in over the village while it is cold, and out when it is warm again.
    snow: {
      ground: 'tileset-snow.png',
      trees: 'tree-snow.png',
      fountain: 'fountain-frozen.png',
      buildings: { 'town-hall': 'town-hall-snow.png' },
      // On the lawns beside the square, out of the paths.
      snowmen: {
        image: 'snowmen.png',
        frame: { width: 32, height: 48 },
        at: [
          { column: 8, row: 29, frame: 0 },
          { column: 9, row: 31, frame: 1 },
          { column: 21, row: 29, frame: 2 },
        ],
      },
      piles: {
        image: 'snow-piles.png',
        frame: { width: 24, height: 14 },
        at: [
          { x: 150, y: 1000, frame: 2 },
          { x: 780, y: 1100, frame: 0 },
          { x: 200, y: 1400, frame: 1 },
          { x: 760, y: 1500, frame: 2 },
          { x: 120, y: 700, frame: 0 },
        ],
      },
      // Each print lasts a few seconds, the oldest going first.
      footprints: { image: 'footprints.png', frame: { width: 12, height: 12 }, stride: 16, lifetimeMs: 2500, max: 48 },
    },
    // Three birds, each crossing the sky now and then, at a height, speed and direction of its own.
    birds: {
      image: 'birds-fly.png',
      frame: { width: 16, height: 14 },
      framesPerSecond: 10,
      slots: 3,
      kinds: 2,
      speed: { min: 30, max: 50 },
      wait: { min: 0, max: 90 },
      sky: { min: 200, max: 1500 },
    },
    ambient: {
      smoke: { image: 'smoke-8f.png', frame: { width: 32, height: 56 }, framesPerSecond: 6 },
      flag: { image: 'flag-red-6f.png', frame: { width: 24, height: 44 }, framesPerSecond: 8 },
      pole: 'flagpole.png',
    },
    // At the south edge, on the line of the path; the player starts inside.
    gate: {
      // Centred on a tile, so that its wings end on the edges of the fence tiles beside it.
      at: { x: 496, y: 1920 },
      width: 224,
      height: 160,
      opening: 96,
      // The art has 8 rows of hedge under the wall, which the fence does not.
      sink: 8,
      closedImage: 'villa-gate-closed.png',
      openImage: 'villa-gate-open.png',
    },
  },
  nameMs: 3000,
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
  // Just inside the gate, on the path. Not tied to a house, so the settings cannot hide him.
  residents: [
    {
      id: 'bodyguard',
      name: 'Bruno',
      sheet: 'bodyguard-walk.png',
      width: 32,
      height: 48,
      position: { x: 496, y: 1780 },
      // He says little.
      chat: {
        prompts: ['who', 'doing', 'quiet', 'exit'].map((id) => ({ id: `guard-${id}`, textKey: `prompt.guard-${id}` })),
        replies: mockReplies(strings),
      },
    },
  ],
  strings,
};

const strip = (name: string, endWidth: number, midWidth: number, height: number) => ({
  left: `${name}-left.png`,
  mid: `${name}-mid.png`,
  right: `${name}-right.png`,
  endWidth,
  midWidth,
  height,
});

/** The table is drawn from these pieces and grows with the directors; see the table kit that came with the art. */
const meetingKit: TableKit = {
  table: strip('table', 32, 64, 92),
  rug: strip('rug', 70, 64, 150),
  chairs: {
    north: { image: 'chair-north.png', size: { width: 28, height: 33 } },
    south: { image: 'chair-south.png', size: { width: 28, height: 29 } },
    headWest: { image: 'chair-head-west.png', size: { width: 29, height: 45 } },
    headEast: { image: 'chair-head-east.png', size: { width: 29, height: 45 } },
  },
  notepad: { image: 'notepad.png', size: { width: 14, height: 10 } },
  centerpiece: { image: 'table-centerpiece.png', size: { width: 28, height: 18 } },
  tableTop: 224,
  rugTop: 186,
  centreX: 320,
  maxDirectors: 14,
};

/** In the room's own pixels: the way out is the doormat at the bottom. */
const townHallRoom: InteriorConfig = {
  image: 'interior-town-hall-v3-empty.png',
  size: { width: 640, height: 384 },
  // The door in the front of the building, under the clock tower.
  door: { x: 96, width: 64 },
  entry: { x: 320, y: 342 },
  exit: { x: 288, y: 352, width: 64, height: 32 },
  walls: [
    // The back wall, the side walls, the fireplace, and the pots of the plants.
    { x: 0, y: 0, width: 640, height: 150 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 288, y: 150, width: 64, height: 18 },
    { x: 24, y: 158, width: 34, height: 36 },
    { x: 582, y: 158, width: 34, height: 36 },
    { x: 28, y: 330, width: 34, height: 32 },
  ],
  kit: meetingKit,
  // The two panes in the back wall, inside their frames.
  windows: [
    { x: 54, y: 36, width: 116, height: 88 },
    { x: 470, y: 36, width: 116, height: 88 },
  ],
  fire: {
    flames: { image: 'fire-flames-6f.png', frame: { width: 32, height: 44 }, framesPerSecond: 8 },
    flamesAt: { x: 304, y: 109 },
    glow: { image: 'fire-glow-6f.png', frame: { width: 96, height: 56 }, framesPerSecond: 8 },
    glowAt: { x: 272, y: 163 },
  },
};

/** What the owner can change, and what it is until they do. */
export const defaultSettings: VillageSettings = {
  language: 'it',
  player: { sheet: 'player-walk.png' },
  // The chief of staff. To rename him, change the name here.
  follower: { name: 'Matt', sheet: 'follower-walk.png' },
  // Each house comes with its director, if it has one; add houses and directors here.
  houses: [
    {
      id: 'town-hall',
      area: { column: 11, row: 18, columns: 8, rows: 6 },
      image: 'town-hall.png',
      nameKey: 'building.townHall',
      // The chimney is on the right of the roof; the pole stands on the lawn beside the building.
      interior: townHallRoom,
      decor: { chimney: { x: 205, y: 26 }, flagpole: { column: 19, row: 23 } },
      // The mayor is the chief of staff, so the town hall has no director of its own.
      shown: true,
      alwaysShown: true,
    },
  ],
  weather: { city: 'Rome', service: 'met-norway' },
  joystick: 'right',
  showNames: true,
};

/** The village, built from the settings saved in the browser over the defaults. */
export function villageConfigFrom(settings: VillageSettings): VillageConfig {
  return applySettings(base, settings);
}
