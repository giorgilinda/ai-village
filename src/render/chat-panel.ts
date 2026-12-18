import type { ChatView } from '../core/chat';
import type { VillageEvent } from '../core/village';
import { onPress } from './on-press';
import { setText } from './set-text';

export type ShowChat = (chat: ChatView | null) => void;

/** The HTML chat panel. Called on every frame, so it only touches what has changed. */
export function createChatPanel(element: HTMLElement, send: (event: VillageEvent) => void): ShowChat {
  const name = element.querySelector('header strong')!;
  const close = element.querySelector('header button')!;
  const history = element.querySelector('ol')!;
  const prompts = element.querySelector('nav')!;
  // The prompt each button sends now: the buttons are reused when the talk changes.
  const sends = new WeakMap<Element, string>();
  const credit = element.querySelector('footer')!;

  onPress(close, () => send({ type: 'closeChat' }));
  const showNewest = (): void => {
    history.scrollTop = history.scrollHeight;
  };
  // Rotating the screen resizes the history, which would leave the newest message cut off.
  new ResizeObserver(showNewest).observe(history);

  return (chat) => {
    const opening = element.hidden && chat !== null;
    element.hidden = !chat;
    if (!chat) return;
    setText(name, chat.name);
    setText(close, chat.close);

    // Made only when whom is credited changes, as this runs on every frame.
    const links = chat.credit ?? [];
    const credited = links.map(({ url }) => url).join(' ');
    if (credit.dataset.links !== credited) {
      credit.dataset.links = credited;
      credit.replaceChildren(
        ...links.flatMap(({ text, url }, index) => {
          const link = document.createElement('a');
          Object.assign(link, { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: text });
          return index ? [' · ', link] : [link];
        }),
      );
    }

    chat.prompts.forEach(({ id, text }, index) => {
      let button = prompts.children[index];
      if (!button) {
        const made = prompts.appendChild(document.createElement('button'));
        made.setAttribute('type', 'button');
        onPress(made, () => send({ type: 'prompt', prompt: sends.get(made)! }));
        button = made;
      }
      sends.set(button, id);
      setText(button, text);
    });
    // A shorter talk or fewer prompts than the one before leave no rows of it behind.
    while (prompts.children.length > chat.prompts.length) prompts.lastElementChild!.remove();
    while (history.children.length > chat.messages.length) history.lastElementChild!.remove();

    let added = false;
    chat.messages.forEach((message, index) => {
      let item = history.children[index];
      if (!item) {
        item = history.appendChild(document.createElement('li'));
        item.append(...['strong', 'span'].map((tag) => document.createElement(tag)));
        added = true;
      }
      // Every time, not only when the row is made: the rows are reused when the talk changes.
      item.className = message.from;
      const [author, text] = item.children as unknown as [HTMLElement, HTMLElement];
      setText(author, message.author);
      setText(text, message.text);
    });
    // The newest message, both when it arrives and when the panel comes back.
    if (added || opening) showNewest();
  };
}
