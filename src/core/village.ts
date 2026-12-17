// The village core: all rules, no renderer and no DOM. Events in, state out.

import { ask, chatView, type ChatConfig, type ChatEntry, type ChatView } from './chat';
import type { BirdsConfig } from './birds';
import { fencePieces, gateWalls, type FenceConfig, type GateConfig } from './fence';
import { meeting, type InteriorConfig } from './interior';
import { clearBetween, follow } from './follower';

/** Who the chat is with when it is the chief of staff. */
const FOLLOWER = 'follower';

export const LANGUAGES = ['it', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

export type TranslationKey = string;

/** The way a character looks, as the rows of a walk sheet. */
export type Facing = 'down' | 'left' | 'right' | 'up';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export type Rect = Point & Size;

/** A file in src/assets. */
export type ImageName = string;

export interface CharacterConfig extends Size {
  nameKey: TranslationKey;
  /** Walk frames the size of the body: a row each facing down, left, right and up, standing in the middle. */
  sheet: ImageName;
}

/** A tile of the map's grid. */
export type Tile = Pick<TileArea, 'column' | 'row'>;

/** A block of whole tiles of the map's grid, counted from the top left. */
export interface TileArea {
  column: number;
  row: number;
  columns: number;
  rows: number;
}

/** A looping strip of equal frames, side by side, in one image. */
export interface Animation {
  image: ImageName;
  frame: Size;
  framesPerSecond: number;
}

/** What a building has, drawn over and beside it. Each is only drawn for a building that has it. */
export interface BuildingDecor {
  /** Where smoke rises from the chimney: its top, in map pixels from the top left of the building. */
  chimney?: Point;
  /** The tile a flagpole stands on; the pole is solid. */
  flagpole?: Tile;
}

export interface BuildingConfig {
  id: string;
  area: TileArea;
  /** Covers the area exactly. */
  image: ImageName;
  nameKey: TranslationKey;
  labelKey: TranslationKey;
  decor?: BuildingDecor;
  /** The room behind the door. */
  interior?: InteriorConfig;
}

/** No bigger than the player, whose path it walks, or it would clip walls. */
export interface FollowerConfig extends Size {
  /** A proper name, the same in every language, so that renaming is one change. */
  name: string;
  /** As the player's sheet. */
  sheet: ImageName;
  spawn: Point;
  /** In map pixels per second. Faster than the player, to catch up. */
  speed: number;
  /** How far behind the player it stays, in map pixels. More than the two bodies' half diagonals. */
  distance: number;
}

/** A director who stands still at a place in the village. */
export interface DirectorConfig extends Size {
  /** What the player can ask them, and where the replies come from. */
  chat: ChatConfig;
  /** As the player's sheet. */
  sheet: ImageName;
  id: string;
  /** A proper name, the same in every language. */
  name: string;
  /** The centre of the body, in map pixels. */
  position: Point;
  /** Lives in the village rather than in a house, so has no seat at the meeting table. */
  resident?: true;
}

export interface VillageConfig {
  /** tile is the side of a grid square, in map pixels. Ground, paths and the square are only drawn. */
  map: Size & {
    tile: number;
    /** A strip of tiles, and which of them, by position from 0, to lay where. */
    ground: { image: ImageName; grass: number[]; flowers: number[]; path: number[] };
    paths: TileArea[];
    square?: {
      area: TileArea;
      image: ImageName;
      nameKey: TranslationKey;
      /** Solid, unlike the square around it. Its image is a strip of frames the size of the area. */
      fountain?: { area: TileArea; image: ImageName };
    };
    /** Each stands on one tile, which is solid; the image may rise above it. */
    trees?: { image: ImageName; at: Tile[] };
    /** Solid all along. */
    fence?: FenceConfig;
    /** Solid while closed. Stands in the fence, which leaves out the tiles it covers. */
    gate?: GateConfig;
    /** Flying over everything, and never in the way. */
    birds?: BirdsConfig;
    /** What buildings with a chimney or a flagpole show. */
    ambient?: { smoke: Animation; flag: Animation; pole: ImageName };
  };
  buildings: BuildingConfig[];
  directors: DirectorConfig[];
  follower: FollowerConfig;
  chat: ChatConfig;
  /** How close, in map pixels, the player has to be for a building to show its label. */
  labelRange: number;
  /** How long, in milliseconds, a tapped name stays on screen. 0 shows no names. */
  nameMs: number;
  /** speed is in map pixels per second. */
  player: CharacterConfig & { spawn: Point; speed: number };
  defaultLanguage: Language;
  strings: Record<Language, Record<TranslationKey, string>>;
}

export type VillageEvent =
  /** Where the player is steering, each axis from -1 to 1. Holds until the next move. */
  | { type: 'move'; x: number; y: number }
  | { type: 'tick'; dtMs: number }
  | { type: 'tap'; building: string }
  /** Opens the chat. */
  | { type: 'tapFollower' }
  /** Opens the chat with a director, by id. */
  | { type: 'tapDirector'; id: string }
  | { type: 'closeChat' }
  /** Opens the gate if it is closed, and closes it if it is open. It stays shut while someone stands in it. */
  | { type: 'toggleGate' }
  | { type: 'setLanguage'; language: Language }
  /** A prompt chosen in the open chat, by its id. */
  | { type: 'prompt'; prompt: string }
  /** The size of the screen area the village is drawn in, in screen pixels. */
  | ({ type: 'viewport' } & Size);

/** The text that is always on screen, in the active language. */
export interface Captions {
  square: string | null;
  /** By building id. */
  buildings: Record<string, string>;
  languageToggle: string;
}

export interface VillageState {
  language: Language;
  captions: Captions;
  /** x and y are the centre of the character, in map pixels. */
  player: Point & { name: string };
  movement: Point;
  follower: Point & { name: string };
  /** Where each director stands. */
  directors: readonly (Point & { id: string; name: string; facing: Facing })[];
  /** The places the follower has still to walk through. */
  trail: readonly Point[];
  /** The building last tapped, until the player gets farther from it than `maxGap`. */
  tapped: { building: string; maxGap: number } | null;
  /** The names on show, by building id, director id or FOLLOWER, with the milliseconds each has left. */
  named: Readonly<Record<string, number>>;
  /** The one building label to show, if any. */
  label: { building: string; name: string; text: string } | null;
  chatOpen: boolean;
  gateOpen: boolean;
  /** The building whose room the player is in, or none out in the village. Positions are in the room's own pixels while inside. */
  place: string | null;
  /** Who the open chat is with: a director's id, or FOLLOWER. */
  talkingTo: string;
  /** Each talk kept apart, by who it is with. */
  histories: Readonly<Record<string, readonly ChatEntry[]>>;
  /** The chat panel to show, if it is open. */
  chat: ChatView | null;
  viewport: Size;
  /** The map point at the centre of the screen, and screen pixels per map pixel. */
  camera: Point & { zoom: number };
}

export function createVillage(config: VillageConfig, language = config.defaultLanguage): VillageState {
  return {
    language,
    captions: captionsIn(config, language),
    player: { ...config.player.spawn, name: translate(config, language, config.player.nameKey) },
    movement: { x: 0, y: 0 },
    follower: { ...config.follower.spawn, name: config.follower.name },
    directors: config.directors.map(({ id, name, position }) => ({ id, name, ...position, facing: 'down' as const })),
    trail: [{ ...config.player.spawn }],
    tapped: null,
    named: {},
    label: null,
    chatOpen: false,
    gateOpen: false,
    place: null,
    talkingTo: FOLLOWER,
    histories: {},
    chat: null,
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
  return {
    ...next,
    label: labelFor(config, next),
    directors: next.directors.map((director) => ({ ...director, facing: facingOf(next, director) })),
    chat: next.chatOpen
      ? chatView(chatOf(config, next.talkingTo), currentHistory(next), {
          player: next.player.name,
          follower: talkingToName(next),
          translate: (key) => translate(config, next.language, key),
          language: next.language,
        })
      : null,
    camera: frameCamera(config, next),
  };
}

function apply(config: VillageConfig, state: VillageState, event: VillageEvent): VillageState {
  switch (event.type) {
    case 'move':
      return { ...state, movement: limitToUnit(event) };
    case 'tick':
      return tick(config, fadeNames(state, event.dtMs), event.dtMs);
    case 'tap':
      return { ...state, tapped: tap(config, state, event.building), named: nameShown(config, state, event.building) };
    case 'tapFollower':
      return { ...state, chatOpen: true, talkingTo: FOLLOWER, named: nameShown(config, state, FOLLOWER) };
    case 'tapDirector':
      return config.directors.some(({ id }) => id === event.id)
        ? { ...state, chatOpen: true, talkingTo: event.id, named: nameShown(config, state, event.id) }
        : state;
    case 'closeChat':
      return { ...state, chatOpen: false };
    case 'toggleGate':
      return toggleGate(config, state);
    case 'setLanguage':
      return {
        ...state,
        language: event.language,
        captions: captionsIn(config, event.language),
        player: { ...state.player, name: translate(config, event.language, config.player.nameKey) },
      };
    case 'prompt':
      return state.chatOpen ? withReply(config, state, event.prompt) : state;
    case 'viewport':
      return { ...state, viewport: { width: event.width, height: event.height } };
  }
}

function toggleGate(config: VillageConfig, state: VillageState): VillageState {
  const { gate, tile } = config.map;
  if (!gate) return state;
  if (!state.gateOpen) return { ...state, gateOpen: true };
  const shut = gateWalls(gate, tile, false);
  const inTheWay = [state.player, state.follower].some((who) =>
    shut.some((wall) => touches(wall, { x: who.x - config.player.width / 2, y: who.y - config.player.height / 2, width: config.player.width, height: config.player.height })),
  );
  return inTheWay ? state : { ...state, gateOpen: false };
}

function touches(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function captionsIn(config: VillageConfig, language: Language): Captions {
  const word = (key: TranslationKey): string => translate(config, language, key);
  const { square } = config.map;
  return {
    square: square ? word(square.nameKey) : null,
    buildings: Object.fromEntries(config.buildings.map(({ id, nameKey }) => [id, word(nameKey)])),
    languageToggle: word('language.label'),
  };
}

function tick(config: VillageConfig, state: VillageState, dtMs: number): VillageState {
  // Nothing moves under the chat.
  if (state.chatOpen) return state;
  const room = roomOf(config, state.place);
  const bounds: Size = room ? room.size : config.map;
  const walls = room
    ? [...room.walls, meeting(room.kit, seatedDirectors(config)).table]
    : [
        ...solidAreas(config).map((area) => areaRect(config, area)),
        ...(config.map.gate ? gateWalls(config.map.gate, config.map.tile, state.gateOpen) : []),
        ...config.directors.map(bodyRect),
      ];
  const { player, path } = walk(config, state, walls, dtMs, bounds);
  const { position, trail } = follow(
    config.follower,
    { position: state.follower, trail: state.trail },
    { walls, map: bounds, player: { ...player, width: config.player.width, height: config.player.height }, path },
    dtMs,
  );
  return throughDoor(config, {
    ...state,
    player,
    follower: { ...state.follower, ...position },
    trail,
    tapped: room ? null : keepTapped(config, state.tapped, player),
  });
}

/** A tapped name is shown for `nameMs`. */
function nameShown(config: VillageConfig, { named }: VillageState, who: string): VillageState['named'] {
  return config.nameMs > 0 ? { ...named, [who]: config.nameMs } : named;
}

/** The names on show lose the time that has passed, and go when it is up. */
function fadeNames(state: VillageState, dtMs: number): VillageState {
  const left = Object.entries(state.named)
    .map(([who, ms]) => [who, ms - dtMs] as const)
    .filter(([, ms]) => ms > 0);
  return { ...state, named: Object.fromEntries(left) };
}

/** The room the player is in, if any. */
function roomOf(config: VillageConfig, place: string | null): InteriorConfig | undefined {
  return findBuilding(config, place ?? undefined)?.interior;
}

/** The directors who have a seat at the table: those of the houses, not the residents. */
function seatedDirectors({ directors }: VillageConfig): number {
  return directors.filter(({ resident }) => !resident).length;
}

/** Walking into a door goes in; walking into the way out goes back to the village. */
function throughDoor(config: VillageConfig, state: VillageState): VillageState {
  const { width, height } = config.player;
  const inside = findBuilding(config, state.place ?? undefined);
  if (inside?.interior) {
    const { x, y, width: w, height: h } = inside.interior.exit;
    const { player } = state;
    if (player.x < x || player.x > x + w || player.y < y || player.y > y + h) return state;
    const wall = areaRect(config, inside.area);
    const door = { x: wall.x + inside.interior.door.x + inside.interior.door.width / 2, y: wall.y + wall.height + height / 2 + 4 };
    return arriveAt(state, null, door, { x: door.x, y: door.y + height });
  }
  for (const building of config.buildings) {
    const { interior } = building;
    if (!interior || state.movement.y >= 0) continue;
    const wall = areaRect(config, building.area);
    const left = wall.x + interior.door.x;
    const touching = Math.abs(state.player.y - height / 2 - (wall.y + wall.height)) < 1;
    if (touching && state.player.x >= left && state.player.x <= left + interior.door.width) {
      return arriveAt(state, building.id, interior.entry, { x: interior.entry.x - width, y: interior.entry.y });
    }
  }
  return state;
}

/** Puts the player and the follower in a place, with the follower's trail starting afresh. */
function arriveAt(state: VillageState, place: string | null, player: Point, follower: Point): VillageState {
  return {
    ...state,
    place,
    player: { ...state.player, ...player },
    follower: { ...state.follower, ...follower },
    trail: [{ ...player }],
    tapped: null,
  };
}

/** The map pixels a director's body covers. */
function bodyRect({ position, width, height }: DirectorConfig): Rect {
  return { x: position.x - width / 2, y: position.y - height / 2, width, height };
}

/** Everything that cannot be walked through. */
function solidAreas({ buildings, map }: VillageConfig): TileArea[] {
  const fountain = map.square?.fountain;
  return [
    ...buildings.map((building) => building.area),
    ...buildings.flatMap(({ decor }) => (decor?.flagpole ? [tileArea(decor.flagpole)] : [])),
    ...(fountain ? [fountain.area] : []),
    ...(map.trees?.at.map(tileArea) ?? []),
    ...(map.fence ? fencePieces(map.fence, map.tile, map.gate).map(({ tile }) => tileArea(tile)) : []),
  ];
}

/** The one tile as an area. */
export function tileArea(tile: Tile): TileArea {
  return { ...tile, columns: 1, rows: 1 };
}

/** Moves the player, and reports the path taken so that it can be followed. */
function walk(
  config: VillageConfig,
  state: VillageState,
  walls: readonly Rect[],
  dtMs: number,
  bounds: Size,
): { player: VillageState['player']; path: Point[] } {
  const { player, movement } = state;
  const { player: body } = config;
  const distance = (body.speed * dtMs) / 1000;
  // One axis at a time, so that a wall stopping one of them leaves the other free to slide.
  const x = advanceAlong('x', player, movement.x * distance, body, walls, bounds);
  const y = advanceAlong('y', { x, y: player.y }, movement.y * distance, body, walls, bounds);
  // The path is the straight line, or goes by the corner between the two moves where that line would
  // cut a wall. Recording the corner every time would make a diagonal trail longer than the walk.
  const to = { x, y };
  const moved = x !== player.x || y !== player.y;
  const path = !moved ? [] : clearBetween(body, player, to, walls) ? [to] : [{ x, y: player.y }, to];
  return { player: { ...player, x, y }, path };
}

/** Bodies closer than this are touching; it absorbs rounding in positions that are not whole. */
const TOUCHING = 1e-6;

/** Where a body gets to along one axis, stopping at the first wall in the way and at the map edge. */
function advanceAlong(
  axis: 'x' | 'y',
  from: Point,
  distance: number,
  body: Size,
  walls: readonly Rect[],
  map: Size,
): number {
  const [side, across, acrossSide] =
    axis === 'x' ? (['width', 'y', 'height'] as const) : (['height', 'x', 'width'] as const);
  const half = body[side] / 2;
  const acrossHalf = body[acrossSide] / 2;
  let to = from[axis] + distance;
  for (const wall of walls) {
    const beside =
      from[across] + acrossHalf <= wall[across] + TOUCHING ||
      from[across] - acrossHalf >= wall[across] + wall[acrossSide] - TOUCHING;
    if (beside) continue;
    const near = wall[axis];
    const far = near + wall[side];
    if (distance > 0 && from[axis] + half <= near + TOUCHING) to = Math.min(to, near - half);
    if (distance < 0 && from[axis] - half >= far - TOUCHING) to = Math.max(to, far + half);
  }
  return clamp(to, half, map[side] - half);
}

/** The map pixels a tile area covers; x and y are its top left corner. */
export function areaRect({ map }: VillageConfig, area: TileArea): Rect {
  return {
    x: area.column * map.tile,
    y: area.row * map.tile,
    width: area.columns * map.tile,
    height: area.rows * map.tile,
  };
}

export function findBuilding({ buildings }: VillageConfig, id: string | undefined): BuildingConfig | undefined {
  return buildings.find((building) => building.id === id);
}

function tap(config: VillageConfig, state: VillageState, id: string): VillageState['tapped'] {
  const building = findBuilding(config, id);
  if (!building) return state.tapped;
  return { building: id, maxGap: gapTo(config, building, state.player) + config.labelRange };
}

/** A tapped label lasts until the player walks a label range away from the closest point reached. */
function keepTapped(
  config: VillageConfig,
  tapped: VillageState['tapped'],
  player: Point,
): VillageState['tapped'] {
  const building = findBuilding(config, tapped?.building);
  if (!tapped || !building) return null;
  const gap = gapTo(config, building, player);
  if (gap > tapped.maxGap) return null;
  return { ...tapped, maxGap: Math.min(tapped.maxGap, gap + config.labelRange) };
}

/** The tapped building, or else the nearest one within range. */
function labelFor(config: VillageConfig, { language, player, tapped, place }: VillageState): VillageState['label'] {
  if (place) return null;
  const [nearest] = config.buildings
    .map((building) => ({ building, gap: gapTo(config, building, player) }))
    .filter(({ gap }) => gap <= config.labelRange)
    .sort((a, b) => a.gap - b.gap);
  const building = tapped
    ? findBuilding(config, tapped.building)
    : nearest?.building;
  if (!building) return null;
  return {
    building: building.id,
    name: translate(config, language, building.nameKey),
    text: translate(config, language, building.labelKey),
  };
}

/** The distance from the edge of the player's body to the edge of a building. */
function gapTo(config: VillageConfig, building: BuildingConfig, player: Point): number {
  const wall = areaRect(config, building.area);
  const { width, height } = config.player;
  const x = Math.max(0, wall.x - (player.x + width / 2), player.x - width / 2 - (wall.x + wall.width));
  const y = Math.max(0, wall.y - (player.y + height / 2), player.y - height / 2 - (wall.y + wall.height));
  return Math.hypot(x, y);
}

/** Follows the player without ever showing space beyond the map. */
function frameCamera(config: VillageConfig, { player, viewport, place }: VillageState): VillageState['camera'] {
  const map: Size = roomOf(config, place)?.size ?? config.map;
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

export function translate(config: VillageConfig, language: Language, key: TranslationKey): string {
  return config.strings[language][key] ?? key;
}


function chatOf(config: VillageConfig, talkingTo: string): ChatConfig {
  return config.directors.find(({ id }) => id === talkingTo)?.chat ?? config.chat;
}

function currentHistory(state: VillageState): readonly ChatEntry[] {
  return state.histories[state.talkingTo] ?? [];
}

function talkingToName(state: VillageState): string {
  return state.directors.find(({ id }) => id === state.talkingTo)?.name ?? state.follower.name;
}

/** A director faces the player while they talk, along the longer distance between them, and the front otherwise. */
function facingOf(state: VillageState, director: Point & { id: string }): Facing {
  if (!state.chatOpen || state.talkingTo !== director.id) return 'down';
  const dx = state.player.x - director.x;
  const dy = state.player.y - director.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

/** The state with the prompt and its reply added to the open talk. */
function withReply(config: VillageConfig, state: VillageState, prompt: string): VillageState {
  const entries = ask(chatOf(config, state.talkingTo), currentHistory(state), prompt);
  return { ...state, histories: { ...state.histories, [state.talkingTo]: entries } };
}
