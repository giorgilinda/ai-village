import { describe, expect, it } from 'vitest';
import { defaultSettings, villageConfigFrom } from './config';
import { parseSettings } from './core/settings';

const villageConfig = villageConfigFrom(defaultSettings);

describe('the village configuration', () => {
  it('labels every building in both languages', () => {
    for (const { nameKey, labelKey } of villageConfig.buildings) {
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][nameKey]).toBeTruthy();
        expect(villageConfig.strings[language][labelKey]).toBeTruthy();
      }
    }
  });

  it('keeps the village as it was with the default settings', () => {
    expect(villageConfig.buildings.map(({ id }) => id)).toEqual(['town-hall']);
    expect(villageConfig.follower).toMatchObject({ name: 'Matt', sheet: 'follower-walk.png' });
    expect(villageConfig.player.sheet).toBe('player-walk.png');
    expect(villageConfig.defaultLanguage).toBe('it');
  });

  it('has default settings that survive being saved and loaded, with the weather service MET Norway', () => {
    expect(parseSettings(JSON.parse(JSON.stringify(defaultSettings)), defaultSettings)).toEqual(defaultSettings);
    expect(defaultSettings.weather.service).toBe('met-norway');
  });
});
