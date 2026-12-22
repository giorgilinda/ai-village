import { DRINKS, DRINKS_SHEET, ICECREAM_ICON, ORDERS, WARM_DRINKS, type Order } from '../core/drinks';
import { handfulImage } from '../core/props';
import { assetUrl } from './asset-url';
import { make } from './make';
import { onPress } from './on-press';
import { setText } from './set-text';

export interface OrderChoiceOptions {
  panel: HTMLElement;
  text: (key: string) => string;
  /** Something has been chosen. */
  choose: (order: Order) => void;
  /** The choice has been given up. */
  close: () => void;
}

/** How many times as large as drawn the icons are shown. */
const ZOOM = 2;
/** The size of the ice cream's holding sheet, which its icon is cut out of. */
const ICECREAM_SHEET = { width: 96, height: 192 };

function iconOf(order: Order, icon: HTMLElement): void {
  const drink = order !== 'icecream';
  const sheet = drink ? { width: DRINKS_SHEET.size * DRINKS.length, height: DRINKS_SHEET.size } : ICECREAM_SHEET;
  const cut = drink
    ? { x: DRINKS_SHEET.size * DRINKS.indexOf(order), y: 0, width: DRINKS_SHEET.size, height: DRINKS_SHEET.size }
    : ICECREAM_ICON;
  Object.assign(icon.style, {
    width: `${cut.width * ZOOM}px`,
    height: `${cut.height * ZOOM}px`,
    backgroundImage: `url("${assetUrl(drink ? DRINKS_SHEET.image : handfulImage('icecream'))}")`,
    backgroundPosition: `${-cut.x * ZOOM}px ${-cut.y * ZOOM}px`,
    backgroundSize: `${sheet.width * ZOOM}px ${sheet.height * ZOOM}px`,
  });
}

/** The café's menu, as buttons on a card: the warm drinks, the cold ones and ice cream. Called on every frame, so it only writes what changed. */
export function createOrderChoice({ panel, text, choose, close }: OrderChoiceOptions): (open: boolean) => void {
  const title = make('strong', panel);
  title.id = 'order-choice-title';
  const names: { order: Order; name: HTMLElement }[] = [];
  const headings: { key: string; heading: HTMLElement }[] = [];
  const add = (key: string | null, orders: readonly Order[]): void => {
    const section = make('div', panel);
    if (key) headings.push({ key, heading: make('span', section) });
    for (const order of orders) {
      const button = make('button', section);
      button.type = 'button';
      iconOf(order, make('i', button));
      names.push({ order, name: make('b', button) });
      onPress(button, () => choose(order));
    }
  };
  add('order.hot', DRINKS.slice(0, WARM_DRINKS));
  add('order.cold', DRINKS.slice(WARM_DRINKS));
  add(null, ORDERS.slice(DRINKS.length));
  const cancel = make('button', panel);
  cancel.type = 'button';
  onPress(cancel, close);
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && !panel.hidden) close();
  });

  return (open) => {
    panel.hidden = !open;
    if (!open) return;
    setText(title, text('order.title'));
    for (const { key, heading } of headings) setText(heading, text(key));
    for (const { order, name } of names) setText(name, text(`drink.${order}`));
    setText(cancel, text('chat.close'));
  };
}
