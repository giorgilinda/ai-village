import Phaser from 'phaser';
import {
  areaRect,
  findBuilding,
  step,
  type Point,
  type Size,
  type VillageConfig,
  type VillageEvent,
  type VillageState,
} from '../core/village';
import type { ShowLabel } from './building-label';
import type { ShowChat } from './chat-panel';
import type { ShowLanguage } from './language-toggle';

const GRASS_TILE = 100;
/** A longer gap, such as after switching tabs, must not jump the player across the map. */
const MAX_TICK_MS = 100;

interface CharacterSprite {
  container: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  labelY: number;
}

/** The HTML laid over the canvas. */
export interface Overlays {
  showLabel: ShowLabel;
  showChat: ShowChat;
  showLanguage: ShowLanguage;
}

/** Draws the core's state and forwards input to it. Holds no village rules of its own. */
export class VillageScene extends Phaser.Scene {
  private readonly config: VillageConfig;
  private readonly readMove: () => Point;
  private readonly overlays: Overlays;
  /** Taps and chat input since the last step. */
  private pending: VillageEvent[] = [];
  private state: VillageState;
  private playerSprite!: CharacterSprite;
  private followerSprite!: CharacterSprite;
  private squareName?: Phaser.GameObjects.Text;
  /** By building id. */
  private readonly buildingNames = new Map<string, Phaser.GameObjects.Text>();

  constructor(config: VillageConfig, initial: VillageState, readMove: () => Point, overlays: Overlays) {
    super('village');
    this.config = config;
    this.readMove = readMove;
    this.overlays = overlays;
    this.state = initial;
  }

  create(): void {
    const { map, player, follower } = this.config;
    this.add.rectangle(0, 0, map.width, map.height, map.color).setOrigin(0);
    this.shadeGrass();
    this.drawPaths();
    this.drawSquare();
    this.drawBuildings();

    // The player is added last, to be drawn over the follower.
    this.followerSprite = this.addCharacter(follower, this.state.follower.name);
    this.playerSprite = this.addCharacter(player, this.state.player.name);
    // The name is tappable too, to give a finger more to hit.
    for (const part of this.followerSprite.container.list) {
      part.setInteractive().on('pointerdown', () => this.send({ type: 'tapFollower' }));
    }
    this.advance([]);
  }

  /** Queues input from outside the canvas for the next step. */
  send(event: VillageEvent): void {
    this.pending.push(event);
  }

  update(_time: number, deltaMs: number): void {
    this.advance([
      ...this.pending.splice(0),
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

  /** A rectangle with its name above the head. */
  private addCharacter(body: Size & { color: number }, name: string): CharacterSprite {
    const rectangle = this.add.rectangle(0, 0, body.width, body.height, body.color);
    const labelY = -body.height / 2 - 4;
    const label = this.addName(0, labelY, name).setOrigin(0.5, 1);
    return { container: this.add.container(0, 0, [rectangle, label]), label, labelY };
  }

  private placeCharacter({ container, label, labelY }: CharacterSprite, { x, y }: Point): void {
    container.setPosition(x, y);
    // At the top edge the name slides down over the body instead of leaving the map.
    label.y = Math.max(labelY, label.height - y);
  }

  private drawPaths(): void {
    const { map } = this.config;
    for (const path of map.paths) {
      const { x, y, width, height } = areaRect(this.config, path);
      this.add.rectangle(x, y, width, height, map.pathColor).setOrigin(0);
    }
  }

  private drawSquare(): void {
    const { square } = this.config.map;
    if (!square) return;
    const { x, y, width, height } = areaRect(this.config, square.area);
    this.add.rectangle(x, y, width, height, square.color).setOrigin(0);
    // Named near its top edge, clear of a player standing in the middle.
    this.squareName = this.addName(x + width / 2, y + 8, this.state.captions.square!).setOrigin(0.5, 0);
    this.drawFountain();
  }

  /** A stone basin of water with a spout in the middle. */
  private drawFountain(): void {
    const fountain = this.config.map.square?.fountain;
    if (!fountain) return;
    const { x, y, width, height } = areaRect(this.config, fountain.area);
    this.add.rectangle(x, y, width, height, fountain.color).setOrigin(0);
    this.add.rectangle(x + width / 2, y + height / 2, width - 16, height - 16, fountain.water);
    this.add.rectangle(x + width / 2, y + height / 2, width / 5, height / 5, fountain.color);
  }

  private drawBuildings(): void {
    for (const building of this.config.buildings) {
      const { x, y, width, height } = areaRect(this.config, building.area);
      this.add
        .rectangle(x, y, width, height, building.color)
        .setOrigin(0)
        .setInteractive()
        .on('pointerdown', () => this.send({ type: 'tap', building: building.id }));
      const name = this.addName(x + width / 2, y + height / 2, this.state.captions.buildings[building.id]!)
        .setOrigin(0.5)
        .setAlign('center')
        .setWordWrapWidth(width - 16);
      this.buildingNames.set(building.id, name);
    }
  }

  private addName(x: number, y: number, name: string): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, name, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setResolution(window.devicePixelRatio);
  }

  /** Puts the label above its building, or below it when the player is above and would be covered. */
  private placeLabel(): void {
    const { label, camera, player } = this.state;
    const building = findBuilding(this.config, label?.building);
    if (!label || !building) return this.overlays.showLabel(null);
    const { x, y, width, height } = areaRect(this.config, building.area);
    const below = player.y < y;
    this.overlays.showLabel({
      ...label,
      x: (x + width / 2 - camera.x) * camera.zoom + this.scale.width / 2,
      y: ((below ? y + height : y) - camera.y) * camera.zoom + this.scale.height / 2,
      below,
    });
  }

  /** Rewrites the painted text, which Phaser redraws only when it changes. */
  private showLanguageText(): void {
    const { captions, language, player } = this.state;
    this.playerSprite.label.setText(player.name);
    this.squareName?.setText(captions.square ?? '');
    for (const [id, name] of this.buildingNames) name.setText(captions.buildings[id]!);
    this.overlays.showLanguage(language, captions.languageToggle);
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
    this.placeCharacter(this.playerSprite, player);
    this.placeCharacter(this.followerSprite, this.state.follower);
    this.cameras.main.setZoom(camera.zoom).centerOn(camera.x, camera.y);
    this.placeLabel();
    this.showLanguageText();
    this.overlays.showChat(this.state.chat);
  }
}
