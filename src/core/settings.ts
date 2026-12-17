// The settings: everything the owner may want to change, with defaults. Stored in the browser, never
// anything secret. The storage is handed in, as the core has no browser.

import type { KeyValueStorage } from './language';
import {
  LANGUAGES,
  type BuildingConfig,
  type DirectorConfig,
  type FollowerConfig,
  type ImageName,
  type Language,
  type Point,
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

export const HOUSE_PURPOSES = ['coming-soon', 'weather', 'radio'] as const;

export type HousePurpose = (typeof HOUSE_PURPOSES)[number];

/** The chief of staff's id in the village's small table of characters; directors are numbered from 2. */
export const FOLLOWER_ID = 1;

/** A house: where it is, what it looks like, and what it is for. */
export interface HouseSettings {
  id: string;
  area: TileArea;
  image: ImageName;
  nameKey: TranslationKey;
  labelKey: TranslationKey;
  /** What the house does. */
  purpose: HousePurpose;
  /** Who looks after the house: the chief of staff (FOLLOWER_ID) or a director's id. */
  directorId?: number;
}

export interface DirectorSettings extends Size {
  /** A whole number from 2, unique among directors. */
  id: number;
  name: string;
  sheet: ImageName;
  position: Point;
}

export interface VillageSettings {
  /** The language before the player has picked one. */
  language: Language;
  /** A name, when set, replaces the translated "You" in every language. */
  player: { sheet: ImageName; name?: string };
  follower: { name: string; sheet: ImageName };
  directors: DirectorSettings[];
  houses: HouseSettings[];
  weather: { city: string; service: WeatherService };
  /** Which side of the screen the joystick sits on. */
  joystick: JoystickSide;
  /** Below this temperature, in degrees Celsius, characters wear a hat and scarf. */
  coldBelowC: number;
}

/** The village without what the settings decide. */
export type VillageBase = Omit<VillageConfig, 'buildings' | 'directors' | 'defaultLanguage' | 'follower' | 'player'> & {
  follower: Omit<FollowerConfig, 'name' | 'sheet'>;
  player: Omit<VillageConfig['player'], 'sheet'>;
};

/** The village as the settings describe it. Directors answer as the base's chat does. */
export function applySettings(base: VillageBase, settings: VillageSettings): VillageConfig {
  const playerName = settings.player.name;
  const strings = playerName
    ? (Object.fromEntries(
        LANGUAGES.map((language) => [language, { ...base.strings[language], [base.player.nameKey]: playerName }]),
      ) as VillageConfig['strings'])
    : base.strings;

  return {
    ...base,
    strings,
    defaultLanguage: settings.language,
    player: { ...base.player, sheet: settings.player.sheet },
    follower: { ...base.follower, name: settings.follower.name, sheet: settings.follower.sheet },
    buildings: settings.houses.map(({ id, area, image, nameKey, labelKey }): BuildingConfig => ({ id, area, image, nameKey, labelKey })),
    directors: settings.directors.map((director): DirectorConfig => ({ ...director, id: String(director.id), chat: base.chat })),
  };
}

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function whole(value: unknown, least: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= least;
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function readArea(raw: unknown): TileArea | undefined {
  if (!isRecord(raw)) return undefined;
  const { column, row, columns, rows } = raw;
  return whole(column, 0) && whole(row, 0) && whole(columns, 1) && whole(rows, 1) ? { column, row, columns, rows } : undefined;
}

function readHouse(raw: unknown): HouseSettings | undefined {
  if (!isRecord(raw)) return undefined;
  const { id, image, nameKey, labelKey, directorId } = raw;
  const purpose = HOUSE_PURPOSES.find((candidate) => candidate === raw.purpose);
  const area = readArea(raw.area);
  if (!text(id) || !area || !text(image) || !text(nameKey) || !text(labelKey) || !purpose) return undefined;
  if (directorId === undefined) return { id, area, image, nameKey, labelKey, purpose };
  return whole(directorId, FOLLOWER_ID) ? { id, area, image, nameKey, labelKey, purpose, directorId } : undefined;
}

function readDirector(raw: unknown): DirectorSettings | undefined {
  if (!isRecord(raw) || !isRecord(raw.position)) return undefined;
  const { id, name, sheet, width, height } = raw;
  const { x, y } = raw.position;
  if (!whole(id, FOLLOWER_ID + 1) || !text(name) || !text(sheet) || !whole(width, 1) || !whole(height, 1) || !finite(x) || !finite(y)) return undefined;
  return { id, name, sheet, width, height, position: { x, y } };
}

/** All or nothing, and no id twice: a list with one bad entry is a broken list. */
function readList<T extends { id: string | number }>(raw: unknown, read: (entry: unknown) => T | undefined): T[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const entries = raw.map(read);
  if (entries.some((entry) => entry === undefined)) return undefined;
  const list = entries as T[];
  return new Set(list.map(({ id }) => id)).size === list.length ? list : undefined;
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

  const service = isRecord(raw.weather) ? WEATHER_SERVICES.find((candidate) => candidate === (raw.weather as Raw).service) : undefined;
  const weather = isRecord(raw.weather) && text(raw.weather.city) && service
    ? { city: raw.weather.city, service }
    : defaults.weather;

  return {
    language,
    player,
    follower,
    directors: readList(raw.directors, readDirector) ?? defaults.directors,
    houses: readList(raw.houses, readHouse) ?? defaults.houses,
    weather,
    joystick: JOYSTICK_SIDES.find((candidate) => candidate === raw.joystick) ?? defaults.joystick,
    coldBelowC: finite(raw.coldBelowC) ? raw.coldBelowC : defaults.coldBelowC,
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
