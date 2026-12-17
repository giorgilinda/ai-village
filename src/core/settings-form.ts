// Checking the settings a person has typed in, before they are applied.

import {
  FOLLOWER_ID,
  HOUSE_PURPOSES,
  JOYSTICK_SIDES,
  WEATHER_SERVICES,
  type VillageSettings,
} from './settings';
import { LANGUAGES } from './village';

export const MAX_NAME_LENGTH = 20;
export const MAX_CITY_LENGTH = 60;

export type FieldError = 'empty' | 'tooLong' | 'unknown';

/**
 * By field: 'player.name', 'follower.name', 'weather.city', 'weather.service', 'language', 'joystick',
 * 'director.<id>.name', 'house.<id>.purpose' and 'house.<id>.directorId'.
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

  const directors = draft.directors.map((director) => {
    const name = director.name.trim();
    refuse(`director.${director.id}.name`, lengthError(name, MAX_NAME_LENGTH));
    return { ...director, name };
  });
  for (const house of draft.houses) {
    if (!HOUSE_PURPOSES.includes(house.purpose)) errors[`house.${house.id}.purpose`] = 'unknown';
    const known = house.directorId === FOLLOWER_ID || draft.directors.some(({ id }) => id === house.directorId);
    if (house.directorId !== undefined && !known) {
      errors[`house.${house.id}.directorId`] = 'unknown';
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    settings: {
      ...draft,
      player: { sheet: draft.player.sheet, ...(playerName ? { name: playerName } : {}) },
      follower: { ...draft.follower, name: followerName },
      weather: { ...draft.weather, city },
      directors,
    },
  };
}

/** A field's current value as the text of its input; no director is ''. */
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
    case 'director':
      return settings.directors.find(({ id }) => String(id) === a)?.name ?? '';
    case 'house': {
      const house = settings.houses.find(({ id }) => id === a);
      return b === 'purpose' ? (house?.purpose ?? '') : String(house?.directorId ?? '');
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
    case 'weather':
      return { ...settings, weather: { ...settings.weather, [a]: value } };
    case 'language':
      return { ...settings, language: value as VillageSettings['language'] };
    case 'joystick':
      return { ...settings, joystick: value as VillageSettings['joystick'] };
    case 'director':
      return { ...settings, directors: settings.directors.map((d) => (String(d.id) === a ? { ...d, name: value } : d)) };
    case 'house':
      return {
        ...settings,
        houses: settings.houses.map((house) => {
          if (house.id !== a) return house;
          if (b === 'purpose') return { ...house, purpose: value as typeof house.purpose };
          const { directorId: _removed, ...rest } = house;
          return value === '' ? rest : { ...rest, directorId: Number(value) };
        }),
      };
    default:
      return settings;
  }
}
