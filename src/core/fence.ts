// The fence around the village and the gate in it: which piece stands on which tile, and what blocks walking.

import type { ImageName, Point, Rect, Size, Tile, TileArea } from './village';

export const FENCE_PIECES = ['h', 'h-ring', 'v', 'corner-left', 'corner-right', 'post', 'post-v'] as const;

export type FencePiece = (typeof FENCE_PIECES)[number];

/** Along a straight run, a post stands on every fifth tile counted from the corner. */
const POST_EVERY = 5;

/** Of each run between two posts, the piece with the gold ring: the middle one. */
const RING_AT = 2;

/** The fence runs around the edge of this block of tiles. Every piece fills one tile and rises above it. */
export interface FenceConfig {
  area: TileArea;
}

/** A gate in the fence, drawn over the fence's tiles at its foot. */
export interface GateConfig extends Size {
  /** The middle of the foot, in map pixels. */
  at: Point;
  closedImage: ImageName;
  openImage: ImageName;
  /** The width, in map pixels, that can be walked through once the gate is open, in the middle. */
  opening: number;
  /** Map pixels of the image below the base of its wall, which are drawn past the foot so that the wall meets the fence's. */
  sink?: number;
}

export interface PlacedPiece {
  tile: Tile;
  piece: FencePiece;
}

/** The file of a piece's art. */
export function fenceImage(piece: FencePiece): ImageName {
  return `fence-${piece}.png`;
}

/** The piece for a tile, or none where the tile is inside the edge. */
function pieceFor(area: TileArea, { column, row }: Tile): FencePiece | undefined {
  const left = column === area.column;
  const right = column === area.column + area.columns - 1;
  const top = row === area.row;
  const bottom = row === area.row + area.rows - 1;
  if ((left || right) && (top || bottom)) return left ? 'corner-left' : 'corner-right';
  if (top || bottom) {
    const along = column - area.column;
    if (along % POST_EVERY === 0) return 'post';
    return along % POST_EVERY === RING_AT ? 'h-ring' : 'h';
  }
  if (left || right) return (row - area.row) % POST_EVERY === 0 ? 'post-v' : 'v';
  return undefined;
}

/**
 * Every tile of the fence with its piece. Tiles that the gate covers are left out: those whose middle
 * is inside the gate's width, on the row the gate stands on.
 */
export function fencePieces({ area }: FenceConfig, tile: number, gate?: GateConfig): PlacedPiece[] {
  const pieces: PlacedPiece[] = [];
  for (let row = area.row; row < area.row + area.rows; row++) {
    for (let column = area.column; column < area.column + area.columns; column++) {
      const here = { column, row };
      const piece = pieceFor(area, here);
      if (piece && !(gate && underGate(gate, tile, here))) pieces.push({ tile: here, piece });
    }
  }
  return pieces;
}

/** The gate stands on the row whose bottom edge is the foot of the gate. */
function underGate(gate: GateConfig, tile: number, { column, row }: Tile): boolean {
  const middle = column * tile + tile / 2;
  return (row + 1) * tile === gate.at.y && middle > gate.at.x - gate.width / 2 && middle < gate.at.x + gate.width / 2;
}

/** What the gate blocks, in map pixels: the foot of the gate, less the opening once it is open. */
export function gateWalls(gate: GateConfig, tile: number, open: boolean): Rect[] {
  const x = gate.at.x - gate.width / 2;
  const y = gate.at.y - tile;
  if (!open) return [{ x, y, width: gate.width, height: tile }];
  const side = (gate.width - gate.opening) / 2;
  return [
    { x, y, width: side, height: tile },
    { x: x + side + gate.opening, y, width: side, height: tile },
  ];
}
