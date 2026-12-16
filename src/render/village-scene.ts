import Phaser from 'phaser';
import { createVillage, step, type VillageConfig, type VillageState } from '../core/village';

const GRASS_COLOR = 0x6ab04c;

/** Draws the core's state. Holds no village rules of its own. */
export class VillageScene extends Phaser.Scene {
  private readonly config: VillageConfig;
  private state: VillageState;
  private player!: Phaser.GameObjects.Container;

  constructor(config: VillageConfig) {
    super('village');
    this.config = config;
    this.state = createVillage(config);
  }

  create(): void {
    const { map, player } = this.config;
    this.add.rectangle(0, 0, map.width, map.height, GRASS_COLOR).setOrigin(0);

    const body = this.add.rectangle(0, 0, player.width, player.height, player.color);
    const label = this.add
      .text(0, -player.height / 2 - 4, this.state.player.name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setResolution(window.devicePixelRatio);
    this.player = this.add.container(0, 0, [body, label]);
    this.draw();
  }

  update(_time: number, deltaMs: number): void {
    this.state = step(this.config, this.state, [{ type: 'tick', dtMs: deltaMs }]);
    this.draw();
  }

  private draw(): void {
    const { x, y } = this.state.player;
    this.player.setPosition(x, y);
    // Recentring every frame also keeps the player in view after a resize or rotation.
    this.cameras.main.centerOn(x, y);
  }
}
