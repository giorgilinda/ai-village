import Phaser from 'phaser';
import {
  areaRect,
  tableDirectors,
  isPaved,
  OPENING_MS,
  lawnAt,
  radioMakesWay,
  speakerDistance,
  step,
  tileArea,
  tileAt,
  type Animation,
  type Facing,
  type Poses,
  type BuildingConfig,
  type ImageName,
  type KoiPond,
  type Language,
  type OutdoorSpeaker,
  type Overlay,
  type Point,
  type Seated,
  type VillageConfig,
  type VillageEvent,
  type VillageState,
} from '../core/village';
import type { BirdsConfig } from '../core/birds';
import { firefliesAfter, firefliesWanted } from '../core/fireflies';
import { minuteHandAngle } from '../core/clock';
import { meeting, type Seat } from '../core/interior';
import { koiAt, type Pond, type Swim } from '../core/koi';
import { DYED_PARTS, DYES, HANDFULS, PROPS, SITTING_PHONE, dyeFor, dyePixels, handfulFor, handfulImage, heldOffset, propImage, propsFor, seasonOf, skinPixels, type Dye, type Handful, type Prop } from '../core/props';
import { leaveTrail, noTrail, printFrame, type Trail } from '../core/footprints';
import { lightAt } from '../core/lights';
import { darknessAfter, darknessAt } from '../core/night';
import { coverAfter, snowy } from '../core/snow';
import { puddleAlpha, puddleFrame, puddleLook, raining, wetAfter, type PuddleSize } from '../core/puddles';
import { FENCE_PIECES, fenceImage, fencePieces } from '../core/fence';
import {
  ANEMOMETER_FRAMES,
  barometerFrame,
  beaconBlinks,
  ROOM_NEEDLE_FRAMES,
  rainGaugeFrame,
  spinFps,
  thermometerFrame,
  vaneFrame,
  type Instruments,
} from '../core/instruments';
import { CALM_CONDITIONS, type Conditions } from '../core/weather';
import { screenFrom } from '../core/weather-screen';
import { assetUrl } from './asset-url';
import type { ShowChat } from './chat-panel';
import type { Cinema } from '../core/cinemas';
import type { Passage, ReadingKind } from '../core/books';
import { DRINKS, DRINKS_SHEET, ICECREAM_ICON, SERVING_MS, type Order } from '../core/drinks';
import type { News } from '../core/news';
import type { Film, FilmDetails } from '../core/films';
import type { Question } from '../core/quiz';
import { drawGround } from './ground';
import { drawPosters } from './posters';
import { Fireflies } from './fireflies';
import { Flock } from './flock';
import { Perches } from './perches';
import { Walker } from './walker';
import { NightLights } from './night-lights';
import { WeatherLayer } from './weather-layer';
import { WeatherScreen } from './weather-screen';

/** Over everything that is sorted by how far down the map it is. */
const NAME_DEPTH = 1_000_000;
/** Above every character and roof, under the lettering. */
const BIRD_DEPTH = NAME_DEPTH - 1;
/** The rooms are drawn this far to the east of the village, out of its way: the player is moved there to go inside. */
const ROOM_ORIGIN = 10_000;
/**
 * Where the middle of a drink's icon is in the hand of someone standing, from the middle of their figure, and of someone
 * sitting, from the middle of its bottom edge. From behind no hand is seen.
 */
const DRINK_IN_HAND: Record<'standing' | 'sitting', Partial<Record<Facing, Point>>> = {
  standing: { down: { x: 0, y: 3 }, left: { x: -10, y: 0 }, right: { x: 10, y: 0 } },
  sitting: { down: { x: 0, y: -18 }, left: { x: -10, y: -22 }, right: { x: 10, y: -22 } },
};
/** Each room has a place of its own, this far from the last, wider than any room. */
const ROOM_STRIDE = 1_000;
/** How far below the top of a pole the flag starts, in map pixels. */
const FLAG_DROP = 6;
const FOUNTAIN_FRAMES_PER_SECOND = 8;
/** Just over what it covers: the art, and the trees' own depth. */
const OVER = 0.001;
/** On the ground: over the grass and the square, under every character. */
const PILE_DEPTH = 0.5;
const PRINT_DEPTH = 0.6;
/** Over the snow and its piles, under the prints. */
const PUDDLE_DEPTH = 0.55;
/** Over the building and its snow. */
const INSTRUMENT_DEPTH = 2 * OVER;
/** The beacon's lit and dark frames each last this long. */
const BLINK_MS = 500;
/** The singing bowl rings through its frames this many times a second. */
const BOWL_FRAMES_PER_SECOND = 4;
/** And for this long, in milliseconds, before it rests. */
const BOWL_RING_MS = 2500;
/** Light falls over the seats and whoever is in them. */
const PROJECTION_LIGHT_DEPTH = 10_000;
/** The mat under the player, over the room's floor and the bowl, under everyone who walks. */
const MAT_DEPTH = -0.4;
/** The koi of a room's pond, over its picture and under the bowl. */
const POND_DEPTH = -0.9;
/** Lying on the back, the body sits a little lower than it stood. */
const LYING_DROP = 4;
/** The rows of a sitting sheet, two frames each, and how long each frame lasts. */
const SIT_ROWS: Record<Facing, number> = { down: 0, left: 1, right: 2, up: 3 };
const SIT_FRAME_MS = 1000;
/** An open newspaper in someone's hands, standing or sitting, facing the viewer or to the left; two frames each. */
const PAPERS = {
  stand: { down: 'newspaper-read-stand-down-2f.png', left: 'newspaper-read-stand-left-2f.png' },
  sit: { down: 'newspaper-read-sit-down-2f.png', left: 'newspaper-read-sit-left-2f.png' },
};
const PAPER_SHEETS = [...Object.values(PAPERS.stand), ...Object.values(PAPERS.sit)];
/** The colour of the thumbs on the newspaper sheets. */
const PAPER_THUMB = '#d6a07a';
/** How long each frame of a newspaper lasts. */
const PAPER_FRAME_MS = 2000;
/** A pixel of the raised hand on the holding sheets, in the standing frame that faces the viewer. */
const HAND = { x: 16, y: 31, frame: 1 };
/** Moving this far, in room pixels, gets the player up from their mat. */
const STAND_UP_DISTANCE = 3;
/** A longer gap, such as after switching tabs, must not jump the player across the map. */
const MAX_TICK_MS = 100;
/** How many screen pixels to a map pixel the menu board's small names are drawn with. */
const MENU_RESOLUTION = 6;

/** Over the original art, from nothing to all as snow settles. */
type Snowy = Phaser.GameObjects.Image | Phaser.Tilemaps.TilemapLayer;

interface Character {
  /** Whom the props are chosen for. */
  id: string;
  /** What was ordered, in the hand or on the table, hidden until served. */
  cup: Phaser.GameObjects.Sprite;
  /** Hidden until a newspaper is being read. */
  paper: Phaser.GameObjects.Sprite;
  /** Hidden until worn, by prop. */
  props: Map<Prop, Phaser.GameObjects.Sprite>;
  /** What is carried about, hidden while the hands are empty. */
  hand: Phaser.GameObjects.Sprite;
  /** The sheets of what can be held, by name, as they look in this character's hand. */
  held: ReadonlyMap<ImageName, ImageName>;
  walker: Walker;
  /** The sitting figure and what it holds, hidden until it sits; none for one without sitting sheets. */
  seat?: { figure: Phaser.GameObjects.Sprite; held: Phaser.GameObjects.Sprite; poses: Poses };
  /** From the middle of the body to the feet. */
  halfHeight: number;
  trail: Trail;
  /** One for each print the trail can hold, hidden until used. */
  prints: Phaser.GameObjects.Sprite[];
  label: Phaser.GameObjects.Text;
  labelY: number;
}

/** The sprites of a weather house's instruments. */
interface InstrumentSprites {
  thermometer: Phaser.GameObjects.Sprite;
  barometer: Phaser.GameObjects.Sprite;
  vane: Phaser.GameObjects.Sprite;
  anemometer: Phaser.GameObjects.Sprite;
  rainGauge: Phaser.GameObjects.Sprite;
  beacon: Phaser.GameObjects.Sprite;
  board: Phaser.GameObjects.Sprite;
  cells: Instruments['board']['cells'];
  /** The building's top left. */
  origin: Point;
}

/** The HTML laid over the canvas. */
export interface Overlays {
  /** The art is loading: how much of it is in, from 0 to 1. */
  loading: (progress: number) => void;
  /** The art is in and the village is drawn. */
  loaded: () => void;
  /** Someone is in a room whose art is not in yet (true), or it has come in (false). */
  waiting: (waiting: boolean) => void;
  showChat: ShowChat;
  /** Called on every frame with the room the player is in, if any; the spa's timers live only while they are in the spa.
   * Answers whether a breathing session is being done, for the player to lie on a mat. */
  showSpa: (place: string | null) => boolean;
  /**
   * Called on every frame with the room, whether quiet is wanted and how far the speaker is; answers whether the radio is
   * being heard.
   */
  showRadio: (place: string | null, quiet: boolean, distance: number) => boolean;
  /** A speaker of the radio's, indoors or out, has been tapped. */
  openRadio: () => void;
  /** The radio's director has been tapped, and may be asked for a station. */
  lookUpRadio: () => void;
  /** A quiz question is wanted; answers with null when none can be had. */
  nextQuestion: () => Promise<Question | null>;
  /** The films of the chosen city's country are wanted; answers with null when they cannot be had. */
  fetchFilms: () => Promise<Film[] | null>;
  /** The cinemas of the chosen city are wanted; answers with null when they cannot be had. */
  fetchCinemas: () => Promise<Cinema[] | null>;
  /** The list of cinemas to show, if it is open. */
  showCinemas: (cinemas: VillageState['cinemas']) => void;
  /** The details of a film are wanted, by the film's id; answers with null when they cannot be had. */
  fetchDetails: (film: number) => Promise<FilmDetails | null>;
  /** A passage to read for that many minutes is wanted; answers with null when it cannot be had. */
  fetchPassage: (language: Language, minutes: number, kind: ReadingKind, book?: string) => Promise<Passage | null>;
  /** The passage to read, if it is open. */
  showReading: (reading: VillageState['reading']) => void;
  /** The news of the chosen city are wanted; answers with null when the newspaper is not available. */
  fetchNews: () => Promise<News | null>;
  /** The newspaper to show, if it is open. */
  showNewspaper: (newspaper: VillageState['newspaper']) => void;
  /** The search for books, if it is open. */
  showBookSearch: (search: VillageState['bookSearch']) => void;
  /** Whether the lengths to read a picked book for are on offer. */
  showBookChoice: (open: boolean) => void;
  /** The café's menu, if it is open. */
  showOrderChoice: (open: boolean) => void;
  /** The films showing as the village loads, for its posters. */
  nowShowing: Promise<Film[] | null>;
  /** The list of films to show, or the one chosen from it, if it is open. */
  showFilms: (films: VillageState['films'], filters: VillageState['filmFilters'], place: string | null) => void;
  /** The trailer to show over the room's screen, if one is projected. */
  showProjection: (projection: VillageState['projection']) => void;
  /** The weather of the chosen city; never rejects, and is calm when it cannot be known. */
  weather: Promise<Conditions>;
  /** The village's city, as the screen of a weather room names it. */
  city: () => string;
}

/** Draws the core's state and forwards input to it. Holds no village rules of its own. */
export class VillageScene extends Phaser.Scene {
  private readonly config: VillageConfig;
  private readonly readMove: () => Point;
  private readonly overlays: Overlays;
  /** Taps and chat input since the last step. */
  private pending: VillageEvent[] = [];
  /** A quiz question is on its way. */
  private fetchingQuestion = false;
  private fetchingFilms = false;
  private fetchingCinemas = false;
  private fetchingNews = false;
  private fetchingHeadlines = false;
  /** The length of the passage being fetched, if one is on its way. */
  private fetchingPassage: number | null = null;
  /** The film whose details have been asked for and not yet answered. */
  private fetchingDetails: number | null = null;
  private state: VillageState;
  private playerSprite!: Character;
  /** The book shown opening while the player settles to read. */
  private bookIcon!: Phaser.GameObjects.Text;
  private followerSprite!: Character;
  /** By director id. */
  private readonly directorSprites = new Map<string, Character>();
  private weatherLayer!: WeatherLayer;
  private nightLights!: NightLights;
  /** One for each window of each room. */
  private readonly windowLayers: WeatherLayer[] = [];
  private conditions = CALM_CONDITIONS;
  /** How dark the night is, from 0 to 1; it follows the sun of the city, or what is being tried. */
  private dark = 0;
  private forcedNight: boolean | null = null;
  private readonly instruments: InstrumentSprites[] = [];
  /** The needles of the barometers on the walls of the weather rooms. */
  private readonly needles: Phaser.GameObjects.Sprite[] = [];
  /** The minute hands of the clocks in the rooms. */
  private readonly clockHands: Phaser.GameObjects.Image[] = [];
  /** The names written on the menu board, each squeezed into its width. */
  private readonly menuNames: { text: Phaser.GameObjects.Text; order: Order; width: number }[] = [];
  /** What can be seen on the counter while it is being served, each where it goes in its room. */
  private readonly counterCups: { sprite: Phaser.GameObjects.Sprite; at: Point }[] = [];
  /** The singing bowls of the spa rooms, and for how many more milliseconds each rings. */
  private readonly bowls: { sprite: Phaser.GameObjects.Sprite; frames: number; ringMs: number }[] = [];
  /** What moves while the radio plays: the dials stay on show when it stops, the rest does not. */
  private readonly radioDials: Phaser.GameObjects.Sprite[] = [];
  private readonly radioParts: Phaser.GameObjects.Sprite[] = [];
  private readonly speakers: { sprite: Phaser.GameObjects.Sprite; still: ImageName; playing: ImageName }[] = [];
  private radioHeard = false;
  /** The beams over a cinema, as opaque as the night is dark. */
  private readonly searchlights: Phaser.GameObjects.Sprite[] = [];
  /** The koi of the ponds outside, each swimming round its own. */
  private readonly koi: { sprite: Phaser.GameObjects.Sprite; pond: Pond; swim: Swim }[] = [];
  /** The directors' sitting figures, by director id, drawn in place of the walking ones while they rest. */
  private readonly seatedSprites = new Map<string, Phaser.GameObjects.Sprite>();
  /** The mat the player lies on, which of the four it is, and where they lay down, in room pixels; they get up by moving. */
  private lying: { at: Point; mat: Phaser.GameObjects.Image; index: number } | null = null;
  /** Whether a breathing session was on in the last frame. */
  private wasBreathing = false;
  /** The mats rolled up along the wall of a spa room, in the order of the sheet. */
  private readonly rolledMats: Phaser.GameObjects.Sprite[] = [];
  /** The forecast on the big screen of each weather room. */
  private readonly screens: WeatherScreen[] = [];
  /** How far the anemometer's cups have turned, in frames. */
  private cupTurn = 0;
  private clockMs = 0;
  /** How much snow lies, from 0 to 1; it settles and melts slowly. */
  private cover = 0;
  private readonly snowLayers: Snowy[] = [];
  /** How wet the ground is, from 0 to 1; puddles form as rain goes on, and dry up slowly. */
  private wet = 0;
  private readonly puddles: { size: PuddleSize; look: number; damp: Phaser.GameObjects.Sprite; top: Phaser.GameObjects.Sprite }[] = [];
  /** The village without what only snow brings, for the rules while none lies. */
  private readonly bare: VillageConfig;
  private readonly season = seasonOf(new Date());
  private gateSprite?: Phaser.GameObjects.Image;
  /** The birds of the day and the owls and bats of the night, crossing the sky. */
  private flocks: { flock: Flock; night: boolean }[] = [];
  private perches?: Perches;
  private fireflies?: Fireflies;
  /** How many fireflies are out, from 0 to 1. */
  private fireflyLevel = 0;
  /** Seconds since the start, as of the last frame. */
  private seconds = 0;
  private lastDeltaMs = 0;
  /** Different each visit, so the birds do not repeat. */
  private readonly birdSeed = Math.floor(Math.random() * 2 ** 31);
  /** Draws what each character carries about, anew on each visit. */
  private readonly handSeed = Math.floor(Math.random() * 2 ** 31);
  /** Seen only while something is projected. */
  private readonly projectionLights: Phaser.GameObjects.Sprite[] = [];
  /** By building id. */
  private readonly buildingNames = new Map<string, Phaser.GameObjects.Text>();

  constructor(config: VillageConfig, initial: VillageState, readMove: () => Point, overlays: Overlays) {
    super('village');
    this.config = config;
    this.readMove = readMove;
    this.overlays = overlays;
    this.state = initial;
    const { snow, ...map } = config.map;
    this.bare = { ...config, map };
  }

  /** Whether the rooms are drawn; until then, going in shows the loading screen. */
  private roomsReady = false;
  private resolveRooms: () => void = () => undefined;
  private readonly roomsDrawn = new Promise<void>((resolve) => {
    this.resolveRooms = resolve;
  });

  preload(): void {
    this.load.on('progress', this.overlays.loading);
    const { map, buildings, player, follower } = this.config;
    const { square, trees, ground, fence, gate, snow } = map;
    const stills = [
      ...(snow ? [snow.ground, snow.trees, snow.fountain, ...Object.values(snow.buildings)] : []),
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
    for (const body of [player, follower, ...this.config.directors]) {
      const poses = this.config.poses?.[body.sheet];
      if (poses) for (const name of [poses.holding, poses.sit, poses.sitHolding]) sheet(name, body.width, body.height);
    }
    sheet(SITTING_PHONE, player.width, player.height);
    sheet(DRINKS_SHEET.image, DRINKS_SHEET.size, DRINKS_SHEET.size);
    for (const name of PAPER_SHEETS) sheet(name, player.width, player.height);
    for (const item of HANDFULS) {
      for (const sitting of [false, true]) sheet(handfulImage(item, sitting), player.width, player.height);
    }
    // The props are drawn on the walk sheets' frames, so they are as large as the player's.
    for (const prop of PROPS) sheet(propImage(prop), player.width, player.height);
    for (const director of this.config.directors) {
      sheet(director.sheet, director.width, director.height);
      if (director.seated) sheet(director.seated.sheet, director.width, director.height);
    }
    if (map.ambient) {
      const { smoke, flag } = map.ambient;
      this.load.image(map.ambient.pole, assetUrl(map.ambient.pole));
      for (const { image, frame } of [smoke, flag]) sheet(image, frame.width, frame.height);
    }
    for (const { decor } of buildings) {
      const { instruments, koi, chime, radio, lights, searchlights } = decor ?? {};
      for (const { animation } of [...(lights ?? []), ...(searchlights ? [searchlights] : [])]) {
        sheet(animation.image, animation.frame.width, animation.frame.height);
      }
      if (radio) {
        const { still, playing, snow, sound } = radio.speaker;
        for (const name of [still, snow.still]) this.load.image(name, assetUrl(name));
        for (const { animation } of [radio.dial, ...radio.playing, ...sound, { animation: playing }, { animation: snow.playing }]) {
          sheet(animation.image, animation.frame.width, animation.frame.height);
        }
      }
      if (koi) sheet(koi.image, koi.frame.width, koi.frame.height);
      if (chime) sheet(chime.animation.image, chime.animation.frame.width, chime.animation.frame.height);
      if (!instruments) continue;
      const { board, ...strips } = instruments;
      for (const { image, frame } of [board, ...Object.values(strips)]) sheet(image, frame.width, frame.height);
    }
    if (map.puddles) sheet(map.puddles.image, map.puddles.frame.width, map.puddles.frame.height);
    if (snow) {
      for (const { image, frame } of [snow.snowmen, snow.piles, snow.footprints]) sheet(image, frame.width, frame.height);
    }
    for (const { image, frame } of [...(map.birds ? [map.birds] : []), ...(map.nightBirds ?? [])]) sheet(image, frame.width, frame.height);
    for (const { image, frame } of map.perching ? Object.values(map.perching) : []) sheet(image, frame.width, frame.height);
    if (map.lamps) sheet(map.lamps.image, map.lamps.frame.width, map.lamps.frame.height);
    if (square?.fountain) {
      const { width, height } = areaRect(this.config, square.fountain.area);
      sheet(square.fountain.image, width, height);
    }
  }

  /** The art of the rooms, which is only wanted once someone goes in, so the village does not wait for it. */
  private loadRooms(): void {
    const { buildings } = this.config;
    const sheet = (name: ImageName, frameWidth: number, frameHeight: number): void => {
      this.load.spritesheet(name, assetUrl(name), { frameWidth, frameHeight });
    };
    for (const { interior } of buildings) {
      if (!interior) continue;
      for (const image of [interior.screen?.image, ...new Set(interior.furniture?.map(({ image }) => image))]) {
        if (image) this.load.image(image, assetUrl(image));
      }
      if (interior.kit) for (const { image } of meeting(interior.kit, interior.kit.maxDirectors).pieces) this.load.image(image, assetUrl(image));
      this.load.image(interior.image, assetUrl(interior.image));
      const { screen, needle } = interior.instruments ?? {};
      if (screen) for (const { image, size } of [screen.icons.large, screen.icons.small]) sheet(image, size, size);
      if (needle) sheet(needle.image, needle.frame.width, needle.frame.height);
      if (interior.clockHand) this.load.image(interior.clockHand.image, assetUrl(interior.clockHand.image));
      if (interior.radio) this.load.image(interior.radio.speaker.still, assetUrl(interior.radio.speaker.still));
      for (const { animation } of [...(interior.loops ?? []), ...(interior.projectionLights ?? [])]) sheet(animation.image, animation.frame.width, animation.frame.height);
      const played = interior.radio ? [interior.radio.speaker.playing, ...[...interior.radio.playing, ...interior.radio.sound].map(({ animation }) => animation)] : [];
      for (const animation of [interior.bowl?.animation, interior.pond?.animation, ...played]) {
        if (animation) sheet(animation.image, animation.frame.width, animation.frame.height);
      }
      if (interior.mats) {
        const { image, frame, rolled } = interior.mats;
        sheet(image, frame.width, frame.height);
        sheet(rolled.image, rolled.frame.width, rolled.frame.height);
      }
      for (const { image, frame } of interior.fire ? [interior.fire.flames, interior.fire.glow] : []) {
        sheet(image, frame.width, frame.height);
      }
    }
  }

  create(): void {
    const { player, follower } = this.config;
    this.dyeProps();
    // The ice cream alone, out of its holding sheet, to stand on a table.
    this.textures.get(handfulImage('icecream')).add('icon', 0, ICECREAM_ICON.x, ICECREAM_ICON.y, ICECREAM_ICON.width, ICECREAM_ICON.height);
    // The art, all loaded by now, is stretched without smoothing; the lettering drawn later is not.
    for (const key of this.textures.getTextureKeys()) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    drawGround(this, this.config, this.config.map.ground.image).setDepth(-3);
    this.drawSquare();
    this.drawBirds();
    this.drawBuildings();
    this.drawTrees();
    this.drawPerches();
    this.drawFence();
    this.drawSnow();
    this.drawPuddles();

    for (const director of this.config.directors) {
      const character = this.addCharacter(director, director.name, director.id);
      this.directorSprites.set(director.id, character);
      const seat = director.seated ? this.addSeat(director.seated) : undefined;
      if (seat) this.seatedSprites.set(director.id, seat);
      for (const part of [character.walker.sprite, character.label, ...(seat ? [seat] : []), ...(character.seat ? [character.seat.figure] : [])]) {
        part.setInteractive().on('pointerdown', () => {
          // The radio's director has the id of its house.
          if (director.id === 'radio') this.overlays.lookUpRadio();
          this.send({ type: 'tapDirector', id: director.id });
        });
      }
    }
    // The player is added last, to be drawn over the follower when they are level.
    this.followerSprite = this.addCharacter(follower, this.state.follower.name, 'follower');
    this.playerSprite = this.addCharacter(player, this.state.player.name, 'player');
    this.bookIcon = this.add.text(0, 0, '📖', { fontSize: '24px' }).setOrigin(0.5, 1).setResolution(window.devicePixelRatio).setDepth(NAME_DEPTH).setVisible(false);
    // The name is tappable too, to give a finger more to hit.
    const { walker, label, seat } = this.followerSprite;
    for (const part of [walker.sprite, label, ...(seat ? [seat.figure] : [])]) {
      part.setInteractive().on('pointerdown', () => this.send({ type: 'tapFollower' }));
    }
    this.weatherLayer = new WeatherLayer(this);
    this.nightLights = new NightLights(
      this,
      this.config.map.lamps,
      this.config.buildings.flatMap((building) => {
        const picture = this.pictureAt(building);
        return (building.litWindows ?? []).map((window) => ({ ...window, x: window.x + picture.x, y: window.y + picture.y }));
      }),
    );
    this.drawFireflies();
    void this.overlays.weather.then((conditions) => this.showConditions(conditions));
    // The posters in the rooms need the rooms.
    void Promise.all([this.overlays.nowShowing, this.roomsDrawn]).then(([films]) => this.showPosters(films));
    this.advance([], 0);
    this.overlays.loaded();
    this.loadRooms();
    this.load.once('complete', () => this.finishRooms());
    this.load.start();
  }

  /** The rooms, once their art is in: drawn, and shown what the village already shows. */
  private finishRooms(): void {
    for (const key of this.textures.getTextureKeys()) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.drawRooms();
    this.drawWindowWeather();
    this.showConditions(this.conditions);
    this.roomsReady = true;
    this.overlays.waiting(false);
    this.resolveRooms();
  }

  /** The films' posters over the drawn ones, on the fronts and in the rooms. */
  private showPosters(films: Film[] | null): void {
    for (const building of this.config.buildings) {
      const { id, posterFrames, interior } = building;
      // Over the snow's copy of the front.
      if (posterFrames) drawPosters(this, films, posterFrames, this.pictureAt(building), INSTRUMENT_DEPTH);
      if (interior?.posterFrames) drawPosters(this, films, interior.posterFrames, { x: this.roomOrigin(id), y: 0 }, -0.5);
    }
  }

  /** Forces night or day to try them out, or null to follow the city's sun again. */
  forceNight(night: boolean | null): void {
    this.forcedNight = night;
  }

  /** Shows these conditions instead of the real ones, to try them out. */
  showConditions(conditions: Conditions): void {
    this.conditions = conditions;
    for (const layer of [this.weatherLayer, ...this.windowLayers]) layer.show(conditions.weather);
    for (const sprites of this.instruments) this.showInstruments(sprites);
    this.showNeedles();
    this.showScreens();
  }

  /** The big screens tell the forecast in the language of the village. */
  private showScreens(): void {
    const screen = screenFrom(this.conditions, this.overlays.city(), this.state.language);
    for (const big of this.screens) big.show(screen);
  }

  /** The wall barometers read the pressure; with no reading, the needle is left out. */
  private showNeedles(): void {
    const frame = barometerFrame(this.conditions.air.hPa, ROOM_NEEDLE_FRAMES);
    for (const sprite of this.needles) {
      sprite.setVisible(frame !== null);
      if (frame !== null) sprite.setFrame(frame);
    }
  }

  /** Where a room's own pixels begin, in the map's. */
  private roomOrigin(place: string): number {
    const rooms = this.config.buildings.filter(({ interior }) => interior);
    return ROOM_ORIGIN + ROOM_STRIDE * rooms.findIndex(({ id }) => id === place);
  }

  /** What each dial reads; the cups and the beacon move with the clock instead, in `turnInstruments`. */
  private showInstruments({ thermometer, barometer, vane, rainGauge, board, cells, origin }: InstrumentSprites): void {
    const { weather, celsius, air } = this.conditions;
    // A dial with no reading is left blank.
    for (const [sprite, frame] of [
      [thermometer, thermometerFrame(celsius)],
      [barometer, barometerFrame(air.hPa)],
      [vane, vaneFrame(air.windFrom)],
    ] as const) {
      sprite.setVisible(frame !== null);
      if (frame !== null) sprite.setFrame(frame);
    }
    rainGauge.setFrame(rainGaugeFrame(air, weather));
    board.setPosition(origin.x + cells[weather].x, origin.y + cells[weather].y);
  }

  private turnInstruments(deltaMs: number): void {
    this.clockMs += deltaMs;
    const hand = Phaser.Math.DegToRad(minuteHandAngle(new Date()));
    for (const sprite of this.clockHands) sprite.setRotation(hand);
    this.cupTurn += (spinFps(this.conditions.air.windKmh) * deltaMs) / 1000;
    const lit = beaconBlinks(this.conditions.weather) && Math.floor(this.clockMs / BLINK_MS) % 2 === 1;
    for (const { anemometer, beacon } of this.instruments) {
      anemometer.setFrame(Math.floor(this.cupTurn) % ANEMOMETER_FRAMES);
      beacon.setFrame(lit ? 1 : 0);
    }
  }

  /** Queues input from outside the canvas for the next step. */
  send(event: VillageEvent): void {
    this.pending.push(event);
  }

  update(time: number, deltaMs: number): void {
    this.seconds = time / 1000;
    const dtMs = Math.min(deltaMs, MAX_TICK_MS);
    this.turnInstruments(dtMs);
    this.turnBowls(dtMs);
    this.turnKoi();
    this.advance([...this.pending.splice(0), { type: 'move', ...this.readMove() }, { type: 'tick', dtMs }], dtMs);
  }

  /** The chair someone sits on, in the map's pixels, where their room is drawn. */
  private chairOf(who: string, shift: number): Seat | undefined {
    const seat = this.state.sitting[who];
    return seat && { ...seat, figure: { ...seat.figure, x: seat.figure.x + shift }, ...(seat.cup && { cup: { ...seat.cup, x: seat.cup.x + shift } }) };
  }

  /** A copy of each coloured prop's sheet in each dye, on the same frames. */
  private dyeProps(): void {
    const { width, height } = this.config.player;
    for (const prop of PROPS.filter((each) => DYED_PARTS[each])) {
      const source = this.textures.get(propImage(prop)).getSourceImage() as HTMLImageElement;
      for (const dye of Object.keys(DYES) as Dye[]) {
        this.addRecoloured(`${propImage(prop)}:${dye}`, source, width, height, (pixels) => dyePixels(pixels, prop, dye));
      }
    }
  }

  /** A copy of a sheet with its pixels changed, on the same frames. */
  private addRecoloured(key: string, source: HTMLImageElement, frameWidth: number, frameHeight: number, recolour: (pixels: Uint8ClampedArray) => void): void {
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(source, 0, 0);
    const data = context.getImageData(0, 0, canvas.width, canvas.height);
    recolour(data.data);
    context.putImageData(data, 0, 0);
    // A canvas does for an image here, though the types ask for one.
    this.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth, frameHeight });
  }

  /**
   * The sheet of something held, with the thumb in the holder's skin, taken from the raised hand of their own figure
   * standing and facing the viewer. Made once for each skin.
   */
  private inHandOf(image: ImageName, holding: ImageName | undefined, thumb?: string): ImageName {
    const hand = holding && this.textures.getPixel(HAND.x, HAND.y, holding, HAND.frame);
    if (!hand) return image;
    const skin = Phaser.Display.Color.RGBToString(hand.red, hand.green, hand.blue);
    const key = `${image}:${skin}`;
    if (!this.textures.exists(key)) {
      const { width, height } = this.config.player;
      const source = this.textures.get(image).getSourceImage() as HTMLImageElement;
      this.addRecoloured(key, source, width, height, (pixels) => skinPixels(pixels, skin, thumb));
    }
    return key;
  }

  /** A walking figure with its name above the head. */
  private addCharacter(body: { sheet: ImageName; height: number }, name: string, id: string): Character {
    const poses = this.config.poses?.[body.sheet];
    const walker = new Walker(this, body.sheet, poses?.holding);
    const seat = poses
      ? { poses, figure: this.add.sprite(0, 0, poses.sit).setOrigin(0.5, 1).setVisible(false), held: this.add.sprite(0, 0, SITTING_PHONE).setOrigin(0.5, 1).setVisible(false) }
      : undefined;
    const held = new Map<ImageName, ImageName>(
      [propImage('phone'), SITTING_PHONE, ...HANDFULS.flatMap((item) => [handfulImage(item), handfulImage(item, true)])].map((image) => [
        image,
        this.inHandOf(image, poses?.holding),
      ]),
    );
    for (const image of PAPER_SHEETS) held.set(image, this.inHandOf(image, poses?.holding, PAPER_THUMB));
    const props = new Map<Prop, Phaser.GameObjects.Sprite>();
    const dye = dyeFor(id, new Date());
    for (const prop of PROPS) {
      const image = DYED_PARTS[prop] ? `${propImage(prop)}:${dye}` : (held.get(propImage(prop)) ?? propImage(prop));
      props.set(prop, this.add.sprite(0, 0, image).setVisible(false));
    }
    const hand = this.add.sprite(0, 0, handfulImage(HANDFULS[0])).setVisible(false);
    const labelY = -body.height / 2 - 4;
    const label = this.addName(0, 0, name).setOrigin(0.5, 1);
    const { footprints } = this.config.map.snow ?? {};
    const prints = footprints
      ? Array.from({ length: footprints.max }, () => this.add.sprite(0, 0, footprints.image).setDepth(PRINT_DEPTH).setVisible(false))
      : [];
    const paper = this.add.sprite(0, 0, PAPERS.stand.down).setVisible(false);
    const cup = this.add.sprite(0, 0, DRINKS_SHEET.image).setVisible(false);
    return { id, cup, props, hand, held, paper, walker, seat, halfHeight: body.height / 2, trail: noTrail, prints, label, labelY };
  }

  /** standing is the middle of the feet; the figure is drawn up from there. Outdoors is in the village, not a room. */
  private placeCharacter(character: Character, position: Point, deltaMs: number, outdoors: boolean, holding: readonly Prop[] = [], chair?: Seat, carrying?: Handful): void {
    const reads = this.state.papers.includes(character.id);
    const { id, props, hand, held: inHand, walker, seat, label, labelY } = character;
    const sitting = seat && chair;
    // Someone sitting is where their chair has them, drawn from the bottom of the figure.
    const standing = sitting ? { x: chair.figure.x, y: chair.figure.y - this.config.feet / 2 } : position;
    const at = { x: standing.x, y: standing.y - (character.halfHeight - this.config.feet / 2) };
    const worn = [...propsFor(id, this.conditions, this.season, !outdoors), ...holding];
    // The phone and the umbrella take the hand that would carry anything else.
    const busy = worn.includes('phone') || worn.includes('umbrella');
    const had = this.state.served[id];
    const onTable = had !== undefined && sitting && chair.cup !== undefined;
    // What was ordered and is not on a table is held: ice cream like any other, and a had as its icon.
    const ordered = had === 'icecream' && !onTable ? 'icecream' : null;
    // A newspaper takes both hands.
    const item = busy || reads ? null : carrying ?? (had ? ordered : handfulFor(id, this.clockMs, this.handSeed, this.conditions.celsius, this.season));
    const holdsIcon = had !== undefined && had !== 'icecream' && !onTable && !busy && !reads && !carrying;
    walker.holding = busy || item !== null || holdsIcon;
    // Turned towards the viewer, so that the page is seen.
    if (reads && walker.facing === 'up') walker.turn('down');
    walker.moveTo(at, deltaMs);
    this.leaveFootprints(character, at, deltaMs, outdoors);
    const { sprite } = walker;
    sprite.setVisible(!sitting);
    // Where the phone or a handful goes to be in the hand; nowhere to be seen from behind.
    const grip = heldOffset(walker.shownFacing, false);
    for (const [prop, overlay] of props) {
      const offset = prop === 'phone' ? grip : { x: 0, y: 0 };
      // Each is drawn on the figure's own frame, just in front of it, the umbrella last.
      overlay
        .setVisible(!sitting && worn.includes(prop) && offset !== null)
        .setPosition(sprite.x + (offset?.x ?? 0), sprite.y + (offset?.y ?? 0))
        .setFrame(sprite.frame.name)
        .setDepth(sprite.depth + 0.01 * (PROPS.indexOf(prop) + 1));
    }
    hand.setVisible(!sitting && item !== null && grip !== null);
    if (item && grip) {
      // Over whatever is worn.
      hand
        .setTexture(inHand.get(handfulImage(item))!, sprite.frame.name)
        .setPosition(sprite.x + grip.x, sprite.y + grip.y)
        .setDepth(sprite.depth + 0.01 * (PROPS.length + 1));
    }
    if (seat) {
      // An umbrella is put away indoors, so whoever sits has the phone or the thing carried about.
      const held = holding.includes('phone') ? SITTING_PHONE : item && handfulImage(item, true);
      seat.figure.setVisible(chair !== undefined);
      const seatGrip = chair ? heldOffset(chair.facing, true) : null;
      seat.held.setVisible(held !== null && seatGrip !== null);
      if (chair) {
        const raised = held !== null || holdsIcon;
        const frame = SIT_ROWS[chair.facing] * 2 + (Math.floor(this.clockMs / SIT_FRAME_MS) % 2);
        const bottom = { x: standing.x, y: standing.y + this.config.feet / 2 };
        seat.figure.setTexture(raised ? seat.poses.sitHolding : seat.poses.sit, frame).setPosition(bottom.x, bottom.y).setDepth(chair.figure.depth);
        if (held && seatGrip) seat.held.setTexture(inHand.get(held)!, frame).setPosition(bottom.x + seatGrip.x, bottom.y + seatGrip.y).setDepth(chair.figure.depth + 0.01);
      }
    }
    this.showPaper(character, reads, chair);
    this.showOrder(character, had, onTable ? chair?.cup : undefined, holdsIcon, chair);
    // At the top edge the name slides down over the body instead of leaving the map.
    label.setPosition(at.x, Math.max(at.y + labelY, label.height));
  }

  /** What was ordered, on the table of whoever sits at one, or else a drink's icon in their hand. */
  private showOrder({ cup, walker, seat }: Character, had: Order | undefined, table: Seat['cup'], held: boolean, chair?: Seat): void {
    if (had && table) {
      this.showOrderIcon(cup, had).setPosition(table.x, table.y).setDepth(table.depth).setVisible(true);
      return;
    }
    const sitting = seat && chair;
    const figure = sitting ? seat.figure : walker.sprite;
    const grip = DRINK_IN_HAND[sitting ? 'sitting' : 'standing'][sitting ? chair.facing : walker.shownFacing];
    cup.setVisible(held && grip !== undefined);
    if (had && held && grip) this.showOrderIcon(cup, had).setPosition(figure.x + grip.x, figure.y + grip.y).setDepth(figure.depth + 0.01 * (PROPS.length + 1));
  }

  /** The icon of something ordered. */
  private showOrderIcon(sprite: Phaser.GameObjects.Sprite, order: Order): Phaser.GameObjects.Sprite {
    return order === 'icecream' ? sprite.setTexture(handfulImage('icecream'), 'icon') : sprite.setTexture(DRINKS_SHEET.image, DRINKS.indexOf(order));
  }

  /** What is on the counter while it is being served. */
  private showServing(): void {
    const { order, place } = this.state;
    const serving = order && order.ms < SERVING_MS ? [order.player, order.follower] : [];
    for (const [index, { sprite, at }] of this.counterCups.entries()) {
      const each = serving[index];
      sprite.setVisible(each !== undefined);
      if (each && place) this.showOrderIcon(sprite, each).setPosition(this.roomOrigin(place) + at.x, at.y);
    }
  }

  /** The newspaper over the figure of someone reading one; behind it for one seen from behind. */
  private showPaper({ paper, held: inHand, walker, seat }: Character, reads: boolean, chair?: Seat): void {
    paper.setVisible(reads);
    if (!reads) return;
    const sitting = seat && chair;
    const figure = sitting ? seat.figure : walker.sprite;
    const facing = sitting ? chair.facing : walker.shownFacing;
    const sheets = sitting ? PAPERS.sit : PAPERS.stand;
    const sheet = facing === 'left' || facing === 'right' ? sheets.left : sheets.down;
    paper
      .setTexture(inHand.get(sheet)!, Math.floor(this.clockMs / PAPER_FRAME_MS) % 2)
      .setOrigin(figure.originX, figure.originY)
      .setFlipX(facing === 'right')
      .setPosition(figure.x, figure.y)
      .setDepth(figure.depth + (facing === 'up' ? -0.01 : 0.01 * (PROPS.length + 2)));
  }

  /** Prints on the snow, only outdoors and off the paths, once most of the snow has settled. */
  private leaveFootprints(character: Character, at: Point, deltaMs: number, outdoors: boolean): void {
    const footprints = this.config.map.snow?.footprints;
    if (!footprints) return;
    const feet = { x: at.x, y: at.y + character.halfHeight };
    const onSnow = outdoors && this.cover >= 0.5 && !isPaved(this.config, tileAt(this.config, feet));
    character.trail = leaveTrail(character.trail, onSnow ? feet : null, character.walker.facing, deltaMs, footprints);
    character.prints.forEach((sprite, slot) => {
      const print = character.trail.prints[slot];
      sprite.setVisible(print !== undefined);
      if (print) sprite.setPosition(print.x, print.y).setFrame(printFrame(print, footprints)).setAlpha(this.cover);
    });
  }

  /** The snow's copy of the art, each over its original and invisible until snow settles. */
  private drawSnow(): void {
    const { snow, trees, square } = this.config.map;
    if (!snow) return;
    const over = (image: Phaser.GameObjects.Image): void => void this.snowLayers.push(image);
    this.snowLayers.push(drawGround(this, this.config, snow.ground).setDepth(-2));
    for (const building of this.config.buildings) {
      const image = snow.buildings[building.id];
      if (!image) continue;
      const { x, y } = this.pictureAt({ ...building, image });
      over(this.add.image(x, y, image).setOrigin(0).setDepth(OVER));
    }
    if (square?.fountain) {
      const { x, y } = areaRect(this.config, square.fountain.area);
      over(this.add.image(x, y, snow.fountain).setOrigin(0).setDepth(OVER));
    }
    for (const tile of trees?.at ?? []) {
      const { x, y, width, height } = areaRect(this.config, tileArea(tile));
      over(this.add.image(x + width / 2, y + height / 2, snow.trees).setOrigin(0.5, 1).setDepth(y + height / 2 + OVER));
    }
    for (const { column, row, frame } of snow.snowmen.at) {
      const { x, y, width, height } = areaRect(this.config, tileArea({ column, row }));
      over(this.add.image(x + width / 2, y + height / 2, snow.snowmen.image, frame).setOrigin(0.5, 1).setDepth(y + height / 2));
    }
    for (const { x, y, frame } of snow.piles.at) {
      over(this.add.image(x, y, snow.piles.image, frame).setDepth(PILE_DEPTH));
    }
    this.showCover();
  }

  private drawPuddles(): void {
    const { puddles } = this.config.map;
    if (!puddles) return;
    for (const { x, y, size, look } of puddles.at) {
      const sprite = (): Phaser.GameObjects.Sprite => this.add.sprite(x, y, puddles.image).setDepth(PUDDLE_DEPTH).setVisible(false);
      this.puddles.push({ size, look, damp: sprite().setDepth(PUDDLE_DEPTH), top: sprite().setDepth(PUDDLE_DEPTH + OVER) });
    }
  }

  /** The damp ground, then water (or ice, while it freezes) over it, each as opaque as the ground is wet. */
  private showPuddles(): void {
    const { damp, top } = puddleAlpha(this.wet);
    const kind = snowy(this.conditions) ? 'ice' : 'water';
    const rain = raining(this.conditions);
    for (const puddle of this.puddles) {
      puddle.damp.setFrame(puddleFrame(puddle.size, 'damp', puddle.look)).setAlpha(damp).setVisible(this.wet > 0);
      puddle.top.setFrame(puddleFrame(puddle.size, kind, kind === 'water' ? puddleLook(puddle.look, rain, this.clockMs) : puddle.look)).setAlpha(top).setVisible(this.wet > 0);
    }
  }

  /** Each snow layer as opaque as the snow is thick. */
  private showCover(): void {
    for (const layer of this.snowLayers) layer.setAlpha(this.cover).setVisible(this.cover > 0);
  }

  private drawSquare(): void {
    const { square } = this.config.map;
    if (!square) return;
    const { x, y } = areaRect(this.config, square.area);
    this.add.image(x, y, square.image).setOrigin(0);
    this.drawFountain();
  }

  /** The birds of the day, and the owls and bats of the night, each a flock of its own. */
  private drawBirds(): void {
    const { birds, nightBirds, width } = this.config.map;
    const made = (config: BirdsConfig, night: boolean, index: number) => ({ flock: new Flock(this, config, width, this.birdSeed + index * 15485863, BIRD_DEPTH), night });
    this.flocks = [...(birds ? [made(birds, false, 0)] : []), ...(nightBirds ?? []).map((config, index) => made(config, true, index + 1))];
  }

  /** On the trees and the roofs: the birds on them by day, and the owls and bats by night. */
  private drawPerches(): void {
    const { perching, trees } = this.config.map;
    if (!perching) return;
    const perches = new Perches(this, { bird: perching.birds, owl: perching.owls, bat: perching.bats }, this.birdSeed);
    for (const at of trees?.at ?? []) {
      const { x, y, width, height } = areaRect(this.config, tileArea(at));
      const foot = { x: x + width / 2, y: y + height / 2 };
      for (const spot of trees?.perches ?? []) perches.add({ ...spot, x: foot.x + spot.x, y: foot.y + spot.y }, foot.y + 2 * OVER);
    }
    for (const building of this.config.buildings) {
      const { x, y } = this.pictureAt(building);
      for (const spot of building.perches ?? []) perches.add({ ...spot, x: x + spot.x, y: y + spot.y }, 3 * OVER);
    }
    this.perches = perches;
  }

  private drawFireflies(): void {
    const { fireflies, width, height } = this.config.map;
    if (!fireflies) return;
    this.fireflies = new Fireflies(this, fireflies, { width, height }, this.birdSeed, (at) => lawnAt(this.config, at));
  }

  /** The creatures of the sky, of the roofs and of the lawns, as the day or the night wants them. */
  private showCreatures(outdoors: boolean): void {
    for (const { flock, night } of this.flocks) flock.fly(this.seconds, outdoors ? (night ? this.dark : 1 - this.dark) : 0);
    this.perches?.show(this.seconds, this.dark, outdoors);
    const { fireflies } = this.config.map;
    if (this.fireflies && fireflies) {
      this.fireflyLevel = firefliesAfter(this.fireflyLevel, firefliesWanted(this.conditions, this.dark, fireflies), this.lastDeltaMs);
      this.fireflies.show(this.seconds, outdoors ? this.fireflyLevel : 0);
    }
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
      const { x, y: top, width, height } = areaRect(this.config, building.area);
      const picture = this.pictureAt(building);
      this.add
        .image(picture.x, picture.y, building.image)
        .setOrigin(0)
        .setInteractive()
        .on('pointerdown', () => this.send({ type: 'tap', building: building.id }));
      // Under the building, to leave its front in view.
      const name = this.addName(x + width / 2, top + height, this.state.captions.buildings[building.id]!)
        .setOrigin(0.5, 0)
        .setAlign('center')
        .setWordWrapWidth(width - 16);
      this.buildingNames.set(building.id, name);
      this.drawDecor(building, picture.x, picture.y);
    }
  }

  /** Where a building's picture begins, in map pixels: it stands on the bottom edge of its area, in the middle. */
  private pictureAt({ area, image }: BuildingConfig): Point {
    const { x, y, width, height } = areaRect(this.config, area);
    const picture = this.textures.get(image).getSourceImage();
    return { x: x + (width - picture.width) / 2, y: y + height - picture.height };
  }

  /** A figure sitting, to be shown in place of the walking one. */
  private addSeat({ sheet, framesPerSecond }: Seated): Phaser.GameObjects.Sprite {
    if (!this.anims.exists(sheet)) {
      this.anims.create({ key: sheet, frames: this.anims.generateFrameNumbers(sheet, {}), frameRate: framesPerSecond, repeat: -1 });
    }
    return this.add.sprite(0, 0, sheet).setVisible(false).play(sheet);
  }

  /** The koi of a pond: each kind has a row of the sheet, and swims round the pond at its own pace. */
  private drawKoi({ pond, image, frame, framesPerSecond, scale, fish }: KoiPond, x: number, y: number): void {
    const perRow = Math.floor(this.textures.get(image).getSourceImage().width / frame.width);
    for (const { row, ...swim } of fish) {
      const key = `${image}:${row}`;
      if (!this.anims.exists(key)) {
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(image, { start: row * perRow, end: row * perRow + perRow - 1 }), frameRate: framesPerSecond, repeat: -1 });
      }
      const sprite = this.add.sprite(0, 0, image).setScale(scale).setDepth(INSTRUMENT_DEPTH).play(key);
      this.koi.push({ sprite, pond: { ...pond, x: x + pond.x, y: y + pond.y }, swim });
    }
  }

  private turnKoi(): void {
    for (const { sprite, pond, swim } of this.koi) {
      const { x, y, heading } = koiAt(pond, swim, this.seconds);
      // The fish's picture faces right; one heading left is mirrored instead of turned upside down. Snow covers the water.
      const left = Math.cos(heading) < 0;
      sprite.setPosition(x, y).setFlipX(left).setRotation(left ? heading - Math.PI : heading).setAlpha(1 - this.cover);
    }
  }

  /** The player lies on a mat for a breathing session, where they stood, until they move. */
  private layDown(breathing: boolean, place: string | null, player: Point): void {
    const started = breathing && !this.wasBreathing;
    this.wasBreathing = breathing;
    const sprite = this.playerSprite.walker.sprite;
    const mats = this.config.buildings.find(({ id }) => id === place)?.interior?.mats;
    if (!breathing || !mats) {
      this.lying?.mat.destroy();
      this.lying = null;
    } else if (started) {
      // Any of the mats, as the player likes none better than another.
      const index = Math.floor(Math.random() * this.rolledMats.length);
      const lying = this.add.image(sprite.x, sprite.y + LYING_DROP, mats.image, index).setAngle(90).setDepth(MAT_DEPTH);
      this.lying = { at: player, mat: lying, index };
    } else if (this.lying && Math.hypot(player.x - this.lying.at.x, player.y - this.lying.at.y) > STAND_UP_DISTANCE) {
      this.lying.mat.destroy();
      this.lying = null;
    }
    // The mat in use is not among the rolled ones.
    this.rolledMats.forEach((rolled, index) => rolled.setVisible(this.lying?.index !== index));
    // On the back, face up to the viewer, head to the left, on the mat; whichever way they came in.
    if (this.lying) {
      // With empty hands, and the arm down.
      this.playerSprite.walker.holding = false;
      this.playerSprite.hand.setVisible(false);
      this.playerSprite.walker.faceViewer();
    }
    sprite.setAngle(this.lying ? -90 : 0);
    if (this.lying) sprite.y += LYING_DROP;
  }

  /** The radio's house and room come alive while it is heard. */
  private showPlaying(heard: boolean): void {
    if (heard === this.radioHeard) return;
    this.radioHeard = heard;
    for (const sprite of this.radioParts) sprite.setVisible(heard);
    for (const dial of this.radioDials) {
      if (heard) dial.anims.resume();
      else dial.anims.pause();
    }
    for (const { sprite, still, playing } of this.speakers) {
      if (heard) sprite.play(playing);
      else sprite.stop().setTexture(still);
    }
  }

  /** Sets the singing bowls ringing, as a timer ends. */
  ringBowl(): void {
    for (const bowl of this.bowls) bowl.ringMs = BOWL_RING_MS;
  }

  private turnBowls(deltaMs: number): void {
    for (const bowl of this.bowls) {
      bowl.ringMs = Math.max(0, bowl.ringMs - deltaMs);
      // Frame 0 is at rest; the others play over and over while it rings.
      const ringing = bowl.ringMs > 0;
      bowl.sprite.setFrame(ringing ? 1 + (Math.floor(((BOWL_RING_MS - bowl.ringMs) * BOWL_FRAMES_PER_SECOND) / 1000) % (bowl.frames - 1)) : 0);
    }
  }

  /** Each room, with its table laid for the directors of the houses if it has one, and its fire and instruments. */
  private drawRooms(): void {
    const seated = tableDirectors(this.config).length;
    for (const { id, interior } of this.config.buildings) {
      if (!interior) continue;
      const origin = this.roomOrigin(id);
      this.add.image(origin, 0, interior.image).setOrigin(0).setDepth(-1);
      if (interior.kit) {
        for (const { image, x, y, depth } of meeting(interior.kit, seated).pieces) {
          this.add.image(origin + x, y, image).setOrigin(0).setDepth(depth);
        }
      }
      const { fire, instruments, bowl, pond, radio } = interior;
      if (radio) {
        const { still, playing, at } = radio.speaker;
        const sprite = this.addSpeaker(still, playing, origin + at.x, at.y);
        for (const part of radio.playing) this.radioParts.push(this.loop(part.animation, origin + part.at.x, part.at.y, 0, 0).setDepth(-0.5).setVisible(false));
        this.addSound(radio.sound, origin, 0, sprite.depth);
      }
      // Invisible areas over the shelves and furniture to pick a book from.
      for (const { x, y, width, height, opens } of interior.bookSpots ?? []) {
        this.add.zone(origin + x, y, width, height).setOrigin(0).setInteractive().on('pointerdown', () => this.send({ type: 'pickBook', ...(opens ? { opens } : {}) }));
      }
      const { menu } = interior;
      if (menu) {
        const { x, y, width, height } = menu.area;
        this.add.zone(origin + x, y, width, height).setOrigin(0).setInteractive().on('pointerdown', () => this.send({ type: 'pickMenu' }));
        menu.names.forEach((rect, index) => {
          const text = this.add
            .text(origin + rect.x, rect.y + rect.height / 2, '', { fontFamily: 'system-ui, sans-serif', fontSize: '9px', color: '#f4efe0' })
            .setOrigin(0, 0.5)
            .setResolution(MENU_RESOLUTION)
            .setDepth(-0.4);
          this.menuNames.push({ text, order: DRINKS[index]!, width: rect.width });
        });
        for (const at of menu.serving ?? []) this.counterCups.push({ sprite: this.add.sprite(0, 0, DRINKS_SHEET.image).setDepth(at.depth).setVisible(false), at });
      }
      const { newspapers } = interior;
      if (newspapers) {
        const { x, y, width, height } = newspapers;
        this.add.zone(origin + x, y, width, height).setOrigin(0).setInteractive().on('pointerdown', () => this.send({ type: 'pickNewspaper' }));
      }
      const { screen, furniture, loops } = interior;
      if (screen) this.add.image(origin + screen.at.x, screen.at.y, screen.image).setOrigin(0).setDepth(-0.5);
      for (const { image, x, y, depth } of furniture ?? []) this.add.image(origin + x, y, image).setOrigin(0.5, 1).setDepth(depth ?? y);
      for (const { animation, at, blend } of loops ?? []) {
        const sprite = this.loop(animation, origin + at.x, at.y, 0, 0).setDepth(-0.5);
        if (blend) sprite.setBlendMode(Phaser.BlendModes.ADD);
      }
      for (const { animation, at, blend } of interior.projectionLights ?? []) {
        const light = this.loop(animation, origin + at.x, at.y, 0, 0).setDepth(PROJECTION_LIGHT_DEPTH).setVisible(false);
        if (blend) light.setBlendMode(Phaser.BlendModes.SCREEN);
        this.projectionLights.push(light);
      }
      // Under the bowl and whoever walks about, over the room's own picture of the water.
      if (pond) this.loop(pond.animation, origin + pond.at.x, pond.at.y, 0, 0).setDepth(POND_DEPTH);
      if (interior.mats) {
        const { rolled } = interior.mats;
        const frames = this.textures.get(rolled.image).frameTotal - 1;
        for (let index = 0; index < frames; index += 1) {
          const at = { x: origin + rolled.at.x + index * rolled.frame.width, y: rolled.at.y };
          this.rolledMats.push(this.add.sprite(at.x, at.y, rolled.image, index).setOrigin(0).setDepth(-0.5));
        }
      }
      if (bowl) {
        const sprite = this.add.sprite(origin + bowl.at.x, bowl.at.y, bowl.animation.image, 0).setOrigin(0).setDepth(-0.5);
        this.bowls.push({ sprite, frames: this.textures.get(bowl.animation.image).frameTotal - 1, ringMs: 0 });
      }
      if (fire) {
        this.loop(fire.glow, origin + fire.glowAt.x, fire.glowAt.y, 0, 0).setDepth(1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
        this.loop(fire.flames, origin + fire.flamesAt.x, fire.flamesAt.y, 0, 0).setDepth(150);
      }
      if (interior.clockHand) {
        const { image, at, pivot } = interior.clockHand;
        const { width, height } = this.textures.getFrame(image);
        this.clockHands.push(this.add.image(origin + at.x, at.y, image).setOrigin(pivot.x / width, pivot.y / height).setDepth(-0.5));
      }
      if (instruments) {
        // Over the room's picture, under whoever walks in front of them.
        this.screens.push(new WeatherScreen(this, origin, instruments.screen));
        const { needle } = instruments;
        const sprite = this.add.sprite(origin + needle.at.x, needle.at.y, needle.image).setOrigin(0).setDepth(-0.5);
        this.needles.push(sprite);
        this.showNeedles();
      }
    }
  }

  /** The weather outside, seen through the glass of each room's windows. */
  private drawWindowWeather(): void {
    for (const { id, interior } of this.config.buildings) {
      for (const { x, y, width, height } of interior?.windows ?? []) {
        const glass = new Phaser.Geom.Rectangle(this.roomOrigin(id) + x, y, width, height);
        const shape = this.make.graphics({}, false).fillRect(glass.x, glass.y, glass.width, glass.height);
        const layer = new WeatherLayer(this, { mask: shape.createGeometryMask(), tintScale: 2.5 });
        layer.follow(glass);
        layer.setShown(false);
        this.windowLayers.push(layer);
      }
    }
  }

  /** The smoke over a chimney and the flag on a pole, for a building that has them. */
  private drawDecor({ decor }: BuildingConfig, x: number, y: number): void {
    const { ambient, tile } = this.config.map;
    if (!ambient || !decor) return;
    const over = ({ animation, at }: Overlay) => this.loop(animation, x + at.x, y + at.y, 0, 0).setDepth(INSTRUMENT_DEPTH);
    if (decor.chimney) {
      // Over the roof, which is drawn at the building's own depth.
      this.loop(ambient.smoke, x + decor.chimney.x, y + decor.chimney.y, 0.5, 1).setDepth(NAME_DEPTH - 2);
    }
    if (decor.instruments) this.drawInstruments(decor.instruments, x, y);
    if (decor.radio) {
      const dial = over(decor.radio.dial);
      dial.anims.pause();
      this.radioDials.push(dial);
      for (const part of decor.radio.playing) this.radioParts.push(over(part).setVisible(false));
      this.drawSpeaker(decor.radio.speaker);
    }
    decor.lights?.forEach(over);
    if (decor.searchlights) {
      // In the sky, over the night's dark and the roofs.
      this.searchlights.push(over(decor.searchlights).setDepth(BIRD_DEPTH).setAlpha(this.dark));
    }
    if (decor.koi) this.drawKoi(decor.koi, x, y);
    if (decor.chime) over(decor.chime);
    if (decor.flagpole) {
      const { column, row } = decor.flagpole;
      const foot = { x: column * tile + tile / 2, y: (row + 1) * tile };
      this.add.image(foot.x, foot.y, ambient.pole).setOrigin(0.5, 1).setDepth(foot.y);
      const top = foot.y - this.textures.get(ambient.pole).getSourceImage().height;
      // The flag hangs from the ball at the top of the pole, streaming to the right.
      this.loop(ambient.flag, foot.x, top + FLAG_DROP, 0, 0).setDepth(foot.y);
    }
  }

  /** A speaker with its top left corner here, sorted by its foot, so that whoever walks behind it is hidden by it. */
  private addSpeaker(still: ImageName, playing: Animation, x: number, y: number): Phaser.GameObjects.Sprite {
    const sprite = this.loop(playing, x, y, 0, 0).setDepth(y + playing.frame.height);
    sprite.stop().setTexture(still);
    sprite.setInteractive().on('pointerdown', () => this.overlays.openRadio());
    this.speakers.push({ sprite, still, playing: playing.image });
    return sprite;
  }

  /** What comes out of a speaker while it plays, just in front of it. */
  private addSound(sound: readonly Overlay[], x: number, y: number, depth: number): void {
    for (const { animation, at } of sound) {
      this.radioParts.push(this.loop(animation, x + at.x, y + at.y, 0, 0).setDepth(depth + 2 * OVER).setVisible(false));
    }
  }

  /** The speaker outside a radio house, with its snowy self over it, as the buildings have. */
  private drawSpeaker({ area, still, playing, snow, sound }: OutdoorSpeaker): void {
    const { x, y: top, height } = areaRect(this.config, area);
    const y = top + height - playing.frame.height;
    const sprite = this.addSpeaker(still, playing, x, y);
    this.snowLayers.push(this.addSpeaker(snow.still, snow.playing, x, y).setDepth(sprite.depth + OVER).disableInteractive());
    this.addSound(sound, x, y, sprite.depth);
  }

  /** The gauges of a weather house, laid over its art where the art leaves them bare. */
  private drawInstruments({ board, ...strips }: Instruments, x: number, y: number): void {
    const place = ({ image, at }: { image: string; at: Point }) =>
      this.add.sprite(x + at.x, y + at.y, image).setOrigin(0).setDepth(INSTRUMENT_DEPTH);
    const sprites: InstrumentSprites = {
      thermometer: place(strips.thermometer),
      barometer: place(strips.barometer),
      vane: place(strips.vane),
      anemometer: place(strips.anemometer),
      rainGauge: place(strips.rainGauge),
      beacon: place(strips.beacon),
      board: place({ image: board.image, at: { x: 0, y: 0 } }),
      cells: board.cells,
      origin: { x, y },
    };
    this.instruments.push(sprites);
    this.showInstruments(sprites);
  }

  /** A sprite that plays all the frames of its image, over and over. */
  private loop(animation: Animation, x: number, y: number, originX: number, originY: number): Phaser.GameObjects.Sprite {
    const { image, framesPerSecond, sequence } = animation;
    if (!this.anims.exists(image)) {
      this.anims.create({ key: image, frames: this.anims.generateFrameNumbers(image, sequence ? { frames: sequence } : {}), frameRate: framesPerSecond, repeat: -1 });
    }
    return this.add.sprite(x, y, image).setOrigin(originX, originY).play(image);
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

  /** The book that opens over the player's head while they settle to read, from closed and small to open and large. */
  private showOpeningBook(reading: VillageState['reading'], at: Point, chair?: Seat): void {
    const opening = reading?.stage === 'opening';
    this.bookIcon.setVisible(opening);
    if (!reading || !opening) return;
    const progress = Math.min(1, reading.ms / OPENING_MS);
    // Out of the book, quickly and then slowly, and bobbing a little while the passage is still awaited.
    const grown = 1 - (1 - progress) ** 3;
    const bob = progress < 1 ? 0 : Math.sin(this.clockMs / 250) * 2;
    const from = chair ? chair.figure : { x: at.x, y: at.y + this.config.feet / 2 };
    this.bookIcon.setScale(0.3 + 0.9 * grown).setAlpha(Math.min(1, progress * 4)).setPosition(from.x, from.y - this.config.player.height - 8 + bob);
  }

  /** Names show only for a moment after a tap; the player's own never does. */
  private showNames(): void {
    const { named } = this.state;
    this.playerSprite.label.setVisible(false);
    this.followerSprite.label.setVisible(named.follower !== undefined);
    for (const [id, { label }] of this.directorSprites) label.setVisible(named[id] !== undefined);
    for (const [id, name] of this.buildingNames) name.setVisible(named[id] !== undefined);
  }

  /** Rewrites the painted text, which Phaser redraws only when it changes. */
  private showLanguageText(): void {
    const { captions, player } = this.state;
    this.playerSprite.label.setText(player.name);
    for (const [id, name] of this.buildingNames) name.setText(captions.buildings[id]!);
    // A long name is squeezed into its line of the board.
    for (const { text, order, width } of this.menuNames) text.setText(captions.menu[order]).setScale(Math.min(1, width / text.width), 1);
    this.showScreens();
  }

  private fetchQuestion(): void {
    if (this.fetchingQuestion || !this.state.quiz || this.state.quiz.question) return;
    this.fetchingQuestion = true;
    void this.overlays.nextQuestion().then((question) => {
      this.fetchingQuestion = false;
      this.send({ type: 'question', question });
    });
  }

  private fetchDetails(): void {
    const chosen = this.state.films?.chosen;
    if (!chosen || chosen.details || this.fetchingDetails === chosen.id) return;
    const { id } = chosen;
    this.fetchingDetails = id;
    void this.overlays.fetchDetails(id).then((details) => {
      if (this.fetchingDetails === id) this.fetchingDetails = null;
      this.send({ type: 'details', id, details: details ?? 'unavailable' });
    });
  }

  private fetchFilms(): void {
    if (this.fetchingFilms || !this.state.films || this.state.films.list) return;
    this.fetchingFilms = true;
    void this.overlays.fetchFilms().then((films) => {
      this.fetchingFilms = false;
      this.send({ type: 'films', films });
    });
  }

  private fetchPassage(): void {
    const { reading } = this.state;
    if (!reading || (reading.passage && !reading.replacing) || this.fetchingPassage === reading.request) return;
    const { minutes, language, request, kind, book } = reading;
    this.fetchingPassage = request;
    void this.overlays.fetchPassage(language, minutes, kind, book).then((passage) => {
      if (this.fetchingPassage === request) this.fetchingPassage = null;
      this.send({ type: 'passage', minutes, passage });
    });
  }

  private fetchNews(): void {
    if (this.fetchingNews || !this.state.newspaper || this.state.newspaper.news) return;
    this.fetchingNews = true;
    void this.overlays.fetchNews().then((news) => {
      this.fetchingNews = false;
      this.send({ type: 'news', news });
    });
  }

  private fetchHeadlines(): void {
    if (this.fetchingHeadlines || !this.state.headlinesAskedOf) return;
    this.fetchingHeadlines = true;
    void this.overlays.fetchNews().then((news) => {
      this.fetchingHeadlines = false;
      this.send({ type: 'headlines', news });
    });
  }

  private fetchCinemas(): void {
    if (this.fetchingCinemas || !this.state.cinemas || this.state.cinemas.list) return;
    this.fetchingCinemas = true;
    void this.overlays.fetchCinemas().then((cinemas) => {
      this.fetchingCinemas = false;
      this.send({ type: 'cinemas', cinemas });
    });
  }

  private advance(events: VillageEvent[], deltaMs: number): void {
    // Sent every time, so that resizing and rotating need no handling of their own.
    const viewport: VillageEvent = {
      type: 'viewport',
      width: this.scale.width,
      height: this.scale.height,
    };
    this.cover = coverAfter(this.cover, snowy(this.conditions), deltaMs);
    this.showCover();
    this.wet = wetAfter(this.wet, raining(this.conditions), deltaMs);
    this.showPuddles();
    // Snowmen are in the way only while there is snow to show them.
    this.state = step(this.cover > 0 ? this.config : this.bare, this.state, [viewport, ...events]);

    const { player, camera, place } = this.state;
    // Inside, the player and the follower are in the room's pixels, which are drawn off to the east.
    const shift = place ? this.roomOrigin(place) : 0;
    const { reading } = this.state;
    // Whoever is getting ready to read has the book in hand, and opens it over their head.
    this.placeCharacter(this.playerSprite, { x: player.x + shift, y: player.y }, deltaMs, place === null, [], this.chairOf('player', shift), reading ? 'book' : undefined);
    this.showOpeningBook(reading, { x: player.x + shift, y: player.y }, this.chairOf('player', shift));
    this.placeCharacter(this.followerSprite, { x: this.state.follower.x + shift, y: this.state.follower.y }, deltaMs, place === null, this.state.phoning ? ['phone'] : [], this.chairOf('follower', shift));
    for (const director of this.state.directors) {
      const character = this.directorSprites.get(director.id)!;
      character.walker.turn(director.facing);
      // One in a room is at the room's pixels, wherever the room is drawn.
      const roomShift = director.place ? this.roomOrigin(director.place) : 0;
      const at = { x: director.x + roomShift, y: director.y };
      // The one who is being phoned answers on a phone of their own.
      this.placeCharacter(character, at, deltaMs, director.place === null, this.state.phoning?.ids.includes(director.id) ? ['phone'] : [], this.chairOf(director.id, roomShift));
      // At home they sit down while they rest.
      const seat = this.seatedSprites.get(director.id);
      // They stand up to answer the phone.
      const sitting = seat !== undefined && director.place !== null && director.place === director.home && director.doing === 'resting' && !this.state.phoning?.ids.includes(director.id);
      if (sitting) {
        character.walker.sprite.setVisible(false);
        character.hand.setVisible(false);
      }
      if (seat) seat.setVisible(sitting).setPosition(character.walker.sprite.x, character.walker.sprite.y).setDepth(character.walker.sprite.depth);
    }
    const { gate } = this.config.map;
    if (gate) this.gateSprite?.setTexture(this.state.gateOpen ? gate.openImage : gate.closedImage);
    this.cameras.main.setZoom(camera.zoom).centerOn(camera.x + shift, camera.y);
    this.weatherLayer.setShown(place === null);
    for (const layer of this.windowLayers) layer.setShown(place !== null);
    this.weatherLayer.follow(this.cameras.main.worldView);
    const target = this.forcedNight === null ? darknessAt(this.conditions, Date.now()) : this.forcedNight ? 1 : 0;
    this.dark = darknessAfter(this.dark, target, deltaMs);
    for (const layer of [this.weatherLayer, ...this.windowLayers]) layer.setDark(this.dark);
    for (const beam of this.searchlights) beam.setAlpha(this.dark);
    // Outdoors only: the rooms have lights of their own.
    this.nightLights.show(place === null ? lightAt(this.dark) : 0, this.cover >= 0.5);
    this.lastDeltaMs = deltaMs;
    this.showCreatures(place === null);
    this.showNames();
    this.showLanguageText();
    this.overlays.showChat(this.state.chat);
    this.fetchQuestion();
    this.overlays.showFilms(this.state.films, this.state.filmFilters, place);
    this.overlays.showProjection(this.state.projection);
    for (const light of this.projectionLights) light.setVisible(this.state.projection !== null);
    this.fetchFilms();
    this.fetchDetails();
    this.overlays.showReading(this.state.reading);
    this.overlays.showBookChoice(this.state.choosingBook);
    this.overlays.showOrderChoice(this.state.choosingOrder);
    this.showServing();
    this.overlays.showBookSearch(this.state.bookSearch);
    this.fetchPassage();
    this.overlays.showNewspaper(this.state.newspaper);
    this.fetchNews();
    this.fetchHeadlines();
    this.overlays.showCinemas(this.state.cinemas);
    this.fetchCinemas();
    if (!this.roomsReady) this.overlays.waiting(place !== null);
    const breathing = this.overlays.showSpa(place);
    this.layDown(breathing, place, player);
    // The radio makes way for the breathing, not for the pomodoro, and is not heard in the cinema.
    this.showPlaying(this.overlays.showRadio(place, radioMakesWay(this.config, place, breathing), speakerDistance(this.config, place, player)));
  }
}
