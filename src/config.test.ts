import { describe, expect, it } from 'vitest';
import { CALM_CONDITIONS } from './core/weather';
import { defaultSettings, spaConfig, villageConfigFrom } from './config';
import { parseSettings } from './core/settings';
import { DRINKS, ORDERS, SERVING_MS } from './core/drinks';
import { HANDFULS, handfulImage, SITTING_PHONE } from './core/props';
import { chimeName, BOWL } from './render/sounds';
import { routeTo } from './core/route';
import { areaRect, createVillage, isPaved, radioMakesWay, speakerDistance, step, tileAt, type Point, type VillageConfig, type VillageEvent, type VillageState } from './core/village';

const villageConfig = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);

/** A village with the player in a corner: standing in the square, they would be in the directors' way for good. */
const outOfTheWay = (seed: number): VillageState => {
  const start = createVillage(villageConfig, 'en', seed);
  return { ...start, player: { ...start.player, x: 80, y: 80 } };
};

describe('the village configuration', () => {
  it('names every building in both languages', () => {
    for (const { nameKey } of villageConfig.buildings) {
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][nameKey]).toBeTruthy();
      }
    }
  });

  it('keeps the village as it was with the default settings', () => {
    expect(villageConfig.buildings.map(({ id }) => id)).toEqual(['town-hall', 'weather', 'spa', 'radio', 'cinema', 'library', 'cafe']);
    expect(villageConfig.follower).toMatchObject({ name: 'Matt', sheet: 'follower-walk.png' });
    expect(villageConfig.player.sheet).toBe('player-walk.png');
    expect(villageConfig.defaultLanguage).toBe('it');
  });

  it('has a bodyguard in front of the gate, who answers in both languages', () => {
    const guard = villageConfig.directors.find(({ id }) => id === 'bodyguard')!;

    expect(guard.position.x).toBe(villageConfig.map.gate!.at.x);
    expect(guard.position.y).toBeLessThan(villageConfig.map.gate!.at.y);
    for (const { id, textKey } of guard.chat.prompts) {
      const reply = guard.chat.replies(id);
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][textKey]).toBeTruthy();
        expect(reply.text[language]).not.toMatch(/^reply\./);
      }
    }
  });

  it('has default settings that survive being saved and loaded, with the weather service MET Norway', () => {
    expect(parseSettings(JSON.parse(JSON.stringify(defaultSettings)), defaultSettings)).toEqual(defaultSettings);
    expect(defaultSettings.weather.service).toBe('met-norway');
  });
});

describe('the directors of the village', () => {
  const village = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);
  const nuvola = (state: VillageState) => state.directors.find(({ id }) => id === 'weather')!;

  function playFor(seconds: number, from: VillageState, seen: (state: VillageState) => void, events: VillageEvent[] = []): VillageState {
    let state = step(village, from, events);
    for (let ms = 0; ms < seconds * 1000; ms += 50) {
      state = step(village, state, [{ type: 'tick', dtMs: 50 }]);
      seen(state);
    }
    return state;
  }

  it('has Nuvola leave the weather house, stroll inside the fence and go home again', () => {
    const places: (string | null)[] = [];
    playFor(240, createVillage(village, 'en', 3), (state) => {
      const one = nuvola(state);
      if (places.at(-1) !== one.place) places.push(one.place);
      if (one.place === null) expect(one.y).toBeLessThan(village.map.gate!.at.y);
    });

    expect(places.slice(0, 4)).toEqual(['weather', null, 'weather', null]);
  });

  it('has Nuvola come to the player when Matt is asked to call them, from their room', () => {
    const start = step(village, createVillage(village, 'en', 3), [{ type: 'tapFollower' }]);
    expect(start.chat!.prompts.map(({ text }) => text)).toContain('Call Nuvola');

    let state = step(village, start, [{ type: 'prompt', prompt: 'call:weather' }]);
    const near = (one: VillageState): boolean => nuvola(one).place === null && Math.hypot(nuvola(one).x - one.player.x, nuvola(one).y - one.player.y) <= 46;
    for (let ms = 0; ms < 60_000 && !near(state); ms += 50) {
      state = step(village, state, [{ type: 'tick', dtMs: 50 }]);
    }

    expect(near(state)).toBe(true);
  });

  it('says what the call is in both languages', () => {
    for (const language of ['it', 'en'] as const) {
      for (const key of ['prompt.call', 'prompt.callAll', 'reply.call', 'reply.callAll']) {
        expect(village.strings[language][key]).toBeTruthy();
      }
    }
  });
});

describe('the spa house', () => {
  const spa = villageConfig.buildings.find(({ id }) => id === 'spa')!;
  const eirene = villageConfig.directors.find(({ id }) => id === 'spa')!;

  it('has the sounds and the pictures it names, or the spa would fail as someone breathes', () => {
    const files = Object.keys(import.meta.glob('./assets/*', { query: '?url' })).map((path) => path.replace('./assets/', ''));
    const sounds = [BOWL, ...spaConfig.patterns.flatMap(({ in: breathIn, out }) => [chimeName('in', breathIn), chimeName('out', out)])].map((name) => `${name}.mp3`);
    const room = spa.interior!;
    const pictures = [spa.image, room.image, room.pond!.animation.image, room.mats!.image, room.bowl!.animation.image, eirene.sheet, eirene.seated!.sheet, spa.decor!.koi!.image, spa.decor!.chime!.animation.image, room.mats!.rolled.image];
    for (const name of [...sounds, ...pictures]) expect(files, name).toContain(name);
  });

  it('keeps the walkers out of the table and the bowl, but lets them on the mat', () => {
    const solid = (x: number, y: number) => spa.interior!.walls!.some((wall) => x >= wall.x && x < wall.x + wall.width && y >= wall.y && y < wall.y + wall.height);
    expect(solid(320, 180)).toBe(true);
    expect(solid(320, 250)).toBe(true);
    expect(solid(260, 290)).toBe(false);
  });

  it('has the windows inside the picture, the round one lit round', () => {
    for (const { x, y, width, height } of spa.litWindows!) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(192);
      expect(y + height).toBeLessThanOrEqual(176);
    }
    expect(spa.litWindows!.filter(({ round }) => round)).toHaveLength(1);
  });

  it('has Eirene, who greets, suggests breathing and offers the pomodoro, in both languages', () => {
    expect(eirene.name).toBe('Eirene');
    expect(eirene.chat.prompts.map(({ id }) => id)).toEqual(['spa-hello', 'spa-tense', 'spa-sleep', 'spa-focus', 'spa-work']);
    for (const { id, textKey } of eirene.chat.prompts) {
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][textKey]).toBeTruthy();
        expect(eirene.chat.replies(id).text[language]).toBeTruthy();
      }
    }
  });

  it('has every word of the spa panel in both languages', () => {
    const keys = ['building.spa', 'spa.in', 'spa.hold', 'spa.out', 'spa.pomodoro', 'spa.stop', 'spa.round'];
    for (const id of ['relax', 'sleep', 'focus']) keys.push(`spa.pattern.${id}`);
    for (const phase of ['work', 'break', 'longBreak']) keys.push(`spa.phase.${phase}`);
    for (const language of ['it', 'en'] as const) {
      for (const key of keys) expect(villageConfig.strings[language][key], `${language} ${key}`).toBeTruthy();
    }
  });

  it('has a path from its door that joins the village', () => {
    const { x, y, width, height } = areaRect(villageConfig, spa.area);
    const door = { x: x + spa.interior!.door.x + spa.interior!.door.width / 2, y: y + height + 4 };
    expect(isPaved(villageConfig, tileAt(villageConfig, door))).toBe(true);
    expect(x + width).toBeLessThanOrEqual(villageConfig.map.width - villageConfig.map.tile);
  });

  it('can be entered from its door, with Eirene inside, and left again', () => {
    const { x, y, height } = areaRect(villageConfig, spa.area);
    const { door } = spa.interior!;
    let state = createVillage(villageConfig, 'en', 1);
    state = { ...state, player: { ...state.player, x: x + door.x + door.width / 2, y: y + height + villageConfig.feet / 2 } };
    state = step(villageConfig, state, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 50 }]);

    expect(state.place).toBe('spa');
    expect(state.directors.find(({ id }) => id === 'spa')!.place).toBe('spa');
  });
});

describe('the radio house', () => {
  const radio = villageConfig.buildings.find(({ id }) => id === 'radio')!;
  const room = radio.interior!;

  it('has the pictures it names', () => {
    const files = Object.keys(import.meta.glob('./assets/*', { query: '?url' })).map((path) => path.replace('./assets/', ''));
    const { speaker, playing, sound } = room.radio!;
    const { dial, playing: front } = radio.decor!.radio!;
    const pictures = [radio.image, villageConfig.map.snow!.buildings.radio!, room.image, speaker.still, speaker.playing.image, ...[...playing, ...sound, dial, ...front].map(({ animation }) => animation.image)];
    const outside = radio.decor!.radio!.speaker;
    pictures.push(outside.still, outside.playing.image, outside.snow.still, outside.snow.playing.image, ...outside.sound.map(({ animation }) => animation.image));
    for (const name of pictures) expect(files, name).toContain(name);
  });

  it('has a path from its door that joins the long one', () => {
    const { x, y, height } = areaRect(villageConfig, radio.area);
    const at = tileAt(villageConfig, { x: x + room.door.x + room.door.width / 2, y: y + height + 4 });
    expect(isPaved(villageConfig, at)).toBe(true);
    for (let { column, row } = { column: at.column, row: 41 }; column <= 14; column += 1) expect(isPaved(villageConfig, { column, row })).toBe(true);
  });

  it('can be entered from its door, and the speaker is in the way', () => {
    const { x, y, height } = areaRect(villageConfig, radio.area);
    let state = createVillage(villageConfig, 'en', 1);
    state = { ...state, player: { ...state.player, x: x + room.door.x + room.door.width / 2, y: y + height + villageConfig.feet / 2 } };
    state = step(villageConfig, state, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 50 }]);
    expect(state.place).toBe('radio');

    const { at, playing } = room.radio!.speaker;
    const foot = { x: at.x + playing.frame.width / 2, y: at.y + playing.frame.height - 8 };
    expect(room.walls.some((wall) => foot.x >= wall.x && foot.x < wall.x + wall.width && foot.y >= wall.y && foot.y < wall.y + wall.height)).toBe(true);
  });

  it('has a speaker outside, clear of the house and the paths, that is in the way', () => {
    const { speaker } = radio.decor!.radio!;
    const house = areaRect(villageConfig, radio.area);
    const spot = areaRect(villageConfig, speaker.area);
    expect(spot.x).toBeGreaterThanOrEqual(house.x + house.width);
    expect(isPaved(villageConfig, tileAt(villageConfig, spot))).toBe(false);

    // Walking up into it from the lawn below gets no further than its foot.
    const start = createVillage(villageConfig, 'en', 1);
    const below = { x: spot.x + spot.width / 2, y: spot.y + spot.height + villageConfig.feet };
    let state: VillageState = { ...start, player: { ...start.player, ...below } };
    for (let ms = 0; ms < 1000; ms += 50) state = step(villageConfig, state, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 50 }]);
    expect(state.player.y).toBeCloseTo(spot.y + spot.height + villageConfig.feet / 2);
  });

  it('is heard by the distance from the speaker: from nowhere off it in its own room, and from far off in any other', () => {
    const spot = areaRect(villageConfig, radio.decor!.radio!.speaker.area);
    const foot = { x: spot.x + spot.width / 2, y: spot.y + spot.height };
    expect(speakerDistance(villageConfig, null, foot)).toBe(0);
    expect(speakerDistance(villageConfig, null, { x: foot.x + 30, y: foot.y + 40 })).toBe(50);
    expect(speakerDistance(villageConfig, 'radio', room.entry)).toBe(0);
    expect(speakerDistance(villageConfig, 'spa', room.entry)).toBe(Infinity);
  });

  it('has every word of the radio panel in both languages', () => {
    const keys = ['building.radio', ...['title', 'play', 'pause', 'station', 'volume', 'close', 'searching', 'loading', 'failed'].map((word) => `radio.${word}`)];
    for (const language of ['it', 'en'] as const) {
      for (const key of keys) expect(villageConfig.strings[language][key], `${language} ${key}`).toBeTruthy();
    }
  });
});

import layout from './assets/cinema-house-layout.json';

describe('the radio director', () => {
  const aria = villageConfig.directors.find(({ id }) => id === 'radio')!;

  it('is Aria, who lives in the radio room, clear of its walls', () => {
    expect(aria).toMatchObject({ name: 'Aria', place: 'radio', sheet: 'radio-director-walk.png' });
    const { walls } = villageConfig.buildings.find(({ id }) => id === 'radio')!.interior!;
    const { x, y } = aria.position;
    expect(walls.some((wall) => x >= wall.x && x < wall.x + wall.width && y >= wall.y && y < wall.y + wall.height)).toBe(false);
  });

  it('can be called like the others', () => {
    const start = step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapFollower' }]);
    expect(start.chat!.prompts.map(({ text }) => text)).toContain('Call Aria');
  });

  it('greets, tells what is playing and suggests a station, in both languages', () => {
    expect(aria.chat.prompts.map(({ id }) => id)).toEqual(['radio-hello', 'radio-playing', 'radio-suggest', 'radio-quiz']);
    for (const { id, textKey } of aria.chat.prompts) {
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][textKey]).toBeTruthy();
        expect(aria.chat.replies(id).text[language]).toBeTruthy();
      }
    }
  });

  it('can be renamed, and goes when the house is hidden', () => {
    const house = defaultSettings.houses.find(({ id }) => id === 'radio')!;
    const directors = (changed: typeof house) =>
      villageConfigFrom({ ...defaultSettings, houses: defaultSettings.houses.map((one) => (one.id === 'radio' ? changed : one)) }, () => CALM_CONDITIONS).directors;
    expect(directors({ ...house, director: { ...house.director!, name: 'Eco' } }).find(({ id }) => id === 'radio')!.name).toBe('Eco');
    expect(directors({ ...house, shown: false }).some(({ id }) => id === 'radio')).toBe(false);
  });
});

describe('the cinema house', () => {
  const cinema = villageConfig.buildings.find(({ id }) => id === 'cinema')!;
  const room = cinema.interior!;
  const lumi = villageConfig.directors.find(({ id }) => id === 'cinema')!;
  const solid = ({ x, y }: { x: number; y: number }) => room.walls.some((wall) => x >= wall.x && x < wall.x + wall.width && y >= wall.y && y < wall.y + wall.height);
  const walked = (from: VillageState, x: number, y: number, ms: number): VillageState => {
    let state = from;
    for (let t = 0; t < ms; t += 50) state = step(villageConfig, state, [{ type: 'move', x, y }, { type: 'tick', dtMs: 50 }]);
    return state;
  };

  it('has the pictures it names', () => {
    const files = Object.keys(import.meta.glob('./assets/*', { query: '?url' })).map((path) => path.replace('./assets/', ''));
    const { lights, searchlights } = cinema.decor!;
    const pictures = [cinema.image, villageConfig.map.snow!.buildings.cinema!, room.image, room.screen!.image, lumi.sheet, searchlights!.animation.image];
    pictures.push(...[...lights!, ...room.loops!].map(({ animation }) => animation.image), ...room.furniture!.map(({ image }) => image));
    for (const name of pictures) expect(files, name).toContain(name);
  });

  it('has no radio in it, though the other rooms and the village do', () => {
    expect(radioMakesWay(villageConfig, 'cinema', false)).toBe(true);
    for (const place of [null, 'town-hall', 'weather', 'spa', 'radio']) expect(radioMakesWay(villageConfig, place, false), String(place)).toBe(false);
    // As before, a breathing session quietens it wherever it is.
    expect(radioMakesWay(villageConfig, 'spa', true)).toBe(true);
  });

  it('has a path from its door that joins the long one', () => {
    const { x, y, height } = areaRect(villageConfig, cinema.area);
    const at = tileAt(villageConfig, { x: x + room.door.x + room.door.width / 2, y: y + height + 4 });
    expect(isPaved(villageConfig, at)).toBe(true);
    for (let column = at.column; column >= 15; column -= 1) expect(isPaved(villageConfig, { column, row: 41 })).toBe(true);
  });

  it('can be entered from its door and left again, with Lumi inside', () => {
    const { x, y, height } = areaRect(villageConfig, cinema.area);
    let state = createVillage(villageConfig, 'en', 1);
    state = { ...state, player: { ...state.player, x: x + room.door.x + room.door.width / 2, y: y + height + villageConfig.feet / 2 } };
    state = walked(state, 0, -1, 50);
    expect(state.place).toBe('cinema');
    expect(state.directors.find(({ id }) => id === 'cinema')!.place).toBe('cinema');

    expect(walked(state, 0, 1, 500).place).toBeNull();
  });

  it('has 36 seats in three rows, which can be walked between but not through', () => {
    expect(room.furniture).toHaveLength(36);
    for (const { x, y } of room.furniture!) expect(solid({ x, y: y - 4 })).toBe(true);
    for (const y of [278, 322]) expect(solid({ x: 100, y })).toBe(false);
    expect(solid(room.entry)).toBe(false);
    expect(solid(lumi.position)).toBe(false);
  });

  it.each([
    [100, 278],
    [230, 322],
    [520, 278],
  ])('has Lumi reach a player called from between the seat rows, at %i, %i', (x, y) => {
    const start = createVillage(villageConfig, 'en', 1);
    let state: VillageState = { ...start, place: 'cinema', player: { ...start.player, x, y }, follower: { ...start.follower, ...room.entry }, trail: [{ x, y }] };
    state = step(villageConfig, state, [{ type: 'tapFollower' }, { type: 'prompt', prompt: 'call:cinema' }]);
    const lumiNow = () => state.directors.find(({ id }) => id === 'cinema')!;
    for (let ms = 0; ms < 20_000 && lumiNow().doing !== 'waiting'; ms += 50) state = step(villageConfig, state, [{ type: 'tick', dtMs: 50 }]);

    expect(lumiNow().doing).toBe('waiting');
    expect(Math.hypot(lumiNow().x - x, lumiNow().y - y)).toBeLessThanOrEqual(46);
  });

  it('has two frames for posters in the room and two on the front of the house, left to right', () => {
    expect(room.posterFrames).toEqual(layout.rooms['cinema-house'].posterSlots.map(({ x, y, w, h }) => ({ x, y, width: w, height: h })));
    expect(cinema.posterFrames).toEqual([
      { x: 156, y: 133, width: 16, height: 26 },
      { x: 178, y: 133, width: 16, height: 26 },
    ]);
  });

  it('is dropped in on by the other directors, who sit in one free seat or another', () => {
    const visited = new Set<string>();
    const seats = new Set<string>();
    let state = outOfTheWay(3);
    for (let ms = 0; ms < 2_400_000; ms += 100) {
      state = step(villageConfig, state, [{ type: 'tick', dtMs: 100 }]);
      for (const one of state.directors) {
        if (one.id === 'cinema' || one.place !== 'cinema') continue;
        visited.add(one.id);
        const seat = state.sitting[one.id];
        if (seat) seats.add(`${seat.figure.x},${seat.figure.y}`);
      }
      const taken = Object.values(state.sitting).map(({ figure }) => `${figure.x},${figure.y}`);
      expect(new Set(taken).size).toBe(taken.length);
    }
    expect(visited).toEqual(new Set(['weather', 'spa', 'radio', 'library']));
    // Every seat in the house can be sat in, and more than a few of them are.
    expect(room.visitSeats!.map(({ figure: { x, y } }) => ({ x, y }))).toEqual(room.furniture!.map(({ x, y }) => ({ x, y })));
    expect(seats.size).toBeGreaterThan(5);
    for (const seat of seats) expect(room.furniture!.map(({ x, y }) => `${x},${y}`)).toContain(seat);
  }, 30_000);

  it('is one of the houses the directors wander into, none of them holding more than two visitors', () => {
    const visited = new Map(villageConfig.buildings.map(({ id }) => [id, new Set<string>()]));
    let state = outOfTheWay(3);
    for (let ms = 0; ms < 2_400_000; ms += 100) {
      state = step(villageConfig, state, [{ type: 'tick', dtMs: 100 }]);
      const inside = state.directors.filter((one) => one.doing === 'resting' && one.visit && one.visit.building === one.place);
      for (const { id, place } of inside) visited.get(place!)!.add(id);
      for (const house of visited.keys()) expect(inside.filter(({ place }) => place === house).length).toBeLessThanOrEqual(2);
    }
    const roaming = ['weather', 'spa', 'radio', 'cinema', 'library'];
    // The café's director leaves the counter only when called, so they visit nobody, and everybody may visit their house.
    for (const [house, who] of visited) expect([...who].sort()).toEqual(roaming.filter((id) => id !== house).sort());
  }, 30_000);

  describe('its seats, for the player', () => {
    // The seats of the left side, by their place along the row, in the middle row unless said.
    const seat = (place: number, row = 306) => room.visitSeats!.find(({ figure }) => figure.x === 88 + place * 32 && figure.y === row)!;
    /** The player standing at a seat, with these directors already sitting in others. */
    const at = ({ at: spot }: { at: { x: number; y: number } }, others: Record<string, ReturnType<typeof seat>> = {}): VillageState => {
      const start = createVillage(villageConfig, 'en', 1);
      return {
        ...start,
        place: 'cinema',
        player: { ...start.player, ...spot },
        follower: { ...start.follower, ...room.entry },
        trail: [spot],
        directors: start.directors.map((one) => {
          const taken = others[one.id];
          return taken ? { ...one, place: 'cinema', doing: 'resting', ms: 60_000, ...taken.at, visit: { building: 'cinema', spot: taken } } : one;
        }),
      };
    };
    const stay = (state: VillageState) => step(villageConfig, state, [{ type: 'tick', dtMs: 50 }]);

    it('takes the one the player stops at, with the chief of staff next to them, and both get up on moving', () => {
      const state = stay(at(seat(2)));

      expect(state.sitting.player).toEqual(seat(2));
      expect([seat(1), seat(3)]).toContainEqual(state.sitting.follower);

      const gone = step(villageConfig, state, [{ type: 'move', x: 1, y: 0 }]);
      expect(gone.sitting).toEqual({});
    });

    it('seats the chief of staff in the nearest free one, even behind, and keeps them there', () => {
      const state = stay(at(seat(2), { weather: seat(1), spa: seat(3) }));

      expect([seat(2, 262), seat(2, 350)]).toContainEqual(state.sitting.follower);

      const left = { ...state, directors: state.directors.map((one) => (one.id === 'weather' ? { ...one, visit: null } : one)) };
      expect(stay(left).sitting.follower).toEqual(state.sitting.follower);
    });

    it('does not let the player sit in a taken one, or in the aisle', () => {
      expect(stay(at(seat(2), { weather: seat(2) })).sitting.player).toBeUndefined();
      expect(stay(at({ at: { x: 320, y: 286 } })).sitting).toEqual({});
    });

    it('sends a director who was on the way to the seat to another one', () => {
      const start = at(seat(2));
      const walking: VillageState = {
        ...start,
        directors: start.directors.map((one) =>
          one.id === 'weather' ? { ...one, place: 'cinema', doing: 'strolling', legs: 1, ...room.entry, visit: { building: 'cinema', spot: seat(2) } } : one,
        ),
      };
      let state = walking;
      for (let ms = 0; ms < 15_000 && !state.sitting.weather; ms += 50) state = stay(state);

      expect(state.sitting.weather).toBeDefined();
      expect([state.sitting.player, state.sitting.follower]).not.toContainEqual(state.sitting.weather);
    });
  });

  it('has Lumi, who can be called and greets in both languages', () => {
    expect(lumi).toMatchObject({ name: 'Lumi', place: 'cinema', sheet: 'cinema-director-walk.png' });
    const start = step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapFollower' }]);
    expect(start.chat!.prompts.map(({ text }) => text)).toContain('Call Lumi');
    expect(lumi.chat.prompts.map(({ id }) => id)).toEqual(['cinema-hello', 'cinema-showing', 'cinema-trailer', 'cinema-nearby']);
    for (const language of ['it', 'en'] as const) {
      expect(villageConfig.strings[language][lumi.chat.prompts[0]!.textKey]).toBeTruthy();
      expect(villageConfig.strings[language]['building.cinema']).toBeTruthy();
      expect(lumi.chat.replies('cinema-hello').text[language]).toMatch(/film/i);
    }
  });

  const asking = () => step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapDirector', id: 'cinema' }, { type: 'prompt', prompt: 'cinema-showing' }]);
  const film = (id: number, title: string) => ({ id, title, poster: null, overview: '', released: null, score: null, genres: [`g${id}`], language: null, rating: null, forChildren: false });
  const films = [film(1, 'Uno'), film(2, 'Due')];
  const said = (state: VillageState) => state.chat!.messages.at(-1)!.text;

  it('opens the list of films once Lumi, asked what is showing, has it, and closes it back to the chat', () => {
    let state = asking();
    expect(state.films).toEqual({ with: 'cinema', list: null, chosen: null });
    expect(said(state)).toMatch(/look/i);
    expect(step(villageConfig, state, [{ type: 'prompt', prompt: 'cinema-showing' }]).chat).toEqual(state.chat);

    state = step(villageConfig, state, [{ type: 'films', films }]);
    expect(state.films!.list).toEqual(films);
    expect(said(state)).toMatch(/showing/i);

    state = step(villageConfig, state, [{ type: 'closeFilms' }]);
    expect(state.films).toBeNull();
    expect(state.chatOpen).toBe(true);
  });

  const listed = () => step(villageConfig, asking(), [{ type: 'films', films }]);

  const details = { genres: ['Comedy'], minutes: 112, rating: '14+', video: 'abc' };
  /** The list open while the player is in a place, with the second film chosen and its details in. */
  const chosenIn = (place: string | null, found: typeof details | 'unavailable' | { video: null } = details) => {
    const start = step(villageConfig, { ...createVillage(villageConfig, 'en', 1), place }, [{ type: 'viewport', width: 390, height: 780 }, { type: 'tapDirector', id: 'cinema' }, { type: 'prompt', prompt: 'cinema-showing' }]);
    return step(villageConfig, start, [{ type: 'films', films }, { type: 'chooseFilm', id: 2 }, { type: 'details', id: 2, details: found === 'unavailable' ? found : { ...details, ...found } }]);
  };

  it('opens the details of a film chosen from the list, and goes back to the list', () => {
    let state = step(villageConfig, listed(), [{ type: 'chooseFilm', id: 2 }]);
    expect(state.films!.chosen).toEqual({ id: 2, details: null });
    state = step(villageConfig, state, [{ type: 'details', id: 2, details }]);
    expect(state.films!.chosen).toEqual({ id: 2, details });
    state = step(villageConfig, state, [{ type: 'backToFilms' }]);
    expect(state.films).toEqual({ with: 'cinema', list: films, chosen: null });
  });

  it('pays no heed to details no longer wanted, or to a film not in the list', () => {
    const late = { type: 'details', id: 1, details } as const;
    expect(step(villageConfig, listed(), [{ type: 'chooseFilm', id: 2 }, late]).films!.chosen).toEqual({ id: 2, details: null });
    expect(step(villageConfig, listed(), [late]).films!.chosen).toBeNull();
    expect(step(villageConfig, listed(), [{ type: 'chooseFilm', id: 9 }]).films!.chosen).toBeNull();
  });

  it('projects the trailer on the screen of the theatre, framed whole, with the chat out of the way', () => {
    const state = step(villageConfig, chosenIn('cinema'), [{ type: 'project' }]);
    const { video, x, y, width, height } = state.projection!;

    expect(video).toBe('abc');
    expect(state.chat).toBeNull();
    // As wide as an upright phone, at its top.
    expect({ x, y, width, height }).toEqual({ x: 0, y: expect.closeTo(37.9, 0), width: expect.closeTo(390), height: expect.closeTo(219.4, 0) });
  });

  it('keeps the screen inside a wide view, without enlarging the village', () => {
    const state = step(villageConfig, chosenIn('cinema'), [{ type: 'viewport', width: 1920, height: 1080 }, { type: 'project' }]);
    const { x, y, width, height } = state.projection!;

    expect(state.camera.zoom).toBe(1080 / 384);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(1920);
    expect(y + height).toBeLessThanOrEqual(1080);
  });

  it('goes back to the details, and the usual view, when the projection is stopped', () => {
    const before = chosenIn('cinema');
    const state = step(villageConfig, before, [{ type: 'project' }, { type: 'stopProjection' }]);
    expect(state.projection).toBeNull();
    expect(state.films!.chosen).toEqual(before.films!.chosen);
    expect(state.camera).toEqual(before.camera);
    expect(state.chat).not.toBeNull();
  });

  it.each([
    ['outside the cinema', () => chosenIn(null)],
    ['with no trailer', () => chosenIn('cinema', { video: null })],
    ['with no details', () => chosenIn('cinema', 'unavailable')],
  ])('projects nothing %s', (_, from) => {
    expect(step(villageConfig, from(), [{ type: 'project' }]).projection).toBeNull();
  });

  it('has Lumi, asked for a trailer, recommend the most popular film and project it', () => {
    let state = step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapDirector', id: 'cinema' }, { type: 'prompt', prompt: 'cinema-trailer' }]);
    state = step(villageConfig, state, [{ type: 'films', films }]);
    expect(state.films!.chosen).toEqual({ id: 1, details: null });
    expect(state.chat!.messages.at(-1)!.text).toContain('Uno');
  });

  it.each([
    ['cinema-showing', 'cinema-trailer', { id: 1, details: null }],
    ['cinema-trailer', 'cinema-showing', null],
  ])('goes by the last request made while the films are wanted: %s, then %s', (first, then, chosen) => {
    let state = step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapDirector', id: 'cinema' }, { type: 'prompt', prompt: first }]);
    state = step(villageConfig, state, [{ type: 'prompt', prompt: then }, { type: 'films', films }]);
    expect(state.films!.chosen).toEqual(chosen);
  });

  it('keeps the filters chosen for the list, after it is closed too', () => {
    const state = step(villageConfig, listed(), [{ type: 'filterFilms', filters: { genre: 'g2' } }, { type: 'closeFilms' }]);
    expect(state.filmFilters).toEqual({ genre: 'g2' });
  });

  const recommending = (genre: string) =>
    step(villageConfig, listed(), [{ type: 'filterFilms', filters: { genre } }, { type: 'closeFilms' }, { type: 'prompt', prompt: 'cinema-trailer' }, { type: 'films', films }]);

  it('has Lumi recommend the most popular film that matches the filters', () => {
    const state = recommending('g2');
    expect(state.films!.chosen).toEqual({ id: 2, details: null });
    expect(state.chat!.messages.at(-1)!.text).toContain('Due');
  });

  it('has Lumi say calmly that no film matches the filters', () => {
    const state = recommending('none');
    expect(state.films).toBeNull();
    expect(state.chat!.messages.at(-1)!.text).toMatch(/matches your choices/);
  });

  it('has Lumi say calmly that the films cannot be had', () => {
    const state = step(villageConfig, asking(), [{ type: 'films', films: null }]);
    expect(state.films).toBeNull();
    expect(said(state)).toMatch(/try again later/i);
  });

  const cinemas = [{ name: 'Lumière', website: 'https://lumiere.example/', search: false }];
  const askingCinemas = () => step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapDirector', id: 'cinema' }, { type: 'prompt', prompt: 'cinema-nearby' }]);

  it('opens the list of the city’s cinemas once Lumi, asked which there are, has it, and closes it back to the chat', () => {
    let state = askingCinemas();
    expect(state.cinemas).toEqual({ with: 'cinema', list: null });
    expect(said(state)).toMatch(/look/i);
    expect(step(villageConfig, state, [{ type: 'prompt', prompt: 'cinema-nearby' }]).chat).toEqual(state.chat);

    state = step(villageConfig, state, [{ type: 'cinemas', cinemas }]);
    expect(state.cinemas!.list).toEqual(cinemas);
    expect(said(state)).toMatch(/here are/i);

    state = step(villageConfig, state, [{ type: 'closeCinemas' }]);
    expect(state.cinemas).toBeNull();
    expect(state.chatOpen).toBe(true);
  });

  it('has Lumi say calmly that the cinemas cannot be had', () => {
    const state = step(villageConfig, askingCinemas(), [{ type: 'cinemas', cinemas: null }]);
    expect(state.cinemas).toBeNull();
    expect(said(state)).toMatch(/try again later/i);
  });

  it('has Lumi say that the map has no cinema there, with no list', () => {
    const state = step(villageConfig, askingCinemas(), [{ type: 'cinemas', cinemas: [] }]);
    expect(state.cinemas).toBeNull();
    expect(said(state)).toMatch(/no cinema/i);
  });

  it('opens one list at a time, that of the last thing asked', () => {
    const last = step(villageConfig, askingCinemas(), [{ type: 'prompt', prompt: 'cinema-showing' }, { type: 'cinemas', cinemas }, { type: 'films', films }]);
    expect(last.cinemas).toBeNull();
    expect(last.films!.list).toEqual(films);
    const other = step(villageConfig, asking(), [{ type: 'prompt', prompt: 'cinema-nearby' }, { type: 'films', films }, { type: 'cinemas', cinemas }]);
    expect(other.films).toBeNull();
    expect(other.cinemas!.list).toEqual(cinemas);
  });

  it('opens no cinemas once the player has stopped talking to Lumi', () => {
    for (const leave of [{ type: 'closeChat' }, { type: 'tapFollower' }] as VillageEvent[]) {
      expect(step(villageConfig, askingCinemas(), [leave, { type: 'cinemas', cinemas }]).cinemas).toBeNull();
    }
  });

  it('opens no list once the player has stopped talking to Lumi', () => {
    for (const leave of [{ type: 'closeChat' }, { type: 'tapFollower' }] as VillageEvent[]) {
      const state = step(villageConfig, asking(), [leave, { type: 'films', films }]);
      expect(state.films).toBeNull();
    }
  });

  it('can have its director renamed, and takes them with it when hidden', () => {
    const house = defaultSettings.houses.find(({ id }) => id === 'cinema')!;
    const village = (changed: typeof house) =>
      villageConfigFrom({ ...defaultSettings, houses: defaultSettings.houses.map((one) => (one.id === 'cinema' ? changed : one)) }, () => CALM_CONDITIONS);
    expect(village({ ...house, director: { ...house.director!, name: 'Lux' } }).directors.find(({ id }) => id === 'cinema')!.name).toBe('Lux');
    const hidden = village({ ...house, shown: false });
    expect(hidden.directors.some(({ id }) => id === 'cinema')).toBe(false);
    expect(hidden.buildings.some(({ id }) => id === 'cinema')).toBe(false);
  });
});

describe('the music quiz', () => {
  const question = { text: 'Is this a test?', choices: [{ it: 'Vero', en: 'True' }, { it: 'Falso', en: 'False' }], correct: 0 };

  it('is offered by Aria, who asks a question and takes an answer', () => {
    const village = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);
    const state = step(village, createVillage(village), [
      { type: 'tapDirector', id: 'radio' },
      { type: 'prompt', prompt: 'radio-quiz' },
      { type: 'question', question },
      { type: 'prompt', prompt: 'quiz-1' },
    ]);

    expect(state.chat!.messages.map(({ text }) => text)).toEqual([
      'Quiz musicale!',
      'Un attimo, pesco una domanda in inglese…',
      'Is this a test?',
      'Falso',
      'No, la risposta giusta era “Vero”. Ne vuoi un’altra?',
    ]);
  });
});

describe('the meeting table of the town hall', () => {
  const village = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);
  const hall = village.buildings.find(({ id }) => id === 'town-hall')!.interior!;
  const inHall = (at: { x: number; y: number }, config = village): VillageState => {
    const start = createVillage(config);
    return { ...start, place: 'town-hall', player: { ...start.player, ...at }, follower: { ...start.follower, ...hall.entry }, trail: [at] };
  };
  const ticks = (from: VillageState, seconds: number, events: VillageEvent[] = []): VillageState => {
    let state = step(village, from, events);
    for (let ms = 0; ms < seconds * 1000; ms += 50) state = step(village, state, [{ type: 'tick', dtMs: 50 }]);
    return state;
  };
  const callAll: VillageEvent[] = [{ type: 'tapFollower' }, { type: 'prompt', prompt: 'call-all' }];

  /** The village with this many directors having a chair at the table. */
  const seating = (count: number): VillageConfig => {
    const director = village.directors.find(({ resident }) => !resident)!;
    const residents = village.directors.filter(({ resident }) => resident);
    return { ...village, directors: [...residents, ...Array.from({ length: count }, (_, index) => ({ ...director, id: `director-${index}` }))] };
  };

  /** Walks the player with the joystick to each point in turn, across and then up or down, checking that they get there. */
  const walkThrough = (config: VillageConfig, [start, ...rest]: Point[]) => {
    let state = inHall(start!, config);
    // A tick this long moves the player two pixels, so that each point is met exactly.
    const dtMs = 2000 / config.player.speed;
    for (const to of rest) {
      for (let tick = 0; tick < 400; tick++) {
        const dx = to.x - state.player.x;
        const dy = to.y - state.player.y;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) break;
        const move = Math.abs(dx) >= 1 ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
        state = step(config, state, [{ type: 'move', ...move }, { type: 'tick', dtMs }]);
      }
      expect(state.place).toBe('town-hall');
      expect({ x: Math.round(state.player.x), y: Math.round(state.player.y) }).toEqual(to);
    }
  };

  /** A way round the table, by where the middle of the feet is on each side of it. */
  const lap = (west: number, east: number, north: number, south: number): Point[] => [
    { x: west, y: north },
    { x: east, y: north },
    { x: east, y: south },
    { x: west, y: south },
    { x: west, y: north },
  ];

  // Two ways round, well apart, so that the joystick has room to stray between them.
  it.each([0, 6, 14])('lets the player walk all the way round the table with %i directors', (count) => {
    for (const way of [lap(30, 610, 204, 336), lap(46, 594, 214, 326)]) {
      walkThrough(seating(count), way);
      walkThrough(seating(count), [...way].reverse());
    }
  });

  it('sits the called directors at their seats, facing the table, and keeps them there', () => {
    const state = ticks(inHall(hall.entry), 90, callAll);

    for (const id of ['weather', 'spa']) {
      const one = state.directors.find((director) => director.id === id)!;
      expect(one, id).toMatchObject({ place: 'town-hall', doing: 'seated', ...state.sitting[id]!.at });
    }
    expect([state.sitting.weather!.facing, state.sitting.spa!.facing]).toEqual(['down', 'up']);

    const talked = ticks(state, 1, [{ type: 'tapDirector', id: 'spa' }, { type: 'closeChat' }]);
    expect(talked.directors.find(({ id }) => id === 'spa')).toMatchObject({ doing: 'seated', facing: 'up' });
  });

  it('gets every director to their seat round a player already sitting at the head', () => {
    // The west head, which the way to the far seats would otherwise go straight through.
    const atHead = ticks(inHall({ x: 176, y: 273 }), 0.1, [{ type: 'move', x: 0, y: 0 }]);
    expect(atHead.sitting.player).toBeDefined();

    const state = ticks(atHead, 90, callAll);

    for (const id of ['weather', 'spa', 'radio', 'cinema', 'library']) {
      expect(state.directors.find((director) => director.id === id)!.doing, id).toBe('seated');
    }
  });

  it('lets them go once the player has left the room', () => {
    const seated = ticks(inHall(hall.entry), 90, callAll);
    const left = ticks({ ...seated, place: null, player: { ...seated.player, ...village.player.spawn } }, 1);

    expect(left.sitting).toEqual({});
    expect(left.directors.filter(({ doing }) => doing === 'seated')).toEqual([]);
  });

  it('sits the player who walks into the west head, with the chief of staff at the east one, until they move', () => {
    // Level with the chair and left of it, then walking right until the table stops them.
    const walking = ticks(inHall({ x: 148, y: 273 }), 1, [{ type: 'move', x: 1, y: 0 }]);
    expect(walking.sitting).toEqual({});

    const sat = ticks(walking, 0.1, [{ type: 'move', x: 0, y: 0 }]);
    expect([sat.sitting.player?.facing, sat.sitting.follower?.facing]).toEqual(['right', 'left']);

    expect(ticks(sat, 0.1, [{ type: 'move', x: -1, y: 0 }]).sitting).toEqual({});
  });
});

describe('the sitting and holding art', () => {
  const village = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);
  const files = Object.keys(import.meta.glob('./assets/*', { query: '?url' })).map((path) => path.replace('./assets/', ''));

  it('is there for every character, or the village would fail to load', () => {
    for (const { sheet } of [village.player, village.follower, ...village.directors]) {
      const poses = village.poses![sheet];
      expect(poses, sheet).toBeDefined();
      for (const name of [...Object.values(poses!), SITTING_PHONE]) expect(files, name).toContain(name);
    }
    for (const item of HANDFULS) expect(files).toEqual(expect.arrayContaining([handfulImage(item), handfulImage(item, true)]));
  });
});

describe('the spots where visitors stand', () => {
  const rooms = villageConfig.buildings.filter(({ interior }) => interior?.visitSpots);

  it('are in the weather, spa and radio rooms', () => {
    expect(rooms.map(({ id }) => id)).toEqual(['weather', 'spa', 'radio']);
  });

  it.each(rooms)('are clear of what is solid in the $id room, and can be walked to from its door', ({ id, interior }) => {
    const { walls, size, entry, visitSpots } = interior!;
    const body = { width: 32, height: villageConfig.feet };
    const resident = villageConfig.directors.find((one) => one.id === id)!.position;
    for (const { at } of visitSpots!) {
      for (const wall of walls) {
        const clear = at.x + 16 <= wall.x || wall.x + wall.width <= at.x - 16 || at.y + 8 <= wall.y || wall.y + wall.height <= at.y - 8;
        expect(clear).toBe(true);
      }
      expect(Math.hypot(at.x - resident.x, at.y - resident.y)).toBeGreaterThan(32);
      expect(routeTo(body, entry, at, walls, size, villageConfig.map.tile)).not.toBeNull();
    }
  });
});

describe('the library house', () => {
  const library = villageConfig.buildings.find(({ id }) => id === 'library')!;
  const room = library.interior!;
  const clio = villageConfig.directors.find(({ id }) => id === 'library')!;
  const solid = ({ x, y }: { x: number; y: number }) => room.walls.some((wall) => x >= wall.x && x < wall.x + wall.width && y >= wall.y && y < wall.y + wall.height);
  /** The player in the room, standing here, with Matt by the door. */
  const inside = (at: { x: number; y: number }): VillageState => {
    const start = createVillage(villageConfig, 'en', 1);
    return { ...start, place: 'library', player: { ...start.player, ...at }, follower: { ...start.follower, ...room.entry }, trail: [at] };
  };

  it('has the pictures it names', () => {
    const files = Object.keys(import.meta.glob('./assets/*', { query: '?url' })).map((path) => path.replace('./assets/', ''));
    const poses = villageConfig.poses![clio.sheet]!;
    const pictures = [library.image, villageConfig.map.snow!.buildings.library!, room.image, clio.sheet, poses.holding, poses.sit, poses.sitHolding];
    pictures.push(...[...library.decor!.lights!, ...room.loops!].map(({ animation }) => animation.image), ...room.furniture!.map(({ image }) => image));
    for (const name of pictures) expect(files, name).toContain(name);
  });

  it('stands clear of everything else, with a path from its door that joins the long one', () => {
    const { x, y, height } = areaRect(villageConfig, library.area);
    const at = tileAt(villageConfig, { x: x + room.door.x + room.door.width / 2, y: y + height + 4 });
    expect(isPaved(villageConfig, at)).toBe(true);
    for (let column = at.column; column <= 14; column += 1) expect(isPaved(villageConfig, { column, row: 54 })).toBe(true);
    const { puddles, snow } = villageConfig.map;
    const house = areaRect(villageConfig, library.area);
    for (const spot of [...puddles!.at, ...snow!.piles.at]) {
      expect(spot.x > house.x && spot.x < house.x + house.width && spot.y > house.y && spot.y < house.y + house.height).toBe(false);
    }
  });

  it('can be entered from its door and left again, with Clio inside', () => {
    const { x, y, height } = areaRect(villageConfig, library.area);
    let state = createVillage(villageConfig, 'en', 1);
    state = { ...state, player: { ...state.player, x: x + room.door.x + room.door.width / 2, y: y + height + villageConfig.feet / 2 } };
    state = step(villageConfig, state, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 50 }]);
    expect(state.place).toBe('library');
    expect(state.directors.find(({ id }) => id === 'library')!.place).toBe('library');

    for (let ms = 0; ms < 500; ms += 50) state = step(villageConfig, state, [{ type: 'move', x: 0, y: 1 }, { type: 'tick', dtMs: 50 }]);
    expect(state.place).toBeNull();
    expect(solid(room.entry)).toBe(false);
    expect(solid(clio.position)).toBe(false);
  });

  it.each([0, 1, 2, 3, 4, 5])('has a way from the door to seat %i, where the player sits', (index) => {
    const seat = room.visitSeats![index]!;
    expect(solid(seat.at)).toBe(false);
    expect(routeTo({ width: 32, height: villageConfig.feet }, room.entry, seat.at, room.walls, room.size, villageConfig.map.tile)).not.toBeNull();
    expect(step(villageConfig, inside(seat.at), [{ type: 'tick', dtMs: 50 }]).sitting.player).toEqual(seat);
  });

  it.each([464, 518])('lets the player walk up into the armchair at %i from the front, clear of the plant', (x) => {
    let state = inside({ x, y: 360 });
    for (let ms = 0; ms < 200; ms += 50) state = step(villageConfig, state, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 50 }]);
    state = step(villageConfig, state, [{ type: 'move', x: 0, y: 0 }]);
    expect(state.sitting.player!.figure.x).toBe(x);
    expect(x + 22).toBeLessThan(590);
  });

  it('is seen whole on a wide view, in the middle, and fills an upright one', () => {
    const seen = (width: number, height: number) => step(villageConfig, inside(room.entry), [{ type: 'viewport', width, height }]).camera;
    expect(seen(1920, 870)).toEqual({ x: 320, y: 192, zoom: 870 / 384 });
    expect(seen(390, 780).zoom).toBe(780 / 384);
  });

  it('has Clio, who can be called and greets in both languages', () => {
    expect(clio).toMatchObject({ name: 'Clio', place: 'library', sheet: 'library-director-walk.png' });
    const start = step(villageConfig, createVillage(villageConfig, 'en', 1), [{ type: 'tapFollower' }]);
    expect(start.chat!.prompts.map(({ text }) => text)).toContain('Call Clio');
    expect(clio.chat.prompts.map(({ id }) => id)).toEqual(['library-hello', 'library-search', 'library-read-5', 'library-read-10', 'library-read-30', 'library-summary-5', 'library-summary-10', 'library-summary-30']);
    for (const language of ['it', 'en'] as const) {
      for (const { textKey } of clio.chat.prompts) expect(villageConfig.strings[language][textKey]).toBeTruthy();
      expect(villageConfig.strings[language]['building.library']).toBeTruthy();
      expect(villageConfig.strings[language]['reading.source']).toBeTruthy();
      expect(clio.chat.replies('library-hello').text[language]).toBeTruthy();
    }
  });

  it('lets Clio be asked to search for books, and opens the search from the card catalogue and the browsing list from the bookshelves, in both languages', () => {
    expect(clio.chat.searchPrompt).toBe('library-search');
    const spots = villageConfig.buildings.find(({ id }) => id === 'library')!.interior!.bookSpots!;
    expect(spots.map(({ opens }) => opens)).toEqual(['browse', 'browse', undefined, 'search']);
    for (const language of ['it', 'en'] as const) {
      for (const key of ['search.title', 'search.browse', 'search.byAuthor', 'search.bySubject', 'search.go', 'search.none', 'search.read', 'search.preview', 'search.neither', 'search.readHere', 'search.previewHere', 'search.credit']) {
        expect(villageConfig.strings[language][key], key).toBeTruthy();
      }
    }
  });

  it('lets Clio be asked for a passage, or for summaries, to read for 5, 10 or 30 minutes', () => {
    expect(clio.chat.readPrompts).toEqual({
      'library-read-5': { minutes: 5, kind: 'passage' },
      'library-read-10': { minutes: 10, kind: 'passage' },
      'library-read-30': { minutes: 30, kind: 'passage' },
      'library-summary-5': { minutes: 5, kind: 'summary' },
      'library-summary-10': { minutes: 10, kind: 'summary' },
      'library-summary-30': { minutes: 30, kind: 'summary' },
    });
  });

  it('can be renamed, and goes when the house is hidden', () => {
    const house = defaultSettings.houses.find(({ id }) => id === 'library')!;
    const village = (changed: typeof house) =>
      villageConfigFrom({ ...defaultSettings, houses: defaultSettings.houses.map((one) => (one.id === 'library' ? changed : one)) }, () => CALM_CONDITIONS);
    expect(village({ ...house, director: { ...house.director!, name: 'Saga' } }).directors.find(({ id }) => id === 'library')!.name).toBe('Saga');
    const hidden = village({ ...house, shown: false });
    expect(hidden.directors.some(({ id }) => id === 'library')).toBe(false);
    expect(hidden.buildings.some(({ id }) => id === 'library')).toBe(false);
  });
});

describe('the café house', () => {
  const cafe = villageConfig.buildings.find(({ id }) => id === 'cafe')!;
  const room = cafe.interior!;
  const moka = villageConfig.directors.find(({ id }) => id === 'cafe')!;
  const body = { width: 32, height: villageConfig.feet };
  const solid = ({ x, y }: { x: number; y: number }) =>
    room.walls.some((wall) => x + body.width / 2 > wall.x && x - body.width / 2 < wall.x + wall.width && y + body.height / 2 > wall.y && y - body.height / 2 < wall.y + wall.height);
  const inside = (at: { x: number; y: number }): VillageState => {
    const start = createVillage(villageConfig, 'en', 1);
    return { ...start, place: 'cafe', player: { ...start.player, ...at }, follower: { ...start.follower, ...room.entry }, trail: [at] };
  };

  it('has the pictures it names', () => {
    const files = Object.keys(import.meta.glob('./assets/*', { query: '?url' })).map((path) => path.replace('./assets/', ''));
    const poses = villageConfig.poses![moka.sheet]!;
    const pictures = [cafe.image, villageConfig.map.snow!.buildings.cafe!, room.image, moka.sheet, poses.holding, poses.sit, poses.sitHolding];
    pictures.push(...[...cafe.decor!.lights!, ...room.loops!].map(({ animation }) => animation.image), ...room.furniture!.map(({ image }) => image));
    for (const name of pictures) expect(files, name).toContain(name);
  });

  it('stands clear of everything else, with a path from its door that joins the long one', () => {
    const house = areaRect(villageConfig, cafe.area);
    const at = tileAt(villageConfig, { x: house.x + room.door.x + room.door.width / 2, y: house.y + house.height + 4 });
    expect(isPaved(villageConfig, at)).toBe(true);
    for (let column = 14; column <= at.column; column += 1) expect(isPaved(villageConfig, { column, row: 54 })).toBe(true);
    const { puddles, snow } = villageConfig.map;
    for (const spot of [...puddles!.at, ...snow!.piles.at]) {
      expect(spot.x > house.x && spot.x < house.x + house.width && spot.y > house.y && spot.y < house.y + house.height).toBe(false);
    }
  });

  it('can be entered from its door and left again', () => {
    const { x, y, height } = areaRect(villageConfig, cafe.area);
    let state = createVillage(villageConfig, 'en', 1);
    state = { ...state, player: { ...state.player, x: x + room.door.x + room.door.width / 2, y: y + height + villageConfig.feet / 2 } };
    state = step(villageConfig, state, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 50 }]);
    expect(state.place).toBe('cafe');
    expect(solid(room.entry)).toBe(false);

    for (let ms = 0; ms < 500; ms += 50) state = step(villageConfig, state, [{ type: 'move', x: 0, y: 1 }, { type: 'tick', dtMs: 50 }]);
    expect(state.place).toBeNull();
  });

  it('has a way from the door to every seat, where the player sits', () => {
    expect(room.visitSeats!.length).toBeGreaterThanOrEqual(10);
    for (const seat of room.visitSeats!) {
      const where = `${seat.at.x},${seat.at.y}`;
      expect(solid(seat.at), where).toBe(false);
      expect(routeTo(body, room.entry, seat.at, room.walls, room.size, villageConfig.map.tile), where).not.toBeNull();
      expect(step(villageConfig, inside(seat.at), [{ type: 'tick', dtMs: 50 }]).sitting.player, where).toEqual(seat);
    }
  });

  it('sits the chief of staff in another seat while the player sits', () => {
    const sat = step(villageConfig, inside(room.visitSeats![0]!.at), [{ type: 'tick', dtMs: 50 }]);
    expect(sat.sitting.follower).toBeDefined();
    expect(sat.sitting.follower!.figure).not.toEqual(sat.sitting.player!.figure);
  });

  it('has its director stay behind the counter', () => {
    let state = outOfTheWay(3);
    const start = state.directors.find(({ id }) => id === 'cafe')!;
    for (let ms = 0; ms < 600_000; ms += 100) {
      state = step(villageConfig, state, [{ type: 'tick', dtMs: 100 }]);
      expect(state.directors.find(({ id }) => id === 'cafe')).toMatchObject({ place: 'cafe', x: start.x, y: start.y });
    }
    const counter = room.furniture!.find(({ image }) => image === 'cafe-counter.png')!;
    expect(start.y).toBeLessThan(counter.y);
  }, 30_000);

  it('greets in both languages, and offers the headlines, the newspaper and the menu', () => {
    expect(moka).toMatchObject({ name: 'Moka', place: 'cafe', sheet: 'cafe-director-walk.png' });
    for (const language of ['it', 'en'] as const) {
      expect(villageConfig.strings[language]['building.cafe']).toBeTruthy();
      expect(moka.chat.prompts.map(({ id }) => id)).toEqual(['cafe-hello', 'cafe-headlines', 'cafe-newspaper', 'cafe-order']);
      for (const { textKey } of moka.chat.prompts) expect(villageConfig.strings[language][textKey], textKey).toBeTruthy();
      expect(moka.chat.replies('cafe-hello').text[language]).toBeTruthy();
    }
  });

  const tick = (state: VillageState, ms: number): VillageState => {
    for (let done = 0; done < ms; done += 100) state = step(villageConfig, state, [{ type: 'tick', dtMs: 100 }]);
    return state;
  };
  const ask = (state: VillageState, prompt: string): VillageState => step(villageConfig, state, [{ type: 'tapDirector', id: 'cafe' }, { type: 'prompt', prompt }]);
  const theirs = (state: VillageState) => state.directors.find(({ id }) => id === 'cafe')!;
  const said = (state: VillageState) => state.chat!.messages.at(-1)!.text;
  const news = {
    city: 'Roma',
    headlines: [1, 2, 3, 4].map((n) => ({ title: `Mostra ${n}`, source: `Testata ${n}`, link: `https://example.com/${n}`, published: '2026-12-22T09:00:00.000Z' })),
  };

  it('tells a few of the day’s headlines, with their outlets and the credit', () => {
    let state = ask(inside(room.entry), 'cafe-headlines');
    expect(state.headlinesAskedOf).toBe('cafe');
    expect(said(state)).toBeTruthy();
    state = step(villageConfig, state, [{ type: 'headlines', news }]);
    expect(state.headlinesAskedOf).toBeNull();
    expect(said(state)).toContain('Roma');
    expect(said(state)).toContain('Mostra 1 (Testata 1)');
    expect(said(state)).toContain('Mostra 3 (Testata 3)');
    expect(said(state)).not.toContain('Mostra 4');
    expect(state.chat!.credit).toEqual([{ text: 'Headlines from Google News', url: 'https://news.google.com/' }]);
    // The newspaper is not taken for it.
    expect(state.newspaper).toBeNull();
  });

  it('says so when the headlines cannot be had', () => {
    const state = step(villageConfig, ask(inside(room.entry), 'cafe-headlines'), [{ type: 'headlines', news: null }]);
    expect(said(state)).toBe('The newspaper is not available.');
  });

  it('gives the newspaper, which opens for the player', () => {
    let state = ask(inside(room.entry), 'cafe-newspaper');
    expect(state.chat).toBeNull();
    state = step(villageConfig, tick(state, 2000), [{ type: 'news', news }]);
    expect(state.newspaper).toMatchObject({ stage: 'open', news });
  });

  it('says the newspaper is not available, when asked for one that cannot be had', () => {
    const state = step(villageConfig, tick(ask(inside(room.entry), 'cafe-newspaper'), 2000), [{ type: 'news', news: null }]);
    expect(state.newspaper).toBeNull();
    expect(state.talkingTo).toBe('cafe');
    expect(said(state)).toBe('The newspaper is not available.');
  });

  it('asks the player to the café for the newspaper or an order, when called away from it', () => {
    for (const prompt of ['cafe-newspaper', 'cafe-order']) {
      const state = ask(outOfTheWay(1), prompt);
      expect(state.chat, prompt).not.toBeNull();
      expect(said(state), prompt).toContain('café');
      expect(state.newspaper).toBeNull();
      expect(state.choosingOrder).toBe(false);
    }
  });

  const callMoka = (state: VillageState): VillageState =>
    tick(step(villageConfig, state, [{ type: 'tapFollower' }, { type: 'prompt', prompt: 'call:cafe' }]), villageConfig.wander!.phoneMs);

  it('comes from behind the counter when called, and goes back to it', () => {
    // In the square, well away from the café.
    let state = callMoka(createVillage(villageConfig, 'en', 3));
    for (let ms = 0; ms < 60_000 && theirs(state).doing !== 'waiting'; ms += 100) state = tick(state, 100);
    expect(theirs(state)).toMatchObject({ doing: 'waiting', place: null });

    state = tick({ ...state, player: { ...state.player, x: 80, y: 80 } }, 120_000);
    expect(theirs(state)).toMatchObject({ place: 'cafe', ...moka.position, facing: 'down', doing: 'resting' });
  }, 30_000);

  it('walks round the end of the counter, never through it', () => {
    let state = callMoka(inside(room.entry));
    const counter = room.walls.find(({ y, width }) => y === 166 && width === 360)!;
    let leftmost = moka.position.x;
    for (let ms = 0; ms < 5_000; ms += 100) {
      state = tick(state, 100);
      const { x, y } = theirs(state);
      leftmost = Math.min(leftmost, x);
      // Along the back of the counter, and in front of it: it is only got past by its end.
      if (x > counter.x) expect(y === moka.position.y || y - body.height / 2 >= counter.y + counter.height, `${x},${y}`).toBe(true);
    }
    expect(leftmost).toBeLessThan(counter.x);
    expect(theirs(state).doing).toBe('waiting');
  });

  it('takes a seat at the meeting table when called to the town hall', () => {
    const hall = villageConfig.buildings.find(({ id }) => id === 'town-hall')!.interior!;
    const start = createVillage(villageConfig, 'en', 3);
    let state: VillageState = { ...start, place: 'town-hall', player: { ...start.player, ...hall.entry }, follower: { ...start.follower, ...hall.entry }, trail: [hall.entry] };
    state = tick(callMoka(state), 30_000);
    expect(theirs(state)).toMatchObject({ place: 'town-hall', doing: 'seated' });
    expect(state.sitting.cafe).toBeDefined();
  }, 30_000);

  it('writes every drink on its menu, and names all it serves in both languages', () => {
    expect(room.menu!.names).toHaveLength(DRINKS.length);
    for (const language of ['it', 'en'] as const) for (const order of ORDERS) expect(villageConfig.strings[language][`drink.${order}`], order).toBeTruthy();
  });

  it('has a place on a table for the drink of every seat but the far end of the wall sofa', () => {
    expect(room.visitSeats!.filter(({ cup }) => !cup)).toHaveLength(1);
  });

  it('serves what is asked of Moka', () => {
    let state = inside(room.entry);
    state = step(villageConfig, state, [{ type: 'tapDirector', id: 'cafe' }, { type: 'prompt', prompt: 'cafe-order' }]);
    expect(state).toMatchObject({ chat: null, choosingOrder: true });
    state = step(villageConfig, state, [{ type: 'order', item: 'lemonade' }, { type: 'tick', dtMs: SERVING_MS }]);
    expect(state.served.player).toBe('lemonade');
  });

  it('can be renamed, and goes when the house is hidden', () => {
    const house = defaultSettings.houses.find(({ id }) => id === 'cafe')!;
    const village = (changed: typeof house) =>
      villageConfigFrom({ ...defaultSettings, houses: defaultSettings.houses.map((one) => (one.id === 'cafe' ? changed : one)) }, () => CALM_CONDITIONS);
    expect(village({ ...house, director: { ...house.director!, name: 'Bea' } }).directors.find(({ id }) => id === 'cafe')!.name).toBe('Bea');
    const hidden = village({ ...house, shown: false });
    expect(hidden.buildings.map(({ id }) => id)).not.toContain('cafe');
    expect(hidden.directors.map(({ id }) => id)).not.toContain('cafe');
  });
});
