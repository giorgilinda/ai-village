import { describe, expect, it } from 'vitest';
import { CALM_CONDITIONS } from './core/weather';
import { defaultSettings, villageConfigFrom } from './config';
import { parseSettings } from './core/settings';
import { createVillage, step, type VillageEvent, type VillageState } from './core/village';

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
    expect(villageConfig.buildings.map(({ id }) => id)).toEqual(['town-hall', 'weather']);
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
