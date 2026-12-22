import { describe, expect, it } from 'vitest';
import { BACKUP_STATIONS, findStations, loudnessAt, radioStep, radioStore, sounding, startRadio, stationsFrom, stationsUrl, type RadioEvent, type RadioState, type Station } from './radio';

const station = (name: string): Station => ({ name, url: `https://radio.example/${name}` });

const raw = (name: string, more: Record<string, unknown> = {}) => ({ name, url_resolved: station(name).url, hls: 0, ...more });

/** A city that is found, then the stations around it. */
const answers = (stations: unknown) => async (url: string) => (url.includes('geocoding') ? { results: [{ latitude: 41.9, longitude: 12.5 }] } : stations);

const after = (from: RadioState, ...events: RadioEvent[]): RadioState => events.reduce(radioStep, from);

describe('the stations around the city', () => {
  it('asks for the most popular https stations within 50 km', () => {
    const url = new URL(stationsUrl('de1', { latitude: 41.9, longitude: 12.5 }));
    expect(url.host).toBe('de1.api.radio-browser.info');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ geo_lat: '41.9', geo_long: '12.5', geo_distance: '50000', order: 'clickcount', reverse: 'true', is_https: 'true', hidebroken: 'true' });
  });

  it('keeps the first 10, without repeats and without anything that is not https', () => {
    const list = [raw(' one '), raw('ONE', { url_resolved: 'https://other.example' }), raw('plain', { url_resolved: 'http://radio.example/plain' }), raw(''), null, ...'abcdefghijkl'.split('').map((name) => raw(name))];
    const names = stationsFrom(list, true).map(({ name }) => name);
    expect(names).toEqual(['one', ...'abcdefghi'.split('')]);
  });

  it('leaves out HLS streams where the browser cannot play them', () => {
    const list = [raw('hls', { hls: 1 }), raw('mp3')];
    expect(stationsFrom(list, true).map(({ name }) => name)).toEqual(['hls', 'mp3']);
    expect(stationsFrom(list, false).map(({ name }) => name)).toEqual(['mp3']);
  });

  it('gives the stations found, with the last one listed too if it is not among them', async () => {
    expect(await findStations(answers([raw('a'), raw('b')]), 'Rome', null, true)).toEqual({ stations: [station('a'), station('b')], offered: [station('a'), station('b')], local: true });
    expect((await findStations(answers([raw('a'), raw('b')]), 'Rome', station('b'), true)).stations).toEqual([station('a'), station('b')]);
    expect(await findStations(answers([raw('a')]), 'Rome', station('old'), true)).toEqual({ stations: [station('old'), station('a')], offered: [station('a')], local: true });
  });

  it('offers the last station and three backups when the lookup fails or finds nothing', async () => {
    expect(BACKUP_STATIONS).toHaveLength(3);
    const offline = async () => Promise.reject(new Error('offline'));
    for (const getJson of [offline, answers([]), answers({ no: 'list' }), async () => ({})]) {
      expect(await findStations(getJson, 'Rome', station('old'), true)).toEqual({ stations: [station('old'), ...BACKUP_STATIONS], offered: BACKUP_STATIONS, local: false });
      expect((await findStations(getJson, 'Rome', null, true)).stations).toEqual(BACKUP_STATIONS);
    }
  });

  it('tries another server when one does not answer', async () => {
    const asked: string[] = [];
    const getJson = async (url: string) => {
      asked.push(url);
      if (url.includes('de1.')) throw new Error('down');
      return answers([raw('a')])(url);
    };
    expect((await findStations(getJson, 'Rome', null, true)).stations).toEqual([station('a')]);
    expect(asked.filter((url) => !url.includes('geocoding'))).toHaveLength(2);
  });
});

describe('the radio', () => {
  const off = startRadio({ station: station('a'), volume: 0.5, source: 'stream', shuffle: false });

  it('is silent until asked to play', () => {
    expect(off.status).toBe('off');
    expect(sounding(off)).toBe(false);
    expect(sounding(after(off, { type: 'tune', station: station('b') }))).toBe(false);
  });

  it('loads, plays and pauses', () => {
    const loading = after(off, { type: 'play' });
    expect([loading.status, sounding(loading)]).toEqual(['loading', true]);
    expect(after(loading, { type: 'started' }).status).toBe('playing');
    const paused = after(loading, { type: 'started' }, { type: 'pause' });
    expect([paused.status, sounding(paused)]).toEqual(['off', false]);
  });

  it('cannot play with no station', () => {
    expect(sounding(after(startRadio({ station: null, volume: 1, source: 'stream', shuffle: false }), { type: 'play' }))).toBe(false);
  });

  it('loads the new station when tuned while playing', () => {
    const tuned = after(off, { type: 'play' }, { type: 'started' }, { type: 'tune', station: station('b') });
    expect([tuned.station, tuned.status, sounding(tuned)]).toEqual([station('b'), 'loading', true]);
  });

  it('is connecting again while a stream has run dry', () => {
    const dry = after(off, { type: 'play' }, { type: 'started' }, { type: 'waiting' });
    expect([dry.status, sounding(dry)]).toEqual(['loading', true]);
    expect(after(off, { type: 'waiting' })).toBe(off);
  });

  it('says a station will not play, until another is tried', () => {
    const failed = after(off, { type: 'play' }, { type: 'failed' });
    expect([failed.status, sounding(failed)]).toEqual(['failed', false]);
    expect(after(failed, { type: 'tune', station: station('b') }).status).toBe('off');
    expect(after(failed, { type: 'play' }).status).toBe('loading');
  });

  it('keeps the volume between silent and full', () => {
    expect(after(off, { type: 'volume', volume: 2 }).volume).toBe(1);
    expect(after(off, { type: 'volume', volume: -1 }).volume).toBe(0);
  });

  it('goes quiet while held, as for a breathing session, and comes back', () => {
    const held = after(off, { type: 'play' }, { type: 'started' }, { type: 'hold', held: true });
    expect(sounding(held)).toBe(false);
    const back = after(held, { type: 'hold', held: false });
    expect([sounding(back), back.status]).toEqual([true, 'loading']);
    expect(sounding(after(off, { type: 'hold', held: true }, { type: 'hold', held: false }))).toBe(false);
  });

  it('has one source at a time, and stops the other when one is chosen', () => {
    const chosen = after(off, { type: 'play' }, { type: 'started' }, { type: 'source', source: 'youtube' });
    expect([chosen.source, chosen.status, sounding(chosen)]).toEqual(['youtube', 'off', false]);
    expect(after(chosen, { type: 'source', source: 'youtube' })).toBe(chosen);
    expect(after(chosen, { type: 'play' }, { type: 'source', source: 'stream' }).on).toBe(false);
  });

  it('plays a playlist with no station', () => {
    const none = startRadio({ station: null, volume: 1, source: 'youtube', shuffle: false });
    expect(sounding(after(none, { type: 'play' }))).toBe(true);
  });

  it('keeps a playlist as it was when a station is preselected meanwhile', () => {
    const playing = after(off, { type: 'source', source: 'youtube' }, { type: 'play' }, { type: 'started' });
    expect(after(playing, { type: 'tune', station: station('b') }).status).toBe('playing');
  });

  it('holds a playlist for a breathing session too', () => {
    const held = after(off, { type: 'source', source: 'youtube' }, { type: 'play' }, { type: 'hold', held: true });
    expect(sounding(held)).toBe(false);
    expect(sounding(after(held, { type: 'hold', held: false }))).toBe(true);
  });

  it('shuffles the playlist or not, without stopping it', () => {
    const playing = after(off, { type: 'source', source: 'youtube' }, { type: 'play' }, { type: 'started' });
    const shuffled = after(playing, { type: 'shuffle', shuffle: true });
    expect([shuffled.shuffle, shuffled.status]).toEqual([true, 'playing']);
    expect(after(shuffled, { type: 'shuffle', shuffle: true })).toBe(shuffled);
  });

  it('changes nothing when told what it already knows, frame after frame', () => {
    expect(radioStep(off, { type: 'hold', held: false })).toBe(off);
  });
});

describe('what the radio remembers', () => {
  const memory = (initial: string | null = null) => {
    let value = initial;
    return { getItem: () => value, setItem: (_: string, next: string) => void (value = next) };
  };

  it('keeps the source, the station and the volume, and nothing about playing', () => {
    const storage = memory();
    radioStore(() => storage).save(after(startRadio({ station: station('a'), volume: 0.3, source: 'youtube', shuffle: true }), { type: 'play' }));
    expect(startRadio(radioStore(() => storage).load())).toEqual(startRadio({ station: station('a'), volume: 0.3, source: 'youtube', shuffle: true }));
  });

  it('starts from no station and a middle volume when nothing good is stored', () => {
    for (const stored of [null, '{', '5', '{"volume":"loud","station":{"name":"x","url":"http://no.example"}}']) {
      expect(radioStore(() => memory(stored)).load()).toEqual({ station: null, volume: 0.7, source: 'stream', shuffle: false });
    }
    expect(radioStore(() => null).load()).toEqual({ station: null, volume: 0.7, source: 'stream', shuffle: false });
  });
});

describe('how loud the radio is at a distance from the speaker', () => {
  it('is full beside it, and fades as the player walks away', () => {
    expect(loudnessAt(0)).toBe(1);
    expect(loudnessAt(64)).toBe(1);
    expect(loudnessAt(300)).toBeLessThan(loudnessAt(150));
    expect(loudnessAt(150)).toBeLessThan(1);
  });

  it('never goes silent, however far', () => {
    for (const distance of [700, 5000, Infinity]) expect(loudnessAt(distance)).toBeCloseTo(0.15);
  });
});
