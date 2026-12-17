import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from './language';
import { applySettings, parseSettings, settingsStore, type VillageBase, type VillageSettings } from './settings';

const defaults: VillageSettings = {
  language: 'it',
  player: { sheet: 'player.png' },
  follower: { name: 'Matt', sheet: 'matt.png' },
  directors: [{ id: 2, name: 'Sky', sheet: 'sky.png', width: 32, height: 48, position: { x: 100, y: 200 } }],
  houses: [
    {
      id: 'hall',
      area: { column: 1, row: 2, columns: 3, rows: 4 },
      image: 'hall.png',
      nameKey: 'hall.name',
      labelKey: 'soon',
      purpose: 'coming-soon',
    },
  ],
  weather: { city: 'Rome', service: 'met-norway' },
  joystick: 'right',
  coldBelowC: 10,
};

const base: VillageBase = {
  map: { width: 1000, height: 2000, tile: 10, ground: { image: 'g.png', grass: [0], flowers: [], path: [0] }, paths: [] },
  labelRange: 48,
  player: { nameKey: 'player.name', width: 32, height: 48, spawn: { x: 1, y: 2 }, speed: 100 },
  follower: { width: 32, height: 48, spawn: { x: 3, y: 4 }, speed: 120, distance: 64 },
  chat: { prompts: [{ id: 'a', textKey: 'prompt.a' }], replies: () => ({ text: { it: 'x', en: 'x' }, sample: true }) },
  strings: { it: { 'player.name': 'Tu' }, en: { 'player.name': 'You' } },
};

function storageWith(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe('parseSettings', () => {
  it('gives the defaults when nothing is stored or the data is not an object', () => {
    for (const raw of [undefined, null, 'text', 42, [], true]) {
      expect(parseSettings(raw, defaults)).toEqual(defaults);
    }
  });

  it('keeps the stored values that are valid, over the defaults', () => {
    const stored = {
      language: 'en',
      player: { sheet: 'me.png', name: 'Lia' },
      follower: { name: 'Rosa', sheet: 'rosa.png' },
      weather: { city: 'Oslo', service: 'open-meteo' },
      joystick: 'left',
      coldBelowC: 5,
    };

    expect(parseSettings(stored, defaults)).toEqual({ ...defaults, ...stored });
  });

  it('falls back to the default for each setting that is broken, and keeps the others', () => {
    const parsed = parseSettings(
      {
        language: 'fr',
        player: { sheet: 7 },
        follower: { name: '', sheet: 'rosa.png' },
        weather: { city: 'Oslo', service: 'unknown-service' },
        coldBelowC: 'cold',
        joystick: 'middle',
        houses: 'many',
        directors: [{ id: 'x' }],
      },
      defaults,
    );

    expect(parsed).toEqual(defaults);
  });

  it('accepts a list of houses and directors only when every entry is valid', () => {
    const house = { ...defaults.houses[0]!, id: 'radio', purpose: 'radio', directorId: 2 };
    const director = { ...defaults.directors[0]!, id: 3, position: { x: 5, y: 6 } };

    expect(parseSettings({ houses: [house], directors: [director] }, defaults)).toMatchObject({
      houses: [house],
      directors: [director],
    });
    expect(parseSettings({ houses: [house, { ...house, area: { column: -1, row: 0, columns: 1, rows: 1 } }] }, defaults).houses).toEqual(
      defaults.houses,
    );
    expect(parseSettings({ houses: [house, { ...house }] }, defaults).houses).toEqual(defaults.houses);
  });

  it('never carries unknown or secret-looking fields', () => {
    const parsed = parseSettings({ apiKey: 'abc', weather: { city: 'Oslo', service: 'met-norway', key: 'abc' } }, defaults);

    expect(JSON.stringify(parsed)).not.toContain('abc');
  });
});

describe('settingsStore', () => {
  it('loads the defaults when storage is empty, holds broken JSON, is missing or throws', () => {
    expect(settingsStore(() => storageWith(), defaults).load()).toEqual(defaults);
    expect(settingsStore(() => storageWith({ 'ai-village.settings': '{oops' }), defaults).load()).toEqual(defaults);
    expect(settingsStore(() => null, defaults).load()).toEqual(defaults);
    expect(
      settingsStore(() => {
        throw new Error('blocked');
      }, defaults).load(),
    ).toEqual(defaults);
  });

  it('loads what was saved', () => {
    const storage = storageWith();
    const store = settingsStore(() => storage, defaults);
    const changed = { ...defaults, weather: { city: 'Oslo', service: 'open-meteo' as const }, coldBelowC: 3 };

    store.save(changed);

    expect(store.load()).toEqual(changed);
  });

  it('keeps working when saving fails', () => {
    const store = settingsStore(
      () => ({
        getItem: () => null,
        setItem: () => {
          throw new Error('full');
        },
      }),
      defaults,
    );

    expect(() => store.save(defaults)).not.toThrow();
  });
});

describe('applySettings', () => {
  it('builds the village from the settings', () => {
    const config = applySettings(base, defaults);

    expect(config.defaultLanguage).toBe('it');
    expect(config.buildings).toEqual([
      { id: 'hall', area: defaults.houses[0]!.area, image: 'hall.png', nameKey: 'hall.name', labelKey: 'soon' },
    ]);
    expect(config.follower).toEqual({ ...base.follower, name: 'Matt', sheet: 'matt.png' });
    expect(config.player).toEqual({ ...base.player, sheet: 'player.png' });
    expect(config.directors).toEqual([
      { id: '2', name: 'Sky', sheet: 'sky.png', width: 32, height: 48, position: { x: 100, y: 200 }, chat: base.chat },
    ]);
    expect(config.strings).toEqual(base.strings);
  });

  it('follows changed settings', () => {
    const config = applySettings(base, {
      ...defaults,
      language: 'en',
      follower: { name: 'Rosa', sheet: 'rosa.png' },
      houses: [],
      directors: [],
    });

    expect(config.defaultLanguage).toBe('en');
    expect(config.follower.name).toBe('Rosa');
    expect(config.buildings).toEqual([]);
    expect(config.directors).toEqual([]);
  });

  it('names the player in every language when the settings give a name', () => {
    const config = applySettings(base, { ...defaults, player: { sheet: 'player.png', name: 'Lia' } });

    expect(config.strings.it['player.name']).toBe('Lia');
    expect(config.strings.en['player.name']).toBe('Lia');
    expect(base.strings.it['player.name']).toBe('Tu');
  });
});

describe('settingsStore reset', () => {
  it('goes back to the defaults after changes were saved', () => {
    const storage = storageWith();
    const store = settingsStore(() => storage, defaults);
    store.save({ ...defaults, coldBelowC: 1, joystick: 'left' });

    store.reset();

    expect(store.load()).toEqual(defaults);
  });
});
