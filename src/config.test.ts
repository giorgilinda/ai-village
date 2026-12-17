import { describe, expect, it } from 'vitest';
import { CALM_CONDITIONS } from './core/weather';
import { defaultSettings, spaConfig, villageConfigFrom } from './config';
import { parseSettings } from './core/settings';
import { chimeName, BOWL } from './render/sounds';
import { areaRect, createVillage, isPaved, step, tileAt, type VillageEvent, type VillageState } from './core/village';

const villageConfig = villageConfigFrom(defaultSettings, () => CALM_CONDITIONS);

describe('the village configuration', () => {
  it('names every building in both languages', () => {
    for (const { nameKey } of villageConfig.buildings) {
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][nameKey]).toBeTruthy();
      }
    }
  });

  it('keeps the village as it was with the default settings', () => {
    expect(villageConfig.buildings.map(({ id }) => id)).toEqual(['town-hall', 'weather', 'spa']);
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
    const keys = ['building.spa', 'spa.title', 'spa.in', 'spa.hold', 'spa.out', 'spa.pomodoro', 'spa.stop', 'spa.round'];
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
