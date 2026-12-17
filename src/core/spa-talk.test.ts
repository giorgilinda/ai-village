import { describe, expect, it } from 'vitest';
import { SPA_QUESTIONS, spaReplies } from './spa-talk';
import type { SpaConfig } from './spa';

const config: SpaConfig = {
  sessionMinutes: 5,
  patterns: [
    { id: 'relax', in: 4, holdIn: 4, out: 4, holdOut: 4 },
    { id: 'sleep', in: 4, holdIn: 7, out: 8, holdOut: 0 },
    { id: 'focus', in: 5, holdIn: 0, out: 5, holdOut: 0 },
  ],
  pomodoro: { workMinutes: 25, breakMinutes: 5, rounds: 4, longBreakMinutes: 15 },
};
const reply = spaReplies(config);

describe('Eirene, the director of the spa', () => {
  it('answers every question in both languages', () => {
    for (const question of SPA_QUESTIONS) {
      for (const language of ['it', 'en'] as const) expect(reply(question).text[language]).toMatch(/\w/);
    }
  });

  it('suggests relaxing breathing for a tense moment', () => {
    expect(reply('spa-tense').text.en).toContain('Relax');
    expect(reply('spa-tense').text.en).toContain('4-4-4-4');
    expect(reply('spa-tense').text.it).toContain('Relax');
  });

  it('suggests the sleep pattern for a night that will not come', () => {
    expect(reply('spa-sleep').text.en).toContain('Sleep');
    expect(reply('spa-sleep').text.en).toContain('4-7-8');
  });

  it('suggests concentration breathing for focus', () => {
    expect(reply('spa-focus').text.en).toContain('Concentration');
    expect(reply('spa-focus').text.en).toContain('5-0-5');
  });

  it('offers the pomodoro for work, with the lengths from the configuration', () => {
    const text = reply('spa-work').text;
    expect(text.en).toContain('25');
    expect(text.en).toContain('15');
    expect(text.it).toContain('25');
    expect(spaReplies({ ...config, pomodoro: { ...config.pomodoro, workMinutes: 50 } })('spa-work').text.en).toContain('50');
  });

  it('knows nothing of other questions', () => {
    expect(reply('nonsense').text.en).toMatch(/breath/i);
  });
});
