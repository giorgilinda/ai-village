import { describe, expect, it } from 'vitest';
import { villageConfig } from './config';
import { createVillage, step } from './core/village';

describe('the village configuration', () => {
  it('has Iris, who answers in Italian by default and in English after the switch, marked as sample data', () => {
    const tap = { type: 'tapDirector', id: 'iris' } as const;
    const ask = { type: 'prompt', prompt: 'briefing' } as const;

    const italian = step(villageConfig, createVillage(villageConfig), [tap, ask]);
    const english = step(villageConfig, italian, [{ type: 'setLanguage', language: 'en' }]);

    expect(italian.chat?.name).toBe('Iris');
    expect(italian.chat?.messages.map((message) => message.author)).toEqual(['Tu', 'Iris']);
    expect(italian.chat?.messages[1]).toMatchObject({ text: expect.stringContaining('bolletta'), sampleLabel: 'Dati di esempio' });
    expect(english.chat?.messages[1]).toMatchObject({ text: expect.stringContaining('bill'), sampleLabel: 'Sample data' });
  });

  it('puts the mail house label on Iris rather than on "Coming soon"', () => {
    const mailHouse = villageConfig.buildings.find(({ id }) => id === 'mail-house')!;

    expect(villageConfig.strings.it[mailHouse.labelKey]).toBe('Qui lavora Iris');
    expect(villageConfig.strings.en[mailHouse.labelKey]).toBe('Iris works here');
  });
});
