// The room inside a building, and the meeting table in it that grows with the number of directors.
// Pure: it says which piece goes where, and the scene draws it.

import type { RoomInstruments } from './instruments';
import type { Animation, Facing, ImageName, Overlay, Point, Rect, Size } from './village';

/** The pieces of a table or a rug: two ends, and a middle that is laid as many times as needed. */
export interface Strip {
  left: ImageName;
  mid: ImageName;
  right: ImageName;
  /** The width of the end and the middle pieces, and the height of all. */
  endWidth: number;
  midWidth: number;
  height: number;
}

export interface TableKit {
  table: Strip;
  rug: Strip;
  chairs: {
    north: { image: ImageName; size: Size };
    south: { image: ImageName; size: Size };
    headWest: { image: ImageName; size: Size };
    headEast: { image: ImageName; size: Size };
  };
  notepad: { image: ImageName; size: Size };
  centerpiece: { image: ImageName; size: Size };
  /** The table's top edge and the rug's, in room pixels, and the middle of both across the room. */
  tableTop: number;
  rugTop: number;
  centreX: number;
  /** No more directors than this fit; the others are left out. */
  maxDirectors: number;
}

/** A picture to draw, with its top left corner and the depth it is sorted at: the y of its bottom edge. */
export interface Piece {
  image: ImageName;
  x: number;
  y: number;
  depth: number;
}

/** A chair someone can sit on. */
export interface Seat {
  /** Where to walk to in order to sit: the middle of the feet, clear of the table. */
  at: Point;
  /** The way the sitter looks. */
  facing: Facing;
  /** Where the sitting figure is drawn: the middle of its bottom edge, and the depth it is sorted at. */
  figure: Point & { depth: number };
  /** Where on a table the sitter's drink is set, by its middle, and its depth; with no table in reach, they hold it. */
  cup?: Point & { depth: number };
}

/** A place in a room to go to, and the way to look there: a seat, or somewhere to stand. */
export type Spot = Pick<Seat, 'at' | 'facing'>;

export function isSeat(spot: Spot): spot is Seat {
  return 'figure' in spot;
}

/** Whether two spots are the same one of a room. */
export function sameSpot(a: Spot, b: Spot): boolean {
  return a.at.x === b.at.x && a.at.y === b.at.y;
}

/** Whether two seats are the same one of a room: their figures are drawn in one place. */
export function sameSeat(a: Seat, b: Seat): boolean {
  return a.figure.x === b.figure.x && a.figure.y === b.figure.y;
}

export interface Meeting {
  /** In the order to draw them. */
  pieces: Piece[];
  /** Solid. */
  table: Rect;
  /** Where each director sits, in the order given. */
  seats: Seat[];
  /** The chairs at the two ends: the player's and the chief of staff's. */
  heads: { west: Seat; east: Seat };
}

/** The rug is wider than the table by this, and the table wider than its middle pieces by its two ends. */
const RUG_MARGIN = 140;

/** How far a head chair slides under the end of the table. */
const HEAD_OVERLAP = 3;

/** Offsets of what lies on the table, from the table top. */
const NOTEPAD_NORTH = 20;
const NOTEPAD_SOUTH = 46;
const NOTEPAD_HEAD = 37;
const CENTREPIECE = 30;
/** The south chair's top, from the table top; the north chair ends this far above the table's top edge... */
const SOUTH_CHAIR = 78;
/** ...and the north chair's top, from the table top. */
const NORTH_CHAIR = -25;
/** Where a head chair's top is, from the table top. */
const HEAD_CHAIR = 12;

/** How far the middle of someone's feet stays from the table's edge, above or below it, and beside it. */
const CLEAR_ACROSS = 8;
const CLEAR_BESIDE = 16;
/** A sitting figure is drawn just over its chair, or just under one whose back is towards the viewer. */
const OVER_CHAIR = 0.1;

/** The pieces for a table with this many directors seated, and where each sits. */
export function meeting(kit: TableKit, directors: number): Meeting {
  const seated = Math.min(directors, kit.maxDirectors);
  const columns = Math.max(1, Math.ceil(seated / 2));
  const { table, rug, chairs } = kit;
  const tableWidth = 2 * table.endWidth + table.midWidth * columns;
  const left = kit.centreX - tableWidth / 2;
  const right = left + tableWidth;
  const top = kit.tableTop;
  const bottom = top + table.height;
  const piece = (image: ImageName, x: number, y: number, height: number): Piece => ({ image, x, y, depth: y + height });

  const strip = (from: Strip, x: number, y: number, count: number): Piece[] => [
    piece(from.left, x, y, from.height),
    ...Array.from({ length: count }, (_, column) => piece(from.mid, x + from.endWidth + column * from.midWidth, y, from.height)),
    piece(from.right, x + from.endWidth + count * from.midWidth, y, from.height),
  ];

  const rugWidth = RUG_MARGIN + rug.midWidth * columns;
  const rugPieces = strip(rug, kit.centreX - rugWidth / 2, kit.rugTop, columns).map((rugPiece) => ({ ...rugPiece, depth: 0 }));

  // Directors fill the sides alternately, north then south, from the west.
  const seats = Array.from({ length: seated }, (_, index) => {
    const column = Math.floor(index / 2);
    const x = left + table.endWidth + column * table.midWidth + table.midWidth / 2;
    return { north: index % 2 === 0, x };
  });

  const north = seats.filter((seat) => seat.north);
  const south = seats.filter((seat) => !seat.north);
  const sized = ({ image, size }: { image: ImageName; size: Size }, x: number, y: number): Piece =>
    piece(image, x - size.width / 2, y, size.height);

  const things = [
    ...seats.map((seat) => sized(kit.notepad, seat.x, top + (seat.north ? NOTEPAD_NORTH : NOTEPAD_SOUTH))),
    sized(kit.notepad, left + 17, top + NOTEPAD_HEAD),
    sized(kit.notepad, right - 17, top + NOTEPAD_HEAD),
    sized(kit.centerpiece, kit.centreX, top + CENTREPIECE),
  ].map((thing) => ({ ...thing, depth: bottom + 0.5 }));

  const pieces = [
    ...rugPieces,
    ...north.map((seat) => sized(chairs.north, seat.x, top + NORTH_CHAIR)),
    ...strip(table, left, top, columns).map((tablePiece) => ({ ...tablePiece, depth: bottom })),
    ...things,
    ...south.map((seat) => sized(chairs.south, seat.x, top + SOUTH_CHAIR)),
    piece(chairs.headWest.image, left + HEAD_OVERLAP - chairs.headWest.size.width, top + HEAD_CHAIR, chairs.headWest.size.height),
    piece(chairs.headEast.image, right - HEAD_OVERLAP, top + HEAD_CHAIR, chairs.headEast.size.height),
  ];

  return {
    pieces,
    table: { x: left, y: top, width: tableWidth, height: table.height },
    seats: seats.map(({ north: onNorth, x }): Seat =>
      onNorth
        ? { at: { x, y: top - CLEAR_ACROSS }, facing: 'down', figure: { x, y: top + 6, depth: top + NORTH_CHAIR + chairs.north.size.height + OVER_CHAIR } }
        : { at: { x, y: bottom + CLEAR_ACROSS }, facing: 'up', figure: { x, y: top + 94, depth: top + SOUTH_CHAIR + chairs.south.size.height - OVER_CHAIR } },
    ),
    heads: {
      west: head(left - CLEAR_BESIDE, left - 12, 'right', top + HEAD_CHAIR + chairs.headWest.size.height),
      east: head(right + CLEAR_BESIDE, right + 12, 'left', top + HEAD_CHAIR + chairs.headEast.size.height),
    },
  };
}

function head(atX: number, figureX: number, facing: Facing, chairBottom: number): Seat {
  return { at: { x: atX, y: chairBottom - CLEAR_ACROSS }, facing, figure: { x: figureX, y: chairBottom, depth: chairBottom + OVER_CHAIR } };
}

/** A place to pick a book from. The card catalogue opens the search, the bookshelves the list to browse, and any other the lengths to read for. */
export type BookSpot = Rect & { opens?: 'search' | 'browse' };

/** A room, entered by the door of a building. Its own coordinates run from its top left corner. */
export interface InteriorConfig {
  image: ImageName;
  size: Size;
  /** On the front of the building: the door, as a span across from the building's left edge. */
  door: { x: number; width: number };
  /** Where the player stands on arriving. */
  entry: Point;
  /** Walking into this takes the player out again. */
  exit: Rect;
  /** What cannot be walked through, apart from the table. */
  walls: Rect[];
  /** The meeting table, for a room that has one. */
  kit?: TableKit;
  /** The glass of the windows, which show the weather outside. */
  windows?: Rect[];
  /** The posters drawn on the walls, left to right, which the films showing cover. */
  posterFrames?: Rect[];
  /** The seats the player, the chief of staff and a director who drops in may take. */
  visitSeats?: Seat[];
  /** The places, shelves or furniture, where the player taps to pick a book to read, as areas of the room. */
  bookSpots?: BookSpot[];
  /**
   * The menu board, where drinks are ordered: the area of the room that the player taps, and where each drink's name is
   * written on it, in the order of `DRINKS`.
   */
  menu?: {
    area: Rect;
    names: Rect[];
    /** Where on the counter what the player and then the chief of staff ordered is, while being served. */
    serving?: (Point & { depth: number })[];
  };
  /** The pile of newspapers, as an area of the room: the player taps it to read one. */
  newspapers?: Rect;
  /**
   * Where a director who drops in may stand. They may also take their own chair at a meeting table; a room with no
   * table, seats or spots is not visited.
   */
  visitSpots?: Spot[];
  /** The fire over the fireplace, and its glow on the floor, as top left corners. */
  fire?: { flames: Animation; flamesAt: Point; glow: Animation; glowAt: Point };
  /** The moving parts of a weather room. */
  instruments?: RoomInstruments;
  /** The singing bowl of a spa room, a top left corner: its first frame is at rest, and the others show it ringing. */
  bowl?: { animation: Animation; at: Point };
  /** Koi swimming in the pond of a room: a loop of frames laid over the picture, at the top left corner of the first. */
  pond?: { animation: Animation; at: Point };
  /**
   * The radio of a radio room: the speaker that is tapped to work it, at its top left corner, still or playing; and what
   * else moves in the room while it plays.
   */
  radio?: { speaker: { still: ImageName; playing: Animation; at: Point }; playing: Overlay[]; sound: Overlay[] };
  /** A room where the radio is not heard. */
  silent?: boolean;
  /** A picture on the screen of a theatre room, at its top left corner. */
  screen?: { image: ImageName; at: Point; size: Size };
  /**
   * Things standing on the floor, each at the middle of its bottom edge, which hide whoever is behind them. What is
   * solid of them is among the walls.
   */
  furniture?: (Point & {
    image: ImageName;
    /** Where it is sorted, when not at its bottom edge: the back and the front of one chair, say. */
    depth?: number;
  })[];
  /** A clock's minute hand, a picture turned about `pivot` (a point of its own) and set at `at`, the middle of the clock. */
  clockHand?: { image: ImageName; at: Point; pivot: Point };
  /** What else in the room is always moving. */
  loops?: (Overlay & { blend?: 'add' })[];
  /** The light there is in the room only while something is projected on its screen. */
  projectionLights?: (Overlay & { blend?: 'screen' })[];
  /**
   * The mats to lie on for a breathing session: a sheet with a mat in each frame, standing up. They wait rolled up in a
   * row, a sheet with a rolled mat in each frame, in the same order, the first one's top left corner at `rolled.at`;
   * the one being used is missing from it.
   */
  mats?: { image: ImageName; frame: Size; rolled: { image: ImageName; frame: Size; at: Point } };
}
