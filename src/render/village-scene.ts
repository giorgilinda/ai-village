import Phaser from 'phaser';
import {
  areaRect,
  findBuilding,
  step,
  tileArea,
  type ImageName,
  type Point,
  type VillageConfig,
  type VillageEvent,
  type VillageState,
} from '../core/village';
import { FENCE_PIECES, fenceImage, fencePieces } from '../core/fence';
import type { ShowLabel } from './building-label';
import { assetUrl } from './asset-url';
import type { ShowChat } from './chat-panel';
import { drawGround } from './ground';
import type { ShowLanguage } from './language-toggle';
import { Walker } from './walker';

/** Over everything that is sorted by how far down the map it is. */
const NAME_DEPTH = 1_000_000;
const FOUNTAIN_FRAMES_PER_SECOND = 6;
/** A longer gap, such as after switching tabs, must not jump the player across the map. */
const MAX_TICK_MS = 100;

interface Character {
  walker: Walker;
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
  private playerSprite!: Character;
  private followerSprite!: Character;
  /** By director id. */
  private readonly directorSprites = new Map<string, Character>();
  private squareName?: Phaser.GameObjects.Text;
  private gateSprite?: Phaser.GameObjects.Image;
  /** By building id. */
  private readonly buildingNames = new Map<string, Phaser.GameObjects.Text>();

  constructor(config: VillageConfig, initial: VillageState, readMove: () => Point, overlays: Overlays) {
    super('village');
    this.config = config;
    this.readMove = readMove;
    this.overlays = overlays;
    this.state = initial;
  }

  preload(): void {
    const { map, buildings, player, follower } = this.config;
    const { square, trees, ground, fence, gate } = map;
    const stills = [
      ground.image,
      square?.image,
      trees?.image,
      gate?.closedImage,
      gate?.openImage,
      ...(fence ? FENCE_PIECES.map(fenceImage) : []),
      ...buildings.map((building) => building.image),
    ];
    for (const name of stills) {
      if (name) this.load.image(name, assetUrl(name));
    }
    const sheet = (name: ImageName, frameWidth: number, frameHeight: number): void => {
      this.load.spritesheet(name, assetUrl(name), { frameWidth, frameHeight });
    };
    sheet(player.sheet, player.width, player.height);
    sheet(follower.sheet, follower.width, follower.height);
    for (const director of this.config.directors) sheet(director.sheet, director.width, director.height);
    if (square?.fountain) {
      const { width, height } = areaRect(this.config, square.fountain.area);
      sheet(square.fountain.image, width, height);
    }
  }

  create(): void {
    const { player, follower } = this.config;
    // The art, all loaded by now, is stretched without smoothing; the lettering drawn later is not.
    for (const key of this.textures.getTextureKeys()) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    drawGround(this, this.config);
    this.drawSquare();
    this.drawBuildings();
    this.drawTrees();
    this.drawFence();

    for (const director of this.config.directors) {
      const character = this.addCharacter(director, director.name);
      this.directorSprites.set(director.id, character);
      for (const part of [character.walker.sprite, character.label]) {
        part.setInteractive().on('pointerdown', () => this.send({ type: 'tapDirector', id: director.id }));
      }
    }
    // The player is added last, to be drawn over the follower when they are level.
    this.followerSprite = this.addCharacter(follower, this.state.follower.name);
    this.playerSprite = this.addCharacter(player, this.state.player.name);
    // The name is tappable too, to give a finger more to hit.
    for (const part of [this.followerSprite.walker.sprite, this.followerSprite.label]) {
      part.setInteractive().on('pointerdown', () => this.send({ type: 'tapFollower' }));
    }
    this.advance([], 0);
  }

  /** Queues input from outside the canvas for the next step. */
  send(event: VillageEvent): void {
    this.pending.push(event);
  }

  update(_time: number, deltaMs: number): void {
    const dtMs = Math.min(deltaMs, MAX_TICK_MS);
    this.advance([...this.pending.splice(0), { type: 'move', ...this.readMove() }, { type: 'tick', dtMs }], dtMs);
  }

  /** A walking figure with its name above the head. */
  private addCharacter(body: { sheet: ImageName; height: number }, name: string): Character {
    const walker = new Walker(this, body.sheet);
    const labelY = -body.height / 2 - 4;
    const label = this.addName(0, 0, name).setOrigin(0.5, 1);
    return { walker, label, labelY };
  }

  private placeCharacter({ walker, label, labelY }: Character, at: Point, deltaMs: number): void {
    walker.moveTo(at, deltaMs);
    // At the top edge the name slides down over the body instead of leaving the map.
    label.setPosition(at.x, Math.max(at.y + labelY, label.height));
  }

  private drawSquare(): void {
    const { square } = this.config.map;
    if (!square) return;
    const { x, y, width } = areaRect(this.config, square.area);
    this.add.image(x, y, square.image).setOrigin(0);
    // Named near its top edge, clear of a player standing in the middle.
    this.squareName = this.addName(x + width / 2, y + 8, this.state.captions.square!).setOrigin(0.5, 0);
    this.drawFountain();
  }

  private drawFountain(): void {
    const fountain = this.config.map.square?.fountain;
    if (!fountain) return;
    const { x, y } = areaRect(this.config, fountain.area);
    this.anims.create({
      key: fountain.image,
      frames: this.anims.generateFrameNumbers(fountain.image, {}),
      frameRate: FOUNTAIN_FRAMES_PER_SECOND,
      repeat: -1,
    });
    this.add.sprite(x, y, fountain.image).setOrigin(0).play(fountain.image);
  }

  private drawBuildings(): void {
    for (const building of this.config.buildings) {
      const { x, y, width, height } = areaRect(this.config, building.area);
      this.add
        .image(x, y, building.image)
        .setOrigin(0)
        .setInteractive()
        .on('pointerdown', () => this.send({ type: 'tap', building: building.id }));
      // Under the building, to leave its front in view.
      const name = this.addName(x + width / 2, y + height, this.state.captions.buildings[building.id]!)
        .setOrigin(0.5, 0)
        .setAlign('center')
        .setWordWrapWidth(width - 16);
      this.buildingNames.set(building.id, name);
    }
  }

  /** Each stands in the middle of its tile and rises above it, partly hiding whoever is behind. */
  private drawTrees(): void {
    const { trees } = this.config.map;
    for (const tile of trees?.at ?? []) {
      const { x, y, width, height } = areaRect(this.config, tileArea(tile));
      this.add.image(x + width / 2, y + height / 2, trees!.image).setOrigin(0.5, 1).setDepth(y + height / 2);
    }
  }

  /** Each piece stands on the bottom of its tile and rises above it, hiding whoever is behind. */
  private drawFence(): void {
    const { fence, gate, tile } = this.config.map;
    if (!fence) return;
    for (const { tile: at, piece } of fencePieces(fence, tile, gate)) {
      const bottom = (at.row + 1) * tile;
      this.add.image(at.column * tile, bottom, fenceImage(piece)).setOrigin(0, 1).setDepth(bottom);
    }
    if (gate) this.gateSprite = this.add.image(gate.at.x, gate.at.y + (gate.sink ?? 0), gate.closedImage).setOrigin(0.5, 1).setDepth(gate.at.y);
    this.gateSprite?.setInteractive().on('pointerdown', () => this.send({ type: 'toggleGate' }));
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
      .setResolution(window.devicePixelRatio)
      .setDepth(NAME_DEPTH);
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

  private advance(events: VillageEvent[], deltaMs: number): void {
    // Sent every time, so that resizing and rotating need no handling of their own.
    const viewport: VillageEvent = {
      type: 'viewport',
      width: this.scale.width,
      height: this.scale.height,
    };
    this.state = step(this.config, this.state, [viewport, ...events]);

    const { player, camera } = this.state;
    this.placeCharacter(this.playerSprite, player, deltaMs);
    this.placeCharacter(this.followerSprite, this.state.follower, deltaMs);
    for (const director of this.state.directors) {
      const character = this.directorSprites.get(director.id)!;
      character.walker.turn(director.facing);
      this.placeCharacter(character, director, deltaMs);
    }
    const { gate } = this.config.map;
    if (gate) this.gateSprite?.setTexture(this.state.gateOpen ? gate.openImage : gate.closedImage);
    this.cameras.main.setZoom(camera.zoom).centerOn(camera.x, camera.y);
    this.placeLabel();
    this.showLanguageText();
    this.overlays.showChat(this.state.chat);
  }
}
