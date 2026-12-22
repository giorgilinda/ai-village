import type { City } from '../core/weather';
import { findStations, loudnessAt, playable, radioStep, radioStore, sounding, startRadio, type RadioEvent, type Source, type Station } from '../core/radio';
import type { RadioNews } from '../core/radio-talk';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';
import { createPlaylistPlayer } from './youtube-player';

export interface RadioPanelOptions {
  panel: HTMLElement;
  /** The play button and the volume that are at hand while the panel is shut. */
  bar: HTMLElement;
  /** Where YouTube's player is put, out of sight. */
  video: HTMLElement;
  /** The YouTube playlist to offer as a second source; with none it is not offered. */
  playlist: string | null;
  /** Whose stations are offered. */
  city: Promise<City>;
  text: (key: string) => string;
}

export interface RadioPanel {
  /** A speaker has been tapped. */
  open(): void;
  /** Gets the city's stations, if they are not at hand yet, without opening the controls. */
  lookUpStations(): void;
  /** What the radio is doing and what it has to offer; asking changes nothing. */
  news(): RadioNews;
  /**
   * Called on every frame with the room the player is in and how far they are from the speaker; `quiet` holds the music
   * back. The stream plays on wherever the player goes, fainter with distance; the panel shuts as they go in or out of a
   * room. Answers whether the radio is being heard.
   */
  show(place: string | null, quiet: boolean, distance: number): boolean;
}

/** What has been tuned to while the playlist plays; a station is tuned by its address. */
const PLAYLIST = 'youtube';

/** A stream that has said nothing for this long is given up on. */
const PATIENCE_MS = 20_000;
/** As is a server of the station list. */
const LOOKUP_MS = 8000;

const getJson = (url: string): Promise<unknown> =>
  fetch(url, { signal: AbortSignal.timeout(LOOKUP_MS) }).then((response) => {
    if (!response.ok) throw new Error(`${response.status}`);
    return response.json();
  });

/** The radio itself, an audio element of the page's and YouTube's player, and the HTML controls for it. */
export function createRadioPanel({ panel, bar, video, playlist, city, text }: RadioPanelOptions): RadioPanel {
  const audio = new Audio();
  const memory = radioStore(() => window.localStorage);
  /** What is kept for the next visit: the last station heard, not one only preselected. */
  let remembered = memory.load();
  // A playlist that has been taken out of the settings is no longer a source.
  if (!playlist) remembered = { ...remembered, source: 'stream' };
  let state = startRadio(remembered);
  /** The stream the audio element has been given, or the playlist, if any. */
  let tuned: string | null = null;
  let patience = 0;
  let stations: Station[] = [];
  let offered: Station[] = [];
  /** Whether the city's own stations have been found; until then each opening asks again. */
  let found = false;
  let searching = false;
  let opened = false;
  /** Whether the controls have ever been opened, and whether a lookup has stations they have not yet seen. */
  let everOpened = false;
  let fresh = false;
  /** Where the player was in the last frame. */
  let where: string | null = null;
  /** The share of the chosen volume heard from where the player is. */
  let loudness = 1;

  const top = make('header', panel);
  const title = make('strong', top);
  title.id = 'radio-title';
  const close = make('button', top);
  close.type = 'button';
  const sourceLabel = make('label', panel);
  const sourceCaption = make('span', sourceLabel);
  const sources = make('select', sourceLabel);
  for (const source of ['stream', 'youtube'] as const) make('option', sources).value = source;
  sourceLabel.hidden = !playlist;
  /** The playlist's own buttons: the song before, the random order and the song after. */
  const songs = make('div', panel);
  const songButton = (): HTMLButtonElement => {
    const button = make('button', songs);
    button.type = 'button';
    return button;
  };
  const previous = songButton();
  const shuffle = songButton();
  const next = songButton();
  previous.textContent = '⏮';
  next.textContent = '⏭';
  const chooser = make('label', panel);
  const stationCaption = make('span', chooser);
  const list = make('select', chooser);
  const toggle = make('button', panel);
  toggle.type = 'button';
  const slider = (parent: HTMLElement): HTMLInputElement => {
    const input = make('input', parent);
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.05';
    input.value = String(state.volume);
    input.addEventListener('input', () => dispatch({ type: 'volume', volume: Number(input.value) }));
    return input;
  };
  const volumeLabel = make('label', panel);
  const volumeCaption = make('span', volumeLabel);
  const volume = slider(volumeLabel);
  const status = make('p', panel);
  status.setAttribute('role', 'status');

  const barButton = (): HTMLButtonElement => {
    const button = make('button', bar);
    button.type = 'button';
    return button;
  };
  const barPrevious = barButton();
  const barToggle = barButton();
  const barNext = barButton();
  barPrevious.textContent = '⏮';
  barNext.textContent = '⏭';
  const barVolume = slider(bar);

  /** The panel while it is open, and otherwise the bar, once there is a station to play and no quiet is wanted. */
  const showControls = (): void => {
    panel.hidden = !opened;
    bar.hidden = opened || !playable(state) || state.held;
  };

  const wait = (): void => {
    window.clearTimeout(patience);
    patience = window.setTimeout(() => dispatch({ type: 'failed' }), PATIENCE_MS);
  };

  const setVolume = (): void => {
    audio.volume = state.volume * loudness;
    player?.setVolume(state.volume * loudness);
  };

  /** Brings the audio element and YouTube's player into line with what the radio should be doing. */
  const sync = (): void => {
    setVolume();
    const wanted = !sounding(state) ? null : state.source === 'youtube' ? PLAYLIST : state.station!.url;
    // A failed stream has been let go, so asking again tries it afresh.
    if (wanted === tuned) return;
    const before = tuned;
    tuned = wanted;
    window.clearTimeout(patience);
    // The playlist is paused, to go on from where it was. A live stream is let go rather than paused, so that it comes
    // back at the present and uses no data meanwhile.
    if (before === PLAYLIST) player?.pause();
    else if (before !== null) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    if (wanted === null) return;
    wait();
    if (wanted === PLAYLIST) {
      player?.play();
      return;
    }
    audio.src = wanted;
    audio.play().catch((error: unknown) => {
      // Cut short by another station or a pause, which is no failure of this one.
      if (tuned === wanted && !(error instanceof DOMException && error.name === 'AbortError')) dispatch({ type: 'failed' });
    });
  };

  const draw = (): void => {
    setText(title, text('radio.title'));
    setText(close, text('radio.close'));
    setText(sourceCaption, text('radio.source'));
    for (const option of sources.options) setText(option, text(`radio.source.${option.value}`));
    sources.value = state.source;
    chooser.hidden = state.source !== 'stream';
    songs.hidden = state.source !== 'youtube';
    for (const [button, key] of [[previous, 'radio.previous'], [barPrevious, 'radio.previous'], [next, 'radio.next'], [barNext, 'radio.next']] as const) {
      button.setAttribute('aria-label', text(key));
      // There is no song to move from until it has been asked to play.
      button.disabled = !state.on;
    }
    barPrevious.hidden = barNext.hidden = state.source !== 'youtube';
    bar.classList.toggle('songs', state.source === 'youtube');
    setText(shuffle, `🔀 ${text('radio.shuffle')}`);
    shuffle.setAttribute('aria-pressed', String(state.shuffle));
    setText(stationCaption, text('radio.station'));
    setText(volumeCaption, text('radio.volume'));
    setText(toggle, text(state.on ? 'radio.pause' : 'radio.play'));
    toggle.disabled = !playable(state);
    setText(barToggle, state.on ? '⏸' : '▶');
    barToggle.setAttribute('aria-label', text(state.on ? 'radio.pause' : 'radio.play'));
    barVolume.setAttribute('aria-label', text('radio.volume'));
    volume.value = barVolume.value = String(state.volume);
    list.disabled = stations.length === 0;
    if (state.station) list.value = state.station.url;
    const failed = state.source === 'youtube' ? 'radio.failedPlaylist' : 'radio.failed';
    const note = searching && state.source === 'stream' ? 'radio.searching' : state.status === 'loading' ? 'radio.loading' : state.status === 'failed' ? failed : null;
    setText(status, note ? text(note) : '');
  };

  const dispatch = (event: RadioEvent): void => {
    const next = radioStep(state, event);
    if (next === state) return;
    state = next;
    if (event.type === 'started' || event.type === 'volume' || event.type === 'source' || event.type === 'shuffle') {
      const heard = event.type === 'started' && state.source === 'stream';
      remembered = { source: state.source, shuffle: state.shuffle, station: heard ? state.station : remembered.station, volume: state.volume };
      memory.save(remembered);
    }
    // A playlist that would not play is let go, so that asking again tries it afresh.
    if (state.status === 'failed' && state.source === 'youtube') player?.drop();
    player?.setShuffle(state.shuffle);
    sync();
    draw();
    showControls();
  };

  const fill = (): void => {
    list.replaceChildren(
      ...stations.map(({ name, url }) => {
        const option = document.createElement('option');
        option.value = url;
        option.textContent = name;
        return option;
      }),
    );
  };

  /** Makes a station ready to play, once the controls are there to show it. */
  const preselect = (): void => {
    if (!fresh || !everOpened) return;
    fresh = false;
    if (!state.station || (!state.on && !remembered.station)) dispatch({ type: 'tune', station: stations[0]! });
  };

  /** Looked up when the radio is opened, or its director is tapped. */
  const search = (): void => {
    if (found || searching) return;
    searching = true;
    // Some browsers play HLS by themselves, and some do not.
    const hls = audio.canPlayType('application/vnd.apple.mpegurl') !== '';
    void city.then((name) => findStations(getJson, name, state.on ? state.station : remembered.station, hls)).then((offer) => {
      stations = offer.stations;
      offered = offer.offered;
      found = offer.local;
      searching = false;
      fill();
      fresh = true;
      preselect();
      draw();
    });
  };

  /** Whether it is a station the audio element has been given. */
  const streaming = (): boolean => tuned !== null && tuned !== PLAYLIST;

  const player = playlist
    ? createPlaylistPlayer(video, playlist, {
        playing() {
          // Not wanted now, so not to be heard.
          if (state.source !== 'youtube' || state.held) return player?.pause();
          window.clearTimeout(patience);
          // Also when started from outside the page, as by a headset's button.
          dispatch({ type: 'play' });
          dispatch({ type: 'started' });
        },
        waiting() {
          if (tuned !== PLAYLIST || state.status !== 'playing') return;
          wait();
          dispatch({ type: 'waiting' });
        },
        // From outside the page, or by the browser, which may not let it start.
        paused() {
          if (tuned !== PLAYLIST) return;
          dispatch({ type: 'pause' });
        },
        failed() {
          if (state.source === 'youtube') dispatch({ type: 'failed' });
        },
      })
    : null;

  audio.addEventListener('playing', () => {
    if (!streaming()) return;
    window.clearTimeout(patience);
    dispatch({ type: 'started' });
  });
  audio.addEventListener('waiting', () => {
    if (state.status !== 'playing') return;
    wait();
    dispatch({ type: 'waiting' });
  });
  for (const gone of ['error', 'ended']) {
    audio.addEventListener(gone, () => {
      if (streaming()) dispatch({ type: 'failed' });
    });
  }
  // Paused from outside the page, as by a call or the lock screen.
  audio.addEventListener('pause', () => {
    if (streaming() && audio.paused && !audio.ended && !audio.error) dispatch({ type: 'pause' });
  });

  for (const button of [toggle, barToggle]) onPress(button, () => dispatch({ type: state.on ? 'pause' : 'play' }));
  onPress(close, () => {
    opened = false;
    showControls();
  });
  player?.setShuffle(state.shuffle);
  onPress(shuffle, () => dispatch({ type: 'shuffle', shuffle: !state.shuffle }));
  for (const button of [previous, barPrevious]) onPress(button, () => player?.skip(-1));
  for (const button of [next, barNext]) onPress(button, () => player?.skip(1));
  sources.addEventListener('change', () => {
    dispatch({ type: 'source', source: sources.value as Source });
    // Choosing a source is asking to hear it.
    dispatch({ type: 'play' });
  });
  list.addEventListener('change', () => {
    const station = stations.find(({ url }) => url === list.value);
    if (!station) return;
    dispatch({ type: 'tune', station });
    // Choosing a station is asking to hear it.
    if (!state.on) dispatch({ type: 'play' });
  });

  // A remembered station or playlist can be played at once, from the bar.
  draw();
  showControls();

  return {
    open() {
      opened = everOpened = true;
      preselect();
      search();
      draw();
      showControls();
    },
    lookUpStations: search,
    news: () => ({ state, song: player?.song() ?? null, last: remembered.station, offered, local: found }),
    show(place, quiet, distance) {
      if (place !== where) {
        where = place;
        opened = false;
        showControls();
      }
      const heard = loudnessAt(distance);
      if (heard !== loudness) {
        loudness = heard;
        setVolume();
      }
      dispatch({ type: 'hold', held: quiet });
      return state.status === 'playing' && !state.held;
    },
  };
}
