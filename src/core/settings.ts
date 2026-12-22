// The settings: everything the owner may want to change, with defaults. Stored in the browser, never
// anything secret. The storage is handed in, as the core has no browser.

import type { ChatConfig } from './chat';
import type { InteriorConfig } from './interior';
import type { PerchSpot } from './perching';
import { readPlace } from './places';
import type { PickedPlace } from './weather';
import type { KeyValueStorage } from './language';
import { playlistIdFrom } from './youtube';
import {
  LANGUAGES,
  type BuildingConfig,
  type BuildingDecor,
  type DirectorConfig,
  type FollowerConfig,
  type LitWindow,
  type Seated,
  type ImageName,
  type Language,
  type Point,
  type Rect,
  type Size,
  type TileArea,
  type TranslationKey,
  type VillageConfig,
} from './village';

const KEY = 'ai-village.settings';

export const WEATHER_SERVICES = ['met-norway', 'open-meteo'] as const;

export type WeatherService = (typeof WEATHER_SERVICES)[number];

export const JOYSTICK_SIDES = ['left', 'right'] as const;

export type JoystickSide = (typeof JOYSTICK_SIDES)[number];

/** The director of a house, who walks the village. The house's id is also theirs. */
export interface DirectorSettings extends Size {
  name: string;
  sheet: ImageName;
  position: Point;
  seated?: Seated;
  /** See DirectorConfig. */
  stays?: true;
  /** See DirectorConfig. */
  wayOut?: Point;
}

/**
 * A house, and with it its director. A hidden house is left out of the village, director and all. The
 * town hall has no director of its own: the mayor is the chief of staff, the village's follower.
 */
export interface HouseSettings {
  id: string;
  area: TileArea;
  image: ImageName;
  nameKey: TranslationKey;
  decor?: BuildingDecor;
  litWindows?: LitWindow[];
  posterFrames?: Rect[];
  perches?: PerchSpot[];
  interior?: InteriorConfig;
  shown: boolean;
  /** A house that cannot be hidden. */
  alwaysShown?: true;
  director?: DirectorSettings;
}

export interface VillageSettings {
  /** The link to the radio's YouTube playlist; empty for none. */
  youtube: string;
  /** The language before the player has picked one. */
  language: Language;
  /** A name, when set, replaces the translated "You" in every language. */
  player: { sheet: ImageName; name?: string };
  follower: { name: string; sheet: ImageName };
  /** The houses there can be, shown or not. Which houses exist, and where, is for the defaults to say. */
  houses: HouseSettings[];
  weather: {
    /** The city's name. */
    city: string;
    /** The place picked for it; a city saved as free text, or following the location, has none. */
    place?: PickedPlace;
    /** Typed in the form and not yet picked from the places found; never saved. */
    unpicked?: true;
    service: WeatherService;
    /** The city is not the player's choice: the village follows where they are, and this one is for when it cannot. */
    fromLocation?: true;
  };
  /** Which side of the screen the joystick sits on. */
  joystick: JoystickSide;
  /** Whether tapping a house or a character shows its name for a moment. */
  showNames: boolean;
}

/** The village without what the settings decide. */
export type VillageBase = Omit<VillageConfig, 'buildings' | 'directors' | 'defaultLanguage' | 'follower' | 'player'> & {
  /** What a house's director talks about, by the house's id, where it is not the common chat. */
  chats?: Record<string, ChatConfig>;
  follower: Omit<FollowerConfig, 'name' | 'sheet'>;
  player: Omit<VillageConfig['player'], 'sheet'>;
  /** Characters who stand in the village whichever houses are shown, such as the bodyguard. */
  residents: DirectorConfig[];
};

/** The village as the settings describe it. Directors answer as the base's chat does. */
export function applySettings(base: VillageBase, settings: VillageSettings): VillageConfig {
  const shown = settings.houses.filter((house) => house.shown);
  const playerName = settings.player.name;
  const strings = playerName
    ? (Object.fromEntries(
        LANGUAGES.map((language) => [language, { ...base.strings[language], [base.player.nameKey]: playerName }]),
      ) as VillageConfig['strings'])
    : base.strings;

  return {
    ...base,
    nameMs: settings.showNames ? base.nameMs : 0,
    strings,
    defaultLanguage: settings.language,
    player: { ...base.player, sheet: settings.player.sheet },
    follower: { ...base.follower, name: settings.follower.name, sheet: settings.follower.sheet },
    buildings: shown.map(({ id, area, image, nameKey, decor, litWindows, posterFrames, perches, interior }): BuildingConfig => ({
      id,
      area,
      image,
      nameKey,
      ...(decor ? { decor } : {}),
      ...(litWindows ? { litWindows } : {}),
      ...(posterFrames ? { posterFrames } : {}),
      ...(perches ? { perches } : {}),
      ...(interior ? { interior } : {}),
    })),
    directors: [
      // A director whose house has a room stays in it.
      ...shown.flatMap(({ id, director, interior }): DirectorConfig[] =>
        director ? [{ ...director, id, chat: base.chats?.[id] ?? base.chat, ...(interior ? { place: id } : {}) }] : [],
      ),
      ...base.residents.map((resident): DirectorConfig => ({ ...resident, resident: true })),
    ],
  };
}

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * A stored house over the default one with the same id. Only what the owner can change is taken: whether
 * it is shown, and its director's name. Which houses exist, and where, is for the defaults to say.
 */
function readHouse(raw: unknown, byDefault: HouseSettings): HouseSettings {
  if (!isRecord(raw)) return byDefault;
  const shown = byDefault.alwaysShown ? true : typeof raw.shown === 'boolean' ? raw.shown : byDefault.shown;
  const name = isRecord(raw.director) && text(raw.director.name) ? raw.director.name : undefined;
  const director = byDefault.director && name ? { ...byDefault.director, name } : byDefault.director;
  return { ...byDefault, shown, ...(director ? { director } : {}) };
}

function readHouses(raw: unknown, defaults: HouseSettings[]): HouseSettings[] {
  const stored = Array.isArray(raw) ? raw.filter(isRecord) : [];
  return defaults.map((house) => readHouse(stored.find(({ id }) => id === house.id), house));
}

/** A city saved while following the location is only what was on screen then, so it is not read. */
function readWeather(raw: unknown, byDefault: VillageSettings['weather']): VillageSettings['weather'] {
  if (!isRecord(raw)) return byDefault;
  const service = WEATHER_SERVICES.find((candidate) => candidate === raw.service);
  if (!service) return byDefault;
  if (raw.fromLocation === true) return { ...byDefault, service };
  const place = readPlace(raw.place);
  if (place) return { city: place.name, place, service };
  return text(raw.city) ? { city: raw.city, service } : byDefault;
}

/** Stored settings over the defaults. Each setting that is missing or broken keeps its default. */
export function parseSettings(raw: unknown, defaults: VillageSettings): VillageSettings {
  if (!isRecord(raw)) return defaults;

  const language = LANGUAGES.find((candidate) => candidate === raw.language) ?? defaults.language;

  const player = isRecord(raw.player) && text(raw.player.sheet)
    ? { sheet: raw.player.sheet, ...(text(raw.player.name) ? { name: raw.player.name } : {}) }
    : defaults.player;

  const follower = isRecord(raw.follower) && text(raw.follower.name) && text(raw.follower.sheet)
    ? { name: raw.follower.name, sheet: raw.follower.sheet }
    : defaults.follower;

  return {
    language,
    player,
    follower,
    houses: readHouses(raw.houses, defaults.houses),
    weather: readWeather(raw.weather, defaults.weather),
    joystick: JOYSTICK_SIDES.find((candidate) => candidate === raw.joystick) ?? defaults.joystick,
    showNames: typeof raw.showNames === 'boolean' ? raw.showNames : defaults.showNames,
    youtube: typeof raw.youtube === 'string' && playlistIdFrom(raw.youtube) ? raw.youtube : defaults.youtube,
  };
}

export interface SettingsStore {
  load(): VillageSettings;
  save(settings: VillageSettings): void;
  /** Back to the defaults. */
  reset(): void;
}

/**
 * Storage may be missing, or throw on any use, even on being reached for; the village then runs on
 * the defaults.
 */
export function settingsStore(storage: () => KeyValueStorage | null, defaults: VillageSettings): SettingsStore {
  const store: SettingsStore = {
    load() {
      try {
        const saved = storage()?.getItem(KEY);
        return saved ? parseSettings(JSON.parse(saved), defaults) : defaults;
      } catch {
        return defaults;
      }
    },
    save(settings) {
      try {
        storage()?.setItem(KEY, JSON.stringify(settings));
      } catch {
        // Not remembered; the village runs on.
      }
    },
    reset() {
      store.save(defaults);
    },
  };
  return store;
}
