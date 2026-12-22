// Directors on the move: they stroll about the village, go home to rest, and come when they are called.
// Pure: all that is random follows from a seed that each director carries, so the same events give the same walks.

import { ORDERS, type Order } from './drinks';
import { fill } from './chat';
import { overlapping, spotBeside } from './follower';
import { isSeat, sameSpot, type Seat, type Spot } from './interior';
import { between, nextSeed, randoms, type Range } from './random';
import { routeTo } from './route';
import type { DirectorConfig, Facing, Point, Rect, Size, TranslationKey, VillageConfig } from './village';

/** How directors wander and come. Without it, directors stand where they are put. */
export interface WanderConfig {
  /** In map pixels per second, when strolling. */
  speed: number;
  /** In map pixels per second, when called, which is faster. */
  hurry: number;
  /** Milliseconds a director stands still between two strolls. */
  rest: Range;
  /** Milliseconds a director stays in their room before going out again. */
  home: Range;
  /** How many places a director strolls to before going home. */
  outings: Range;
  /** How far, in map pixels, one stroll goes. */
  reach: Range;
  /** How long, in milliseconds, the chief of staff phones before the called director sets off. */
  phoneMs: number;
  /** How long, in milliseconds, a called director waits by the player to be tapped. */
  patienceMs: number;
  /** How long, in milliseconds, a called director tries to get to the player. */
  giveUpMs: number;
  /** How near the player a called director stops, in map pixels. */
  near: number;
  /**
   * Dropping in on another house: how likely a stroll is to be such a visit, from 0 to 1, the milliseconds a director
   * stays there, and how many visitors a house takes at once. Without it, directors go only into their own house unless
   * called.
   */
  visit?: {
    chance: number;
    stay: Range;
    most: number;
    /** How likely a visitor to a house with newspapers is to read one there, from 0 to 1. */
    paperChance?: number;
    /** How likely a visitor to a house with a menu is to order from it, from 0 to 1. */
    orderChance?: number;
  };
}

/**
 * What a director is doing: standing still, walking to a place to stand, walking home, walking to the
 * player because they were called, or standing by the player and waiting to be talked to. One called into a room
 * with a meeting table sits down at their seat instead, and stays while the player does.
 */
export type Doing = 'resting' | 'strolling' | 'homing' | 'coming' | 'waiting' | 'seated';

export interface DirectorState extends Point {
  id: string;
  name: string;
  facing: Facing;
  /** The building whose room they are in, or none out in the village. Their position is in that place's pixels. */
  place: string | null;
  /** The building they live in, or none for one who lives in the village and stays put. */
  home: string | null;
  doing: Doing;
  /** Milliseconds left of what they are doing: resting, waiting, or trying to reach the player. */
  ms: number;
  /** The places they still stroll to, before going home. */
  legs: number;
  /** The place they are strolling to. */
  stroll: Point | null;
  /** The house they are dropping in on, and the place in its room they make for. */
  visit: Visit | null;
  /** On this visit they read the newspaper, should the house have any and they a seat. */
  paper?: boolean;
  /** What they order on this visit, should the house have a menu and they a seat. */
  order?: Order | undefined;
  /** The places they are walking through, next first. */
  route: readonly Point[];
  /** Milliseconds before the route may be worked out again. */
  replanMs: number;
  seed: number;
}

/** A place in the room of a building, for a director to take on a visit. */
export interface Visit {
  building: string;
  spot: Spot | Seat;
}

/** What directors need to know of the village, which is the village's to say. */
export interface Places {
  tile: number;
  /** What cannot be walked through in a place, and how big it is. The gate counts as shut. */
  ground(place: string | null): { walls: readonly Rect[]; size: Size };
  /** Just outside the door of a building, in the village. */
  door(building: string): Point;
  /** Where the way in puts someone down in the room, in the room's own pixels. */
  entry(building: string): Point;
  /** Where the way out is in the room, in the room's own pixels. */
  exit(building: string): Rect;
  /** A director's seat at the meeting table of a building's room, if it has one for them. */
  seat(building: string, director: string): { at: Point; facing: Facing } | undefined;
  /** The visits a director could make now: to the places that are free, in the houses that are not full. */
  visits(director: string): Visit[];
}

/** What the directors can see of the player. */
export interface Watch {
  /** The building the player is in, or none. */
  place: string | null;
  /** Where the player's feet are in that place, and how big they are. */
  player: Point & Size;
  places: Places;
}

/** The prefix of the prompt that calls one director, and the whole of the one that calls them all. */
export const CALL = 'call:';
export const CALL_ALL = 'call-all';

/** Whether a director ever goes about: they have a house to go home to, and the village lets them. */
export function roams(config: VillageConfig, director: Pick<DirectorState, 'home'>): boolean {
  return config.wander !== undefined && director.home !== null;
}

/** Whether a director is where they were put, in their own place. */
export function atPost(config: VillageConfig, director: DirectorState): boolean {
  return director.place === director.home && distance(director, configOf(config, director.id).position) <= THERE;
}

export function startDirectors(config: VillageConfig, seed: number): DirectorState[] {
  return config.directors.map(({ id, name, position, place }, index): DirectorState => {
    const random = randoms(seed + index * 7919);
    const home = place ?? null;
    return {
      id,
      name,
      ...position,
      facing: 'down',
      place: home,
      home,
      doing: 'resting',
      ms: config.wander ? between(config.wander.home, random()) : 0,
      legs: 0,
      stroll: null,
      visit: null,
      route: [],
      replanMs: 0,
      seed: nextSeed(random),
    };
  });
}

/** The directors who can be called, by id: those who have a house. */
export function callable(config: VillageConfig): string[] {
  return config.wander ? config.directors.filter(({ place }) => place !== undefined).map(({ id }) => id) : [];
}

/** The prompts that call directors, for the chat with the chief of staff. */
export function callPrompts(config: VillageConfig, translate: (key: TranslationKey) => string): { id: string; text: string }[] {
  const ids = callable(config);
  const prompts = ids.map((id) => ({ id: `${CALL}${id}`, text: fill(translate('prompt.call'), nameOf(config, id)) }));
  // With one director, calling everyone would be the same as calling them.
  return ids.length > 1 ? [...prompts, { id: CALL_ALL, text: translate('prompt.callAll') }] : prompts;
}

/** The ids a call prompt is for, or none if it is not one. */
export function calledBy(config: VillageConfig, prompt: string): string[] {
  const ids = callable(config);
  if (prompt === CALL_ALL) return ids;
  return prompt.startsWith(CALL) && ids.includes(prompt.slice(CALL.length)) ? [prompt.slice(CALL.length)] : [];
}

/** What the configuration says of a director. */
export function configOf(config: VillageConfig, id: string): DirectorConfig {
  return config.directors.find((director) => director.id === id)!;
}

export function nameOf(config: VillageConfig, id: string): string {
  return configOf(config, id).name;
}

/** The directors, with these ones on their way to the player. */
export function call(directors: readonly DirectorState[], config: VillageConfig, ids: readonly string[]): DirectorState[] {
  const { giveUpMs } = config.wander!;
  return directors.map((director) =>
    ids.includes(director.id) ? { ...director, doing: 'coming', ms: giveUpMs, legs: 0, stroll: null, visit: null, route: [], replanMs: 0 } : director,
  );
}

/** The directors, with the one who was called let go, as the talk is over: they stroll again. */
export function release(directors: readonly DirectorState[], config: VillageConfig, id: string): DirectorState[] {
  return directors.map((director) => {
    if (director.id !== id || (director.doing !== 'coming' && director.doing !== 'waiting')) return director;
    return strollAgain(config.wander!, director);
  });
}

/** Goes on, after a call, with a short rest and then some strolling. */
function strollAgain(wander: WanderConfig, director: DirectorState): DirectorState {
  const random = randoms(director.seed);
  return {
    ...director,
    doing: 'resting',
    ms: between(wander.rest, random()),
    legs: Math.round(between(wander.outings, random())),
    stroll: null,
    visit: null,
    route: [],
    seed: nextSeed(random),
  };
}

/** Moves the directors who go about. */
export function moveDirectors(config: VillageConfig, directors: readonly DirectorState[], watch: Watch, dtMs: number): DirectorState[] {
  const { wander } = config;
  if (!wander) return [...directors];
  return directors.map((director) => {
    if (!roams(config, director)) return director;
    // One who stays at their post has nothing to do there until they are called.
    if (configOf(config, director.id).stays && director.doing === 'resting' && atPost(config, director)) return director;
    const moved = act(config, wander, director, watch, dtMs);
    return givesWay(config, moved, watch);
  });
}

function act(config: VillageConfig, wander: WanderConfig, director: DirectorState, watch: Watch, dtMs: number): DirectorState {
  const replanMs = Math.max(0, director.replanMs - dtMs);
  const one = { ...director, replanMs };
  switch (one.doing) {
    case 'resting':
      return one.ms - dtMs > 0 ? { ...one, ms: one.ms - dtMs } : rested(config, wander, one, watch.places);
    case 'waiting':
      return one.ms - dtMs > 0 ? { ...one, ms: one.ms - dtMs } : strollAgain(wander, one);
    case 'coming':
      return one.ms - dtMs > 0 ? travel(config, wander, { ...one, ms: one.ms - dtMs }, watch, dtMs) : strollAgain(wander, one);
    case 'seated':
      return watch.place === one.place ? one : strollAgain(wander, one);
    case 'strolling':
      return travel(config, wander, stillFree(config, one, watch), watch, dtMs);
    case 'homing':
      return travel(config, wander, one, watch, dtMs);
  }
}

/** A visitor whose place has been taken on the way makes for another in the same house, or gives the visit up. */
function stillFree(config: VillageConfig, director: DirectorState, watch: Watch): DirectorState {
  const { visit } = director;
  if (!visit) return director;
  const open = watch.places.visits(director.id).some(({ building, spot }) => building === visit.building && sameSpot(spot, visit.spot));
  return open ? director : anotherPlace(config, director, visit, watch);
}

/** The visitor making for another free place in the same house that there is a way to, or for none. */
function anotherPlace(config: VillageConfig, director: DirectorState, visit: Visit, watch: Watch): DirectorState {
  const left = watch.places.visits(director.id).filter(({ building, spot }) => building === visit.building && !sameSpot(spot, visit.spot));
  const random = randoms(director.seed);
  // Tried in a random order, as the player may have cut some off. Which those are shows only from inside the house.
  let next: Visit | null = null;
  while (!next && left.length > 0) {
    const [one] = left.splice(Math.floor(random() * left.length), 1);
    if (director.place !== one!.building || wayTo(config, director, one!.spot.at, watch)) next = one!;
  }
  return { ...director, visit: next, route: [], replanMs: 0, seed: nextSeed(random) };
}

/** What follows a rest: another stroll or a visit, or the way home, or a first stroll from home. */
function rested(config: VillageConfig, wander: WanderConfig, director: DirectorState, places: Places): DirectorState {
  const random = randoms(director.seed);
  const seed = nextSeed(random);
  // One who stays at their post only ever goes back to it.
  if (configOf(config, director.id).stays) return { ...director, doing: 'homing', visit: null, route: [], seed };
  if (director.legs === 0 && director.place !== director.home) return { ...director, doing: 'homing', visit: null, route: [], seed };
  const legs = director.legs > 0 ? director.legs : Math.round(between(wander.outings, random()));
  return { ...director, doing: 'strolling', legs, stroll: null, visit: visitFor(wander, director, places, random), route: [], seed };
}

/** Somewhere to drop in on instead of a stroll, now and then; not their own house, nor the one they are in. */
function visitFor(wander: WanderConfig, director: DirectorState, places: Places, random: () => number): Visit | null {
  if (!wander.visit) return null;
  const visits = places.visits(director.id).filter(({ building }) => building !== director.home && building !== director.place);
  if (visits.length === 0 || random() >= wander.visit.chance) return null;
  // The house first, then a place in it, so that one with many seats is not visited more than the others.
  const pick = <T>(from: readonly T[]): T => from[Math.floor(random() * from.length)]!;
  const building = pick([...new Set(visits.map((visit) => visit.building))]);
  return pick(visits.filter((visit) => visit.building === building));
}

/** Where a director is going, and how near is near enough. */
interface Goal {
  place: string | null;
  at: Point | null;
  within: number;
}

function goalOf(config: VillageConfig, wander: WanderConfig, director: DirectorState, watch: Watch): Goal {
  switch (director.doing) {
    case 'coming': {
      const seat = seatFor(director, watch);
      return seat ? { place: watch.place, at: seat.at, within: 0 } : { place: watch.place, at: watch.player, within: wander.near };
    }
    case 'homing':
      return { place: director.home, at: configOf(config, director.id).position, within: 0 };
    default:
      return director.visit
        ? { place: director.visit.building, at: director.visit.spot.at, within: 0 }
        : { place: null, at: director.stroll, within: 0 };
  }
}

function travel(config: VillageConfig, wander: WanderConfig, director: DirectorState, watch: Watch, dtMs: number): DirectorState {
  const goal = goalOf(config, wander, director, watch);

  // Out in the village with no place picked yet to go to.
  if (goal.place === null && goal.at === null && director.place === null) return picked(config, wander, director, watch);
  if (director.place !== goal.place) return toDoor(config, wander, director, goal, watch, dtMs);

  const seat = director.doing === 'coming' ? seatFor(director, watch) : undefined;
  const walked = walk(config, wander, director, goal.at!, goal.within, watch, dtMs);
  if (walked.arrived) {
    return seat ? { ...walked.director, ...seat.at, facing: seat.facing, doing: 'seated', route: [] } : arrived(wander, walked.director);
  }
  if (!walked.blocked) return walked.director;
  // A visitor with no way to their place in the house tries for another before giving up.
  if (walked.director.visit) {
    const other = anotherPlace(config, walked.director, walked.director.visit, watch);
    if (other.visit) return other;
  }
  return gaveUp(wander, walked.director);
}

/** The seat a called director makes for: theirs at the table of the room the player is in, if there is one. */
function seatFor(director: DirectorState, { place, places }: Watch): ReturnType<Places['seat']> {
  return place === null ? undefined : places.seat(place, director.id);
}

/** There is no way to where they were going: they rest, and try again, or go somewhere else, later. A called one keeps trying. */
function gaveUp(wander: WanderConfig, director: DirectorState): DirectorState {
  if (director.doing === 'coming') return director;
  const random = randoms(director.seed);
  // One who could not get home strolls elsewhere before trying again.
  const legs = director.doing === 'homing' ? 1 : director.legs;
  return { ...director, doing: 'resting', ms: between(wander.rest, random()), legs, stroll: null, visit: null, route: [], seed: nextSeed(random) };
}

/** Heads for the way out of the room they are in, or the door of the house they have to go in. */
function toDoor(config: VillageConfig, wander: WanderConfig, director: DirectorState, goal: Goal, watch: Watch, dtMs: number): DirectorState {
  const { places } = watch;
  if (director.place !== null) {
    const { x, y, width, height } = places.exit(director.place);
    const walked = walk(config, wander, director, { x: x + width / 2, y: y + height / 2 }, 0, watch, dtMs);
    if (!walked.arrived) return walked.blocked ? gaveUp(wander, walked.director) : walked.director;
    return { ...walked.director, place: null, ...places.door(director.place), facing: 'down', order: undefined, route: [], replanMs: 0 };
  }
  const walked = walk(config, wander, director, places.door(goal.place!), 0, watch, dtMs);
  if (!walked.arrived) return walked.blocked ? gaveUp(wander, walked.director) : walked.director;
  return { ...walked.director, place: goal.place, ...places.entry(goal.place!), facing: 'up', route: [], replanMs: 0 };
}

/** Picks somewhere in the village to stroll to, or rests a little and tries again later. */
function picked(config: VillageConfig, wander: WanderConfig, director: DirectorState, watch: Watch): DirectorState {
  const { places } = watch;
  const random = randoms(director.seed);
  const { walls, size } = places.ground(null);
  const body = bodyOf(config, director);
  const player = playerInTheWay(config, director, watch);
  const solid = player ? [...walls, player] : walls;
  for (let tries = 0; tries < 6; tries++) {
    const angle = random() * 2 * Math.PI;
    const length = between(wander.reach, random());
    const to = {
      x: clamp(director.x + Math.cos(angle) * length, body.width / 2, size.width - body.width / 2),
      y: clamp(director.y + Math.sin(angle) * length, body.height / 2, size.height - body.height / 2),
    };
    const route = routeTo(body, director, to, solid, size, places.tile);
    if (route) return { ...director, stroll: to, route, replanMs: ROUTE_MS, seed: nextSeed(random) };
  }
  return { ...director, doing: 'resting', ms: between(wander.rest, random()), seed: nextSeed(random) };
}

/** What a director does on getting where they were going. */
function arrived(wander: WanderConfig, director: DirectorState): DirectorState {
  const random = randoms(director.seed);
  const seed = nextSeed(random);
  switch (director.doing) {
    case 'coming':
      return { ...director, doing: 'waiting', ms: wander.patienceMs, route: [], seed };
    case 'homing':
      return { ...director, doing: 'resting', ms: between(wander.home, random()), legs: 0, route: [], seed };
    default:
      // A visitor sits down, or stands there, and stays a while.
      if (director.visit) {
        const { at, facing } = director.visit.spot;
        const ms = between(wander.visit!.stay, random());
        const paper = random() < (wander.visit!.paperChance ?? 0);
        const orders = random() < (wander.visit!.orderChance ?? 0);
        const order = orders ? ORDERS[Math.floor(random() * ORDERS.length)] : undefined;
        return { ...director, ...at, facing, doing: 'resting', ms, paper, order, legs: director.legs - 1, route: [], seed };
      }
      return { ...director, doing: 'resting', ms: between(wander.rest, random()), legs: director.legs - 1, stroll: null, route: [], seed };
  }
}

/** How long a route is kept before it may be worked out again, as the player moves and it is slow to find. */
const ROUTE_MS = 500;

/** Close enough to a place to be there. */
const THERE = 1.5;

/** Walks towards a place in the one room or village the director is in, stopping when within reach of it. */
function walk(
  config: VillageConfig,
  wander: WanderConfig,
  director: DirectorState,
  to: Point,
  within: number,
  watch: Watch,
  dtMs: number,
): { director: DirectorState; arrived: boolean; blocked: boolean } {
  if (distance(director, to) <= Math.max(within, THERE)) return { director: { ...director, route: [] }, arrived: true, blocked: false };

  let route = director.route;
  let replanMs = director.replanMs;
  let blocked = false;
  if (replanMs <= 0 && (route.length === 0 || director.doing === 'coming')) {
    const found = wayTo(config, director, to, watch);
    route = found ?? [];
    blocked = found === null;
    replanMs = ROUTE_MS;
  }

  let reach = ((director.doing === 'coming' ? wander.hurry : wander.speed) * dtMs) / 1000;
  let at: Point = director;
  let facing = director.facing;
  const left = [...route];
  while (reach > 0 && left.length > 0) {
    const next = left[0]!;
    const length = distance(at, next);
    const step = Math.min(length, reach);
    if (length > 0) {
      facing = facingToward(at, next);
      at = { x: at.x + ((next.x - at.x) * step) / length, y: at.y + ((next.y - at.y) * step) / length };
    }
    reach -= step;
    if (step === length) left.shift();
    else break;
  }
  const walked = { ...director, ...at, facing, route: left, replanMs };
  return { director: walked, arrived: distance(walked, to) <= Math.max(within, THERE), blocked };
}

/**
 * The way for a director to a place in the room or village they are in; none when there is none. One whose post is shut
 * in, as behind a counter, goes straight between it and their way out, and from there as anyone does.
 */
function wayTo(config: VillageConfig, director: DirectorState, to: Point, watch: Watch): Point[] | null {
  const { position: post, wayOut } = configOf(config, director.id);
  if (!wayOut || director.place !== director.home) return wayRound(config, director, to, watch);
  const shutIn = ({ x, y }: Point) => Math.abs(y - post.y) <= THERE && x >= Math.min(post.x, wayOut.x) && x <= Math.max(post.x, wayOut.x);
  if (shutIn(director)) {
    if (shutIn(to)) return [to];
    const onward = wayRound(config, { ...director, ...wayOut }, to, watch);
    return onward && [wayOut, ...onward];
  }
  if (!shutIn(to)) return wayRound(config, director, to, watch);
  const back = wayRound(config, director, wayOut, watch);
  return back && [...back, to];
}

/** The way over open floor, round the player. */
function wayRound(config: VillageConfig, director: DirectorState, to: Point, watch: Watch): Point[] | null {
  const { places } = watch;
  const { walls, size } = places.ground(director.place);
  const through = (solid: readonly Rect[]) => routeTo(bodyOf(config, director), director, to, solid, size, places.tile);
  // One called to the player walks up to them, unless it is to a seat.
  const player = director.doing === 'coming' && !seatFor(director, watch) ? undefined : playerInTheWay(config, director, watch);
  return through(player ? [...walls, player] : walls);
}

/** A director the player has walked into gives way to the nearest free side, as the chief of staff does. */
function givesWay(config: VillageConfig, director: DirectorState, { place, player, places }: Watch): DirectorState {
  if (director.place !== place || director.doing === 'seated' || visitorSeat(director)) return director;
  const body = bodyOf(config, director);
  if (!isOnTopOf(body, director, player)) return director;
  const { walls, size } = places.ground(place);
  const spot = spotBeside(body, director, { walls, map: size, player, path: [] });
  return spot ? { ...director, ...spot, route: [] } : director;
}

/** How far, in map pixels, a way round the player may cut into them, so that rounding does not shut it. */
const GRAZE = 0.01;

/**
 * What a director walks round of the player: none when the player is elsewhere, or already on top of them, from
 * where the only way is out through the player.
 */
function playerInTheWay(config: VillageConfig, director: DirectorState, { place, player }: Watch): Rect | undefined {
  if (director.place !== place || isOnTopOf(bodyOf(config, director), director, player)) return undefined;
  return rectOf({ x: player.x, y: player.y, width: player.width - 2 * GRAZE, height: player.height - 2 * GRAZE });
}

/** Whether a director has been walked into: a way round the player may run along their very edge, which does not count. */
function isOnTopOf(body: Size, at: Point, player: Point & Size): boolean {
  return overlapping(at, body, player, 2 * GRAZE);
}

/** The seat of a visitor who has sat down in it. */
export function visitorSeat({ visit, doing, place }: DirectorState): Seat | undefined {
  return visit && isSeat(visit.spot) && doing === 'resting' && place === visit.building ? visit.spot : undefined;
}

function bodyOf(config: VillageConfig, director: DirectorState): Size {
  return { width: configOf(config, director.id).width, height: config.feet };
}

/** The way of the longer part of the distance from one point to another. */
export function facingToward(from: Point, to: Point): Facing {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

/** The pixels a body covers, from the middle of its feet and their size. */
function rectOf({ x, y, width, height }: Point & Size): Rect {
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
