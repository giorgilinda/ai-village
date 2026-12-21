import type { ReadingKind } from '../core/books';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface BookChoiceOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** The lengths to read for, in minutes. */
  minutes: readonly number[];
  /** A length has been chosen, for a passage or for summaries. */
  choose: (minutes: number, kind: ReadingKind) => void;
  /** The choice has been given up. */
  close: () => void;
}

/** The lengths a picked book can be read for, as buttons on a small card. Called on every frame, so it only writes what changed. */
export function createBookChoice({ panel, text, minutes, choose, close }: BookChoiceOptions): (open: boolean) => void {
  const title = make('strong', panel);
  title.id = 'book-choice-title';
  const kinds = (['passage', 'summary'] as const).map((kind) => {
    const heading = make('span', panel);
    const lengths = minutes.map((length) => {
      const button = make('button', panel);
      button.type = 'button';
      onPress(button, () => choose(length, kind));
      return { button, length };
    });
    return { kind, heading, lengths };
  });
  const cancel = make('button', panel);
  cancel.type = 'button';
  onPress(cancel, close);
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !panel.hidden) close();
  });

  return (open) => {
    panel.hidden = !open;
    if (!open) return;
    setText(title, text('bookChoice.title'));
    for (const { kind, heading, lengths } of kinds) {
      setText(heading, text(kind === 'passage' ? 'bookChoice.passages' : 'bookChoice.summaries'));
      for (const { button, length } of lengths) setText(button, text(`prompt.library-${kind === 'passage' ? 'read' : 'summary'}-${length}`));
    }
    setText(cancel, text('chat.close'));
  };
}
