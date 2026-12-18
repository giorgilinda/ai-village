// Finding a way round walls: over the map's grid, then pulled straight where it can be.

import { clearBetween } from './follower';
import type { Point, Rect, Size } from './village';

/**
 * The places to walk through, one after the other, to get from one point to another without entering a
 * wall, the last of them being the point asked for; none when there is no way. The body is no bigger than a
 * tile of the grid, which has the middle of each tile as a stop.
 */
export function routeTo(body: Size, from: Point, to: Point, walls: readonly Rect[], map: Size, tile: number): Point[] | null {
  if (clearBetween(body, from, to, walls)) return [to];
  // A gap narrower than a tile, such as between two rows of seats, is only found on a finer grid, which is slower.
  const fine = tile / 4;
  return search(body, from, to, walls, map, tile, walls) ?? search(body, from, to, walls, map, fine, walls.map((wall) => widened(wall, body)));
}

/** A wall grown by half the body all round: the body overlaps the wall while its middle is inside this. */
function widened({ x, y, width, height }: Rect, body: Size): Rect {
  return { x: x - body.width / 2, y: y - body.height / 2, width: width + body.width, height: height + body.height };
}

/** The way over a grid of this size, on which the tiles that `solid` touches are not to be stopped at. */
function search(body: Size, from: Point, to: Point, walls: readonly Rect[], map: Size, tile: number, solid: readonly Rect[]): Point[] | null {
  const columns = Math.ceil(map.width / tile);
  const rows = Math.ceil(map.height / tile);
  const blocked = blockedTiles(solid, columns, rows, tile);
  const centre = (index: number): Point => ({ x: (index % columns) * tile + tile / 2, y: Math.floor(index / columns) * tile + tile / 2 });
  /** The free tiles round a point, and the one it is on, that it can step straight to or from. */
  const near = (point: Point, reaches: (stop: Point) => boolean): number[] => {
    const column = Math.floor(point.x / tile);
    const row = Math.floor(point.y / tile);
    const found: number[] = [];
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = column - 1; c <= column + 1; c++) {
        const index = r * columns + c;
        if (c >= 0 && c < columns && r >= 0 && r < rows && !blocked.has(index) && reaches(centre(index))) found.push(index);
      }
    }
    return found;
  };

  const starts = near(from, (stop) => clearBetween(body, from, stop, walls));
  const goals = new Set(near(to, (stop) => clearBetween(body, stop, to, walls)));
  if (starts.length === 0 || goals.size === 0) return null;

  const before = new Map<number, number>(starts.map((index) => [index, -1]));
  const queue = [...starts];
  for (let at = 0; at < queue.length; at++) {
    const index = queue[at]!;
    if (goals.has(index)) return pulled(body, from, [...stops(before, index).map(centre), to], walls);
    const column = index % columns;
    const row = Math.floor(index / columns);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const c = column + dc;
      const r = row + dr;
      const next = r * columns + c;
      if (c < 0 || c >= columns || r < 0 || r >= rows || blocked.has(next) || before.has(next)) continue;
      before.set(next, index);
      queue.push(next);
    }
  }
  return null;
}

/** The tiles that a wall touches. */
function blockedTiles(walls: readonly Rect[], columns: number, rows: number, tile: number): Set<number> {
  const blocked = new Set<number>();
  for (const wall of walls) {
    const lastColumn = Math.min(columns - 1, Math.ceil((wall.x + wall.width) / tile) - 1);
    const lastRow = Math.min(rows - 1, Math.ceil((wall.y + wall.height) / tile) - 1);
    for (let row = Math.max(0, Math.floor(wall.y / tile)); row <= lastRow; row++) {
      for (let column = Math.max(0, Math.floor(wall.x / tile)); column <= lastColumn; column++) blocked.add(row * columns + column);
    }
  }
  return blocked;
}

/** The tiles from where the search began to this one. */
function stops(before: ReadonlyMap<number, number>, last: number): number[] {
  const path: number[] = [];
  for (let index = last; index !== -1; index = before.get(index)!) path.unshift(index);
  return path;
}

/** The same way with the stops dropped where the body can go straight on past them. */
function pulled(body: Size, from: Point, points: Point[], walls: readonly Rect[]): Point[] {
  const way: Point[] = [];
  let at = from;
  let index = 0;
  while (index < points.length) {
    let far = points.length - 1;
    while (far > index && !clearBetween(body, at, points[far]!, walls)) far--;
    at = points[far]!;
    way.push(at);
    index = far + 1;
  }
  return way;
}
