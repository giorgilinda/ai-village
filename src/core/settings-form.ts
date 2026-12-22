// Checking the settings a person has typed in, before they are applied.

import { JOYSTICK_SIDES, WEATHER_SERVICES, type VillageSettings } from './settings';
import { LANGUAGES } from './village';
import { playlistIdFrom } from './youtube';

export const MAX_NAME_LENGTH = 20;
export const MAX_CITY_LENGTH = 60;

export type FieldError = 'empty' | 'tooLong' | 'unknown' | 'notPlaylist';

/**
 * By field: 'player.name', 'follower.name', 'weather.city', 'weather.service', 'language', 'joystick',
 * 'showNames' ('true' or 'false'), 'youtube' (a playlist's link, or empty), 'house.<id>.shown' ('true' or 'false') and 'house.<id>.director' (the director's name).
 */
export type SettingsErrors = Record<string, FieldError>;

export type Checked = { ok: true; settings: VillageSettings } | { ok: false; errors: SettingsErrors };

function lengthError(value: string, max: number): FieldError | undefined {
  if (value === '') return 'empty';
  return value.length > max ? 'tooLong' : undefined;
}

/** The settings with names trimmed, or every field that is refused. */
export function checkSettings(draft: VillageSettings): Checked {
  const errors: SettingsErrors = {};
  const refuse = (field: string, error: FieldError | undefined): void => {
    if (error) errors[field] = error;
  };

  const playerName = draft.player.name?.trim();
  if (playerName) refuse('player.name', lengthError(playerName, MAX_NAME_LENGTH));
  const followerName = draft.follower.name.trim();
  refuse('follower.name', lengthError(followerName, MAX_NAME_LENGTH));
  const city = draft.weather.city.trim();
  refuse('weather.city', lengthError(city, MAX_CITY_LENGTH));
  if (!WEATHER_SERVICES.includes(draft.weather.service)) errors['weather.service'] = 'unknown';
  if (!LANGUAGES.includes(draft.language)) errors.language = 'unknown';
  if (!JOYSTICK_SIDES.includes(draft.joystick)) errors.joystick = 'unknown';

  const youtube = draft.youtube.trim();
  if (youtube && !playlistIdFrom(youtube)) errors.youtube = 'notPlaylist';

  const houses = draft.houses.map((house) => {
    if (house.alwaysShown && !house.shown) errors[`house.${house.id}.shown`] = 'unknown';
    if (!house.director) return house;
    const name = house.director.name.trim();
    refuse(`house.${house.id}.director`, lengthError(name, MAX_NAME_LENGTH));
    return { ...house, director: { ...house.director, name } };
  });

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    settings: {
      ...draft,
      player: { sheet: draft.player.sheet, ...(playerName ? { name: playerName } : {}) },
      follower: { ...draft.follower, name: followerName },
      weather: { ...draft.weather, city },
      houses,
      youtube,
    },
  };
}

/** A field's current value as the text of its input; a house is shown as 'true' or 'false'. */
export function readField(settings: VillageSettings, field: string): string {
  const [kind, a, b] = field.split('.') as [string, string, string | undefined];
  switch (kind) {
    case 'player':
      return settings.player.name ?? '';
    case 'follower':
      return settings.follower.name;
    case 'weather':
      return settings.weather[a as 'city' | 'service'];
    case 'language':
      return settings.language;
    case 'joystick':
      return settings.joystick;
    case 'showNames':
      return String(settings.showNames);
    case 'youtube':
      return settings.youtube;
    case 'house': {
      const house = settings.houses.find(({ id }) => id === a);
      return b === 'shown' ? String(house?.shown ?? false) : (house?.director?.name ?? '');
    }
    default:
      return '';
  }
}

/**
 * The settings with one field set from the text of its input. A value that is not one of the choices
 * is kept as typed, for checkSettings to refuse.
 */
export function writeField(settings: VillageSettings, field: string, value: string): VillageSettings {
  const [kind, a, b] = field.split('.') as [string, string, string | undefined];
  switch (kind) {
    case 'player':
      return { ...settings, player: { ...settings.player, name: value } };
    case 'follower':
      return { ...settings, follower: { ...settings.follower, name: value } };
    case 'weather': {
      const { fromLocation: _, ...chosen } = settings.weather;
      // A typed city is the player's choice.
      return { ...settings, weather: { ...(a === 'city' ? chosen : settings.weather), [a]: value } };
    }
    case 'language':
      return { ...settings, language: value as VillageSettings['language'] };
    case 'joystick':
      return { ...settings, joystick: value as VillageSettings['joystick'] };
    case 'showNames':
      return { ...settings, showNames: value === 'true' };
    case 'youtube':
      return { ...settings, youtube: value };
    case 'house':
      return {
        ...settings,
        houses: settings.houses.map((house) => {
          if (house.id !== a) return house;
          if (b === 'shown') return { ...house, shown: value === 'true' };
          return house.director ? { ...house, director: { ...house.director, name: value } } : house;
        }),
      };
    default:
      return settings;
  }
}
