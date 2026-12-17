import Phaser from 'phaser';
import type { Weather } from '../core/weather';

/** Over the birds, under the lettering. */
const DEPTH = 1_000_000 - 2;
const DROP = 'weather-drop';
const FLAKE = 'weather-flake';
/** Few and small, so that a phone keeps its frame rate. */
const MAX_PARTICLES = 150;
/** Average fall speeds, in map pixels per second. */
const RAIN_SPEED = 470;
const SNOW_SPEED = 60;
/** The night's wash of dark blue at its darkest. */
const NIGHT = { color: 0x0a1233, alpha: 0.55 };
/** The orange wash at sunrise and sunset, at its strongest halfway between day and night. */
const TWILIGHT = { color: 0xff8a3d, alpha: 0.3 };

/** A wash of colour over the whole view, per weather. */
const TINTS: Record<Weather, { color: number; alpha: number }> = {
  sun: { color: 0xffe9a8, alpha: 0.08 },
  rain: { color: 0x2c3e66, alpha: 0.25 },
  snow: { color: 0xdde8ff, alpha: 0.12 },
};

/** Rain, snow or a sunny tint over an area, drawn with no art. */
export class WeatherLayer {
  private readonly tint: Phaser.GameObjects.Rectangle;
  /** Over the sun's tint, under the rain and snow, which stay bright at night. */
  private readonly night: Phaser.GameObjects.Rectangle;
  private readonly twilight: Phaser.GameObjects.Rectangle;
  private dark = 0;
  private readonly rain: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly snow: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Where the drops and flakes start: a line along the top of the view, resized with it. */
  private readonly top = new Phaser.Geom.Rectangle(0, 0, 1, 1);
  private height = 0;
  private weather: Weather = 'sun';
  private shown = true;

  /** `mask` keeps it within a shape, such as a window; `tintScale` strengthens the tint, for glass that has a sunny sky painted on it. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: { mask?: Phaser.Display.Masks.GeometryMask; tintScale?: number } = {},
  ) {
    this.makeTexture(DROP, 2, 9, 0xbcd4ff);
    this.makeTexture(FLAKE, 3, 3, 0xffffff);
    this.tint = scene.add.rectangle(0, 0, 1, 1).setOrigin(0, 0).setDepth(DEPTH);
    this.night = scene.add.rectangle(0, 0, 1, 1).setOrigin(0, 0).setDepth(DEPTH - 0.5);
    this.twilight = scene.add.rectangle(0, 0, 1, 1).setOrigin(0, 0).setDepth(DEPTH - 0.6);
    for (const rectangle of [this.tint, this.night, this.twilight]) if (options.mask) rectangle.setMask(options.mask);
    this.rain = this.emitter(DROP, { speedY: { min: 420, max: 520 }, speedX: -40, frequency: 18, alpha: 0.7 });
    this.snow = this.emitter(FLAKE, {
      speedY: { min: 40, max: 80 },
      speedX: { min: -25, max: 25 },
      frequency: 60,
      alpha: { min: 0.7, max: 1 },
    });
    this.show('sun');
  }

  show(weather: Weather): void {
    this.weather = weather;
    this.apply();
  }

  /** How dark the night is, from 0 (day) to 1 (night). */
  setDark(dark: number): void {
    if (dark === this.dark) return;
    this.dark = dark;
    this.apply();
  }

  setShown(shown: boolean): void {
    if (shown === this.shown) return;
    this.shown = shown;
    this.apply();
  }

  /** Keeps the layer over this area, such as the part of the village the camera shows. */
  follow(view: Phaser.Geom.Rectangle): void {
    for (const rectangle of [this.tint, this.night, this.twilight]) rectangle.setPosition(view.x, view.y).setSize(view.width, view.height);
    this.top.width = view.width;
    for (const emitter of [this.rain, this.snow]) emitter.setPosition(view.x, view.y - 10);
    if (view.height === this.height) return;
    this.height = view.height;
    // Lives about as long as a fall from the top to the bottom of the view.
    this.rain.setParticleLifespan((view.height / RAIN_SPEED) * 1000 + 200);
    this.snow.setParticleLifespan((view.height / SNOW_SPEED) * 1000 + 200);
  }

  private apply(): void {
    const { shown } = this;
    const { color, alpha } = TINTS[this.weather];
    this.tint.setFillStyle(color, Math.min(1, alpha * (this.options.tintScale ?? 1))).setVisible(shown);
    this.night.setFillStyle(NIGHT.color, NIGHT.alpha * this.dark).setVisible(shown && this.dark > 0);
    const glow = Math.sin(Math.PI * this.dark);
    this.twilight.setFillStyle(TWILIGHT.color, TWILIGHT.alpha * glow).setVisible(shown && glow > 0.001);
    this.rain.setVisible(shown && this.weather === 'rain').setActive(shown && this.weather === 'rain');
    this.snow.setVisible(shown && this.weather === 'snow').setActive(shown && this.weather === 'snow');
  }

  private emitter(
    texture: string,
    config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
  ): Phaser.GameObjects.Particles.ParticleEmitter {
    // Phaser types the source more narrowly than a rectangle, which it accepts.
    const emitZone = { type: 'random', source: this.top } as unknown as Phaser.Types.GameObjects.Particles.EmitZoneData;
    const emitter = this.scene.add.particles(0, 0, texture, { ...config, emitZone, maxAliveParticles: MAX_PARTICLES }).setDepth(DEPTH);
    if (this.options.mask) emitter.setMask(this.options.mask);
    return emitter;
  }

  private makeTexture(key: string, width: number, height: number, color: number): void {
    if (this.scene.textures.exists(key)) return;
    const graphics = this.scene.make.graphics({}, false).fillStyle(color).fillRect(0, 0, width, height);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  }
}
