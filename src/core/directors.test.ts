import { ORDERS } from './drinks';
import { describe, expect, it } from 'vitest';
import { mockReplies } from './chat';
import { callPrompts, type DirectorState } from './directors';
import { meeting, type InteriorConfig } from './interior';
import { areaRect, createVillage, step, type VillageConfig, type VillageEvent, type VillageState } from './village';

const strings = {
  it: {
    'player.name': 'Giocatrice', 'hut.name': 'Capanna', 'chat.close': 'Chiudi',
    'prompt.call': 'Chiama {name}', 'prompt.callAll': 'Chiama tutti', 'reply.call': 'Chiamo {name}.', 'reply.callAll': 'Chiamo tutti.',
  },
  en: {
    'player.name': 'Player', 'hut.name': 'Hut', 'chat.close': 'Close',
    'prompt.call': 'Call {name}', 'prompt.callAll': 'Call everyone', 'reply.call': 'Calling {name}.', 'reply.callAll': 'Calling everyone.',
  },
};

// The room's way out is the mat at the bottom; the door in the front of the hut lines up with it.
const room: InteriorConfig = {
  image: 'room.png',
  size: { width: 320, height: 192 },
  door: { x: 48, width: 32 },
  entry: { x: 160, y: 170 },
  exit: { x: 144, y: 176, width: 32, height: 16 },
  walls: [{ x: 0, y: 0, width: 320, height: 60 }],
};

const sage = {
  id: 'sage', name: 'Sage', sheet: 'sage.png', width: 32, height: 48, position: { x: 200, y: 120 }, place: 'hut',
  chat: { prompts: [{ id: 'hello', textKey: 'prompt.call' }], replies: mockReplies(strings) },
};

const config: VillageConfig = {
  chat: { prompts: [], replies: mockReplies(strings) },
  nameMs: 3000,
  feet: 16,
  // The hut: 160-288 x 160-256. Its door is under the first tile's second half, at x 208-240.
  map: { width: 640, height: 640, tile: 32, ground: { image: 'g.png', grass: [0], flowers: [], path: [0] }, paths: [] },
  player: { nameKey: 'player.name', sheet: 'p.png', width: 32, height: 48, speed: 100, spawn: { x: 500, y: 400 } },
  buildings: [{ id: 'hut', area: { column: 5, row: 5, columns: 4, rows: 3 }, image: 'hut.png', nameKey: 'hut.name', interior: room }],
  follower: { name: 'Matt', sheet: 'm.png', width: 32, height: 48, speed: 125, distance: 60, spawn: { x: 560, y: 400 } },
  directors: [sage],
  wander: {
    speed: 100,
    hurry: 150,
    rest: { min: 200, max: 400 },
    home: { min: 200, max: 400 },
    outings: { min: 2, max: 3 },
    reach: { min: 64, max: 160 },
    phoneMs: 1000,
    patienceMs: 5000,
    giveUpMs: 30000,
    near: 44,
  },
  defaultLanguage: 'en',
  strings,
};

const hut = areaRect(config, config.buildings[0]!.area);

/** Ticks the village for a while, showing each step to a function. */
function run(
  village: VillageConfig,
  from: VillageState,
  seconds: number,
  seen: (state: VillageState) => void = () => undefined,
  events: VillageEvent[] = [],
): VillageState {
  let state = step(village, from, events);
  for (let ms = 0; ms < seconds * 1000; ms += 50) {
    state = step(village, state, [{ type: 'tick', dtMs: 50 }]);
    seen(state);
  }
  return state;
}

/** Ticks the village until something happens, which it has to within the time. */
function until(
  village: VillageConfig,
  from: VillageState,
  done: (state: VillageState) => boolean,
  seen: (state: VillageState) => void = () => undefined,
): VillageState {
  let state = from;
  for (let ms = 0; ms < 60_000; ms += 50) {
    if (done(state)) return state;
    state = step(village, state, [{ type: 'tick', dtMs: 50 }]);
    seen(state);
  }
  throw new Error('It did not happen within a minute.');
}

const director = (state: VillageState): DirectorState => state.directors[0]!;

/** The director has come: they are beside the player, in the same place. */
const arrivedAt = (state: VillageState): boolean =>
  director(state).place === state.place && Math.hypot(director(state).x - state.player.x, director(state).y - state.player.y) <= 46;

/** Calls the director through the chief of staff's chat. */
function called(village: VillageConfig, from: VillageState): VillageState {
  return step(village, from, [{ type: 'tapFollower' }, { type: 'prompt', prompt: 'call:sage' }]);
}

function feetOverlap(state: DirectorState, wall: { x: number; y: number; width: number; height: number }): boolean {
  const left = state.x - 16;
  const top = state.y - 8;
  return left < wall.x + wall.width - 1e-6 && wall.x < left + 32 - 1e-6 && top < wall.y + wall.height - 1e-6 && wall.y < top + 16 - 1e-6;
}

describe('a director who goes about', () => {
  it('starts in their room, and goes out of the door into the village', () => {
    const start = createVillage(config);
    expect(director(start)).toMatchObject({ place: 'hut', x: 200, y: 120 });

    let outside: DirectorState | undefined;
    run(config, start, 30, (state) => {
      if (!outside && director(state).place === null) outside = director(state);
    });

    expect(outside).toBeDefined();
    // Just below the hut's front, under its door.
    expect(outside!.y).toBeGreaterThan(hut.y + hut.height);
    expect(outside!.x).toBeGreaterThanOrEqual(hut.x + 48);
    expect(outside!.x).toBeLessThanOrEqual(hut.x + 80);
  });

  it('strolls to several places and comes home to rest in the room, then goes out again', () => {
    const away: { x: number; y: number }[] = [];
    const places: (string | null)[] = [];
    run(config, createVillage(config), 120, (state) => {
      const one = director(state);
      if (places.at(-1) !== one.place) places.push(one.place);
      if (one.place === null && one.doing === 'resting') away.push({ x: Math.round(one.x), y: Math.round(one.y) });
    });

    // In, out, in, out: it went home and left again.
    expect(places.slice(0, 4)).toEqual(['hut', null, 'hut', null]);
    expect(new Set(away.map(({ x, y }) => `${x},${y}`)).size).toBeGreaterThan(1);
  });

  it.each([1, 2, 3, 4, 5, 6])('never walks through the hut, with seed %i', (seed) => {
    run(config, createVillage(config, 'en', seed), 120, (state) => {
      const one = director(state);
      if (one.place === null) {
        expect(feetOverlap(one, hut)).toBe(false);
        expect(one.x).toBeGreaterThanOrEqual(16);
        expect(one.x).toBeLessThanOrEqual(config.map.width - 16);
        expect(one.y).toBeGreaterThanOrEqual(8);
        expect(one.y).toBeLessThanOrEqual(config.map.height - 8);
      } else {
        expect(feetOverlap(one, room.walls[0]!)).toBe(false);
      }
    });
  });

  it('walks the same way for the same seed, and another way for another', () => {
    const where = (seed: number) => {
      const state = run(config, createVillage(config, 'en', seed), 40);
      return `${director(state).x},${director(state).y},${director(state).place}`;
    };

    expect(where(7)).toBe(where(7));
    expect(new Set([1, 2, 3, 4, 5].map(where)).size).toBeGreaterThan(1);
  });

  it('faces the way they walk', () => {
    const faced = new Set<string>();
    run(config, createVillage(config), 60, (state) => faced.add(director(state).facing));

    expect(faced.size).toBeGreaterThan(1);
  });

  it('stays put without wandering settings', () => {
    const { wander: _wander, ...still } = config;
    const state = run(still, createVillage(still), 30);

    expect(director(state)).toMatchObject({ place: 'hut', x: 200, y: 120 });
  });

  it('gives way when the player walks into them', () => {
    const start = createVillage(config);
    const outside = { ...start, directors: [{ ...director(start), place: null, x: 500, y: 500, doing: 'resting' as const, ms: 5000 }] };
    const state = run(config, { ...outside, player: { ...outside.player, x: 500, y: 460 } }, 2, undefined, [{ type: 'move', x: 0, y: 1 }]);

    const dx = Math.abs(director(state).x - state.player.x);
    const dy = Math.abs(director(state).y - state.player.y);
    expect(dx >= 32 - 1e-6 || dy >= 16 - 1e-6).toBe(true);
  });
});

it('rests and tries again when the way home is shut, instead of standing there for good', () => {
  const walled: VillageConfig = {
    ...config,
    buildings: [...config.buildings, { id: 'wall', area: { column: 0, row: 14, columns: 20, rows: 1 }, image: 'w.png', nameKey: 'hut.name' }],
  };
  const start = createVillage(walled);
  const homeless = { ...start, directors: [{ ...director(start), place: null, x: 120, y: 560, doing: 'homing' as const }] };
  const seen = new Set<string>();
  run(walled, homeless, 20, (state) => seen.add(director(state).doing));

  expect(seen.has('resting')).toBe(true);
});

describe('a director with the player standing in the way', () => {
  /** The player stands still, and a director out in the village sets off on a stroll. */
  function strolling(village: VillageConfig, from: { x: number; y: number }, to: { x: number; y: number }, player: { x: number; y: number }): VillageState {
    const start = createVillage(village);
    return {
      ...start,
      player: { ...start.player, ...player },
      trail: [player],
      directors: [{ ...director(start), place: null, ...from, doing: 'strolling', legs: 1, stroll: to }],
    };
  }

  const touching = (state: VillageState): boolean =>
    Math.abs(director(state).x - state.player.x) <= 32 + 1e-6 && Math.abs(director(state).y - state.player.y) <= 16 + 1e-6;

  const overlapping = (state: VillageState): boolean =>
    Math.abs(director(state).x - state.player.x) < 31.9 && Math.abs(director(state).y - state.player.y) < 15.9;

  /** There, as near as counts as having got there. */
  const expectAt = (state: VillageState, { x, y }: { x: number; y: number }): void =>
    expect(Math.hypot(director(state).x - x, director(state).y - y)).toBeLessThanOrEqual(1.5);

  it.each([
    ['along', { x: 100, y: 400 }, { x: 420, y: 400 }],
    ['down', { x: 300, y: 300 }, { x: 300, y: 540 }],
    ['aslant', { x: 140, y: 330 }, { x: 460, y: 470 }],
  ])('goes round them, going %s', (_way, from, to) => {
    const there = until(
      config,
      strolling(config, from, to, { x: 300, y: 400 }),
      (state) => director(state).doing === 'resting',
      (state) => expect(overlapping(state)).toBe(false),
    );

    expectAt(there, to);
  });

  it('goes round them after being walked into on the way', () => {
    const start = strolling(config, { x: 100, y: 400 }, { x: 420, y: 400 }, { x: 300, y: 500 });
    const onTheWay = run(config, start, 0.5);
    const moved = { ...onTheWay, player: { ...onTheWay.player, x: 300, y: 400 }, trail: [{ x: 300, y: 400 }] };
    const there = until(config, moved, (state) => director(state).doing === 'resting');

    expectAt(there, { x: 420, y: 400 });
  });

  it('gives up a stroll to where they stand, and goes elsewhere', () => {
    const start = strolling(config, { x: 100, y: 400 }, { x: 300, y: 400 }, { x: 300, y: 400 });
    const rested = until(config, start, (state) => director(state).doing === 'resting');
    expect(touching(rested)).toBe(false);

    const next = until(config, rested, (state) => director(state).doing !== 'resting');
    const gone = run(config, next, 5);
    expect(touching(gone)).toBe(false);
  });

  it('gives up, rather than push at them, when they fill the only way through', () => {
    // A wall across the whole map at row 14, but for one tile, where the player stands.
    const gap: VillageConfig = {
      ...config,
      buildings: [
        ...config.buildings,
        { id: 'west', area: { column: 0, row: 14, columns: 9, rows: 1 }, image: 'w.png', nameKey: 'hut.name' },
        { id: 'east', area: { column: 10, row: 14, columns: 10, rows: 1 }, image: 'w.png', nameKey: 'hut.name' },
      ],
    };
    const start = strolling(gap, { x: 304, y: 560 }, { x: 304, y: 360 }, { x: 304, y: 464 });
    const state = until(
      gap,
      start,
      (one) => director(one).doing === 'resting',
      (one) => expect(overlapping(one)).toBe(false),
    );

    expect(director(state)).toMatchObject({ x: 304, y: 560 });
  });

  it('strolls elsewhere when they stand where home is', () => {
    const start = strolling(config, { x: 80, y: 180 }, { x: 200, y: 120 }, { x: 200, y: 120 });
    const homing: VillageState = { ...start, place: 'hut', directors: [{ ...director(start), place: 'hut', doing: 'homing', legs: 0, stroll: null }] };
    const out = until(config, homing, (state) => director(state).place === null);

    expect(director(out).doing).toBe('strolling');
  });
});

it('has one called to a seat wait, rather than push at the player who fills the only way to it', () => {
  const piece = { image: 'chair.png', size: { width: 28, height: 30 } };
  const strip = { left: 'l.png', mid: 'm.png', right: 'r.png', endWidth: 16, midWidth: 32, height: 40 };
  const kit = {
    table: strip, rug: strip, chairs: { north: piece, south: piece, headWest: piece, headEast: piece },
    notepad: piece, centerpiece: piece, tableTop: 80, rugTop: 70, centreX: 160, maxDirectors: 4,
  };
  // A wall across the room below the table, but for a gap as wide as the player, who stands in it.
  const walls = [{ x: 0, y: 150, width: 144, height: 8 }, { x: 176, y: 150, width: 144, height: 8 }];
  const split: VillageConfig = { ...config, buildings: [{ ...config.buildings[0]!, interior: { ...room, kit, walls } }] };
  const start = createVillage(split);
  const inside: VillageState = {
    ...start,
    place: 'hut',
    player: { ...start.player, x: 160, y: 154 },
    trail: [{ x: 160, y: 154 }],
    directors: [{ ...director(start), x: 80, y: 180, doing: 'coming', ms: 30_000 }],
  };
  const waited = run(split, inside, 5, (state) => expect(director(state)).toMatchObject({ x: 80, y: 180 }));

  expect(director(waited).doing).toBe('coming');
});

describe('calling a director', () => {
  const outside = (at: { x: number; y: number }): VillageState => {
    const start = createVillage(config);
    return { ...start, directors: [{ ...director(start), place: null, ...at }] };
  };

  it('lists a prompt for each director in the chat with the chief of staff, and none in theirs', () => {
    const start = step(config, createVillage(config), [{ type: 'tapFollower' }]);
    expect(start.chat!.prompts).toEqual([{ id: 'call:sage', text: 'Call Sage' }]);

    const theirs = step(config, createVillage(config), [{ type: 'tapDirector', id: 'sage' }]);
    expect(theirs.chat!.prompts.map(({ id }) => id)).toEqual(['hello']);
  });

  it('offers to call everyone once there are two or more', () => {
    const two: VillageConfig = { ...config, directors: [sage, { ...sage, id: 'other', name: 'Other' }] };

    expect(callPrompts(config, (key) => strings.en[key as keyof typeof strings.en]).map(({ id }) => id)).toEqual(['call:sage']);
    expect(callPrompts(two, (key) => strings.en[key as keyof typeof strings.en]).map(({ id }) => id)).toEqual([
      'call:sage', 'call:other', 'call-all',
    ]);
  });

  it('answers the call in the chat history and closes the chat, so that the village goes on', () => {
    const state = called(config, createVillage(config));

    expect(state.chatOpen).toBe(false);
    const reopened = step(config, state, [{ type: 'tapFollower' }]);
    expect(reopened.chat!.messages.map(({ from, text }) => [from, text])).toEqual([
      ['player', 'Call Sage'],
      ['follower', 'Calling Sage.'],
    ]);
  });

  it('has the chief of staff phone first, and the director set off only once the phone is away', () => {
    const start = called(config, outside({ x: 120, y: 500 }));
    expect(start.phoning).toMatchObject({ ids: ['sage'], ms: 1000 });
    expect(director(start).doing).not.toBe('coming');

    const phoning = run(config, start, 0.5);
    expect(phoning.phoning).not.toBeNull();
    expect(director(phoning).doing).not.toBe('coming');

    const set = run(config, phoning, 0.6);
    expect(set.phoning).toBeNull();
    expect(director(set).doing).toBe('coming');
  });

  it('keeps the phone in hand while the chat with the chief of staff is open', () => {
    const phoning = called(config, outside({ x: 120, y: 500 }));
    const reopened = run(config, step(config, phoning, [{ type: 'tapFollower' }]), 5);

    expect(reopened.phoning!.ms).toBe(1000);
  });

  it('has the director walk to the player and come close by', () => {
    const state = until(config, called(config, outside({ x: 120, y: 500 })), arrivedAt);

    expect(director(state).doing).not.toBe('coming');
  });

  it('walks round the hut on the way', () => {
    // The hut is between them and the player.
    const start = { ...outside({ x: 224, y: 120 }), player: { ...createVillage(config).player, x: 224, y: 330 } };
    until(config, called(config, start), arrivedAt, (state) => expect(feetOverlap(director(state), hut)).toBe(false));
  });

  it('has a director in their room walk out of the door first', () => {
    const places: (string | null)[] = [];
    until(config, called(config, createVillage(config)), arrivedAt, (one) => {
      if (places.at(-1) !== director(one).place) places.push(director(one).place);
    });

    expect(places).toEqual(['hut', null]);
  });

  it('has the director follow the player into a room', () => {
    // The player stands in the hut; the director is out in the village.
    const start = outside({ x: 224, y: 300 });
    const inside = { ...start, place: 'hut', player: { ...start.player, x: 160, y: 120 } };
    const places: (string | null)[] = [];
    const state = until(config, called(config, inside), arrivedAt, (one) => {
      if (places.at(-1) !== director(one).place) places.push(director(one).place);
    });

    expect(places).toEqual([null, 'hut']);
    expect(director(state).place).toBe('hut');
    expect(Math.hypot(director(state).x - state.player.x, director(state).y - state.player.y)).toBeLessThanOrEqual(46);
  });

  it('stands by the player once they have come, to be tapped, and goes back to wandering after the talk', () => {
    const arrived = until(config, called(config, outside({ x: 120, y: 500 })), arrivedAt);
    expect(director(arrived).doing).toBe('waiting');

    const still = run(config, arrived, 3);
    expect(director(still)).toMatchObject({ doing: 'waiting', x: director(arrived).x, y: director(arrived).y });

    const talking = step(config, still, [{ type: 'tapDirector', id: 'sage' }]);
    expect(talking.chatOpen).toBe(true);
    // Nothing moves under the chat, and they are not let go while it is open.
    expect(director(run(config, talking, 30)).doing).toBe('waiting');

    const done = step(config, talking, [{ type: 'closeChat' }]);
    expect(director(done).doing).toBe('resting');
    expect(director(done).legs).toBeGreaterThan(0);
  });

  it('goes back to wandering when no one taps them for a while', () => {
    const arrived = until(config, called(config, outside({ x: 120, y: 500 })), arrivedAt);

    expect(['resting', 'strolling', 'homing']).toContain(director(run(config, arrived, 8)).doing);
  });

  it('gives up when there is no way to the player', () => {
    // A wall of tiles across the whole map, at row 14, keeps the director from the player at row 12.
    const walled: VillageConfig = {
      ...config,
      buildings: [
        ...config.buildings,
        { id: 'wall', area: { column: 0, row: 14, columns: 20, rows: 1 }, image: 'w.png', nameKey: 'hut.name' },
      ],
    };
    const start = { ...createVillage(walled), directors: [{ ...director(createVillage(walled)), place: null, x: 120, y: 560 }] };
    const state = run(walled, called(walled, start), 40);

    expect(['resting', 'strolling', 'homing']).toContain(director(state).doing);
  });
});

describe('a director dropping in on a house', () => {
  const seat = { at: { x: 100, y: 120 }, facing: 'up' as const, figure: { x: 100, y: 140, depth: 139.9 } };
  const hall = { ...room, visitSeats: [seat] };
  // A second house along from the hut, which anyone may drop in on.
  const visited: VillageConfig = {
    ...config,
    buildings: [...config.buildings, { id: 'hall', area: { column: 12, row: 5, columns: 4, rows: 3 }, image: 'hall.png', nameKey: 'hut.name', interior: hall }],
    wander: { ...config.wander!, visit: { chance: 1, stay: { min: 2000, max: 2000 }, most: 2 } },
  };
  const inTheHall = (state: VillageState) => director(state).place === 'hall' && director(state).doing === 'resting';

  it('goes in unasked, sits in a seat for a while, and comes out again', () => {
    const there = until(visited, createVillage(visited), inTheHall);
    expect(director(there)).toMatchObject({ ...seat.at, facing: 'up' });
    expect(there.sitting.sage).toEqual(seat);

    expect(run(visited, there, 1.5).sitting.sage).toEqual(seat);
    const gone = until(visited, there, (state) => director(state).place === null);
    expect(director(gone).visit).toBeNull();
    expect(gone.sitting.sage).toBeUndefined();
  });

  it('sometimes takes a newspaper where there is a pile, and reads it in their seat until leaving', () => {
    const cafe = (paperChance: number): VillageConfig => ({
      ...visited,
      buildings: [visited.buildings[0]!, { ...visited.buildings[1]!, interior: { ...hall, newspapers: { x: 0, y: 0, width: 40, height: 40 } } }],
      wander: { ...visited.wander!, visit: { ...visited.wander!.visit!, paperChance } },
    });
    const always = cafe(1);
    const there = until(always, createVillage(always), inTheHall);
    expect(there.papers).toEqual(['sage']);
    // The phone takes the hand.
    expect(run(always, { ...there, phoning: { ids: ['sage'], ms: 1000 } }, 0.1).papers).toEqual([]);
    expect(until(always, there, (state) => director(state).place === null).papers).toEqual([]);

    const never = cafe(0);
    expect(until(never, createVillage(never), inTheHall).papers).toEqual([]);
  });

  it('takes no newspaper where there is no pile', () => {
    const keen = { ...visited, wander: { ...visited.wander!, visit: { ...visited.wander!.visit!, paperChance: 1 } } };
    expect(until(keen, createVillage(keen), inTheHall).papers).toEqual([]);
  });

  it('can be called out of it', () => {
    const there = until(visited, createVillage(visited), inTheHall);
    const state = until(visited, called(visited, there), arrivedAt);
    expect(director(state)).toMatchObject({ place: null, visit: null });
  });

  it('keeps the seat when the player walks up to it', () => {
    const there = until(visited, createVillage(visited), inTheHall);
    const beside: VillageState = { ...there, place: 'hall', player: { ...there.player, ...seat.at }, follower: { ...there.follower, x: 250, y: 170 }, trail: [seat.at] };
    expect(director(run(visited, beside, 0.5))).toMatchObject(seat.at);
  });

  const spot = { at: { x: 220, y: 100 }, facing: 'down' as const };
  const standing: VillageConfig = {
    ...visited,
    buildings: [visited.buildings[0]!, { ...visited.buildings[1]!, interior: { ...room, visitSpots: [spot] } }],
  };

  it('stands on a spot of a room without seats, facing as it says', () => {
    const there = until(standing, createVillage(standing), inTheHall);
    expect(director(there)).toMatchObject({ ...spot.at, facing: 'down' });
    expect(there.sitting.sage).toBeUndefined();

    const gone = until(standing, there, (state) => director(state).place === null);
    expect(director(gone).visit).toBeNull();
  });

  it('gives way on a spot, unlike in a seat, and does not make for one the player is on', () => {
    const there = until(standing, createVillage(standing), inTheHall);
    const onTop: VillageState = { ...there, place: 'hall', player: { ...there.player, ...spot.at }, follower: { ...there.follower, x: 250, y: 170 }, trail: [spot.at] };
    expect(director(run(standing, onTop, 0.5))).not.toMatchObject(spot.at);

    const walking: VillageState = { ...onTop, directors: [{ ...director(there), ...room.entry, doing: 'strolling', legs: 1, route: [] }] };
    expect(director(step(standing, walking, [{ type: 'tick', dtMs: 50 }])).visit).toBeNull();
  });

  /** A visitor just in at the door, about to make for the spot. */
  const onTheWay = (there: VillageState): DirectorState => ({ ...director(there), ...room.entry, doing: 'strolling', legs: 1, route: [] });

  it('does not make for a spot someone else is standing on', () => {
    const two: VillageConfig = { ...standing, directors: [sage, { ...sage, id: 'other', place: 'hall' }] };
    const there = until(standing, createVillage(standing), inTheHall);
    const [, other] = createVillage(two).directors;
    const state: VillageState = { ...there, directors: [onTheWay(there), { ...other!, ...spot.at, doing: 'resting', ms: 5000 }] };

    expect(director(step(two, state, [{ type: 'tick', dtMs: 50 }])).visit).toBeNull();
  });

  it('counts visitors on their way out towards the limit', () => {
    const three: VillageConfig = { ...standing, directors: ['sage', 'two', 'three'].map((id) => ({ ...sage, id })) };
    const there = until(standing, createVillage(standing), inTheHall);
    const leaving = (id: string, x: number): DirectorState => ({ ...director(there), id, x, y: 150, doing: 'strolling', visit: null, route: [] });
    const state: VillageState = { ...there, directors: [onTheWay(there), leaving('two', 40), leaving('three', 280)] };

    expect(director(step(three, state, [{ type: 'tick', dtMs: 50 }])).visit).toBeNull();
  });

  it('turns back to the room after a talk', () => {
    const there = until(standing, createVillage(standing), inTheHall);
    const beside: VillageState = { ...there, place: 'hall', player: { ...there.player, x: spot.at.x - 60, y: spot.at.y }, follower: { ...there.follower, x: 60, y: 170 } };
    const talking = step(standing, beside, [{ type: 'tapDirector', id: 'sage' }]);
    expect(director(talking).facing).toBe('left');

    expect(director(step(standing, talking, [{ type: 'closeChat' }])).facing).toBe('down');
  });

  it('takes their own chair at a meeting table', () => {
    const piece = { image: 'chair.png', size: { width: 28, height: 30 } };
    const strip = { left: 'l.png', mid: 'm.png', right: 'r.png', endWidth: 16, midWidth: 32, height: 40 };
    const kit = {
      table: strip, rug: strip, chairs: { north: piece, south: piece, headWest: piece, headEast: piece },
      notepad: piece, centerpiece: piece, tableTop: 100, rugTop: 90, centreX: 160, maxDirectors: 4,
    };
    const meetingRoom: VillageConfig = {
      ...visited,
      buildings: [visited.buildings[0]!, { ...visited.buildings[1]!, interior: { ...room, kit } }],
    };
    const there = until(meetingRoom, createVillage(meetingRoom), inTheHall);
    const chair = meeting(kit, 1).seats[0]!;
    expect(director(there)).toMatchObject({ ...chair.at, facing: chair.facing });
    expect(there.sitting.sage).toEqual(chair);
  });

  it('lets no more than so many into one room', () => {
    const spots = [100, 160, 220].map((x) => ({ at: { x, y: 100 }, facing: 'down' as const }));
    const crowd: VillageConfig = {
      ...standing,
      directors: ['sage', 'two', 'three'].map((id) => ({ ...sage, id })),
      buildings: [visited.buildings[0]!, { ...visited.buildings[1]!, interior: { ...room, visitSpots: spots } }],
      wander: { ...standing.wander!, visit: { chance: 1, stay: { min: 20_000, max: 20_000 }, most: 2 } },
    };
    let most = 0;
    run(crowd, createVillage(crowd), 90, (state) => {
      const inside = state.directors.filter(({ place, doing }) => place === 'hall' && doing === 'resting');
      most = Math.max(most, inside.length);
      expect(new Set(inside.map(({ x }) => x)).size).toBe(inside.length);
    });
    expect(most).toBe(2);
  });

  it('picks the house first, so one with many places is not visited more than the others', () => {
    const spots = Array.from({ length: 9 }, (_, index) => ({ at: { x: 40 + index * 30, y: 100 }, facing: 'down' as const }));
    const two: VillageConfig = {
      ...standing,
      buildings: [
        ...standing.buildings,
        { id: 'barn', area: { column: 5, row: 12, columns: 4, rows: 3 }, image: 'barn.png', nameKey: 'hut.name', interior: { ...room, visitSpots: spots } },
      ],
    };
    const visits: Record<string, number> = { hall: 0, barn: 0 };
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      let before: string | null = 'hut';
      run(two, createVillage(two, 'en', seed), 90, (state) => {
        const { place } = director(state);
        if (place !== before && place !== null && place in visits) visits[place] = visits[place]! + 1;
        before = place;
      });
    }
    expect(visits.hall!).toBeGreaterThan(visits.barn! * 0.6);
    expect(visits.barn!).toBeGreaterThan(visits.hall! * 0.6);
  });

  it('keeps to the village and home without a seat to visit', () => {
    const places = new Set<string | null>();
    run({ ...visited, buildings: config.buildings }, createVillage(visited), 90, (state) => places.add(director(state).place));
    expect(places).toEqual(new Set(['hut', null]));
  });
});

describe('a director dropping in on the café', () => {
  const seat = { at: { x: 100, y: 120 }, facing: 'up' as const, figure: { x: 100, y: 140, depth: 139.9 } };
  const cafe = (orderChance: number): VillageConfig => ({
    ...config,
    buildings: [...config.buildings, { id: 'hall', area: { column: 12, row: 5, columns: 4, rows: 3 }, image: 'hall.png', nameKey: 'hut.name', interior: { ...room, visitSeats: [seat], menu: { area: { x: 0, y: 0, width: 40, height: 40 }, names: [] } } }],
    wander: { ...config.wander!, visit: { chance: 1, stay: { min: 2000, max: 2000 }, most: 2, orderChance } },
  });
  const inTheHall = (state: VillageState) => director(state).place === 'hall' && director(state).doing === 'resting';

  it('sometimes orders something, and has it in their seat until leaving', () => {
    const always = cafe(1);
    const there = until(always, createVillage(always), inTheHall);
    expect(ORDERS).toContain(there.served.sage);
    // Still theirs on getting up, and left behind at the door.
    const up = until(always, there, (state) => director(state).doing !== 'resting');
    expect(up.served.sage).toBe(there.served.sage);
    const gone = until(always, there, (state) => director(state).place === null);
    expect(gone.served).toEqual({});
    expect(director(gone).order).toBeUndefined();

    const never = cafe(0);
    expect(until(never, createVillage(never), inTheHall).served).toEqual({});
  });
});
