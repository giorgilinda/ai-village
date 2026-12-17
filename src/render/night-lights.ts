import Phaser from 'phaser';
import type { VillageConfig, LitWindow } from '../core/village';

/** Over the night's dark, under the rain and snow. */
const DEPTH = 1_000_000 - 2 - 0.4;
const WARM = 0xffcf70;
export const GLOW = 'light-glow';
const GLOW_SIZE = 64;
/** How far a lamp's glow reaches, and a window's beyond its edge, in map pixels. */
const LAMP_REACH = 110;
const WINDOW_REACH = 18;
const GLOW_ALPHA = 0.5;
/** The frames of a lamp's picture: off, on, and the same two under snow. */
const LAMP_ON = 1;
const LAMP_SNOWY = 2;
/** From this much light on, a lamp's lantern is shown lit. */
const LIT_FROM = 0.4;

/** A soft round glow, as a picture made once: warm at the middle and clear at the edge. */
export function ensureGlow(scene: Phaser.Scene): void {
  if (scene.textures.exists(GLOW)) return;
  const canvas = scene.textures.createCanvas(GLOW, GLOW_SIZE, GLOW_SIZE)!;
  const context = canvas.getContext();
  const gradient = context.createRadialGradient(GLOW_SIZE / 2, GLOW_SIZE / 2, 0, GLOW_SIZE / 2, GLOW_SIZE / 2, GLOW_SIZE / 2);
  gradient.addColorStop(0, 'rgba(255, 207, 112, 1)');
  gradient.addColorStop(1, 'rgba(255, 207, 112, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  canvas.refresh();
  canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

/** Lamp posts, and the windows of the houses, which shine warm once it is dark. */
export class NightLights {
  private readonly fades: { show: (light: number) => void }[] = [];
  private readonly posts: Phaser.GameObjects.Sprite[] = [];

  constructor(scene: Phaser.Scene, lamps: NonNullable<VillageConfig['map']['lamps']> | undefined, windows: LitWindow[]) {
    ensureGlow(scene);
    if (lamps) {
      for (const { x, y } of lamps.at) {
        // The post stands on the ground at y, the same by day; at night its lantern is lit.
        this.posts.push(scene.add.sprite(x, y, lamps.image).setOrigin(0.5, 1).setDepth(y));
        const top = y - lamps.frame.height + lamps.lantern.y;
        const glow = scene.add.image(x + lamps.lantern.x - lamps.frame.width / 2, top, GLOW).setDisplaySize(LAMP_REACH * 2, LAMP_REACH * 2).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH);
        this.fades.push({ show: (light) => glow.setAlpha(GLOW_ALPHA * light).setVisible(light > 0) });
      }
    }
    for (const { x, y, width, height, round } of windows) {
      const glow = scene.add
        .image(x + width / 2, y + height / 2, GLOW)
        .setDisplaySize(width + WINDOW_REACH * 2, height + WINDOW_REACH * 2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH);
      const pane = round
        ? scene.add.ellipse(x + width / 2, y + height / 2, width, height, WARM).setDepth(DEPTH)
        : scene.add.rectangle(x, y, width, height, WARM).setOrigin(0, 0).setDepth(DEPTH);
      this.fades.push({ show: (light) => (glow.setAlpha(GLOW_ALPHA * light).setVisible(light > 0), pane.setAlpha(0.85 * light).setVisible(light > 0)) });
    }
  }

  /** How brightly everything shines, from 0 (off) to 1; `snowy` puts snow on the lamp posts. */
  show(light: number, snowy: boolean): void {
    for (const fade of this.fades) fade.show(light);
    for (const post of this.posts) post.setFrame((snowy ? LAMP_SNOWY : 0) + (light >= LIT_FROM ? LAMP_ON : 0));
  }
}
