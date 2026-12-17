import { soundUrl } from './asset-url';

/** The spa's sounds, which are files of the app itself: the bowl that ends a timer, and the chimes of the breath. */
export interface Sounds {
  /** Call from a tap, as a browser only lets sound start from one; Android Chrome included. */
  unlock(): void;
  /** Gets these ready, so that they sound at once when their time comes. */
  prepare(names: readonly string[]): void;
  play(name: string): void;
  /** Silences everything that is sounding or about to, at once. */
  stop(): void;
}

/** The file of the bowl that rings when a timer ends. */
export const BOWL = 'zen-bowl';

/** The chime of a breath in or out that lasts this many seconds. */
export const chimeName = (cue: 'in' | 'out', seconds: number): string => `chime-${cue}-${seconds}s`;

export function createSounds(): Sounds {
  let context: AudioContext | null = null;
  const buffers = new Map<string, Promise<AudioBuffer | null>>();
  const sounding = new Set<AudioBufferSourceNode>();
  /** Counts the stops, so that a sound still loading when one comes is not played after it. */
  let stops = 0;
  const reach = (): AudioContext | null => {
    try {
      context ??= new AudioContext();
      return context;
    } catch {
      // No sound here; the timers still run, and the bowl on the floor still rings.
      return null;
    }
  };
  const load = (name: string): Promise<AudioBuffer | null> => {
    let buffer = buffers.get(name);
    if (!buffer) {
      buffer = fetch(soundUrl(name))
        .then((response) => response.arrayBuffer())
        .then((data) => reach()?.decodeAudioData(data) ?? null)
        // A sound that is missing or cannot be played is left out, not a reason to stop the session.
        .catch(() => null);
      buffers.set(name, buffer);
    }
    return buffer;
  };
  return {
    unlock() {
      void reach()?.resume();
    },
    prepare(names) {
      for (const name of names) void load(name);
    },
    play(name) {
      const audio = reach();
      if (!audio) return;
      void audio.resume();
      const asked = stops;
      void load(name).then((buffer) => {
        if (!buffer || asked !== stops) return;
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        sounding.add(source);
        source.onended = () => sounding.delete(source);
        source.start();
      });
    },
    stop() {
      stops += 1;
      for (const source of sounding) source.stop();
      sounding.clear();
    },
  };
}
