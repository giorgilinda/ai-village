import type { VillageState } from '../core/village';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface CinemasPanelOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** The close button has been pressed. */
  close: () => void;
}

/** The list of the city's cinemas, over everything else. Called on every frame, so it only rebuilds for a new list. */
export function createCinemasPanel({ panel, text, close }: CinemasPanelOptions): (cinemas: VillageState['cinemas']) => void {
  const header = make('header', panel);
  const title = make('strong', header);
  title.id = 'cinemas-title';
  const closeButton = make('button', header);
  closeButton.type = 'button';
  onPress(closeButton, close);
  const list = make('ul', panel);
  // The credit OpenStreetMap asks for, in its words, which are not translated.
  const credit = make('a', make('footer', panel));
  Object.assign(credit, { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener noreferrer' });
  credit.textContent = '© OpenStreetMap contributors';

  let listed: NonNullable<VillageState['cinemas']>['list'] = null;

  return (cinemas) => {
    const all = cinemas?.list ?? null;
    panel.hidden = !all;
    if (all === listed) return;
    listed = all;
    if (!all) return;
    setText(title, text('cinemas.title'));
    setText(closeButton, text('chat.close'));
    list.replaceChildren(
      ...all.map(({ name, website, search }) => {
        const item = document.createElement('li');
        const link = make('a', item);
        Object.assign(link, { href: website, target: '_blank', rel: 'noopener noreferrer' });
        make('span', link).textContent = name;
        make('small', link).textContent = `${text(search ? 'cinemas.search' : 'cinemas.website')} ↗`;
        return item;
      }),
    );
    panel.scrollTop = 0;
  };
}
