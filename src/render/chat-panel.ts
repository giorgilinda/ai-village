import type { ChatView } from '../core/chat';
import type { VillageEvent } from '../core/village';
import { setText } from './set-text';

export type ShowChat = (chat: ChatView | null) => void;

/** The HTML chat panel. Called on every frame, so it only touches what has changed. */
export function createChatPanel(element: HTMLElement, send: (event: VillageEvent) => void): ShowChat {
  const name = element.querySelector('header strong')!;
  const close = element.querySelector('header button')!;
  const history = element.querySelector('ol')!;
  const prompts = element.querySelector('nav')!;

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

    chat.prompts.forEach(({ id, text }, index) => {
      let button = prompts.children[index];
      if (!button) {
        button = prompts.appendChild(document.createElement('button'));
        button.setAttribute('type', 'button');
        onPress(button, () => send({ type: 'prompt', prompt: id }));
      }
      setText(button, text);
    });

    let added = false;
    chat.messages.forEach((message, index) => {
      let item = history.children[index];
      if (!item) {
        item = history.appendChild(document.createElement('li'));
        item.className = message.from;
        item.append(...['strong', 'span', 'small'].map((tag) => document.createElement(tag)));
        added = true;
      }
      const [author, text, sample] = item.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
      setText(author, message.author);
      setText(text, message.text);
      setText(sample, message.sampleLabel ?? '');
      sample.hidden = !message.sampleLabel;
    });
    // The newest message, both when it arrives and when the panel comes back.
    if (added || opening) showNewest();
  };
}

/** A click, or a tap by a second finger, such as while the other is still on the joystick. */
function onPress(button: Element, press: () => void): void {
  button.addEventListener('click', press);
  // Browsers send no click for any finger but the first one down.
  button.addEventListener('pointerup', (event) => {
    if (!(event as PointerEvent).isPrimary) press();
  });
}
