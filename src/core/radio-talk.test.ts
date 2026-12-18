import { describe, expect, it } from 'vitest';
import { radioStep, startRadio, type RadioState } from './radio';
import { radioReplies, SILENT_RADIO, type RadioNews } from './radio-talk';

const one = { name: 'Radio One', url: 'https://one' };
const two = { name: 'Radio Two', url: 'https://two' };

const stopped: RadioState = startRadio({ source: 'stream', shuffle: false, station: one, volume: 1 });
const playing = radioStep(radioStep(stopped, { type: 'play' }), { type: 'started' });
const news = (over: Partial<RadioNews>): RadioNews => ({ ...SILENT_RADIO, state: stopped, offered: [one, two], local: true, ...over });
const reply = (question: string, over: Partial<RadioNews>) => radioReplies(() => news(over))(question).text;

describe('what the radio director says', () => {
  it('says hello in both languages', () => {
    const { it: italian, en } = reply('radio-hello', {});
    expect(italian).toMatch(/Ciao/);
    expect(en).toMatch(/Hello/);
  });

  it('names the station being heard', () => {
    expect(reply('radio-playing', { state: playing }).en).toBe('Now playing: Radio One.');
    expect(reply('radio-playing', { state: playing }).it).toBe('In onda ora: Radio One.');
  });

  it('says it is still connecting to a station not yet heard', () => {
    expect(reply('radio-playing', { state: radioStep(stopped, { type: 'play' }) }).en).toContain('connecting to Radio One');
  });

  it('says when the YouTube playlist is what plays', () => {
    const state = radioStep(radioStep(stopped, { type: 'source', source: 'youtube' }), { type: 'play' });
    expect(reply('radio-playing', { state: radioStep(state, { type: 'started' }) }).en).toBe('Now playing: your YouTube playlist.');
  });

  it('names the song of the playlist, with the artist where YouTube gives one', () => {
    const state = radioStep(radioStep(radioStep(stopped, { type: 'source', source: 'youtube' }), { type: 'play' }), { type: 'started' });
    const song = (title: string, author: string) => reply('radio-playing', { state, song: { title, author } });
    expect(song('Blue', 'Some Channel').en).toBe('Now playing: “Blue”, from your YouTube playlist.');
    expect(song('Blue', 'Mina - Topic').en).toBe('Now playing: “Blue” by Mina, from your YouTube playlist.');
    expect(song('Blue', 'Mina - Topic').it).toBe('In onda ora: “Blue” di Mina, dalla tua playlist di YouTube.');
  });

  it('does not say the playlist is playing before it is heard', () => {
    const state = radioStep(radioStep(stopped, { type: 'source', source: 'youtube' }), { type: 'play' });
    expect(reply('radio-playing', { state }).en).toContain('connecting');
  });

  it('says nothing is playing when the radio is off, or held quiet', () => {
    expect(reply('radio-playing', {}).en).toContain('Nothing is playing');
    expect(reply('radio-playing', { state: radioStep(playing, { type: 'hold', held: true }) }).en).toContain('quiet for now');
  });

  it('suggests the first station of the city', () => {
    expect(reply('radio-suggest', {}).en).toContain('Radio One');
    expect(reply('radio-suggest', {}).it).toContain('Radio One');
  });

  it('suggests another station than the last one heard, or the one playing', () => {
    expect(reply('radio-suggest', { last: one }).en).toContain('Radio Two');
    expect(reply('radio-suggest', { state: playing }).en).toContain('Radio Two');
  });

  it('does not suggest the station that has just failed', () => {
    const state = radioStep(radioStep(stopped, { type: 'play' }), { type: 'failed' });
    expect(reply('radio-suggest', { state }).en).toContain('Radio Two');
  });

  it('admits when the city stations cannot be had, and still suggests one', () => {
    const { en } = reply('radio-suggest', { local: false });
    expect(en).toContain("can't get the local stations");
    expect(en).toContain('Radio One');
  });

  it('asks for a moment when nothing has been looked up', () => {
    expect(reply('radio-suggest', { offered: [] }).en).toContain('ask me again');
  });
});
