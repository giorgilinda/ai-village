import type { VillageState } from '../core/village';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface ProjectionOptions {
  box: HTMLElement;
  text: (key: string) => string;
  /** The button to stop has been pressed. */
  stop: () => void;
}

/** YouTube's player for one video, from the address that sets no cookies until it plays. */
const embed = (video: string): string => `https://www.youtube-nocookie.com/embed/${video}?autoplay=1&playsinline=1&rel=0`;

/**
 * The trailer on the theatre's screen: YouTube's player, which has to be an element of the page, laid over where the
 * village draws the screen. Called on every frame, and a playing trailer is left alone.
 */
export function createProjection({ box, text, stop }: ProjectionOptions): (projection: VillageState['projection']) => void {
  const button = make('button', box);
  button.type = 'button';
  onPress(button, stop);

  let playing: string | null = null;
  let player: HTMLIFrameElement | null = null;
  const start = (video: string): HTMLIFrameElement => {
    const frame = document.createElement('iframe');
    Object.assign(frame, { allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, title: text('films.title') });
    // YouTube refuses to play for a page that does not say where it is from.
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = embed(video);
    box.prepend(frame);
    return frame;
  };

  return (projection) => {
    const video = projection?.video ?? null;
    if (video !== playing) {
      playing = video;
      box.hidden = !video;
      // A new player for each trailer, and taking it away stops it.
      player?.remove();
      player = video ? start(video) : null;
      setText(button, text('films.stop'));
    }
    if (!projection) return;
    const { x, y, width, height } = projection;
    Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
  };
}
