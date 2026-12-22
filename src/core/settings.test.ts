import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from './language';
import { applySettings, parseSettings, settingsStore, type VillageBase, type VillageSettings } from './settings';

const defaults: VillageSettings = {
  language: 'it',
  player: { sheet: 'player.png' },
  follower: { name: 'Matt', sheet: 'matt.png' },
  houses: [
    {
      id: 'hall',
      area: { column: 1, row: 2, columns: 3, rows: 4 },
      image: 'hall.png',
      nameKey: 'hall.name',
      shown: true,
      alwaysShown: true,
    },
    {
      id: 'post',
      area: { column: 6, row: 2, columns: 3, rows: 4 },
      image: 'post.png',
      nameKey: 'post.name',
      shown: true,
      director: { name: 'Sky', sheet: 'sky.png', width: 32, height: 48, position: { x: 100, y: 200 } },
    },
  ],
  weather: { city: 'Rome', service: 'met-norway' },
  joystick: 'right',
  showNames: true,
  youtube: '',
};

const base: VillageBase = {
  map: { width: 1000, height: 2000, tile: 10, ground: { image: 'g.png', grass: [0], flowers: [], path: [0] }, paths: [] },
  nameMs: 3000,
  feet: 16,
  player: { nameKey: 'player.name', width: 32, height: 48, spawn: { x: 1, y: 2 }, speed: 100 },
  follower: { width: 32, height: 48, spawn: { x: 3, y: 4 }, speed: 120, distance: 64 },
  chat: { prompts: [{ id: 'a', textKey: 'prompt.a' }], replies: () => ({ text: { it: 'x', en: 'x' } }) },
  residents: [{ id: 'guard', name: 'Bruno', sheet: 'guard.png', width: 32, height: 48, position: { x: 5, y: 6 }, chat: { prompts: [], replies: () => ({ text: { it: 'x', en: 'x' } }) } }],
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
      showNames: false,
      youtube: 'https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG',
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
        joystick: 'middle',
        houses: 'many',
        directors: [{ id: 'x' }],
      },
      defaults,
    );

    expect(parsed).toEqual(defaults);
  });

  it('drops a stored link that is not to a YouTube playlist', () => {
    expect(parseSettings({ youtube: 'https://example.com/?list=PLx0sYbCqOb8' }, defaults).youtube).toBe('');
  });

  it('takes from a stored house only whether it is shown and its director\'s name', () => {
    const parsed = parseSettings(
      {
        houses: [
          { id: 'hall', shown: false, area: { column: 0, row: 0, columns: 1, rows: 1 } },
          { id: 'post', shown: false, director: { name: 'Dj', sheet: 'other.png' } },
          { id: 'unknown-house', shown: true },
        ],
      },
      defaults,
    );

    expect(parsed.houses[0]).toEqual(defaults.houses[0]);
    expect(parsed.houses[1]).toEqual({ ...defaults.houses[1], shown: false, director: { ...defaults.houses[1]!.director, name: 'Dj' } });
    expect(parsed.houses).toHaveLength(2);
  });

  it('keeps the default for a house whose stored entry is broken or missing', () => {
    const parsed = parseSettings({ houses: [{ id: 'post', shown: 'yes', director: { name: '' } }, 7, null] }, defaults);

    expect(parsed.houses).toEqual(defaults.houses);
    expect(parseSettings({ houses: 'many' }, defaults).houses).toEqual(defaults.houses);
  });

  it('still loads settings saved before houses carried their directors', () => {
    const old = {
      follower: { name: 'Rosa', sheet: 'rosa.png' },
      directors: [{ id: 2, name: 'Old', sheet: 'old.png', width: 1, height: 1, position: { x: 0, y: 0 } }],
      houses: [{ id: 'hall', purpose: 'radio', directorId: 2, area: { column: 1, row: 2, columns: 3, rows: 4 } }],
    };

    expect(parseSettings(old, defaults)).toEqual({ ...defaults, follower: { name: 'Rosa', sheet: 'rosa.png' } });
  });

  it('never carries unknown or secret-looking fields', () => {
    const parsed = parseSettings({ apiKey: 'abc', weather: { city: 'Oslo', service: 'met-norway', key: 'abc' } }, defaults);

    expect(JSON.stringify(parsed)).not.toContain('abc');
  });
});

describe('the city in the settings', () => {
  const following: VillageSettings = { ...defaults, weather: { ...defaults.weather, fromLocation: true } };

  it('is not the player’s choice until one has been saved, whatever was on screen then', () => {
    const saved = { weather: { city: 'Milano', service: 'open-meteo', fromLocation: true } };

    expect(parseSettings(saved, following).weather).toEqual({ city: 'Rome', service: 'open-meteo', fromLocation: true });
  });

  it('is kept as the player’s choice when saved as one, or before there was the choice', () => {
    const saved = { weather: { city: 'Rome', service: 'met-norway' } };

    expect(parseSettings(saved, following).weather).toEqual({ city: 'Rome', service: 'met-norway' });
  });
});

describe('a picked place in the settings', () => {
  const lyon = { id: 7, name: 'Lyon', region: 'Auvergne-Rhône-Alpes', country: 'France', countryCode: 'FR', latitude: 45.75, longitude: 4.85 };

  it('is read back whole, and names the city', () => {
    const saved = { weather: { city: 'typed', place: lyon, service: 'met-norway' } };

    expect(parseSettings(saved, defaults).weather).toEqual({ city: 'Lyon', place: lyon, service: 'met-norway' });
  });

  it('is left out when broken, the city’s name being kept', () => {
    const saved = { weather: { city: 'Lyon', place: { ...lyon, latitude: 'north' }, service: 'met-norway' } };

    expect(parseSettings(saved, defaults).weather).toEqual({ city: 'Lyon', service: 'met-norway' });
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
    const changed = { ...defaults, weather: { city: 'Oslo', service: 'open-meteo' as const } };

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
    expect(config.buildings.map(({ id }) => id)).toEqual(['hall', 'post']);
    expect(config.follower).toEqual({ ...base.follower, name: 'Matt', sheet: 'matt.png' });
    expect(config.player).toEqual({ ...base.player, sheet: 'player.png' });
    expect(config.directors).toEqual([
      { id: 'post', name: 'Sky', sheet: 'sky.png', width: 32, height: 48, position: { x: 100, y: 200 }, chat: base.chat },
      ...base.residents.map((resident) => ({ ...resident, resident: true })),
    ]);
    expect(config.strings).toEqual(base.strings);
  });

  it('gives a house its own chat when the base has one, and keeps its director in its room', () => {
    const own = { prompts: [], replies: base.chat.replies };
    const room = { ...defaults.houses[1]!, interior: { image: 'r.png', size: { width: 1, height: 1 }, door: { x: 0, width: 1 }, entry: { x: 0, y: 0 }, exit: { x: 0, y: 0, width: 1, height: 1 }, walls: [] } };
    const config = applySettings({ ...base, chats: { post: own } }, { ...defaults, houses: [defaults.houses[0]!, room] });

    expect(config.directors[0]).toMatchObject({ id: 'post', chat: own, place: 'post' });
  });

  it('keeps the residents, whichever houses are shown', () => {
    const config = applySettings(base, { ...defaults, houses: [] });

    expect(config.directors.map(({ id }) => id)).toEqual(['guard']);
    expect(applySettings(base, defaults).directors.map(({ id }) => id)).toEqual(['post', 'guard']);
  });

  it('leaves a hidden house out, with its director', () => {
    const config = applySettings(base, { ...defaults, houses: defaults.houses.map((house) => ({ ...house, shown: house.alwaysShown === true })) });

    expect(config.buildings.map(({ id }) => id)).toEqual(['hall']);
    expect(config.directors.map(({ id }) => id)).toEqual(['guard']);
  });

  it('follows changed settings', () => {
    const config = applySettings(base, {
      ...defaults,
      language: 'en',
      follower: { name: 'Rosa', sheet: 'rosa.png' },
      houses: [],
    });

    expect(config.defaultLanguage).toBe('en');
    expect(config.follower.name).toBe('Rosa');
    expect(config.buildings).toEqual([]);
    expect(config.directors.map(({ id }) => id)).toEqual(['guard']);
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
    store.save({ ...defaults, joystick: 'left', showNames: false });

    store.reset();

    expect(store.load()).toEqual(defaults);
  });
});
