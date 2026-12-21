import { bookChoices, matchingBooks, type BookFilters } from '../core/book-filters';
import { BROWSE_SUBJECTS, previewUrl, type BookSearch, type FoundBook, type SearchBy } from '../core/book-search';
import { READING_MINUTES } from '../core/books';
import type { Language, VillageState } from '../core/village';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface BookSearchPanelOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** The language of the village, which the search leans towards. */
  language: Language;
  search: BookSearch;
  /** The close button has been pressed. */
  close: () => void;
  /** The books could not be had at all. */
  failed: () => void;
  /** A book the library has is to be read for that many minutes. */
  read: (book: NonNullable<FoundBook['read']>, minutes: number) => void;
}

/** The label of how a book can be had, by its availability. */
const BADGES = { read: 'search.read', preview: 'search.preview', none: 'search.neither' } as const;

/** A cover: the picture, or a plain one with the title and author when there is none or it cannot be had. */
function coverOf({ cover, title, author }: FoundBook, into: HTMLElement): HTMLElement {
  const figure = make('figure', into);
  const plain = make('figcaption', figure);
  make('strong', plain).textContent = title;
  make('span', plain).textContent = author;
  if (cover) {
    const image = make('img', figure);
    Object.assign(image, { src: cover, alt: '', loading: 'lazy' });
    plain.hidden = true;
    image.addEventListener('error', () => {
      image.hidden = true;
      plain.hidden = false;
    });
  }
  return figure;
}

/**
 * The search for books, by author or by subject, over everything else: a list of results with covers and whether each can be
 * read here, previewed or neither, and the page of the one opened. Called on every frame, so it only works when it opens or closes.
 */
export function createBookSearchPanel({ panel, text, language, search, close, failed, read }: BookSearchPanelOptions): (open: VillageState['bookSearch']) => void {
  const header = make('header', panel);
  const backButton = make('button', header);
  backButton.type = 'button';
  const title = make('strong', header);
  title.id = 'book-search-title';
  const closeButton = make('button', header);
  closeButton.type = 'button';
  onPress(closeButton, close);

  const form = make('form', panel);
  form.noValidate = true;
  const kinds = (['author', 'subject'] as const).map((by) => {
    const button = make('button', form);
    button.type = 'button';
    button.dataset.by = by;
    return { by, button };
  });
  const input = make('input', form);
  input.type = 'search';
  input.autocomplete = 'off';
  input.maxLength = 100;
  const go = make('button', form);
  go.type = 'submit';
  const status = make('p', panel);
  status.setAttribute('role', 'status');
  /** The button that shows and hides the filters, and the filters. */
  const bar = make('nav', panel);
  const toggle = make('button', bar);
  toggle.type = 'button';
  const groups = make('div', bar);
  groups.id = 'book-filters';
  toggle.setAttribute('aria-controls', groups.id);
  const list = make('ul', panel);
  const page = make('article', panel);
  const footer = make('footer', panel);

  let by: SearchBy = 'author';
  let results: readonly FoundBook[] = [];
  let opened = false;
  /** Counts the searches, so that only the last one's answer is shown. */
  let asked = 0;
  /** The book whose page is open, if any. */
  let shown: FoundBook | null = null;
  let filters: BookFilters = {};
  let unfolded = false;

  const showToggle = (): void => {
    groups.hidden = !unfolded;
    toggle.setAttribute('aria-expanded', String(unfolded));
    const set = Object.keys(filters).length;
    setText(toggle, set ? `${text('search.filters')} (${set})` : text('search.filters'));
  };
  onPress(toggle, () => {
    unfolded = !unfolded;
    showToggle();
  });

  /** A button that sets a filter, or clears it when it is the one set. */
  const chip = <Key extends keyof BookFilters>(row: HTMLElement, key: Key, value: NonNullable<BookFilters[Key]>, label: string): void => {
    const button = make('button', row);
    button.type = 'button';
    button.textContent = label;
    button.dataset.chip = `${key}:${value}`;
    const on = filters[key] === value;
    button.setAttribute('aria-pressed', String(on));
    onPress(button, () => {
      const next: BookFilters = { ...filters };
      if (on) delete next[key];
      else next[key] = value;
      filters = next;
      showResults();
    });
  };

  const writeFilters = (): void => {
    const { authors, subjects, eras, availabilities } = bookChoices(results);
    // What is set keeps its button, so that it can be cleared.
    const withSet = (values: string[], set: string | undefined): string[] => (set && !values.includes(set) ? [...values, set] : values);
    const focused = groups.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.chip : undefined;
    groups.replaceChildren();
    const rows = [
      ['author', 'search.author', withSet(authors, filters.author), (value: string) => value],
      ['subject', 'search.subject', withSet(subjects, filters.subject), (value: string) => value],
      ['era', 'search.era', withSet(eras, filters.era), (value: string) => text(`search.era.${value}`)],
      ['availability', 'search.availability', withSet(availabilities, filters.availability), (value: string) => text(BADGES[value as keyof typeof BADGES])],
    ] as const;
    for (const [key, name, values, label] of rows) {
      if (!values.length) continue;
      const row = make('fieldset', groups);
      make('legend', row).textContent = text(name);
      for (const value of values) chip(row, key, value as never, label(value));
    }
    bar.hidden = !results.length;
    [...groups.querySelectorAll('button')].find(({ dataset }) => dataset.chip === focused)?.focus();
  };

  const showKinds = (): void => {
    for (const { by: kind, button } of kinds) {
      setText(button, text(kind === 'author' ? 'search.byAuthor' : 'search.bySubject'));
      button.setAttribute('aria-pressed', String(kind === by));
    }
    input.placeholder = text(by === 'author' ? 'search.placeholderAuthor' : 'search.placeholderSubject');
    input.setAttribute('aria-label', input.placeholder);
  };
  for (const { by: kind, button } of kinds) {
    onPress(button, () => {
      by = kind;
      showKinds();
    });
  }

  const showResults = (): void => {
    shown = null;
    page.hidden = true;
    backButton.hidden = true;
    list.hidden = false;
    setText(title, text('search.title'));
    writeFilters();
    showToggle();
    const matching = matchingBooks(results, filters);
    setText(status, results.length && !matching.length ? text('search.noMatch') : results.length ? '' : status.textContent ?? '');
    status.hidden = !status.textContent;
    list.replaceChildren(
      ...matching.map((book) => {
        const item = document.createElement('li');
        const button = make('button', item);
        button.type = 'button';
        onPress(button, () => showPage(book));
        coverOf(book, button);
        const words = make('span', button);
        make('strong', words).textContent = book.title;
        make('small', words).textContent = [book.author, book.year].filter(Boolean).join(' · ');
        const badge = make('em', words);
        badge.dataset.availability = book.availability;
        badge.textContent = text(BADGES[book.availability]);
        return item;
      }),
    );
  };

  /** What the search is asking: the status says so, the results wait. */
  const run = (kind: SearchBy, query: string): void => {
    const mine = ++asked;
    setText(status, text('search.looking'));
    status.hidden = false;
    void search.find(kind, query, language).then((found) => {
      if (mine !== asked || !opened) return;
      if (!found) {
        failed();
        return;
      }
      results = found;
      filters = {};
      setText(status, found.length ? '' : text('search.none'));
      status.hidden = found.length > 0;
      showResults();
    });
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (query) run(by, query);
  });

  /** The page of a book: cover, description and what can be done with it. */
  function showPage(book: FoundBook): void {
    shown = book;
    list.hidden = true;
    page.hidden = false;
    backButton.hidden = false;
    status.hidden = true;
    setText(title, book.title);
    page.replaceChildren();
    coverOf(book, page);
    const byline = make('p', page);
    byline.textContent = `${text('search.by')} ${book.author}${book.year ? ` · ${book.year}` : ''}`;
    const badge = make('em', page);
    badge.dataset.availability = book.availability;
    badge.textContent = text(BADGES[book.availability]);
    const description = make('p', page);
    description.dataset.part = 'description';
    const write = (value: string | null | undefined): void => {
      description.textContent = value ?? text('search.description');
    };
    if (book.description || !book.work) write(book.description);
    else {
      description.textContent = text('search.looking');
      void search.describe(book.work).then((value) => {
        if (shown === book) write(value);
      });
    }
    const { read: copy, preview } = book;
    if (copy) {
      const row = make('div', page);
      make('span', row).textContent = text('search.readHere');
      for (const minutes of READING_MINUTES) {
        const button = make('button', row);
        button.type = 'button';
        button.textContent = `${minutes} ${text('search.minutes')}`;
        onPress(button, () => read(copy, minutes));
      }
    }
    if (preview) {
      const open = make('button', page);
      open.type = 'button';
      open.dataset.part = 'preview';
      setText(open, `📖 ${text('search.previewHere')}`);
      onPress(open, () => {
        const frame = make('iframe', page);
        Object.assign(frame, { src: previewUrl(preview), title: book.title, loading: 'lazy' });
        frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups');
        open.remove();
      });
    }
    const link = make('a', page);
    Object.assign(link, { href: book.link, target: '_blank', rel: 'noopener noreferrer' });
    setText(link, `${text('search.moreInfo')} ↗`);
    panel.scrollTop = 0;
  }

  onPress(backButton, showResults);

  return (state) => {
    panel.hidden = !state;
    if (!state) {
      if (opened) asked++;
      opened = false;
      return;
    }
    // Written once, as it opens; the panel keeps what the player typed until it closes.
    if (opened) return;
    opened = true;
    results = [];
    filters = {};
    unfolded = false;
    bar.hidden = true;
    shown = null;
    by = 'author';
    input.value = '';
    list.replaceChildren();
    page.replaceChildren();
    page.hidden = true;
    backButton.hidden = true;
    list.hidden = false;
    status.hidden = true;
    setText(closeButton, text('chat.close'));
    setText(backButton, text('search.back'));
    setText(title, text(state.browse ? 'search.browse' : 'search.title'));
    setText(go, text('search.go'));
    setText(footer, text('search.credit'));
    showKinds();
    if (state.browse) run('subject', BROWSE_SUBJECTS[language]);
  };
}
