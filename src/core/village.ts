// The village core: all rules, no renderer and no DOM. Events in, state out.

import { ask, chatView, fill, type ChatConfig, type ChatEntry, type ChatView, type Reply } from './chat';
import { CINEMAS_FOUND, LOOKING_FOR_CINEMAS, NO_CINEMAS, NONE_IN_TOWN, type Cinema } from './cinemas';
import { NO_BOOKS, OPENING_SEARCH } from './book-search';
import { NO_NEWSPAPER, type News } from './news';
import { orderAlong, ORDERS, SERVING_MS, type Order } from './drinks';
import { COME_FOR_THE_PAPER, COME_TO_ORDER, HERE_IS_THE_PAPER, LOOKING_FOR_HEADLINES, OPENING_MENU, telling } from './cafe-talk';
import { LOOKING_FOR_PASSAGE, NO_PASSAGE, PASSAGE_FOUND, READING_MINUTES, type Passage, type ReadingKind } from './books';
import { FILMS_FOUND, LOOKING_FOR_FILMS, NO_FILMS, NONE_MATCHING, matchingFilms, suggesting, type Film, type FilmDetails, type FilmFilters } from './films';
import { asked, LOOKING_FOR_QUESTION, NO_QUESTION, QUIZ_CREDIT, verdict, type Question } from './quiz';
import {
  CALL_ALL,
  atPost,
  call,
  calledBy,
  callPrompts,
  configOf,
  facingToward,
  moveDirectors,
  nameOf,
  release,
  roams,
  visitorSeat,
  startDirectors,
  type DirectorState,
  type Places,
  type Watch,
  type WanderConfig,
} from './directors';
import type { BirdsConfig } from './birds';
import type { FirefliesConfig } from './fireflies';
import type { PuddleSize } from './puddles';
import type { PerchSpot, Resting } from './perching';
import { fencePieces, gateWalls, type FenceConfig, type GateConfig } from './fence';
import { isSeat, meeting, sameSeat, sameSpot, type InteriorConfig, type Meeting, type Seat, type Spot } from './interior';
import { clearBetween, follow } from './follower';
import { routeTo } from './route';
import type { FootprintsConfig } from './footprints';
import type { Instruments } from './instruments';
import type { Pond, Swim } from './koi';

/** Who the chat is with when it is the chief of staff, and who sits in their chair. */
const FOLLOWER = 'follower';
const PLAYER = 'player';

/** Standing still this near a seat they may take, in map pixels, the player sits down. */
const SIT_REACH = 24;

/** How long the player takes to open the book, settled in their place, before the passage opens over the village. */
export const OPENING_MS = 1500;
/** How long the newspaper is seen in the player's hands before it opens over the village. */
const UNFOLDING_MS = 1500;

/** The longest to walk to a seat before reading on one's feet instead. */
const SETTLING_MS = 8000;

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

/** The glass of a window; a round one is lit as an oval inside its box. */
export type LitWindow = Rect & { round?: true };

/** A file in src/assets. */
export type ImageName = string;

/** The other sheets of a character, by the way they are drawn when not just walking. */
export interface Poses {
  /** Walking with an arm raised to hold something, on the frames of the walk sheet. */
  holding: ImageName;
  /** Sitting, and sitting with an arm raised: two frames a row, facing down, left, right and up. */
  sit: ImageName;
  sitHolding: ImageName;
}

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
  /** The frames to play, in this order, counted from 0; all of them, as they lie, without it. */
  sequence?: number[];
}

/** A loop of frames drawn over a picture, at the top left corner of the frame in the picture's pixels. */
export interface Overlay {
  animation: Animation;
  at: Point;
}

/** A speaker standing on the ground by a radio house, still or playing, and as snow lies on it. */
export interface OutdoorSpeaker {
  /** The tiles under it, which are solid; the picture stands on their bottom edge and rises above them. */
  area: TileArea;
  still: ImageName;
  playing: Animation;
  snow: { still: ImageName; playing: Animation };
  /** What comes out of it while it plays, from the picture's top left corner. */
  sound: Overlay[];
}

/** What a building has, drawn over and beside it. Each is only drawn for a building that has it. */
export interface BuildingDecor {
  /** Where smoke rises from the chimney: its top, in map pixels from the top left of the building. */
  chimney?: Point;
  /** The tile a flagpole stands on; the pole is solid. */
  flagpole?: Tile;
  /** The gauges and dials of a weather house. */
  instruments?: Instruments;
  /** Koi swimming round the pond of a house, which is part of its picture. */
  koi?: KoiPond;
  /** A wind chime hung from the eave: its top left corner, from the top left of the building's picture. */
  chime?: { animation: Animation; at: Point };
  /**
   * The front of a radio house: the needle of its dial, which moves while the radio plays, what else shows only then, and
   * the speaker outside.
   */
  radio?: { dial: Overlay; playing: Overlay[]; speaker: OutdoorSpeaker };
  /** Lights on the front that play all the time. */
  lights?: Overlay[];
  /** Beams in the sky over the house, seen as it gets dark. */
  searchlights?: Overlay;
}

/** The fish's picture has a row of frames for each kind of koi, which all face right. */
export interface KoiPond {
  pond: Pond;
  image: ImageName;
  frame: Size;
  framesPerSecond: number;
  /** How large to draw them; the pond may be smaller than a fish's own picture. */
  scale: number;
  fish: (Swim & { row: number })[];
}

export interface BuildingConfig {
  id: string;
  area: TileArea;
  /**
   * No taller than the area: a shorter picture stands on the area's bottom edge, where the door is. One wider than the
   * area is centred on it, and overhangs both sides.
   */
  image: ImageName;
  nameKey: TranslationKey;
  decor?: BuildingDecor;
  /** The glass of the windows on the outside, which light up at night. In the pixels of the building's picture. */
  litWindows?: LitWindow[];
  /** The posters drawn on the front, left to right, which the films showing cover. In the pixels of the building's picture. */
  posterFrames?: Rect[];
  /** Where creatures sit on the roof, in the pixels of the building's picture. */
  perches?: PerchSpot[];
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

/** The sheet of a director sitting, whose frames play over and over. */
export interface Seated {
  sheet: ImageName;
  framesPerSecond: number;
}

/** A director, who stands at a place or goes about the village. */
export interface DirectorConfig extends Size {
  /** One who keeps to the spot they are put at: they do not wander or visit, and leave it only when called. */
  stays?: true;
  /** For one whose spot is shut in, as behind a counter: where they step out to, in a straight line, and back in from. */
  wayOut?: Point;
  /** What the player can ask them, and where the replies come from. */
  chat: ChatConfig;
  /** As the player's sheet. */
  sheet: ImageName;
  id: string;
  /** A proper name, the same in every language. */
  name: string;
  /** The centre of the body, in map pixels. */
  position: Point;
  /** How they look sitting, as a sheet of frames of their own size; they sit while they rest at home. */
  seated?: Seated;
  /** The building they live in, with `position` in its room's own pixels. Without one they stand in the village. */
  place?: string;
  /** Lives in the village rather than in a house, so has no seat at the meeting table. */
  resident?: true;
}

/** The picture holds, in rows of four looks: small, medium and large water, the same three damp, and the same three ice. */
export interface PuddlesConfig {
  image: ImageName;
  frame: Size;
  /** Each at the middle of its picture, in map pixels. `look` is one of the four. */
  at: (Point & { size: PuddleSize; look: number })[];
}

/** The village under snow: a copy of the original art, covered in snow, and what only snow brings. */
export interface SnowArt {
  ground: ImageName;
  trees: ImageName;
  fountain: ImageName;
  /** By building id. */
  buildings: Record<string, ImageName>;
  /** Like trees: solid while there is snow. Each shows one frame of the strip, counted from 0. */
  snowmen: { image: ImageName; frame: Size; at: (Tile & { frame: number })[] };
  /** Flat on the ground, never in the way. */
  piles: { image: ImageName; frame: Size; at: (Point & { frame: number })[] };
  /** What walking leaves behind. */
  footprints: FootprintsConfig;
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
      /** Solid, unlike the square around it. Its image is a strip of frames the size of the area. */
      fountain?: { area: TileArea; image: ImageName };
    };
    /** Each stands on one tile, which is solid; the image may rise above it. */
    trees?: {
      image: ImageName;
      at: Tile[];
      /** Where creatures sit in each, in map pixels from the foot of the tree (the middle of the bottom of its tile): up is negative. */
      perches?: PerchSpot[];
    };
    /** Drawn over the rest, more and more opaque as snow settles. */
    snow?: SnowArt;
    /** Solid all along. */
    fence?: FenceConfig;
    /** Solid while closed. Stands in the fence, which leaves out the tiles it covers. */
    gate?: GateConfig;
    /** Flying over everything, and never in the way. */
    birds?: BirdsConfig;
    /** Flying over everything while it is dark, in place of the birds. */
    nightBirds?: BirdsConfig[];
    /** Who sits on the perches of the trees and roofs: birds by day, owls and bats at night. */
    perching?: { birds: Resting; owls: Resting; bats: Resting };
    /** Flat on the lawns, never in the way: they fade in as rain goes on, and dry up when it stops. */
    puddles?: PuddlesConfig;
    /** Drifting over the lawns on warm, dry nights. */
    fireflies?: FirefliesConfig;
    /** What buildings with a chimney or a flagpole show. */
    ambient?: { smoke: Animation; flag: Animation; pole: ImageName };
    /**
     * Lamp posts, each at the middle of its foot, which light up at night. The picture has four frames: off, on,
     * and the same two with snow. The lantern is at `lantern`, in map pixels from the top left of a frame.
     */
    lamps?: { image: ImageName; frame: Size; lantern: Point; at: Point[] };
  };
  buildings: BuildingConfig[];
  directors: DirectorConfig[];
  follower: FollowerConfig;
  chat: ChatConfig;
  /** How the directors who live in a house go about. Without it they stay where they are. */
  wander?: WanderConfig;
  /** How long, in milliseconds, a tapped name stays on screen. 0 shows no names. */
  nameMs: number;
  /**
   * How tall a character's feet are, in map pixels: the bottom of the figure, which is what bumps into things, so that
   * the head can go over a house or a tree. A character's x and y are the middle of its feet.
   */
  feet: number;
  /** speed is in map pixels per second. */
  player: CharacterConfig & { spawn: Point; speed: number };
  defaultLanguage: Language;
  strings: Record<Language, Record<TranslationKey, string>>;
  /** By walk sheet. A character without them stands where others would sit, and holds things with their arm down. */
  poses?: Record<ImageName, Poses>;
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
  /** A prompt chosen in the open chat, by its id. */
  | { type: 'prompt'; prompt: string }
  /** The quiz question that was wanted, or null when none could be had. */
  | { type: 'question'; question: Question | null }
  /** The films that were wanted, or null when they could not be had. */
  | { type: 'films'; films: readonly Film[] | null }
  | { type: 'closeFilms' }
  /** The passage that was wanted for that many minutes, or null when none could be had. */
  | { type: 'passage'; minutes: number; passage: Passage | null }
  /** Closes the passage being read. */
  | { type: 'closeReading' }
  /** In the open reading view: another book, the one read before, and the books of another language. */
  | { type: 'nextBook' }
  | { type: 'previousBook' }
  | { type: 'bookLanguage'; language: Language }
  /** A shelf or a piece of furniture of the room tapped, to pick a book from: the lengths to read for are offered. */
  | { type: 'pickBook'; opens?: 'search' | 'browse' }
  /** The search for books, by author or subject, is closed, or could not be made. */
  | { type: 'closeBookSearch' }
  | { type: 'bookSearchFailed' }
  /** A book found by searching is to be read here, for that many minutes: its title and language are those of the library's own copy. */
  | { type: 'readFound'; title: string; language: Language; minutes: number }
  /** The length chosen, in minutes, of the book being picked. */
  | { type: 'readBook'; minutes: number; kind?: ReadingKind }
  | { type: 'closeBookChoice' }
  /** The menu of the room tapped, to order from. */
  | { type: 'pickMenu' }
  /** What was chosen from the open menu. */
  | { type: 'order'; item: Order }
  | { type: 'closeOrder' }
  /** The pile of newspapers of the room tapped, to read one. */
  | { type: 'pickNewspaper' }
  | { type: 'closeNewspaper' }
  /** The news that were wanted, or null when the newspaper is not available. */
  | { type: 'news'; news: News | null }
  /** The headlines that were asked for in a chat, or null when the newspaper is not available. */
  | { type: 'headlines'; news: News | null }
  /** The city's cinemas that were wanted, or null when they could not be had. */
  | { type: 'cinemas'; cinemas: readonly Cinema[] | null }
  | { type: 'closeCinemas' }
  /** What the list of films is narrowed to, in place of what it was. */
  | { type: 'filterFilms'; filters: FilmFilters }
  /** A film chosen from the open list, by id, and the way back to the list. */
  | { type: 'chooseFilm'; id: number }
  | { type: 'backToFilms' }
  /** The details that were wanted, of the film with this id. */
  | { type: 'details'; id: number; details: FilmDetails | 'unavailable' }
  /** Puts the chosen film's trailer on the screen of the room, and takes it off. */
  | { type: 'project' }
  | { type: 'stopProjection' }
  /** The size of the screen area the village is drawn in, in screen pixels. */
  | ({ type: 'viewport' } & Size);

/** The text that is always on screen, in the active language. */
export interface Captions {
  /** By building id. */
  buildings: Record<string, string>;
  /** What is on the café's menu, by order. */
  menu: Record<Order, string>;
}

/** What the player and the chief of staff have at the café. */
export interface Had {
  player: Order;
  follower: Order;
}

export interface VillageState {
  language: Language;
  captions: Captions;
  /** x and y are the centre of the character's feet, in map pixels. */
  player: Point & { name: string };
  movement: Point;
  follower: Point & { name: string };
  /** What each director is doing and where, wherever they are. */
  directors: readonly DirectorState[];
  /** The directors the follower is phoning, and the milliseconds before they set off. None when not phoning. */
  phoning: { ids: readonly string[]; ms: number } | null;
  /** Who is sitting at a meeting table, and on which seat: by director id, 'player' or 'follower'. */
  sitting: Readonly<Record<string, Seat>>;
  /** The places the follower has still to walk through. */
  trail: readonly Point[];
  /** The names on show, by building id, director id or FOLLOWER, with the milliseconds each has left. */
  named: Readonly<Record<string, number>>;
  chatOpen: boolean;
  gateOpen: boolean;
  /** The building whose room the player is in, or none out in the village. Positions are in the room's own pixels while inside. */
  place: string | null;
  /** Who the open chat is with: a director's id, or FOLLOWER. */
  talkingTo: string;
  /** Each talk kept apart, by who it is with. */
  histories: Readonly<Record<string, readonly ChatEntry[]>>;
  /** The quiz question in hand: whose it is, and the question, null while it is still wanted. */
  quiz: { with: string; question: Question | null } | null;
  /**
   * The list of films: who was asked for it, and the films, null while they are still wanted. `chosen` is the one whose
   * details are open, null while those are still wanted. `pick` asks for one to be recommended.
   */
  films: {
    with: string;
    list: readonly Film[] | null;
    chosen: { id: number; details: FilmDetails | 'unavailable' | null } | null;
    pick?: true;
    /** The chosen film's trailer is on the screen. */
    projected?: true;
  } | null;
  /** The lengths to read for are on offer, after a book was tapped in a room that has them. */
  choosingBook: boolean;
  /** The search for books is open: who was asked, and whether it opened on the list to browse. */
  bookSearch: { with: string; browse: boolean } | null;
  /** The passage to read: who was asked for it, for how many minutes, and the passage, null while it is still wanted. */
  reading: {
    with: string;
    minutes: number;
    /** A piece of a book, or summaries of several. */
    kind: ReadingKind;
    /** The title of the book found by searching, which the first passage is from; no other is asked for it. */
    book?: string;
    passage: Passage | null;
    /**
     * Going to a free seat (or none, when there is none to go to), opening the book there, and the passage open over the
     * village, which hides it until it is closed.
     */
    stage: 'going' | 'opening' | 'open';
    /** The language of the books wanted, which the open view can change. */
    language: Language;
    /** Counts the passages asked for, so that each one is asked for once. */
    request: number;
    /** The passages read before this one, the last being the one before. */
    earlier: readonly Passage[];
    /** Another passage is wanted to take the place of the one being read, which stays until it comes. */
    replacing: boolean;
    /** The other passage that was wanted could not be had. */
    failed: boolean;
    /** The places still to walk through to the seat, the last one being the seat. */
    route: readonly Point[];
    /** How long the player has been at this stage. */
    ms: number;
  } | null;
  /** The menu is open, to order from. */
  choosingOrder: boolean;
  /**
   * What the player last ordered, what the chief of staff had with it, and how long since, up to the time it takes to
   * serve. None once the player leaves the room.
   */
  order: (Had & { ms: number; before?: Had | undefined }) | null;
  /** How many times the player has ordered. */
  orders: number;
  /** Who has been served: by director id, 'player' or 'follower'. */
  served: Readonly<Record<string, Order>>;
  /**
   * The player's copy of the newspaper: its news, null while they are still wanted. It is being unfolded in their
   * hands, then open over the village, and once closed still held, until they walk off. `ms` is the time unfolding.
   */
  newspaper: { news: News | 'unavailable' | null; stage: 'unfolding' | 'open' | 'lowered'; ms: number; askedOf?: string } | null;
  /** The director who was asked for the day's headlines, until they are had. */
  headlinesAskedOf: string | null;
  /** Who has a newspaper in their hands: by director id, 'player' or 'follower'. */
  papers: readonly string[];
  /** The list of the city's cinemas: who was asked for it, and the cinemas, null while they are still wanted. */
  cinemas: { with: string; list: readonly Cinema[] | null } | null;
  /** Chosen at the list, and gone by when a recommendation is asked for. Kept while the list is shut. */
  filmFilters: FilmFilters;
  /** The trailer on show, and where on the page its screen is, in screen pixels. */
  projection: (Rect & { video: string }) | null;
  /** The chat panel to show, if it is open. */
  chat: ChatView | null;
  viewport: Size;
  /** The map point at the centre of the screen, and screen pixels per map pixel. */
  camera: Point & { zoom: number };
}

/** The seed makes the directors' walks the same each time; pass a different one for each visit. */
export function createVillage(config: VillageConfig, language = config.defaultLanguage, seed = 1): VillageState {
  return {
    language,
    captions: captionsIn(config, language),
    player: { ...config.player.spawn, name: translate(config, language, config.player.nameKey) },
    movement: { x: 0, y: 0 },
    follower: { ...config.follower.spawn, name: config.follower.name },
    directors: startDirectors(config, seed),
    phoning: null,
    sitting: {},
    trail: [{ ...config.player.spawn }],
    named: {},
    chatOpen: false,
    gateOpen: false,
    place: null,
    talkingTo: FOLLOWER,
    histories: {},
    quiz: null,
    films: null,
    reading: null,
    choosingBook: false,
    bookSearch: null,
    choosingOrder: false,
    order: null,
    orders: 0,
    served: {},
    newspaper: null,
    headlinesAskedOf: null,
    papers: [],
    cinemas: null,
    filmFilters: {},
    projection: null,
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
  const applied = events.reduce((current, event) => apply(config, current, event), state);
  // What was ordered is left behind with the room.
  const next = roomOf(config, applied.place)?.menu ? applied : { ...applied, choosingOrder: false, order: null };
  const sitting = seatsTaken(config, next);
  const camera = frameCamera(config, { ...next, sitting });
  const projection = projectionOf(config, next, camera);
  return {
    ...next,
    directors: next.directors.map((director) => ({ ...director, facing: facingOf(config, next, director) })),
    // The chat stays open behind a projection, out of its way, and so nothing moves meanwhile.
    chat: next.chatOpen && !projection ? openChat(config, next) : null,
    camera,
    projection,
    sitting,
    papers: papersIn(config, next),
    served: servedIn(config, next),
  };
}

function apply(config: VillageConfig, state: VillageState, event: VillageEvent): VillageState {
  switch (event.type) {
    case 'move': {
      const movement = limitToUnit(event);
      const steering = movement.x !== 0 || movement.y !== 0;
      // Walking gives up what was being got ready, but not a passage already open, which has to be closed.
      if (state.reading?.stage === 'open' || state.newspaper?.stage === 'open') return state;
      return { ...state, movement, reading: steering ? null : state.reading, newspaper: steering ? null : state.newspaper, choosingOrder: !steering && state.choosingOrder };
    }
    case 'tick':
      return tick(config, phone(config, fadeNames(unfold(serve(readyToRead(config, state, event.dtMs), event.dtMs), event.dtMs), event.dtMs), event.dtMs), event.dtMs);
    case 'tap':
      return findBuilding(config, event.building) ? { ...state, named: nameShown(config, state, event.building) } : state;
    case 'tapFollower':
      return { ...state, newspaper: lower(state.newspaper), reading: null, choosingBook: false, choosingOrder: false, chatOpen: true, talkingTo: FOLLOWER, named: nameShown(config, state, FOLLOWER) };
    case 'tapDirector':
      return config.directors.some(({ id }) => id === event.id)
        ? { ...state, newspaper: lower(state.newspaper), reading: null, choosingBook: false, choosingOrder: false, chatOpen: true, talkingTo: event.id, named: nameShown(config, state, event.id) }
        : state;
    case 'closeChat':
      // A director who was called goes back to their own ways once the talk is over.
      return { ...state, chatOpen: false, directors: release(state.directors, config, state.talkingTo) };
    case 'toggleGate':
      return toggleGate(config, state);
    case 'prompt':
      if (!state.chatOpen) return state;
      return state.talkingTo === FOLLOWER && calledBy(config, event.prompt).length > 0
        ? withCall(config, state, event.prompt)
        : withQuiz(config, state, event.prompt) ?? withListing(config, state, event.prompt) ?? withReading(config, state, event.prompt) ?? withSearchPrompt(config, state, event.prompt) ?? withCinemaListing(config, state, event.prompt) ?? withHeadlinesPrompt(config, state, event.prompt) ?? withPaperPrompt(config, state, event.prompt) ?? withOrderPrompt(config, state, event.prompt) ?? withReply(config, state, event.prompt);
    case 'question':
      return withQuestion(state, event.question);
    case 'films':
      return withFilms(state, event.films);
    case 'closeFilms':
      return { ...state, films: null };
    case 'passage':
      return withPassage(state, event.minutes, event.passage);
    case 'pickBook':
      return event.opens ? withBookSearch(config, state, event.opens === 'browse') : withBookChoice(config, state);
    case 'closeBookSearch':
      return { ...state, bookSearch: null };
    case 'bookSearchFailed':
      return withNoBooks(state);
    case 'readFound':
      return withFoundBook(config, state, event.title, event.language, event.minutes);
    case 'readBook':
      return withPickedBook(config, state, event.minutes, event.kind);
    case 'closeBookChoice':
      return { ...state, choosingBook: false };
    case 'pickMenu':
      return withMenu(config, state);
    case 'order':
      return withOrder(state, event.item);
    case 'closeOrder':
      return { ...state, choosingOrder: false };
    case 'pickNewspaper':
      return withNewspaper(config, state);
    case 'closeNewspaper':
      return { ...state, newspaper: lower(state.newspaper) };
    case 'news':
      return withNews(state, event.news);
    case 'headlines':
      return state.headlinesAskedOf ? { ...state, headlinesAskedOf: null, histories: addToTalk(state, state.headlinesAskedOf, { from: 'follower', reply: telling(event.news) }) } : state;
    case 'nextBook':
    case 'previousBook':
    case 'bookLanguage':
      return browse(state, event);
    case 'closeReading':
      // Back in the room, and the director goes back to their own ways.
      return state.reading ? { ...state, reading: null, directors: release(state.directors, config, state.reading.with) } : state;
    case 'cinemas':
      return withCinemas(state, event.cinemas);
    case 'closeCinemas':
      return { ...state, cinemas: null };
    case 'filterFilms':
      return { ...state, filmFilters: event.filters };
    case 'chooseFilm':
      return withChosen(state, event.id);
    case 'backToFilms':
      return state.films?.list ? { ...state, films: { ...state.films, chosen: null } } : state;
    case 'details':
      return withDetails(state, event.id, event.details);
    case 'project':
      return videoOf(state) && roomOf(config, state.place)?.screen ? { ...state, films: { ...state.films!, projected: true } } : state;
    case 'stopProjection': {
      if (!state.films) return state;
      const { projected: _, ...films } = state.films;
      return { ...state, films };
    }
    case 'viewport':
      return { ...state, viewport: { width: event.width, height: event.height } };
  }
}

/** The newspaper, held but not open over the village. */
function lower(newspaper: VillageState['newspaper']): VillageState['newspaper'] {
  return newspaper && { ...newspaper, stage: 'lowered' };
}

/** The state after the pile is tapped: a copy is unfolded, or the one already held opens again. */
function withNewspaper(config: VillageConfig, state: VillageState): VillageState {
  const { place, chatOpen, reading, newspaper: held } = state;
  if (!roomOf(config, place)?.newspapers || chatOpen || reading || held?.stage === 'unfolding') return state;
  const newspaper: VillageState['newspaper'] = held
    ? { news: held.news === 'unavailable' ? null : held.news, stage: 'open', ms: held.ms }
    : { news: null, stage: 'unfolding', ms: 0 };
  return { ...state, movement: { x: 0, y: 0 }, newspaper, choosingOrder: false };
}

/**
 * The state with the news that were wanted on the page. A copy asked of a director that cannot be had is not handed
 * over: they say so instead.
 */
function withNews(state: VillageState, news: News | null): VillageState {
  const { newspaper } = state;
  if (!newspaper) return state;
  const { askedOf, stage } = newspaper;
  if (news || !askedOf || stage === 'lowered') return { ...state, newspaper: { ...newspaper, news: news ?? 'unavailable' } };
  return { ...state, newspaper: null, chatOpen: true, talkingTo: askedOf, histories: addToTalk(state, askedOf, { from: 'follower', reply: NO_NEWSPAPER }) };
}

/** The history with what the player asked by a prompt, and what was answered. */
function answered(config: VillageConfig, state: VillageState, prompt: string, reply: Reply): VillageState['histories'] {
  const textKey = chatOf(config, state.talkingTo).prompts.find(({ id }) => id === prompt)!.textKey;
  return addToTalk(state, state.talkingTo, { from: 'player', textKey }, { from: 'follower', reply });
}

/** The state after asking for the day's headlines; null for any other prompt. */
function withHeadlinesPrompt(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  if (prompt !== chatOf(config, state.talkingTo).headlinesPrompt) return null;
  if (state.headlinesAskedOf) return state;
  return { ...state, headlinesAskedOf: state.talkingTo, histories: answered(config, state, prompt, LOOKING_FOR_HEADLINES) };
}

/** The state after asking for the newspaper: where there are copies, the chat closes to hand one over; null for any other prompt. */
function withPaperPrompt(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  if (prompt !== chatOf(config, who).paperPrompt) return null;
  if (!roomOf(config, state.place)?.newspapers) return { ...state, histories: answered(config, state, prompt, COME_FOR_THE_PAPER) };
  const next = withNewspaper(config, { ...state, chatOpen: false, histories: answered(config, state, prompt, HERE_IS_THE_PAPER) });
  return next.newspaper ? { ...next, newspaper: { ...next.newspaper, askedOf: who } } : next;
}

/** The state with the menu open, after it was tapped or asked for. */
function withMenu(config: VillageConfig, state: VillageState): VillageState {
  const { place, chatOpen, reading, newspaper } = state;
  if (!roomOf(config, place)?.menu || chatOpen || reading || (newspaper && newspaper.stage !== 'lowered')) return state;
  return { ...state, movement: { x: 0, y: 0 }, choosingOrder: true };
}

/** The director who takes orders was asked: the chat closes, to show the menu. */
function withOrderPrompt(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  const chat = chatOf(config, who);
  if (prompt !== chat.orderPrompt) return null;
  if (!roomOf(config, state.place)?.menu) return { ...state, histories: answered(config, state, prompt, COME_TO_ORDER) };
  return withMenu(config, { ...state, chatOpen: false, histories: answered(config, state, prompt, OPENING_MENU) });
}

function withOrder(state: VillageState, item: Order): VillageState {
  if (!state.choosingOrder) return state;
  const order = { player: item, follower: orderAlong(item, state.orders), ms: 0, before: had(state.order) };
  return { ...state, choosingOrder: false, order, orders: state.orders + 1 };
}

/** What has been served: the order, or while it is still on the counter the one before. */
function had(order: VillageState['order']): Had | undefined {
  if (!order) return undefined;
  return order.ms >= SERVING_MS ? { player: order.player, follower: order.follower } : order.before;
}

function serve(state: VillageState, dtMs: number): VillageState {
  const { order } = state;
  return order && order.ms < SERVING_MS ? { ...state, order: { ...order, ms: order.ms + dtMs } } : state;
}

/** The player and the chief of staff once served, and the visitors who ordered, for as long as they are in the room. */
function servedIn(config: VillageConfig, state: VillageState): Record<string, Order> {
  const { order, place, directors } = state;
  const ours = roomOf(config, place)?.menu ? had(order) : undefined;
  const own: Record<string, Order> = ours ? { [PLAYER]: ours.player, [FOLLOWER]: ours.follower } : {};
  const visitors = directors.flatMap((director) => (director.order && roomOf(config, director.place)?.menu ? [[director.id, director.order] as const] : []));
  return { ...own, ...Object.fromEntries(visitors) };
}

function unfold(state: VillageState, dtMs: number): VillageState {
  const { newspaper } = state;
  if (newspaper?.stage !== 'unfolding') return state;
  const ms = newspaper.ms + dtMs;
  return { ...state, newspaper: { ...newspaper, ms, stage: ms >= UNFOLDING_MS ? 'open' : 'unfolding' } };
}

/** The player and the chief of staff, who takes a copy when they do, and the visitors reading in their seats. */
function papersIn(config: VillageConfig, state: VillageState): string[] {
  const own = state.newspaper ? [PLAYER, ...(state.phoning ? [] : [FOLLOWER])] : [];
  const visitors = state.directors.filter(
    (director) => director.paper && visitorSeat(director) && roomOf(config, director.place)?.newspapers && !state.phoning?.ids.includes(director.id),
  );
  return [...own, ...visitors.map(({ id }) => id)];
}

function toggleGate(config: VillageConfig, state: VillageState): VillageState {
  const { gate, tile } = config.map;
  if (!gate) return state;
  if (!state.gateOpen) return { ...state, gateOpen: true };
  const shut = gateWalls(gate, tile, false);
  const inTheWay = [state.player, state.follower].some((who) =>
    shut.some((wall) => touches(wall, { x: who.x - config.player.width / 2, y: who.y - config.feet / 2, width: config.player.width, height: config.feet })),
  );
  return inTheWay ? state : { ...state, gateOpen: false };
}

function touches(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function captionsIn(config: VillageConfig, language: Language): Captions {
  const word = (key: TranslationKey): string => translate(config, language, key);
  return {
    buildings: Object.fromEntries(config.buildings.map(({ id, nameKey }) => [id, word(nameKey)])),
    menu: Object.fromEntries(ORDERS.map((order) => [order, word(`drink.${order}`)])) as Record<Order, string>,
  };
}

function tick(config: VillageConfig, state: VillageState, dtMs: number): VillageState {
  // Nothing moves under the chat.
  if (state.chatOpen) return state;
  const { walls, size: bounds } = groundOf(config, state.directors, state.place, state.gateOpen);
  const { player, path } = walk(config, state, walls, dtMs, bounds);
  const { position, trail } = follow(
    { ...config.follower, height: config.feet },
    { position: state.follower, trail: state.trail },
    { walls, map: bounds, player: { ...player, width: config.player.width, height: config.feet }, path },
    dtMs,
  );
  const moved = throughDoor(config, {
    ...state,
    player,
    follower: { ...state.follower, ...position },
    trail,
  });
  return { ...moved, directors: moveDirectors(config, moved.directors, watchOf(config, moved), dtMs) };
}

/** What cannot be walked through in a place, and how big it is. Directors who never go about are solid; the others give way. */
function groundOf(
  config: VillageConfig,
  directors: readonly DirectorState[],
  place: string | null,
  gateOpen: boolean,
): { walls: Rect[]; size: Size } {
  const room = roomOf(config, place);
  const fixed = directors.filter((director) => director.place === place && !roams(config, director)).map((director) => bodyRect(config, director));
  if (room) {
    const table = tableIn(config, place);
    return { walls: [...room.walls, ...(table ? [table.table] : []), ...fixed], size: room.size };
  }
  const { gate, tile } = config.map;
  return {
    walls: [...solidAreas(config).map((area) => areaRect(config, area)), ...(gate ? gateWalls(gate, tile, gateOpen) : []), ...fixed],
    size: config.map,
  };
}

/** What the directors see of the village, with the gate shut so that they stay inside the fence. */
function watchOf(config: VillageConfig, state: VillageState): Watch {
  const interior = (building: string) => findBuilding(config, building)!.interior!;
  const places: Places = {
    tile: config.map.tile,
    ground: (place) => groundOf(config, state.directors, place, false),
    door: (building) => doorOutside(config, findBuilding(config, building)!),
    entry: (building) => interior(building).entry,
    exit: (building) => interior(building).exit,
    seat: (building, director) => seatOf(config, building, director),
    visits: (visitor) => {
      const others = state.directors.filter(({ id }) => id !== visitor);
      // The seats of the room the player is in that they and the chief of staff sit on.
      const ours = [state.sitting[PLAYER], state.sitting[FOLLOWER]].filter((seat) => seat !== undefined);
      const most = config.wander?.visit?.most ?? 0;
      return config.buildings.flatMap(({ id: building, interior }) => {
        // Visitors on their way in, and those still inside, such as on their way out.
        const guests = others.filter(({ visit, place, home }) => visit?.building === building || (place === building && home !== building));
        if (guests.length >= most) return [];
        // At a meeting table, their own chair.
        const chair = seatOf(config, building, visitor);
        const spots = [...(interior?.visitSeats ?? []), ...(interior?.visitSpots ?? []), ...(chair ? [chair] : [])];
        // Somewhere to stand is not free with anyone on it.
        const standers = [...others.filter(({ place }) => place === building), ...(building === state.place ? [state.player, state.follower] : [])];
        const stoodOn = ({ at }: Spot) => standers.some(({ x, y }) => Math.abs(at.x - x) < config.player.width && Math.abs(at.y - y) < config.feet);
        return spots
          .filter((spot) => !guests.some(({ visit }) => visit?.building === building && sameSpot(visit.spot, spot)))
          .filter((spot) => (isSeat(spot) ? building !== state.place || !ours.some((our) => sameSeat(our, spot)) : !stoodOn(spot)))
          .map((spot) => ({ building, spot }));
      });
    },
  };
  return { place: state.place, player: { ...state.player, width: config.player.width, height: config.feet }, places };
}

/** Just outside the door of a building, with the feet a little way clear of its wall. */
function doorOutside(config: VillageConfig, building: BuildingConfig): Point {
  const wall = areaRect(config, building.area);
  const { door } = building.interior!;
  return { x: wall.x + door.x + door.width / 2, y: wall.y + wall.height + config.feet / 2 + 4 };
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

/** The meeting table of a room, if it has one, with a seat for each director of the houses, not the residents. */
function tableIn(config: VillageConfig, place: string | null): Meeting | undefined {
  const kit = roomOf(config, place)?.kit;
  return kit && meeting(kit, tableDirectors(config).length);
}

/** The directors who have a chair at a meeting table: those of the houses. */
export function tableDirectors(config: VillageConfig): DirectorConfig[] {
  return config.directors.filter(({ resident }) => !resident);
}

function seatOf(config: VillageConfig, place: string, director: string): Seat | undefined {
  const index = tableDirectors(config).findIndex(({ id }) => id === director);
  return index < 0 ? undefined : tableIn(config, place)?.seats[index];
}

/**
 * The player sits by stopping at the head of the table, or at any free seat of a room with seats, and gets up by
 * moving; the chief of staff then takes the other end, or the free seat nearest to the player's. Directors are
 * sitting once they have come to their seat.
 */
function seatsTaken(config: VillageConfig, state: VillageState): VillageState['sitting'] {
  const sitting: Record<string, Seat> = {};
  for (const director of state.directors) {
    const seat = director.doing === 'seated' && director.place ? seatOf(config, director.place, director.id) : visitorSeat(director);
    if (seat) sitting[director.id] = seat;
  }
  if (state.movement.x !== 0 || state.movement.y !== 0) return sitting;

  const table = tableIn(config, state.place);
  if (table) {
    const { west, east } = table.heads;
    if (distanceBetween(state.player, west.at) <= SIT_REACH) {
      sitting[PLAYER] = west;
      sitting[FOLLOWER] = east;
    }
    return sitting;
  }
  const free = freeSeats(config, state);
  const [own] = free
    .filter(({ at }) => distanceBetween(state.player, at) <= SIT_REACH)
    .sort((a, b) => distanceBetween(state.player, a.at) - distanceBetween(state.player, b.at));
  if (!own) return sitting;
  sitting[PLAYER] = own;

  const others = free.filter((seat) => !sameSeat(seat, own));
  // Once sat they stay, though a nearer seat comes free. Of two as near, they take the one on their side.
  const kept = others.find((seat) => state.sitting[FOLLOWER] && sameSeat(seat, state.sitting[FOLLOWER]));
  const [nearest] = others.sort(
    (a, b) => distanceBetween(own.at, a.at) - distanceBetween(own.at, b.at) || distanceBetween(state.follower, a.at) - distanceBetween(state.follower, b.at),
  );
  const next = kept ?? nearest;
  if (next) sitting[FOLLOWER] = next;
  return sitting;
}

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Walking into a door goes in; walking into the way out goes back to the village. */
function throughDoor(config: VillageConfig, state: VillageState): VillageState {
  const { width, height } = config.player;
  const { feet } = config;
  const inside = findBuilding(config, state.place ?? undefined);
  if (inside?.interior) {
    const { x, y, width: w, height: h } = inside.interior.exit;
    const { player } = state;
    if (player.x < x || player.x > x + w || player.y < y || player.y > y + h) return state;
    const door = doorOutside(config, inside);
    return arriveAt(state, null, door, { x: door.x, y: door.y + height });
  }
  for (const building of config.buildings) {
    const { interior } = building;
    if (!interior || state.movement.y >= 0) continue;
    const wall = areaRect(config, building.area);
    const left = wall.x + interior.door.x;
    const touching = Math.abs(state.player.y - feet / 2 - (wall.y + wall.height)) < 1;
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
  };
}

/** The map pixels a director's feet cover. */
function bodyRect(config: VillageConfig, director: DirectorState): Rect {
  const { width } = configOf(config, director.id);
  return { x: director.x - width / 2, y: director.y - config.feet / 2, width, height: config.feet };
}

/** Everything that cannot be walked through. */
function solidAreas({ buildings, map }: VillageConfig): TileArea[] {
  const fountain = map.square?.fountain;
  return [
    ...buildings.map((building) => building.area),
    ...buildings.flatMap(({ decor }) => (decor?.flagpole ? [tileArea(decor.flagpole)] : [])),
    ...buildings.flatMap(({ decor }) => (decor?.radio ? [decor.radio.speaker.area] : [])),
    ...(fountain ? [fountain.area] : []),
    ...(map.trees?.at.map(tileArea) ?? []),
    ...(map.snow?.snowmen.at.map(tileArea) ?? []),
    ...(map.fence ? fencePieces(map.fence, map.tile, map.gate).map(({ tile }) => tileArea(tile)) : []),
  ];
}

function inside({ column, row }: Tile, area: TileArea): boolean {
  return column >= area.column && column < area.column + area.columns && row >= area.row && row < area.row + area.rows;
}

/** Whether the tile is one of the paths. */
export function onPath({ map }: VillageConfig, tile: Tile): boolean {
  return map.paths.some((area) => inside(tile, area));
}

/** Whether a point of the map is on grass that is free: not on a path, in the square, or under a building, tree or fence. */
export function lawnAt(config: VillageConfig, at: Point): boolean {
  const tile = tileAt(config, at);
  return !isPaved(config, tile) && !solidAreas(config).some((area) => inside(tile, area));
}

/** The tile a point of the map is on. */
export function tileAt({ map }: VillageConfig, { x, y }: Point): Tile {
  return { column: Math.floor(x / map.tile), row: Math.floor(y / map.tile) };
}

/** Whether the tile is on a path or in the square, which are not grass. */
export function isPaved(config: VillageConfig, tile: Tile): boolean {
  const square = config.map.square?.area;
  return onPath(config, tile) || (square !== undefined && inside(tile, square));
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
  const body = { ...config.player, height: config.feet };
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

/**
 * How far the player is from the radio's speaker, in map pixels, for how loud it is heard: nothing in the radio's own
 * room, and farther than anywhere from any other room.
 */
export function speakerDistance(config: VillageConfig, place: string | null, player: Point): number {
  const house = config.buildings.find(({ decor }) => decor?.radio);
  if (!house) return Infinity;
  if (place !== null) return place === house.id ? 0 : Infinity;
  const spot = areaRect(config, house.decor!.radio!.speaker.area);
  return Math.hypot(player.x - (spot.x + spot.width / 2), player.y - (spot.y + spot.height));
}

/** Whether the radio is to go quiet: for a breathing session, and in a room that has no radio in it. */
export function radioMakesWay(config: VillageConfig, place: string | null, breathing: boolean): boolean {
  return breathing || (findBuilding(config, place ?? undefined)?.interior?.silent ?? false);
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

/** What is in view round a table, in room pixels: from the table's top, the middle and the whole height, and the width beside each head. */
const AROUND_TABLE = { centre: 35, height: 160, beside: 28 };

/**
 * Follows the player without showing space beyond the map, except to show a projection whole, or a room on a view wider
 * than it is, which has the whole room in the middle: the player cannot walk far enough up to bring its top into view.
 */
function frameCamera(config: VillageConfig, state: VillageState): VillageState['camera'] {
  const { player, viewport, place } = state;
  const room = roomOf(config, place);
  const map: Size = room?.size ?? config.map;
  // A screen larger than the map is zoomed in until the map covers it.
  const covering = Math.max(1, viewport.width / map.width, viewport.height / map.height);
  const wide = room !== undefined && viewport.width * map.height > viewport.height * map.width;
  const usual = wide ? viewport.height / map.height : covering;
  const screen = state.films?.projected && videoOf(state) ? room?.screen : undefined;
  // For a projection the view draws back as far as it takes for the whole screen to be seen.
  // Sitting at the table, the view draws back as far as it takes to see everyone round it, from head to head.
  const table = state.sitting[PLAYER] ? tableIn(config, place) : undefined;
  const around = table && {
    x: (table.heads.west.figure.x + table.heads.east.figure.x) / 2,
    y: table.table.y + AROUND_TABLE.centre,
    width: table.heads.east.figure.x - table.heads.west.figure.x + 2 * AROUND_TABLE.beside,
  };
  const zoom = screen
    ? Math.min(usual, viewport.width / screen.size.width, viewport.height / screen.size.height)
    : around
      ? Math.min(usual, viewport.width / around.width, viewport.height / AROUND_TABLE.height)
      : usual;
  const focus = screen ? { x: screen.at.x + screen.size.width / 2, y: screen.at.y + screen.size.height / 2 } : around ?? player;
  const halfWidth = viewport.width / zoom / 2;
  const halfHeight = viewport.height / zoom / 2;
  // A view taller than the room, as an upright phone's is then, has the room at its top.
  const along = (at: number, half: number, length: number): number => (half * 2 >= length ? half : clamp(at, half, length - half));
  return {
    x: screen ? focus.x : wide ? map.width / 2 : clamp(focus.x, halfWidth, map.width - halfWidth),
    y: screen ? along(focus.y, halfHeight, map.height) : clamp(focus.y, halfHeight, map.height - halfHeight),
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

/**
 * A director faces the player while they talk, along the longer distance between them. Otherwise one who goes
 * about keeps the way they last walked, and one who stays put, or is back at their post, faces the front.
 */
function facingOf(config: VillageConfig, state: VillageState, director: DirectorState): Facing {
  // One sitting at the table does not turn in their chair.
  if (director.doing === 'seated') return director.facing;
  if (!state.chatOpen || state.talkingTo !== director.id) {
    // A visitor who has turned to talk turns back.
    const { doing, visit, place } = director;
    if (doing === 'resting' && visit && place === visit.building) return visit.spot.facing;
    return roams(config, director) && !(configOf(config, director.id).stays && atPost(config, director)) ? director.facing : 'down';
  }
  return facingToward(director, state.player);
}

/** The state with the call to one director or to all of them added to the talk, which ends so that the follower can phone. */
function withCall(config: VillageConfig, state: VillageState, prompt: string): VillageState {
  const ids = calledBy(config, prompt);
  const all = prompt === CALL_ALL;
  const name = all ? undefined : nameOf(config, ids[0]!);
  const key = all ? 'callAll' : 'call';
  const text = Object.fromEntries(LANGUAGES.map((language) => [language, fill(translate(config, language, `reply.${key}`), name)]));
  const reply: Reply = { text: text as Reply['text'] };
  const entries: ChatEntry[] = [
    ...currentHistory(state),
    { from: 'player', textKey: `prompt.${key}`, ...(name ? { name } : {}) },
    { from: 'follower', reply },
  ];
  return {
    ...state,
    chatOpen: false,
    histories: { ...state.histories, [state.talkingTo]: entries },
    phoning: { ids, ms: config.wander!.phoneMs },
  };
}

/** The state with the phoning a little further on, and the directors on their way once the follower has put the phone away. */
function phone(config: VillageConfig, state: VillageState, dtMs: number): VillageState {
  const { phoning } = state;
  if (!phoning || state.chatOpen) return state;
  const ms = phoning.ms - dtMs;
  return ms > 0 ? { ...state, phoning: { ...phoning, ms } } : { ...state, phoning: null, directors: call(state.directors, config, phoning.ids) };
}

function openChat(config: VillageConfig, state: VillageState): ChatView {
  const chat = chatOf(config, state.talkingTo);
  const history = currentHistory(state);
  const word = (key: TranslationKey): string => translate(config, state.language, key);
  const view = chatView(chat, history, {
    player: state.player.name,
    follower: talkingToName(state),
    translate: word,
    language: state.language,
    extra: state.talkingTo === FOLLOWER ? callPrompts(config, word) : [],
  });
  const hasAsked = (prompt: string | undefined): boolean => history.some((entry) => entry.from === 'player' && entry.textKey === `prompt.${prompt}`);
  if (hasAsked(chat.headlinesPrompt)) {
    return { ...view, credit: [{ text: word('newspaper.credit'), url: 'https://news.google.com/' }] };
  }
  if (!chat.quizPrompt) return view;
  const quiz = state.quiz?.with === state.talkingTo ? state.quiz : null;
  // While a question is open, the buttons are its answers; while it is wanted, it cannot be asked for again.
  const prompts = quiz?.question
    ? quiz.question.choices.map((choice, index) => ({ id: `${ANSWER}${index}`, text: choice[state.language] }))
    : view.prompts.filter(({ id }) => !quiz || id !== chat.quizPrompt);
  return { ...view, prompts, ...(hasAsked(chat.quizPrompt) ? { credit: QUIZ_CREDIT } : {}) };
}

/** The ids of the answer buttons start with this, followed by the choice's index. */
const ANSWER = 'quiz-';

const addToTalk = (state: VillageState, who: string, ...entries: ChatEntry[]): VillageState['histories'] => ({
  ...state.histories,
  [who]: [...(state.histories[who] ?? []), ...entries],
});

/** The state after a prompt that belongs to a quiz, asking for a question or answering one; null for any other. */
function withQuiz(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  const chat = chatOf(config, who);
  if (!chat.quizPrompt) return null;
  const open = state.quiz?.with === who ? state.quiz : null;
  if (prompt === chat.quizPrompt) {
    if (open) return state;
    const textKey = chat.prompts.find(({ id }) => id === prompt)!.textKey;
    return { ...state, quiz: { with: who, question: null }, histories: addToTalk(state, who, { from: 'player', textKey }, { from: 'follower', reply: LOOKING_FOR_QUESTION }) };
  }
  if (!prompt.startsWith(ANSWER)) return null;
  const chosen = Number(prompt.slice(ANSWER.length));
  const choice = open?.question?.choices[chosen];
  if (!open?.question || !choice) return state;
  return {
    ...state,
    quiz: null,
    histories: addToTalk(state, who, { from: 'player', textKey: 'quiz.choice', name: choice[state.language] }, { from: 'follower', reply: verdict(open.question, chosen) }),
  };
}

/** The state with the wanted question asked, or with the director saying there is none. */
function withQuestion(state: VillageState, question: Question | null): VillageState {
  const { quiz } = state;
  if (!quiz || quiz.question) return state;
  const reply = question ? asked(question) : NO_QUESTION;
  return { ...state, quiz: question ? { ...quiz, question } : null, histories: addToTalk(state, quiz.with, { from: 'follower', reply }) };
}

/** The state after asking for the list of films; null for any other prompt. */
function withListing(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  const chat = chatOf(config, who);
  const pick = prompt === chat.pickPrompt;
  if (!pick && prompt !== chat.listPrompt) return null;
  // While the films are wanted, the last request is the one that counts.
  if (state.films?.with === who && !state.films.list && Boolean(state.films.pick) === pick) return state;
  const textKey = chat.prompts.find(({ id }) => id === prompt)!.textKey;
  return { ...state, cinemas: null, films: { with: who, list: null, chosen: null, ...(pick ? { pick } : {}) }, histories: addToTalk(state, who, { from: 'player', textKey }, { from: 'follower', reply: LOOKING_FOR_FILMS }) };
}

/** The state with the wanted list open, or with the director saying it cannot be had. */
function withFilms(state: VillageState, list: readonly Film[] | null): VillageState {
  const { films } = state;
  if (!films || films.list) return state;
  // Nothing opens by itself once the player has moved on to something else.
  if (!state.chatOpen || state.talkingTo !== films.with) return { ...state, films: null };
  const [picked] = films.pick ? matchingFilms(list ?? [], state.filmFilters) : [];
  const noneMatches = Boolean(films.pick && list && !picked);
  const reply = !list ? NO_FILMS : noneMatches ? NONE_MATCHING : picked ? suggesting(picked) : FILMS_FOUND;
  const open = list && !noneMatches ? { with: films.with, list, chosen: picked ? { id: picked.id, details: null } : null } : null;
  return { ...state, films: open, histories: addToTalk(state, films.with, { from: 'follower', reply }) };
}

/** The state after asking Clio to search for books; null for any other prompt. */
function withSearchPrompt(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  const chat = chatOf(config, who);
  if (prompt !== chat.searchPrompt) return null;
  const textKey = chat.prompts.find(({ id }) => id === prompt)!.textKey;
  return { ...state, bookSearch: { with: who, browse: false }, histories: addToTalk(state, who, { from: 'player', textKey }, { from: 'follower', reply: OPENING_SEARCH }) };
}

/** The state with the search open, after the card catalogue or the shelves were tapped. */
function withBookSearch(config: VillageConfig, state: VillageState, browse: boolean): VillageState {
  return canPick(config, state) ? { ...state, choosingBook: false, bookSearch: { with: state.place!, browse } } : state;
}

/** The state with the search closed and the director saying, calmly, that books cannot be had. */
function withNoBooks(state: VillageState): VillageState {
  const { bookSearch } = state;
  if (!bookSearch) return state;
  return { ...state, bookSearch: null, chatOpen: true, talkingTo: bookSearch.with, histories: addToTalk(state, bookSearch.with, { from: 'follower', reply: NO_BOOKS }) };
}

/** The state after a found book was chosen to be read: the search closes, and the passage is asked for as for any. */
function withFoundBook(config: VillageConfig, state: VillageState, title: string, language: Language, minutes: number): VillageState {
  const { bookSearch } = state;
  if (!bookSearch || !(READING_MINUTES as readonly number[]).includes(minutes)) return state;
  const started = startReading(config, { ...state, bookSearch: null }, bookSearch.with, minutes, 'passage');
  return { ...started, reading: { ...started.reading!, language, book: title }, histories: addToTalk(state, bookSearch.with, { from: 'follower', reply: LOOKING_FOR_PASSAGE }) };
}

/** The state after asking to read for some minutes; null for any other prompt. */
function withReading(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  const chat = chatOf(config, who);
  const request = chat.readPrompts?.[prompt];
  if (request === undefined) return null;
  const textKey = chat.prompts.find(({ id }) => id === prompt)!.textKey;
  const started = startReading(config, state, who, request.minutes, request.kind);
  return { ...started, histories: addToTalk(state, who, { from: 'player', textKey }, { from: 'follower', reply: LOOKING_FOR_PASSAGE }) };
}

/** Whether a book may be picked now: in a room that has shelves for it, with nothing else going on. */
function canPick(config: VillageConfig, state: VillageState): boolean {
  const { place, reading, chatOpen } = state;
  return Boolean(place && !reading && !chatOpen && roomOf(config, place)?.bookSpots);
}

/** The state with the lengths on offer, after a book was tapped. */
function withBookChoice(config: VillageConfig, state: VillageState): VillageState {
  return canPick(config, state) ? { ...state, choosingBook: true } : state;
}

/** The state after a length was chosen for the book picked; the room's own director is the one who finds it. */
function withPickedBook(config: VillageConfig, state: VillageState, minutes: number, kind: ReadingKind = 'passage'): VillageState {
  if (!state.choosingBook || !canPick(config, state) || !(READING_MINUTES as readonly number[]).includes(minutes)) return state;
  return startReading(config, { ...state, choosingBook: false }, state.place!, minutes, kind);
}

/** The player on the way to read for that many minutes, asked of this director: the chat closes, to show it. */
function startReading(config: VillageConfig, state: VillageState, who: string, minutes: number, kind: ReadingKind): VillageState {
  // The book takes the hands, so a newspaper held is put back.
  return { ...state, chatOpen: false, newspaper: null, reading: { with: who, minutes, kind, passage: null, stage: 'going', language: state.language, request: 0, earlier: [], replacing: false, failed: false, route: routeToFreeSeat(config, state), ms: 0 } };
}

/** The free seats of the room the player is in, which the directors visiting it do not have. */
function freeSeats(config: VillageConfig, state: VillageState): Seat[] {
  const visitors = state.directors.filter(({ place }) => place === state.place).map(visitorSeat);
  return (roomOf(config, state.place)?.visitSeats ?? []).filter((seat) => !visitors.some((theirs) => theirs && sameSeat(theirs, seat)));
}

/** The way to the free seat nearest the player, or none to walk when there is no seat, or no way to it. */
function routeToFreeSeat(config: VillageConfig, state: VillageState): Point[] {
  const [seat] = freeSeats(config, state).sort((a, b) => distanceBetween(state.player, a.at) - distanceBetween(state.player, b.at));
  if (!seat) return [];
  const { walls, size } = groundOf(config, state.directors, state.place, state.gateOpen);
  return routeTo({ ...config.player, height: config.feet }, state.player, seat.at, walls, size, config.map.tile) ?? [];
}

/**
 * The player on the way to a seat, then opening the book. The steering is set here, as the player's own is given up
 * while this goes on; once there, standing still, the player sits down by the rule for any seat.
 */
function readyToRead(config: VillageConfig, state: VillageState, dtMs: number): VillageState {
  const { reading, chatOpen } = state;
  if (!reading || reading.stage === 'open' || chatOpen) return state;
  const ms = reading.ms + dtMs;
  if (reading.stage === 'opening') {
    const opened = ms >= OPENING_MS && reading.passage !== null;
    return { ...state, movement: { x: 0, y: 0 }, reading: { ...reading, ms, stage: opened ? 'open' : 'opening' } };
  }
  const [next, ...rest] = reading.route;
  if (!next || ms > SETTLING_MS) return { ...state, movement: { x: 0, y: 0 }, reading: { ...reading, stage: 'opening', route: [], ms: 0 } };
  const dx = next.x - state.player.x;
  const dy = next.y - state.player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.5) return { ...state, reading: { ...reading, route: rest, ms } };
  // Never a longer step than what is left, so that the player stops on the spot instead of shuffling about it.
  const step = (config.player.speed * dtMs) / 1000;
  const scale = Math.min(1, distance / step) / distance;
  return { ...state, movement: { x: dx * scale, y: dy * scale }, reading: { ...reading, ms } };
}

/** The state with the wanted passage in hand, or with the director saying it cannot be had. */
function withPassage(state: VillageState, minutes: number, passage: Passage | null): VillageState {
  const { reading } = state;
  // An answer to an earlier length, since asked for again, is not the one wanted.
  if (!reading || reading.minutes !== minutes || (reading.passage && !reading.replacing)) return state;
  if (reading.passage) {
    // The one being read stays when no other comes.
    const next = passage ? { ...reading, passage, earlier: [...reading.earlier, reading.passage], replacing: false, failed: false } : { ...reading, replacing: false, failed: true };
    return { ...state, reading: next };
  }
  if (!passage) {
    // The chat opens again, for the director to say so.
    return { ...state, reading: null, chatOpen: true, talkingTo: reading.with, histories: addToTalk(state, reading.with, { from: 'follower', reply: NO_PASSAGE }) };
  }
  const opened = reading.stage === 'opening' && reading.ms >= OPENING_MS;
  return { ...state, reading: { ...reading, passage, stage: opened ? 'open' : reading.stage }, histories: addToTalk(state, reading.with, { from: 'follower', reply: PASSAGE_FOUND }) };
}

/** The state of the open reading view after its buttons: another book, the one before, or books of another language. */
function browse(state: VillageState, event: Extract<VillageEvent, { type: 'nextBook' | 'previousBook' | 'bookLanguage' }>): VillageState {
  const { reading } = state;
  // Nothing while the view is not open, or another passage is on its way.
  if (reading?.stage !== 'open' || !reading.passage || reading.replacing) return state;
  if (event.type === 'previousBook') {
    const before = reading.earlier.at(-1);
    return before ? { ...state, reading: { ...reading, passage: before, earlier: reading.earlier.slice(0, -1), language: before.language, failed: false } } : state;
  }
  if (event.type === 'bookLanguage' && event.language === reading.language) return state;
  const language = event.type === 'bookLanguage' ? event.language : reading.language;
  const { book: _first, ...rest } = reading;
  return { ...state, reading: { ...rest, language, replacing: true, failed: false, request: reading.request + 1 } };
}

/** The state after asking for the city's cinemas; null for any other prompt. */
function withCinemaListing(config: VillageConfig, state: VillageState, prompt: string): VillageState | null {
  const who = state.talkingTo;
  const chat = chatOf(config, who);
  if (prompt !== chat.cinemasPrompt) return null;
  if (state.cinemas?.with === who && !state.cinemas.list) return state;
  const textKey = chat.prompts.find(({ id }) => id === prompt)!.textKey;
  return { ...state, films: null, cinemas: { with: who, list: null }, histories: addToTalk(state, who, { from: 'player', textKey }, { from: 'follower', reply: LOOKING_FOR_CINEMAS }) };
}

/** The state with the wanted cinemas listed, or with the director saying they cannot be had. */
function withCinemas(state: VillageState, list: readonly Cinema[] | null): VillageState {
  const { cinemas } = state;
  if (!cinemas || cinemas.list) return state;
  // Nothing opens by itself once the player has moved on to something else.
  if (!state.chatOpen || state.talkingTo !== cinemas.with) return { ...state, cinemas: null };
  const open = list?.length ? { with: cinemas.with, list } : null;
  const reply = !list ? NO_CINEMAS : list.length ? CINEMAS_FOUND : NONE_IN_TOWN;
  return { ...state, cinemas: open, histories: addToTalk(state, cinemas.with, { from: 'follower', reply }) };
}

/** The state with a film of the list chosen, and its details wanted. */
function withChosen(state: VillageState, id: number): VillageState {
  const { films } = state;
  if (!films?.list?.some((film) => film.id === id)) return state;
  return { ...state, films: { ...films, chosen: { id, details: null } } };
}

function withDetails(state: VillageState, id: number, details: FilmDetails | 'unavailable'): VillageState {
  const { films } = state;
  if (films?.chosen?.id !== id || films.chosen.details) return state;
  return { ...state, films: { ...films, chosen: { id, details } } };
}

/** The trailer of the chosen film, if it has one that is known. */
function videoOf({ films }: VillageState): string | null {
  const details = films?.chosen?.details;
  return details && details !== 'unavailable' ? details.video : null;
}

/** What is projected, and where the room's screen is on the page with the camera where it is. */
function projectionOf(config: VillageConfig, state: VillageState, camera: VillageState['camera']): VillageState['projection'] {
  const screen = roomOf(config, state.place)?.screen;
  const video = videoOf(state);
  if (!state.films?.projected || !screen || !video) return null;
  const { at, size } = screen;
  return {
    video,
    x: (at.x - camera.x) * camera.zoom + state.viewport.width / 2,
    y: (at.y - camera.y) * camera.zoom + state.viewport.height / 2,
    width: size.width * camera.zoom,
    height: size.height * camera.zoom,
  };
}

/** The state with the prompt and its reply added to the open talk. */
function withReply(config: VillageConfig, state: VillageState, prompt: string): VillageState {
  const entries = ask(chatOf(config, state.talkingTo), currentHistory(state), prompt);
  return { ...state, histories: { ...state.histories, [state.talkingTo]: entries } };
}
