// What can be ordered at the café.

/** The warm drinks and then the cold ones, none with alcohol, in the order of their icons on the drinks' sheet. */
export const DRINKS = ['espresso', 'cappuccino', 'matcha', 'hot-chocolate', 'iced-tea', 'iced-coffee', 'iced-matcha', 'lemonade'] as const;

/** The first this many of the drinks are warm, and the others cold. */
export const WARM_DRINKS = 4;

/** Everything on the menu: the drinks, and ice cream, with no flavours. */
export const ORDERS = [...DRINKS, 'icecream'] as const;
export type Order = (typeof ORDERS)[number];

/** The icons of the drinks, a frame for each in the order of `DRINKS`, and how big each is. */
export const DRINKS_SHEET = { image: 'cafe-drinks-16-8f.png', size: 16 };

/** The ice cream held facing the viewer, cut out of its holding sheet, to stand for it on the menu and on a table. */
export const ICECREAM_ICON = { x: 21, y: 10, width: 10, height: 18 };

/** How long what was ordered is on the counter, in front of the director, before whoever ordered it has it. */
export const SERVING_MS = 1500;

/** What the chief of staff orders along with the player: never the same, and another from one order to the next. */
export function orderAlong(order: Order, ordersBefore: number): Order {
  return ORDERS[(ORDERS.indexOf(order) + 1 + (ordersBefore % (ORDERS.length - 1))) % ORDERS.length]!;
}
