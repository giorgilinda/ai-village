import Phaser from 'phaser';
import {
  createVillage,
  step,
  type Point,
  type VillageConfig,
  type VillageEvent,
  type VillageState,
} from '../core/village';

const GRASS_TILE = 100;
/** A longer gap, such as after switching tabs, must not jump the player across the map. */
const MAX_TICK_MS = 100;

/** Draws the core's state and forwards input to it. Holds no village rules of its own. */
export class VillageScene extends Phaser.Scene {
  private readonly config: VillageConfig;
  private readonly readMove: () => Point;
  private state: VillageState;
  private playerSprite!: Phaser.GameObjects.Container;
  private nameLabel!: Phaser.GameObjects.Text;
  private labelY = 0;

  constructor(config: VillageConfig, readMove: () => Point) {
    super('village');
    this.config = config;
    this.readMove = readMove;
    this.state = createVillage(config);
  }

  create(): void {
    const { map, player } = this.config;
    this.add.rectangle(0, 0, map.width, map.height, map.color).setOrigin(0);
    this.shadeGrass();

    const body = this.add.rectangle(0, 0, player.width, player.height, player.color);
    this.labelY = -player.height / 2 - 4;
    this.nameLabel = this.add
      .text(0, this.labelY, this.state.player.name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setResolution(window.devicePixelRatio);
    this.playerSprite = this.add.container(0, 0, [body, this.nameLabel]);
    this.advance([]);
  }

  update(_time: number, deltaMs: number): void {
    this.advance([
      { type: 'move', ...this.readMove() },
      { type: 'tick', dtMs: Math.min(deltaMs, MAX_TICK_MS) },
    ]);
  }

  /** A faint checkerboard, so that walking across open grass is visible. */
  private shadeGrass(): void {
    const { map } = this.config;
    const shade = this.add.graphics().fillStyle(0x000000, 0.05);
    for (let y = 0; y < map.height; y += GRASS_TILE) {
      for (let x = (y / GRASS_TILE) % 2 ? GRASS_TILE : 0; x < map.width; x += 2 * GRASS_TILE) {
        shade.fillRect(x, y, GRASS_TILE, GRASS_TILE);
      }
    }
  }

  private advance(events: VillageEvent[]): void {
    // Sent every time, so that resizing and rotating need no handling of their own.
    const viewport: VillageEvent = {
      type: 'viewport',
      width: this.scale.width,
      height: this.scale.height,
    };
    this.state = step(this.config, this.state, [viewport, ...events]);

    const { player, camera } = this.state;
    this.playerSprite.setPosition(player.x, player.y);
    // At the top edge the name slides down over the body instead of leaving the map.
    this.nameLabel.y = Math.max(this.labelY, this.nameLabel.height - player.y);
    this.cameras.main.setZoom(camera.zoom).centerOn(camera.x, camera.y);
  }
}
