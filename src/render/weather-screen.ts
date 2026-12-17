import Phaser from 'phaser';
import type { ScreenLayout } from '../core/instruments';
import { SKIES } from '../core/weather';
import { CARDS, type Screen } from '../core/weather-screen';

const HEADER = 0x1e4660;
const CARD = 0x183246;
const CARD_EDGE = 0x2c526c;
const TEXT = { bright: '#e4eef6', soft: '#bdcdd8', dim: '#85a2bf' };
/** Over the room's picture, under whoever walks in front of it. */
const DEPTH = -0.5;
/** The lettering is drawn larger than it shows, so that it stays sharp when the camera zooms in. */
const SHARPNESS = 3;

/** The forecast on the big screen of a weather room, drawn over the dark glass of the art. */
export class WeatherScreen {
  private readonly title: Phaser.GameObjects.Text;
  private readonly date: Phaser.GameObjects.Text;
  private readonly now: { icon: Phaser.GameObjects.Image; temperature: Phaser.GameObjects.Text; text: Phaser.GameObjects.Text; wind: Phaser.GameObjects.Text };
  private readonly cards: { panel: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; icon: Phaser.GameObjects.Image; range: Phaser.GameObjects.Text }[];
  /** What the screen says when nothing is known. */
  private readonly message: Phaser.GameObjects.Text;

  /** `origin` is where the room's own pixels begin, in the map's. */
  constructor(
    private readonly scene: Phaser.Scene,
    origin: number,
    layout: ScreenLayout,
  ) {
    const { header, title, date, now, cards, icons } = layout;
    scene.add.rectangle(origin + header.x, header.y, header.width, header.height, HEADER).setOrigin(0).setDepth(DEPTH);
    this.title = this.text(origin + title.x, title.y, TEXT.bright);
    this.date = this.text(origin + date.x, date.y, TEXT.bright).setOrigin(1, 0);
    this.now = {
      icon: this.icon(origin + now.icon.x, now.icon.y, icons.large.image),
      temperature: this.text(origin + now.temperature.x, now.temperature.y, TEXT.bright),
      text: this.text(origin + now.text.x, now.text.y, TEXT.dim),
      wind: this.text(origin + now.wind.x, now.wind.y, TEXT.dim),
    };
    const { first, pitch } = cards;
    this.cards = Array.from({ length: CARDS }, (_, at) => {
      const x = origin + first.x + at * pitch;
      const middle = x + first.width / 2;
      return {
        panel: scene.add.rectangle(x, first.y, first.width, first.height, CARD).setStrokeStyle(1, CARD_EDGE).setOrigin(0).setDepth(DEPTH),
        label: this.text(middle, first.y + cards.label, TEXT.soft).setOrigin(0.5, 0),
        icon: this.icon(middle - icons.small.size / 2, first.y + cards.icon, icons.small.image),
        range: this.text(middle, first.y + cards.range, TEXT.soft).setOrigin(0.5, 0),
      };
    });
    this.message = this.text(origin + header.x + header.width / 2, first.y + first.height / 2, TEXT.dim).setOrigin(0.5);
  }

  private text(x: number, y: number, color: string): Phaser.GameObjects.Text {
    return this.scene.add
      .text(x, y, '', { fontFamily: 'system-ui, sans-serif', fontSize: '10px', color })
      .setResolution(window.devicePixelRatio * SHARPNESS)
      .setDepth(DEPTH);
  }

  private icon(x: number, y: number, image: string): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, image, 0).setOrigin(0).setDepth(DEPTH);
  }

  show({ title, date, now, cards, message }: Screen): void {
    this.title.setText(title);
    this.date.setText(date);
    this.message.setText(message ?? '');
    this.now.icon.setVisible(now !== undefined);
    if (now) {
      this.now.icon.setFrame(SKIES.indexOf(now.sky));
      this.now.temperature.setText(now.temperature);
      this.now.text.setText(now.text);
      this.now.wind.setText(now.wind);
    } else {
      for (const text of [this.now.temperature, this.now.text, this.now.wind]) text.setText('');
    }
    this.cards.forEach(({ panel, label, icon, range }, at) => {
      const card = cards[at];
      for (const part of [panel, label, icon, range]) part.setVisible(card !== undefined);
      if (!card) return;
      label.setText(card.label);
      icon.setFrame(SKIES.indexOf(card.sky));
      range.setText(card.range);
    });
  }
}
