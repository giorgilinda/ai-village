// The radio: which stations there are around the city, its source, and whether it should be sounding. The sound
// itself is the renderer's.

import type { KeyValueStorage } from './language';
import { coordinatesFrom, geocodingUrl, type GetJson } from './weather';

export interface Station {
  name: string;
  /** Of the stream itself, always https. */
  url: string;
}

/** Offered when the lookup fails or finds nothing: Swiss public radio, streamed with no key. Checked 2026-12-18. */
export const BACKUP_STATIONS: readonly Station[] = [
  { name: 'Radio Swiss Pop', url: 'https://stream.srg-ssr.ch/m/rsp/mp3_128' },
  { name: 'Radio Swiss Jazz', url: 'https://stream.srg-ssr.ch/m/rsj/mp3_128' },
  { name: 'Radio Swiss Classic', url: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128' },
];

/** radio-browser.info's servers, each with the same stations; the next is tried when one does not answer. */
const SERVERS = ['de1', 'all', 'fi1'];

const DISTANCE_M = 50_000;
const OFFERED = 10;
const DEFAULT_VOLUME = 0.7;
const KEY = 'ai-village.radio';

/** Full this near the speaker, in map pixels, and down to the quietest from this far. */
const FULL_WITHIN = 64;
const QUIETEST_FROM = 640;
/** The share of the chosen volume that is left however far the player goes. */
const QUIETEST = 0.15;

/** The share of the chosen volume that is heard this far from the speaker; never none. */
export function loudnessAt(distance: number): number {
  const gone = Math.min(1, Math.max(0, (distance - FULL_WITHIN) / (QUIETEST_FROM - FULL_WITHIN)));
  return 1 - gone * (1 - QUIETEST);
}

export function stationsUrl(server: string, { latitude, longitude }: { latitude: number; longitude: number }): string {
  // More than are offered are asked for, to make up for repeats and streams that are left out.
  const query = `geo_lat=${latitude}&geo_long=${longitude}&geo_distance=${DISTANCE_M}&order=clickcount&reverse=true&hidebroken=true&is_https=true&limit=${OFFERED * 4}`;
  return `https://${server}.api.radio-browser.info/json/stations/search?${query}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function stationFrom(name: unknown, url: unknown): Station | null {
  return typeof name === 'string' && name.trim() !== '' && typeof url === 'string' && url.startsWith('https://') ? { name: name.trim(), url } : null;
}

/** The first ten worth offering from the service's answer; `hls` says whether such streams can be played here. */
export function stationsFrom(answer: unknown, hls: boolean): Station[] {
  if (!Array.isArray(answer)) return [];
  const found: Station[] = [];
  for (const entry of answer) {
    if (!isRecord(entry) || (!hls && entry.hls === 1)) continue;
    const station = stationFrom(entry.name, entry.url_resolved);
    // The same station is often listed more than once.
    if (!station || found.some(({ name, url }) => url === station.url || name.toLowerCase() === station.name.toLowerCase())) continue;
    found.push(station);
    if (found.length === OFFERED) break;
  }
  return found;
}

async function lookUp(getJson: GetJson, city: string, hls: boolean): Promise<Station[]> {
  try {
    const coordinates = coordinatesFrom(await getJson(geocodingUrl(city)));
    if (!coordinates) return [];
    for (const server of SERVERS) {
      try {
        return stationsFrom(await getJson(stationsUrl(server, coordinates)), hls);
      } catch {
        // The next server may answer.
      }
    }
  } catch {
    // No city, no stations.
  }
  return [];
}

export interface Offer {
  stations: Station[];
  /** The same without the last one listened to, when it was added: the city's, or the backups. */
  offered: Station[];
  /** Whether these are the city's own, and not the backups, so that there is no need to ask again. */
  local: boolean;
}

/** The stations to choose from. The last one listened to is always among them; this never rejects. */
export async function findStations(getJson: GetJson, city: string, last: Station | null, hls: boolean): Promise<Offer> {
  const found = await lookUp(getJson, city, hls);
  const offered = found.length > 0 ? found : [...BACKUP_STATIONS];
  return { stations: last && !offered.some(({ url }) => url === last.url) ? [last, ...offered] : offered, offered, local: found.length > 0 };
}

/** Where the music comes from: one at a time. */
export type Source = 'stream' | 'youtube';

export interface Remembered {
  source: Source;
  /** Whether the playlist plays in a random order. */
  shuffle: boolean;
  station: Station | null;
  /** From 0 to 1. */
  volume: number;
}

export interface RadioState extends Remembered {
  /** Whether the player has it playing. */
  on: boolean;
  /** Something else wants quiet for now; it plays again afterwards. */
  held: boolean;
  status: 'off' | 'loading' | 'playing' | 'failed';
}

export type RadioEvent =
  | { type: 'play' }
  | { type: 'pause' }
  /** Choosing the other source stops the one in use. */
  | { type: 'source'; source: Source }
  | { type: 'shuffle'; shuffle: boolean }
  | { type: 'tune'; station: Station }
  | { type: 'volume'; volume: number }
  /** The stream is being heard. */
  | { type: 'started' }
  /** The stream has run dry, and may come back. */
  | { type: 'waiting' }
  /** The stream would not play, or gave up. */
  | { type: 'failed' }
  | { type: 'hold'; held: boolean };

/** Never playing: nothing starts by itself. */
export const startRadio = ({ source, shuffle, station, volume }: Remembered): RadioState => ({ source, shuffle, station, volume, on: false, held: false, status: 'off' });

/** Whether there is something to play: a playlist always is, a stream needs its station. */
export const playable = ({ source, station }: RadioState): boolean => source === 'youtube' || station !== null;

/** Whether the music should be running now. */
export const sounding = (state: RadioState): boolean => state.on && !state.held && playable(state);

export function radioStep(state: RadioState, event: RadioEvent): RadioState {
  switch (event.type) {
    case 'play':
      return playable(state) ? { ...state, on: true, status: 'loading' } : state;
    case 'pause':
      return { ...state, on: false, status: 'off' };
    case 'source':
      return event.source === state.source ? state : { ...state, source: event.source, on: false, status: 'off' };
    case 'shuffle':
      return event.shuffle === state.shuffle ? state : { ...state, shuffle: event.shuffle };
    case 'tune':
      // While the playlist is the source, a station is only made ready.
      if (state.source !== 'stream') return { ...state, station: event.station };
      return { ...state, station: event.station, status: state.on ? 'loading' : 'off' };
    case 'volume':
      return { ...state, volume: Math.min(1, Math.max(0, event.volume)) };
    case 'started':
      return state.on ? { ...state, status: 'playing' } : state;
    case 'waiting':
      return state.status === 'playing' ? { ...state, status: 'loading' } : state;
    case 'failed':
      return { ...state, on: false, status: 'failed' };
    case 'hold':
      if (event.held === state.held) return state;
      return { ...state, held: event.held, status: state.on ? 'loading' : state.status };
  }
}

/** Storage may be missing, or throw; the radio then forgets. */
export function radioStore(storage: () => KeyValueStorage | null): { load(): Remembered; save(state: Remembered): void } {
  return {
    load() {
      let saved: unknown;
      try {
        saved = JSON.parse(storage()?.getItem(KEY) ?? 'null');
      } catch {
        saved = null;
      }
      const { source, shuffle, station, volume } = isRecord(saved) ? saved : {};
      return {
        source: source === 'youtube' ? 'youtube' : 'stream',
        shuffle: shuffle === true,
        station: isRecord(station) ? stationFrom(station.name, station.url) : null,
        volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULT_VOLUME,
      };
    },
    save({ source, shuffle, station, volume }) {
      try {
        storage()?.setItem(KEY, JSON.stringify({ source, shuffle, station, volume }));
      } catch {
        // Not remembered; the radio plays on.
      }
    },
  };
}
