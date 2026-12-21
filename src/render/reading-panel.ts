import { paragraphsOf, type Passage } from '../core/books';
import type { Language, VillageState } from '../core/village';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface ReadingPanelOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** The close button has been pressed. */
  close: () => void;
  /** The buttons for the book before this one, another book and books in a language. */
  previous: () => void;
  next: () => void;
  chooseLanguage: (language: Language) => void;
}

/** A paragraph of text. */
const paragraph = (text: string): HTMLParagraphElement => {
  const item = document.createElement('p');
  item.textContent = text;
  return item;
};

/**
 * The passage being read, over the whole screen and everything else. Called on every frame, so it only
 * rebuilds when the passage changes.
 */
export function createReadingPanel({ panel, text, close, previous, next, chooseLanguage }: ReadingPanelOptions): (reading: VillageState['reading']) => void {
  const header = make('header', panel);
  const heading = make('strong', header);
  heading.id = 'reading-title';
  const closeButton = make('button', header);
  closeButton.type = 'button';
  onPress(closeButton, close);
  // Under the title, on a line of its own: the book before, another one, and the language of the books.
  const nav = make('nav', header);
  const previousButton = make('button', nav);
  const nextButton = make('button', nav);
  for (const [button, press] of [[previousButton, previous], [nextButton, next]] as const) {
    button.type = 'button';
    onPress(button, press);
  }
  const languages = (['it', 'en'] as const).map((language) => {
    const button = make('button', nav);
    button.type = 'button';
    button.lang = language;
    setText(button, language.toUpperCase());
    onPress(button, () => chooseLanguage(language));
    return { button, language };
  });
  const status = make('p', header);
  status.setAttribute('role', 'status');
  const article = make('article', panel);
  const figure = make('figure', article);
  const coverImage = make('img', figure);
  coverImage.alt = '';
  // A cover that cannot be had gives way to the plain one.
  coverImage.addEventListener('error', () => {
    coverImage.hidden = true;
    plainCover.hidden = false;
  });
  // A book with no cover of its own gets a plain one.
  const plainCover = make('figcaption', figure);
  const coverTitle = make('strong', plainCover);
  const coverAuthor = make('span', plainCover);
  const body = make('div', article);
  const footer = make('footer', article);
  const credit = make('p', footer);
  const link = make('a', footer);
  Object.assign(link, { target: '_blank', rel: 'noopener noreferrer' });

  /** The passage written into the panel. */
  let written: Passage | null = null;
  // The back key of a keyboard, as the button.
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !panel.hidden) close();
  });

  return (reading) => {
    // Over everything only once the book is open: before that the player is seen getting ready.
    const passage = reading?.stage === 'open' ? reading.passage : null;
    panel.hidden = !passage;
    if (!passage) {
      written = null;
      return;
    }
    setText(closeButton, text('chat.close'));
    // One at a time: nothing is pressed while another book is on its way.
    setText(previousButton, text('reading.previous'));
    setText(nextButton, text('reading.next'));
    previousButton.disabled = !reading!.earlier.length || reading!.replacing;
    nextButton.disabled = reading!.replacing;
    for (const { button, language } of languages) {
      button.disabled = reading!.replacing;
      button.setAttribute('aria-pressed', String(language === reading!.language));
    }
    setText(status, reading!.replacing ? text('reading.loading') : reading!.failed ? text('reading.failed') : '');
    status.hidden = !status.textContent;
    if (passage === written) return;
    written = passage;
    const summaries = passage.parts;
    setText(heading, summaries ? text('reading.summaries') : passage.title);
    // Summaries have a credit and a source each, in the text, and no cover.
    figure.hidden = Boolean(summaries);
    footer.hidden = Boolean(summaries);
    coverImage.hidden = !passage.cover;
    plainCover.hidden = Boolean(passage.cover);
    if (passage.cover) coverImage.src = passage.cover;
    setText(coverTitle, passage.title);
    setText(coverAuthor, passage.author);
    body.replaceChildren(
      ...(summaries
        ? summaries.map((part) => {
            const section = document.createElement('section');
            make('h2', section).textContent = part.title;
            make('h3', section).textContent = part.author;
            section.append(...paragraphsOf(part).map(paragraph));
            const end = make('footer', section);
            make('p', end).textContent = part.credit;
            const source = make('a', end);
            Object.assign(source, { href: part.link, target: '_blank', rel: 'noopener noreferrer', textContent: `${text('reading.source')} ↗` });
            return section;
          })
        : paragraphsOf(passage).map(paragraph)),
    );
    setText(credit, `${passage.author} · ${passage.credit}`);
    link.href = passage.link;
    setText(link, `${text('reading.source')} ↗`);
    panel.scrollTop = 0;
  };
}
