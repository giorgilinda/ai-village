import { NO_NEWSPAPER, type News } from '../core/news';
import type { Language, VillageState } from '../core/village';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface NewspaperPanelOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  language: Language;
  /** The village's city, for the masthead when there is no news to name it. */
  city: () => string;
  /** The close button has been pressed. */
  close: () => void;
}

/**
 * The newspaper, over the whole screen and everything else. Called on every frame, so it only rebuilds when
 * what it says changes.
 */
export function createNewspaperPanel({ panel, text, language, city, close }: NewspaperPanelOptions): (newspaper: VillageState['newspaper']) => void {
  const closeButton = make('button', panel);
  closeButton.type = 'button';
  onPress(closeButton, close);
  const sheet = make('article', panel);
  const header = make('header', sheet);
  const masthead = make('h1', header);
  masthead.id = 'newspaper-title';
  const dateline = make('p', header);
  const status = make('p', sheet);
  status.setAttribute('role', 'status');
  const columns = make('div', sheet);
  const credit = make('footer', sheet);

  /** What is written on the page; undefined while it is shut. */
  let written: News | 'unavailable' | null | undefined;
  // The back key of a keyboard, as the button.
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !panel.hidden) close();
  });

  const story = ({ title, source, link, published }: News['headlines'][number]): HTMLElement => {
    const item = document.createElement('section');
    const anchor = make('a', make('h2', item));
    // In a tab of its own, so that the village stays as it is.
    Object.assign(anchor, { href: link, target: '_blank', rel: 'noopener noreferrer', textContent: `${title} ↗` });
    make('p', item).textContent = `${source} · ${new Date(published).toLocaleDateString(language, { day: 'numeric', month: 'long' })}`;
    return item;
  };

  return (newspaper) => {
    // Over everything only once unfolded: before that, and once closed, it is seen in the player's hands.
    panel.hidden = newspaper?.stage !== 'open';
    if (newspaper?.stage !== 'open') {
      written = undefined;
      return;
    }
    const { news } = newspaper;
    if (news === written) return;
    written = news;
    const issue = news && news !== 'unavailable' ? news : null;
    setText(closeButton, text('chat.close'));
    setText(masthead, text('newspaper.title').replace('{city}', issue?.city ?? city()));
    setText(dateline, new Date().toLocaleDateString(language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
    setText(status, news === null ? text('newspaper.loading') : news === 'unavailable' ? NO_NEWSPAPER.text[language] : '');
    status.hidden = !status.textContent;
    columns.replaceChildren(...(issue?.headlines.map(story) ?? []));
    setText(credit, text('newspaper.credit'));
    credit.hidden = !issue;
    panel.scrollTop = 0;
  };
}
