import type Phaser from 'phaser';
import type { VillageConfig } from '../core/village';

/** Out of 100, how many tiles of open grass have flowers. */
const FLOWERY = 4;

/** Grass everywhere, with the paths over it, from the ground image already loaded under its name. */
export function drawGround(scene: Phaser.Scene, { map }: VillageConfig): void {
  const { image, grass, flowers, path } = map.ground;
  const data = Array.from({ length: Math.ceil(map.height / map.tile) }, (_, row) =>
    Array.from({ length: Math.ceil(map.width / map.tile) }, (_, column) => {
      const onPath = map.paths.some(
        (area) =>
          column >= area.column &&
          column < area.column + area.columns &&
          row >= area.row &&
          row < area.row + area.rows,
      );
      // Mixed up, but the same on every visit.
      const mixed = scramble(column, row);
      const tiles = onPath ? path : flowers.length && mixed % 100 < FLOWERY ? flowers : grass;
      return tiles[(mixed >>> 8) % tiles.length]!;
    }),
  );
  const tilemap = scene.make.tilemap({ data, tileWidth: map.tile, tileHeight: map.tile });
  tilemap.createLayer(0, tilemap.addTilesetImage(image, image)!, 0, 0);
}

function scramble(column: number, row: number): number {
  let n = Math.imul(column + 1, 374761393) ^ Math.imul(row + 1, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}
