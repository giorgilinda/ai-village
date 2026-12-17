import { patternLabel } from '../core/breathing';
import { POMODORO, bellsBetween, cuesBetween, matOf, spaView, startSession, type Session, type SpaConfig, type SpaView } from '../core/spa';
import { onPress } from './on-press';
import { setText } from './set-text';
import { BOWL, chimeName, createSounds } from './sounds';

export interface SpaPanelOptions {
  panel: HTMLElement;
  config: SpaConfig;
  /** The building whose room the panel belongs to. */
  building: string;
  text: (key: string) => string;
  /** A bell has rung. */
  onBell: () => void;
}

const clock = (ms: number): string => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/**
 * The HTML panel of the spa room: pick a breathing pattern or the pomodoro, then watch it. It is called on every
 * frame with the room the player is in; a session lasts only while they stay, and starts from the time of the tap.
 * It answers with the mat of the breathing session being done, if there is one, for the player to lie down on.
 */
export function createSpaPanel({ panel, config, building, text, onBell }: SpaPanelOptions): (place: string | null) => number | null {
  const sounds = createSounds();
  let session: Session | null = null;
  let lastMs = 0;

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement): HTMLElementTagNameMap[K] => parent.appendChild(document.createElement(tag));

  const title = make('strong', panel);
  const choices = make('nav', panel);
  const running = make('div', panel);
  const circle = make('div', running);
  const word = make('span', circle);
  const time = make('output', running);
  const phase = make('span', running);
  const stop = make('button', running);
  stop.type = 'button';
  circle.className = 'circle';

  const begin = (what: string): void => {
    // A sound may only start from a tap.
    sounds.unlock();
    const pattern = config.patterns.find(({ id }) => id === what);
    sounds.prepare([BOWL, ...(pattern ? [chimeName('in', pattern.in), chimeName('out', pattern.out)] : [])]);
    lastMs = performance.now();
    session = startSession(what, lastMs);
  };
  const choice = (what: string, label: () => string): { button: HTMLButtonElement; label: () => string } => {
    const button = make('button', choices);
    button.type = 'button';
    onPress(button, () => begin(what));
    return { button, label };
  };
  const choiceButtons = [
    ...config.patterns.map((pattern) => choice(pattern.id, () => `${text(`spa.pattern.${pattern.id}`)} ${patternLabel(pattern)}`)),
    choice(POMODORO, () => text('spa.pomodoro')),
  ];
  onPress(stop, () => {
    session = null;
    // The chime of the breath goes quiet at once, not when it has finished.
    sounds.stop();
  });

  const describe = (view: SpaView): { word: string; phase: string; remainingMs: number } =>
    view.kind === 'breathing'
      ? { word: text(`spa.${view.word}`), phase: text(`spa.pattern.${view.pattern}`), remainingMs: view.remainingMs }
      : { word: text(`spa.phase.${view.phase}`), phase: `${text('spa.round')} ${view.round}/${config.pomodoro.rounds}`, remainingMs: view.remainingMs };

  return (place) => {
    // Leaving the room ends it: nothing runs in the background.
    if (place !== building) {
      if (session) sounds.stop();
      session = null;
    }
    panel.hidden = place !== building;
    if (panel.hidden) return null;

    setText(title, text('spa.title'));
    const now = performance.now();
    const view = session ? spaView(config, session, now) : null;
    if (session && view) {
      const bells = bellsBetween(config, session, lastMs, now);
      for (const { cue, seconds } of cuesBetween(config, session, lastMs, now)) sounds.play(chimeName(cue, seconds));
      lastMs = now;
      for (let ring = 0; ring < bells; ring += 1) sounds.play(BOWL);
      if (bells > 0) onBell();
      if (view.done) session = null;
    }
    const shown = session ? view : null;
    choices.hidden = shown !== null;
    running.hidden = shown === null;
    if (!shown) {
      for (const { button, label } of choiceButtons) setText(button, label());
      return null;
    }
    const current = describe(shown);
    setText(word, current.word);
    setText(time, clock(current.remainingMs));
    setText(phase, current.phase);
    setText(stop, text('spa.stop'));
    // The circle grows and shrinks with the breath; the pomodoro has a calm circle that only breathes slowly.
    circle.style.transform = `scale(${shown.kind === 'breathing' ? 0.45 + 0.55 * shown.scale : 1})`;
    return session ? matOf(config, session) : null;
  };
}
