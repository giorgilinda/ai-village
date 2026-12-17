import Phaser from 'phaser';
import { perchedAt, type PerchSpot, type Resting } from '../core/perching';

type Creature = 'bird' | 'owl' | 'bat';

interface Seat {
  spot: PerchSpot;
  sprite: Phaser.GameObjects.Sprite;
}

/** Birds sitting on the trees and roofs by day, owls on them and bats under them by night: one sprite for each perch. */
export class Perches {
  private readonly seats: Seat[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly resting: Record<Creature, Resting>,
    private readonly seed: number,
  ) {}

  /** A perch at a place of the map, drawn at this depth. */
  add(spot: PerchSpot, depth: number): void {
    const origin = spot.hang ? 0 : 1;
    const sprite = this.scene.add.sprite(spot.x, spot.y, this.resting.bird.image).setOrigin(0.5, origin).setDepth(depth).setVisible(false);
    this.seats.push({ spot, sprite });
  }

  /**
   * Whoever is on each perch `seconds` after the start. `dark` is the night's, from 0 to 1: each creature
   * fades out as the dark comes and the next fades in; `shown` is false indoors.
   */
  show(seconds: number, dark: number, shown: boolean): void {
    const night = dark >= 0.5;
    const presence = Math.abs(dark * 2 - 1);
    this.seats.forEach(({ spot, sprite }, slot) => {
      // Birds and owls sit; bats hang, and sleep through the day.
      const who: Creature | null = spot.hang ? (night ? 'bat' : null) : night ? 'owl' : 'bird';
      const resting = who && this.resting[who];
      const frames = resting ? Math.floor(this.scene.textures.get(resting.image).getSourceImage().width / resting.frame.width) : 0;
      const perched = resting && shown && presence > 0 ? perchedAt({ kinds: resting.kinds, frames }, slot, this.seed + (who === 'bird' ? 0 : who === 'owl' ? 1 : 2) * 1299709, seconds) : null;
      sprite.setVisible(perched !== null);
      if (!perched || !resting) return;
      sprite.setTexture(resting.image, perched.kind * frames + perched.frame).setFlipX(perched.flipped).setAlpha(presence);
    });
  }
}
