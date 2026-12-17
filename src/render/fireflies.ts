import Phaser from 'phaser';
import { fireflyAt, fireflyHomes, type FirefliesConfig } from '../core/fireflies';
import type { Point } from '../core/village';
import { ensureGlow, GLOW } from './night-lights';

/** Over the night's dark and the lights, under the rain and snow. */
const DEPTH = 1_000_000 - 2 - 0.3;
const GREEN = 0xd8ff7a;
/** How big the glow around a firefly is, in map pixels. */
const REACH = 26;
const GLOW_ALPHA = 0.7;

/** Small lights drifting over the lawns, each blinking on its own. */
export class Fireflies {
  private readonly flies: { home: Point; glow: Phaser.GameObjects.Image; spark: Phaser.GameObjects.Rectangle }[];

  constructor(
    scene: Phaser.Scene,
    config: FirefliesConfig,
    size: { width: number; height: number },
    private readonly seed: number,
    usable: (at: Point) => boolean,
  ) {
    ensureGlow(scene);
    this.flies = fireflyHomes(config.count, size, seed, usable).map((home) => ({
      home,
      glow: scene.add.image(0, 0, GLOW).setDisplaySize(REACH, REACH).setTint(GREEN).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH).setVisible(false),
      spark: scene.add.rectangle(0, 0, 2, 2, GREEN).setDepth(DEPTH).setVisible(false),
    }));
  }

  /** `level`, from 0 (none out) to 1 (all), is how many come out. */
  show(seconds: number, level: number): void {
    this.flies.forEach(({ home, glow, spark }, index) => {
      // The first ones come out first, and the last ones go in first.
      const out = level > 0 && index < Math.ceil(level * this.flies.length);
      const at = fireflyAt(home, index, this.seed, seconds);
      const brightness = out ? at.glow * level : 0;
      glow.setVisible(brightness > 0).setPosition(at.x, at.y).setAlpha(GLOW_ALPHA * brightness);
      spark.setVisible(brightness > 0).setPosition(at.x, at.y).setAlpha(brightness);
    });
  }
}
