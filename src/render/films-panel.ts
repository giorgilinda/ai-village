import type { Film } from '../core/films';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';
import tmdbLogo from '../assets/tmdb-logo.svg';

export interface FilmsPanelOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** The close button has been pressed. */
  close: () => void;
}

/** The notice TMDB's terms ask for, in their words, which are not translated. */
const TMDB_NOTICE = 'This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.';

/** The list of films, over everything else. Called on every frame, so it only rebuilds when the list changes. */
export function createFilmsPanel({ panel, text, close }: FilmsPanelOptions): (films: readonly Film[] | null) => void {
  const header = make('header', panel);
  const title = make('strong', header);
  title.id = 'films-title';
  const button = make('button', header);
  button.type = 'button';
  onPress(button, close);
  const list = make('ul', panel);
  const footer = make('footer', panel);
  const link = make('a', footer);
  Object.assign(link, { href: 'https://www.themoviedb.org/', target: '_blank', rel: 'noopener noreferrer' });
  Object.assign(make('img', link), { src: tmdbLogo, alt: 'TMDB' });
  make('p', footer).textContent = TMDB_NOTICE;

  let shown: readonly Film[] | null = null;
  return (films) => {
    if (films === shown) return;
    shown = films;
    panel.hidden = !films;
    if (!films) return;
    setText(title, text('films.title'));
    setText(button, text('chat.close'));
    list.replaceChildren(
      ...films.map(({ title: name, poster }) => {
        const item = document.createElement('li');
        const frame = make('div', item);
        // A film with no picture keeps its place, with the frame empty.
        if (poster) Object.assign(make('img', frame), { src: poster, alt: '', loading: 'lazy' });
        make('span', item).textContent = name;
        return item;
      }),
    );
    panel.scrollTop = 0;
  };
}
