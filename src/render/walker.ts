import type Phaser from 'phaser';
import type { Facing, Point } from '../core/village';

/** The rows of a walk sheet, in order; each has a step, the standing pose and the other step. */
const FACINGS = ['down', 'left', 'right', 'up'] as const;

const FRAMES_PER_SECOND = 8;
const FRAMES_PER_ROW = 3;
/** A character stands still this long after it last moved, so that one still frame does not restart the walk. */
const SETTLE_MS = 80;

/** Turns a sprite the way it is moved, and animates it while it moves. */
export class Walker {
  private readonly sheet: string;
  /** The same walk with an arm raised, if the character has one. */
  private readonly raised: string;
  /** Whether something is being held, which raises the arm from the next move on. */
  holding = false;
  readonly sprite: Phaser.GameObjects.Sprite;
  private current: Facing = 'down';
  private last: Point | null = null;
  private stillMs = 0;

  constructor(scene: Phaser.Scene, sheet: string, raised = sheet) {
    this.sheet = sheet;
    this.raised = raised;
    for (const each of new Set([sheet, raised])) {
      FACINGS.forEach((facing, row) => {
        scene.anims.create({
          key: `${each}:${facing}`,
          frames: scene.anims.generateFrameNumbers(each, { frames: [0, 1, 2, 1].map((column) => row * FRAMES_PER_ROW + column) }),
          frameRate: FRAMES_PER_SECOND,
          repeat: -1,
        });
      });
    }
    this.sprite = scene.add.sprite(0, 0, sheet, standing('down'));
  }

  private get shown(): string {
    return this.holding ? this.raised : this.sheet;
  }

  /** The way it looks now. */
  get facing(): Facing {
    return this.current;
  }

  /** The way of the frame shown, which after a turn is not the new way until the character stands still. */
  get shownFacing(): Facing {
    return FACINGS[Math.floor(Number(this.sprite.frame.name) / FRAMES_PER_ROW)]!;
  }

  /** Faces the viewer, standing still, as when lying on the back. */
  faceViewer(): void {
    this.current = 'down';
    this.sprite.stop().setTexture(this.shown, standing('down'));
  }

  /** Looks that way, which shows once the character stands still. */
  turn(facing: Facing): void {
    this.current = facing;
  }

  moveTo({ x, y }: Point, deltaMs: number): void {
    const dx = x - (this.last?.x ?? x);
    const dy = y - (this.last?.y ?? y);
    this.last = { x, y };
    // Lower on the map is nearer the viewer.
    this.sprite.setPosition(x, y).setDepth(y + this.sprite.height / 2);

    if (Math.hypot(dx, dy) > 0.01) {
      this.stillMs = 0;
      this.current = facingFor(dx, dy, this.current);
      this.sprite.play(`${this.shown}:${this.current}`, true);
    } else if ((this.stillMs += deltaMs) >= SETTLE_MS) {
      this.sprite.stop().setTexture(this.shown, standing(this.current));
    }
  }
}

function standing(facing: Facing): number {
  return FACINGS.indexOf(facing) * FRAMES_PER_ROW + 1;
}

/** The way of the longer part of a move; on an even diagonal, the way already faced if it is one of the two. */
function facingFor(dx: number, dy: number, current: Facing): Facing {
  const across: Facing = dx < 0 ? 'left' : 'right';
  const along: Facing = dy < 0 ? 'up' : 'down';
  const lean = Math.abs(dx) - Math.abs(dy);
  if (Math.abs(lean) > 0.01) return lean > 0 ? across : along;
  return current === along ? along : across;
}
