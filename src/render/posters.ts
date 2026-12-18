import type Phaser from 'phaser';
import { topPosters, wholePoster, type Film } from '../core/films';
import type { Rect } from '../core/village';

/** Behind a poster whose shape is not quite the frame's, over the drawn one. */
const BACKING = '#2a2e52';

/**
 * Lays the posters of the top films over the drawn ones, the most popular in the first frame. A frame with no poster
 * to show, or whose picture does not arrive, keeps the drawn one. `at` is where the frames' own pixels begin.
 */
export function drawPosters(scene: Phaser.Scene, films: readonly Film[] | null, frames: readonly Rect[], at: { x: number; y: number }, depth: number): void {
  topPosters(films, frames.length).forEach((address, index) => {
    const frame = frames[index]!;
    const picture = new Image();
    // A canvas may only be drawn with another site's picture when that site allows it, which TMDB's does.
    picture.crossOrigin = 'anonymous';
    picture.onload = () => {
      // Shrunk here, smoothly, to the frame's own pixels: the village's art is stretched without smoothing.
      const key = `poster:${address}:${frame.width}x${frame.height}`;
      if (!scene.textures.exists(key)) {
        const canvas = scene.textures.createCanvas(key, frame.width, frame.height);
        if (!canvas) return;
        const { context } = canvas;
        context.fillStyle = BACKING;
        context.fillRect(0, 0, frame.width, frame.height);
        context.imageSmoothingQuality = 'high';
        const { x, y, width, height } = wholePoster(picture, { x: 0, y: 0, width: frame.width, height: frame.height });
        context.drawImage(picture, x, y, width, height);
        canvas.refresh();
      }
      scene.add.image(at.x + frame.x, at.y + frame.y, key).setOrigin(0).setDepth(depth);
    };
    // An address of its own. The list of films shows the same picture without asking for that leave, and a browser
    // may keep that copy for a year, and then refuses it here.
    picture.src = `${address}?village`;
  });
}
