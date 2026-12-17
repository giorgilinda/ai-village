import { describe, expect, it } from 'vitest';
import { CALM_CONDITIONS } from './core/weather';
import { defaultSettings, villageConfigFrom } from './config';
import { parseSettings } from './core/settings';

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
