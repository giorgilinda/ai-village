// YouTube's official embedded player, on one playlist. Nothing of YouTube's is fetched until it is first asked to play.

import type { Song } from '../core/radio-talk';

export interface PlaylistEvents {
  playing(): void;
  waiting(): void;
  paused(): void;
  failed(): void;
}

export interface PlaylistPlayer {
  play(): void;
  pause(): void;
  /** From 0 to 1. */
  setVolume(share: number): void;
  /** Whether to play in a random order, from the next video on; a player just made starts on a random one. */
  setShuffle(on: boolean): void;
  /** To the song before or after, going round the playlist's ends. */
  skip(by: 1 | -1): void;
  /** The video it is on, or none if YouTube does not say. */
  song(): Song | null;
  /** Takes the player away; playing again starts over. */
  drop(): void;
}

/** The part of the IFrame API that is used. */
interface Player {
  playVideo(): void;
  pauseVideo(): void;
  nextVideo(): void;
  previousVideo(): void;
  setLoop(loop: boolean): void;
  setShuffle(shuffle: boolean): void;
  playVideoAt(index: number): void;
  setVolume(percent: number): void;
  unMute(): void;
  getPlayerState(): number;
  getPlaylist(): string[] | null;
  /** Not in the API's documentation, so it may be missing or say nothing. */
  getVideoData?(): { title?: string; author?: string };
  destroy(): void;
}

type PlayerConstructor = new (element: HTMLElement, options: object) => Player;

declare global {
  interface Window {
    YT?: { Player?: PlayerConstructor };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API = 'https://www.youtube.com/iframe_api';
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;
/** Videos in a row that may refuse to play, as some do outside YouTube, before the playlist is given up on. */
const SKIPS = 5;

let api: Promise<PlayerConstructor> | null = null;
let script: HTMLScriptElement | null = null;

/** Lets the API be asked for afresh, as the network may be back. */
function forgetApi(): void {
  script?.remove();
  script = null;
  api = null;
  // Or the script, run again, would take itself to be loading already.
  delete window.YT;
}

function loadApi(): Promise<PlayerConstructor> {
  api ??= new Promise((resolve, reject) => {
    script = document.createElement('script');
    script.src = API;
    script.addEventListener('error', () => {
      forgetApi();
      reject(new Error('YouTube is out of reach'));
    });
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!.Player!);
    document.head.append(script);
  });
  return api;
}

export function createPlaylistPlayer(box: HTMLElement, playlist: string, events: PlaylistEvents): PlaylistPlayer {
  let player: Player | null = null;
  /** Set once the player takes orders. */
  let ready = false;
  /** Counts the players made and dropped, so that a dropped one is not heard from. */
  let made = 0;
  let creating = false;
  let wanted = false;
  let percent = 100;
  let skips = 0;
  let shuffle = false;
  /** Whether this player has been given the random order, which it takes only once its playlist is in. */
  let shuffled = false;

  const order = (): boolean => {
    if (!ready || !player!.getPlaylist()?.length) return false;
    player!.setShuffle(shuffle);
    shuffled = shuffle;
    return true;
  };

  /** Starts a new player on a random video, rather than on the playlist's first. */
  const startShuffled = (): boolean => {
    if (!shuffle || shuffled || !order()) return false;
    player!.playVideoAt(0);
    return true;
  };

  const create = (): void => {
    creating = true;
    const mine = ++made;
    const current = (): boolean => mine === made;
    void loadApi().then(
      (Player) => {
        if (!current()) return;
        // The API puts its frame in place of this element.
        const slot = box.appendChild(document.createElement('div'));
        player = new Player(slot, {
          width: '100%',
          height: '100%',
          playerVars: { listType: 'playlist', list: playlist, playsinline: 1 },
          events: {
            onReady: () => {
              if (!current()) return;
              ready = true;
              player!.unMute();
              player!.setVolume(percent);
              if (wanted && !startShuffled()) player!.playVideo();
            },
            onStateChange: ({ data }: { data: number }) => {
              if (!current()) return;
              if (data === PLAYING) {
                skips = 0;
                // Round again after the last video.
                player!.setLoop(true);
                startShuffled();
                events.playing();
              } else if (data === PAUSED) events.paused();
              else if (data === BUFFERING) events.waiting();
            },
            onError: () => {
              if (!current()) return;
              if (player!.getPlaylist()?.length && skips < SKIPS) {
                skips += 1;
                player!.nextVideo();
              } else events.failed();
            },
            onAutoplayBlocked: () => {
              if (current()) events.paused();
            },
          },
        });
      },
      () => {
        if (current()) events.failed();
      },
    );
  };

  return {
    play() {
      wanted = true;
      if (!creating) create();
      else if (ready) player!.playVideo();
    },
    pause() {
      wanted = false;
      if (ready && player!.getPlayerState() !== PAUSED) player!.pauseVideo();
    },
    setVolume(share) {
      const next = Math.round(share * 100);
      if (next === percent) return;
      percent = next;
      if (ready) player!.setVolume(percent);
    },
    setShuffle(on) {
      if (on === shuffle) return;
      shuffle = on;
      shuffled = false;
      // Changed while it plays: the current video goes on.
      order();
    },
    skip(by) {
      if (!ready) return;
      if (by === 1) player!.nextVideo();
      else player!.previousVideo();
    },
    song() {
      const data = ready ? player!.getVideoData?.() : undefined;
      return data?.title ? { title: data.title, author: data.author ?? '' } : null;
    },
    drop() {
      made += 1;
      player?.destroy();
      // Given up on before the API arrived, which may mean that it never will.
      if (!window.YT?.Player) forgetApi();
      player = null;
      ready = creating = wanted = shuffled = false;
      skips = 0;
      box.replaceChildren();
    },
  };
}
