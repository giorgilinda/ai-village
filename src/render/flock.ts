import Phaser from 'phaser';
import { birdAt, type BirdsConfig } from '../core/birds';

/** Creatures of one kind crossing the sky now and then, a sprite for each slot, hidden until its creature is in the sky. */
export class Flock {
  private readonly sprites: Phaser.GameObjects.Sprite[];

  constructor(
    scene: Phaser.Scene,
    private readonly config: BirdsConfig,
    private readonly mapWidth: number,
    private readonly seed: number,
    depth: number,
  ) {
    const perRow = Math.floor(scene.textures.get(config.image).getSourceImage().width / config.frame.width);
    for (let kind = 0; kind < config.kinds; kind++) {
      scene.anims.create({
        key: this.key(kind),
        frames: scene.anims.generateFrameNumbers(config.image, { start: kind * perRow, end: kind * perRow + perRow - 1 }),
        frameRate: config.framesPerSecond,
        repeat: -1,
      });
    }
    this.sprites = Array.from({ length: config.slots }, () => scene.add.sprite(0, 0, config.image).setDepth(depth).setVisible(false));
  }

  /** Where each is `seconds` after the start; `presence`, from 0 (none) to 1, is how much of them is there to see. */
  fly(seconds: number, presence: number): void {
    this.sprites.forEach((sprite, slot) => {
      const bird = presence > 0 ? birdAt(this.config, this.mapWidth, slot, this.seed, seconds) : null;
      sprite.setVisible(bird !== null);
      if (!bird) return;
      sprite.setPosition(bird.x, bird.y).setFlipX(bird.flipped).setAlpha(presence);
      const key = this.key(bird.kind);
      if (sprite.anims.currentAnim?.key !== key) sprite.play({ key, startFrame: slot });
    });
  }

  private key(kind: number): string {
    return `${this.config.image}:${kind}`;
  }
}
