// The village core: all rules, no renderer and no DOM. Events in, state out.

export type Language = 'it' | 'en';

export type TranslationKey = string;

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface CharacterConfig extends Size {
  nameKey: TranslationKey;
  color: number;
}

export interface VillageConfig {
  map: Size & { color: number };
  /** speed is in map pixels per second. */
  player: CharacterConfig & { spawn: Point; speed: number };
  defaultLanguage: Language;
  strings: Record<Language, Record<TranslationKey, string>>;
}

export type VillageEvent =
  /** Where the player is steering, each axis from -1 to 1. Holds until the next move. */
  | { type: 'move'; x: number; y: number }
  | { type: 'tick'; dtMs: number }
  /** The size of the screen area the village is drawn in, in screen pixels. */
  | ({ type: 'viewport' } & Size);

export interface VillageState {
  language: Language;
  /** x and y are the centre of the character, in map pixels. */
  player: Point & { name: string };
  movement: Point;
  viewport: Size;
  /** The map point at the centre of the screen, and screen pixels per map pixel. */
  camera: Point & { zoom: number };
}

export function createVillage(config: VillageConfig): VillageState {
  const language = config.defaultLanguage;
  return {
    language,
    player: { ...config.player.spawn, name: translate(config, language, config.player.nameKey) },
    movement: { x: 0, y: 0 },
    viewport: { width: 0, height: 0 },
    camera: { ...config.player.spawn, zoom: 1 },
  };
}

export function step(
  config: VillageConfig,
  state: VillageState,
  events: readonly VillageEvent[],
): VillageState {
  const next = events.reduce((current, event) => apply(config, current, event), state);
  return { ...next, camera: frameCamera(config, next) };
}

function apply(config: VillageConfig, state: VillageState, event: VillageEvent): VillageState {
  switch (event.type) {
    case 'move':
      return { ...state, movement: limitToUnit(event) };
    case 'tick':
      return { ...state, player: walk(config, state, event.dtMs) };
    case 'viewport':
      return { ...state, viewport: { width: event.width, height: event.height } };
  }
}

function walk(config: VillageConfig, state: VillageState, dtMs: number): VillageState['player'] {
  const { player, movement } = state;
  const { map, player: body } = config;
  const distance = (body.speed * dtMs) / 1000;
  return {
    ...player,
    x: clamp(player.x + movement.x * distance, body.width / 2, map.width - body.width / 2),
    y: clamp(player.y + movement.y * distance, body.height / 2, map.height - body.height / 2),
  };
}

/** Follows the player without ever showing space beyond the map. */
function frameCamera({ map }: VillageConfig, { player, viewport }: VillageState): VillageState['camera'] {
  // A screen larger than the map is zoomed in until the map covers it.
  const zoom = Math.max(1, viewport.width / map.width, viewport.height / map.height);
  const halfWidth = viewport.width / zoom / 2;
  const halfHeight = viewport.height / zoom / 2;
  return {
    x: clamp(player.x, halfWidth, map.width - halfWidth),
    y: clamp(player.y, halfHeight, map.height - halfHeight),
    zoom,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Keeps diagonals from being faster than straight lines. */
export function limitToUnit({ x, y }: Point): Point {
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length };
}

function translate(config: VillageConfig, language: Language, key: TranslationKey): string {
  return config.strings[language][key] ?? key;
}
