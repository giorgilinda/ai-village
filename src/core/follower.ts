// How a character trails the player: it walks the trail of places the player has been.

import type { FollowerConfig, Point, Rect, Size } from './village';

export interface Follower {
  position: Point;
  /** The places still to walk through, oldest first. It ends where the player is. */
  trail: readonly Point[];
}

export interface Surroundings {
  walls: readonly Rect[];
  player: Point;
  /** Where the player went during this tick. Empty when standing still. */
  path: readonly Point[];
}

export function follow(body: FollowerConfig, from: Follower, around: Surroundings, dtMs: number): Follower {
  const { walls, player, path } = around;
  const reach = (body.speed * dtMs) / 1000;

  const gap = distance(from.position, player);
  // The player has come back towards the follower, so the old trail would only be a detour.
  const cameBack = gap < body.distance - 1 && clearBetween(body, from.position, player, walls);
  const trail = cameBack ? [{ x: player.x, y: player.y }] : [...from.trail, ...path];

  let position = from.position;
  // Moving this far along the trail can never bring it closer than the distance it keeps.
  let remaining = Math.min(reach, Math.max(0, gap - body.distance));
  while (remaining > 0 && trail.length > 0) {
    const next = trail[0]!;
    const length = distance(position, next);
    position = towards(position, next, remaining);
    remaining -= length;
    if (remaining >= 0) trail.shift();
  }
  return { position, trail };
}

/** Whether a body can go in a straight line from one place to another without entering a wall. */
export function clearBetween(body: Size, from: Point, to: Point, walls: readonly Rect[]): boolean {
  return walls.every((wall) => {
    // The part of the line, from 0 to 1, during which the body is level with the wall on both axes.
    let enter = 0;
    let leave = 1;
    for (const [axis, side] of [['x', 'width'], ['y', 'height']] as const) {
      const near = wall[axis] - body[side] / 2;
      const far = wall[axis] + wall[side] + body[side] / 2;
      const delta = to[axis] - from[axis];
      if (delta === 0) {
        if (from[axis] <= near || from[axis] >= far) return true;
        continue;
      }
      const a = (near - from[axis]) / delta;
      const b = (far - from[axis]) / delta;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return enter >= leave;
  });
}

/** At most `reach` of the way from one point to another. */
function towards(from: Point, to: Point, reach: number): Point {
  const length = distance(from, to);
  if (length <= reach) return { x: to.x, y: to.y };
  const share = reach / length;
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
