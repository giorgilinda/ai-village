import { filmChoices, matchingFilms, showtimesUrl, type Film, type FilmFilters } from '../core/films';
import type { Language, VillageState } from '../core/village';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';
import tmdbLogo from '../assets/tmdb-logo.svg';

export interface FilmsPanelOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** The village's city, where showtimes are searched for. */
  city: () => string;
  /** For the way dates and scores are written. */
  language: Language;
  /** The close button has been pressed. */
  close: () => void;
  /** A filter's button has been pressed: these are the filters now. */
  filter: (filters: FilmFilters) => void;
  /** A film of the list has been pressed, by its id. */
  choose: (id: number) => void;
  /** The button back to the list has been pressed. */
  back: () => void;
  /** The button to project the chosen film's trailer has been pressed. */
  project: () => void;
  /** Whether the room the player is in, if any, has a screen. */
  hasScreen: (place: string | null) => boolean;
}

/** The notice TMDB's terms ask for, in their words, which are not translated. */
const TMDB_NOTICE = 'This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.';

type Chosen = NonNullable<NonNullable<VillageState['films']>['chosen']>;

/**
 * The list of films, or the details of the one chosen from it, over everything else; it steps aside for a projection.
 * Called on every frame, so it only rebuilds when what it shows changes.
 */
export function createFilmsPanel({ panel, text, city, language, close, filter, choose, back, project, hasScreen }: FilmsPanelOptions): (films: VillageState['films'], filters: FilmFilters, place: string | null) => void {
  const header = make('header', panel);
  const backButton = make('button', header);
  backButton.type = 'button';
  onPress(backButton, back);
  const title = make('strong', header);
  title.id = 'films-title';
  const closeButton = make('button', header);
  closeButton.type = 'button';
  onPress(closeButton, close);
  /** The button that shows and hides the filters, and the filters. */
  const bar = make('nav', panel);
  const toggle = make('button', bar);
  toggle.type = 'button';
  const groups = make('div', bar);
  groups.id = 'films-filters';
  toggle.setAttribute('aria-controls', groups.id);
  const noMatch = make('p', panel);
  noMatch.setAttribute('role', 'status');
  const list = make('ul', panel);
  const details = make('article', panel);
  /** The button to project, or why there is none. */
  const offer = make('div', details);
  const facts = make('dl', details);
  const overview = make('p', details);
  const showtimes = make('a', details);
  Object.assign(showtimes, { target: '_blank', rel: 'noopener noreferrer' });
  showtimes.dataset.film = 'showtimes';
  const footer = make('footer', panel);
  const link = make('a', footer);
  Object.assign(link, { href: 'https://www.themoviedb.org/', target: '_blank', rel: 'noopener noreferrer' });
  Object.assign(make('img', link), { src: tmdbLogo, alt: 'TMDB' });
  make('p', footer).textContent = TMDB_NOTICE;

  let listed: readonly Film[] | null = null;
  let shownFilters: FilmFilters = {};
  let unfolded = false;
  let shown: Chosen | null = null;
  let inTheatre = false;
  /** How far down the list was, to come back to the same place. */
  let scrolled = 0;
  /** As it was last seen, since a hidden panel forgets it. */
  panel.addEventListener('scroll', () => {
    if (!shown) scrolled = panel.scrollTop;
  });

  const showFilters = (): void => {
    groups.hidden = !unfolded;
    toggle.setAttribute('aria-expanded', String(unfolded));
    const set = Object.keys(shownFilters).length;
    setText(toggle, set ? `${text('films.filters')} (${set})` : text('films.filters'));
  };
  onPress(toggle, () => {
    unfolded = !unfolded;
    showFilters();
  });

  /** A button that sets a filter, or clears it when it is the one set. */
  const chip = <Key extends keyof FilmFilters>(row: HTMLElement, key: Key, value: NonNullable<FilmFilters[Key]>, label: string): void => {
    const button = make('button', row);
    button.type = 'button';
    button.textContent = label;
    button.dataset.chip = `${key}:${value}`;
    const on = shownFilters[key] === value;
    button.setAttribute('aria-pressed', String(on));
    onPress(button, () => {
      const next: FilmFilters = { ...shownFilters };
      if (on) delete next[key];
      else next[key] = value;
      filter(next);
    });
  };

  const group = (name: string): HTMLElement => {
    const row = make('fieldset', groups);
    make('legend', row).textContent = name;
    return row;
  };

  const writeFilters = (films: readonly Film[]): void => {
    const { genres, languages, ratings } = filmChoices(films);
    // What was chosen from an earlier list keeps its button, so that it can be cleared.
    const withChosen = (values: string[], chosen: string | undefined): string[] => (chosen && !values.includes(chosen) ? [...values, chosen] : values);
    const names = new Intl.DisplayNames([language], { type: 'language' });
    // The buttons are made again, so the one pressed has to be given the focus back.
    const focused = groups.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.chip : undefined;
    groups.replaceChildren();
    chip(group(text('films.children')), 'forChildren', true, text('films.suitable'));
    const rows = [
      ['genre', 'films.genre', withChosen(genres, shownFilters.genre), (value: string) => value],
      ['language', 'films.language', withChosen(languages, shownFilters.language), (value: string) => names.of(value) ?? value],
      ['rating', 'films.rating', withChosen(ratings, shownFilters.rating), (value: string) => value],
    ] as const;
    for (const [key, name, values, label] of rows) {
      if (values.length === 0) continue;
      const row = group(text(name));
      for (const value of values) chip(row, key, value, label(value));
    }
    const scores = group(text('films.score'));
    for (const score of [6, 7, 8]) chip(scores, 'score', score, `${score}+`);
    [...groups.querySelectorAll('button')].find(({ dataset }) => dataset.chip === focused)?.focus();
  };

  const listFilms = (films: readonly Film[]): void => {
    list.replaceChildren(
      ...films.map(({ id, title: name, poster }) => {
        const item = document.createElement('li');
        const button = make('button', item);
        button.type = 'button';
        onPress(button, () => choose(id));
        const frame = make('div', button);
        // A film with no picture keeps its place, with the frame empty.
        if (poster) Object.assign(make('img', frame), { src: poster, alt: '', loading: 'lazy' });
        make('span', button).textContent = name;
        return item;
      }),
    );
  };

  const writeOffer = ({ details: found }: Chosen): void => {
    if (found && found !== 'unavailable' && found.video && inTheatre) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.film = 'project';
      button.textContent = `🎬 ${text('films.project')}`;
      onPress(button, project);
      offer.replaceChildren(button);
      return;
    }
    const note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.textContent = text(!found ? 'films.looking' : found === 'unavailable' ? 'films.unavailable' : !found.video ? 'films.noTrailer' : 'films.comeIn');
    offer.replaceChildren(note);
  };

  /** What is known from the list, and what was asked for since. */
  const writeFacts = ({ released, score, overview: story }: Film, { details: found }: Chosen): void => {
    const more = found === 'unavailable' ? null : found;
    const day = released && new Date(released).toLocaleDateString(language, { dateStyle: 'long', timeZone: 'UTC' });
    const rows: [string, string | null | undefined][] = [
      ['films.genre', more?.genres.join(', ')],
      ['films.minutes', more?.minutes ? `${more.minutes} min` : null],
      ['films.rating', more ? (more.rating ?? text('films.unrated')) : null],
      ['films.score', score === null ? null : `${score.toLocaleString(language)}/10`],
      ['films.released', day],
    ];
    facts.replaceChildren(
      ...rows.flatMap(([key, value]) => {
        if (!value) return [];
        const term = document.createElement('dt');
        term.textContent = text(key);
        const said = document.createElement('dd');
        said.textContent = value;
        return [term, said];
      }),
    );
    setText(overview, story);
  };

  return (films, filters, place) => {
    const all = films?.list ?? null;
    panel.hidden = !all || Boolean(films?.projected);
    const chosen = all ? films!.chosen : null;
    const theatre = hasScreen(place);
    const changed = all !== listed;
    const refiltered = filters !== shownFilters;
    if (!changed && !refiltered && chosen === shown && theatre === inTheatre) return;

    if (changed || refiltered) {
      listed = all;
      shownFilters = filters;
      if (changed) scrolled = 0;
      if (all) {
        const found = matchingFilms(all, filters);
        writeFilters(all);
        listFilms(found);
        setText(noMatch, found.length ? '' : text('films.noMatch'));
        showFilters();
      }
    }
    const moved = changed || chosen?.id !== shown?.id;
    shown = chosen;
    inTheatre = theatre;
    const film = all?.find(({ id }) => id === chosen?.id);
    list.hidden = bar.hidden = noMatch.hidden = Boolean(film);
    details.hidden = backButton.hidden = !film;
    if (!all) return;
    setText(closeButton, text('chat.close'));
    setText(backButton, text('films.back'));
    setText(title, film?.title ?? text('films.title'));
    if (film) {
      writeOffer(chosen!);
      writeFacts(film, chosen!);
      showtimes.href = showtimesUrl(film.title, city(), language);
      setText(showtimes, `${text('films.showtimes')} ↗`);
    }
    if (moved) panel.scrollTop = film ? 0 : scrolled;
  };
}
