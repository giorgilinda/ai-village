import { findStations, radioStep, radioStore, sounding, startRadio, type RadioEvent, type Station } from '../core/radio';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface RadioPanelOptions {
  panel: HTMLElement;
  /** The building whose room the panel belongs to. */
  building: string;
  /** Whose stations are offered. */
  city: string;
  text: (key: string) => string;
}

export interface RadioPanel {
  /** The radio has been tapped. */
  open(): void;
  /**
   * Called on every frame with the room the player is in; `quiet` holds the music back. The stream plays on wherever
   * the player goes, the panel only shows in the radio's room. Answers whether the radio is being heard.
   */
  show(place: string | null, quiet: boolean): boolean;
}

/** A stream that has said nothing for this long is given up on. */
const PATIENCE_MS = 20_000;
/** As is a server of the station list. */
const LOOKUP_MS = 8000;

const getJson = (url: string): Promise<unknown> =>
  fetch(url, { signal: AbortSignal.timeout(LOOKUP_MS) }).then((response) => {
    if (!response.ok) throw new Error(`${response.status}`);
    return response.json();
  });

/** The radio itself, an audio element of the page's, and the HTML controls for it. */
export function createRadioPanel({ panel, building, city, text }: RadioPanelOptions): RadioPanel {
  const audio = new Audio();
  const memory = radioStore(() => window.localStorage);
  /** What is kept for the next visit: the last station heard, not one only preselected. */
  let remembered = memory.load();
  let state = startRadio(remembered);
  /** The stream the audio element has been given, if any. */
  let tuned: string | null = null;
  let patience = 0;
  let stations: Station[] = [];
  /** Whether the city's own stations have been found; until then each opening asks again. */
  let found = false;
  let searching = false;
  let opened = false;

  const top = make('header', panel);
  const title = make('strong', top);
  title.id = 'radio-title';
  const close = make('button', top);
  close.type = 'button';
  const chooser = make('label', panel);
  const stationCaption = make('span', chooser);
  const list = make('select', chooser);
  const toggle = make('button', panel);
  toggle.type = 'button';
  const loudness = make('label', panel);
  const volumeCaption = make('span', loudness);
  const volume = make('input', loudness);
  volume.type = 'range';
  volume.min = '0';
  volume.max = '1';
  volume.step = '0.05';
  volume.value = String(state.volume);
  const status = make('p', panel);
  status.setAttribute('role', 'status');

  const wait = (): void => {
    window.clearTimeout(patience);
    patience = window.setTimeout(() => dispatch({ type: 'failed' }), PATIENCE_MS);
  };

  /** Brings the audio element into line with what the radio should be doing. */
  const sync = (): void => {
    audio.volume = state.volume;
    const wanted = sounding(state) ? state.station!.url : null;
    // A failed stream has been let go, so asking again tries it afresh.
    if (wanted === tuned) return;
    tuned = wanted;
    window.clearTimeout(patience);
    if (wanted === null) {
      audio.pause();
      // A live stream is let go rather than paused, so that it comes back at the present and uses no data meanwhile.
      audio.removeAttribute('src');
      audio.load();
      return;
    }
    audio.src = wanted;
    wait();
    audio.play().catch((error: unknown) => {
      // Cut short by another station or a pause, which is no failure of this one.
      if (tuned === wanted && !(error instanceof DOMException && error.name === 'AbortError')) dispatch({ type: 'failed' });
    });
  };

  const draw = (): void => {
    setText(title, text('radio.title'));
    setText(close, text('radio.close'));
    setText(stationCaption, text('radio.station'));
    setText(volumeCaption, text('radio.volume'));
    setText(toggle, text(state.on ? 'radio.pause' : 'radio.play'));
    toggle.disabled = state.station === null;
    list.disabled = stations.length === 0;
    if (state.station) list.value = state.station.url;
    const note = searching ? 'radio.searching' : state.status === 'loading' || state.status === 'failed' ? `radio.${state.status}` : null;
    setText(status, note ? text(note) : '');
  };

  const dispatch = (event: RadioEvent): void => {
    const next = radioStep(state, event);
    if (next === state) return;
    state = next;
    if (event.type === 'started' || event.type === 'volume') {
      remembered = { station: event.type === 'started' ? state.station : remembered.station, volume: state.volume };
      memory.save(remembered);
    }
    sync();
    draw();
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

  /** Looked up when the radio is opened. */
  const search = (): void => {
    if (found || searching) return;
    searching = true;
    // Some browsers play HLS by themselves, and some do not.
    const hls = audio.canPlayType('application/vnd.apple.mpegurl') !== '';
    void findStations(getJson, city, state.on ? state.station : remembered.station, hls).then((offer) => {
      stations = offer.stations;
      found = offer.local;
      searching = false;
      fill();
      if (!state.on && !remembered.station) dispatch({ type: 'tune', station: stations[0]! });
      draw();
    });
  };

  audio.addEventListener('playing', () => {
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
      if (tuned !== null) dispatch({ type: 'failed' });
    });
  }
  // Paused from outside the page, as by a call or the lock screen.
  audio.addEventListener('pause', () => {
    if (tuned !== null && audio.paused && !audio.ended && !audio.error) dispatch({ type: 'pause' });
  });

  onPress(toggle, () => dispatch({ type: state.on ? 'pause' : 'play' }));
  onPress(close, () => {
    opened = false;
    panel.hidden = true;
  });
  list.addEventListener('change', () => {
    const station = stations.find(({ url }) => url === list.value);
    if (!station) return;
    dispatch({ type: 'tune', station });
    // Choosing a station is asking to hear it.
    if (!state.on) dispatch({ type: 'play' });
  });
  volume.addEventListener('input', () => dispatch({ type: 'volume', volume: Number(volume.value) }));

  return {
    open() {
      opened = true;
      search();
      draw();
      panel.hidden = false;
    },
    show(place, quiet) {
      if (place !== building) {
        opened = false;
        panel.hidden = true;
      } else {
        panel.hidden = !opened;
      }
      dispatch({ type: 'hold', held: quiet });
      return state.status === 'playing' && !state.held;
    },
  };
}
