import Phaser from 'phaser';
import type { Point, Rect } from '../core/village';

/** Over the night's dark, under the rain and snow. */
const DEPTH = 1_000_000 - 2 - 0.4;
const WARM = 0xffcf70;
const GLOW = 'light-glow';
const POST = 'lamp-post';
const GLOW_SIZE = 64;
/** The lamp post's picture: its pole stands this tall, and its lantern is this wide. */
const POST_HEIGHT = 56;
const LANTERN = 10;
/** How far a lamp's glow reaches, and a window's beyond its edge, in map pixels. */
const LAMP_REACH = 110;
const WINDOW_REACH = 18;
const GLOW_ALPHA = 0.5;

/** Lamp posts, and the windows of the houses, which shine warm once it is dark. Drawn with no art. */
export class NightLights {
  private readonly fades: { show: (light: number) => void }[] = [];

  constructor(scene: Phaser.Scene, lamps: Point[], windows: Rect[]) {
    this.makeTextures(scene);
    for (const { x, y } of lamps) {
      // The post is the same by day, and stands on the ground at y; its lantern is the top few pixels.
      scene.add.image(x, y, POST).setOrigin(0.5, 1).setDepth(y);
      const top = y - POST_HEIGHT + LANTERN / 2;
      const glow = scene.add.image(x, top, GLOW).setDisplaySize(LAMP_REACH * 2, LAMP_REACH * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH);
      const lantern = scene.add.rectangle(x, top, LANTERN - 2, LANTERN - 2, WARM).setDepth(DEPTH);
      this.fades.push({ show: (light) => (glow.setAlpha(GLOW_ALPHA * light).setVisible(light > 0), lantern.setAlpha(light).setVisible(light > 0)) });
    }
    for (const { x, y, width, height } of windows) {
      const glow = scene.add
        .image(x + width / 2, y + height / 2, GLOW)
        .setDisplaySize(width + WINDOW_REACH * 2, height + WINDOW_REACH * 2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH);
      const pane = scene.add.rectangle(x, y, width, height, WARM).setOrigin(0, 0).setDepth(DEPTH);
      this.fades.push({ show: (light) => (glow.setAlpha(GLOW_ALPHA * light).setVisible(light > 0), pane.setAlpha(0.85 * light).setVisible(light > 0)) });
    }
  }

  /** How brightly everything shines, from 0 (off) to 1. */
  show(light: number): void {
    for (const fade of this.fades) fade.show(light);
  }

  private makeTextures(scene: Phaser.Scene): void {
    if (!scene.textures.exists(GLOW)) {
      const canvas = scene.textures.createCanvas(GLOW, GLOW_SIZE, GLOW_SIZE)!;
      const context = canvas.getContext();
      const gradient = context.createRadialGradient(GLOW_SIZE / 2, GLOW_SIZE / 2, 0, GLOW_SIZE / 2, GLOW_SIZE / 2, GLOW_SIZE / 2);
      gradient.addColorStop(0, 'rgba(255, 207, 112, 1)');
      gradient.addColorStop(1, 'rgba(255, 207, 112, 0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
      canvas.refresh();
    }
    if (!scene.textures.exists(POST)) {
      const graphics = scene.make.graphics({}, false);
      // A slim iron pole on a foot, and a lantern on top with a little cap.
      graphics.fillStyle(0x3b3d4a).fillRect(LANTERN / 2 - 1, LANTERN, 2, POST_HEIGHT - LANTERN - 2);
      graphics.fillRect(LANTERN / 2 - 3, POST_HEIGHT - 3, 6, 3);
      graphics.fillStyle(0x3b3d4a).fillRect(0, 0, LANTERN, LANTERN);
      graphics.fillStyle(0xd9d2b8).fillRect(1, 1, LANTERN - 2, LANTERN - 2);
      graphics.generateTexture(POST, LANTERN, POST_HEIGHT);
      graphics.destroy();
    }
  }
}
