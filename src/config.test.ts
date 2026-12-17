import { describe, expect, it } from 'vitest';
import { villageConfig } from './config';

describe('the village configuration', () => {
  it('labels every building in both languages', () => {
    for (const { nameKey, labelKey } of villageConfig.buildings) {
      for (const language of ['it', 'en'] as const) {
        expect(villageConfig.strings[language][nameKey]).toBeTruthy();
        expect(villageConfig.strings[language][labelKey]).toBeTruthy();
      }
    }
  });
});
