import { describe, expect, it } from 'vitest';
import { checkSettings, keepCity, pickPlace, readField, writeField } from './settings-form';
import type { VillageSettings } from './settings';

const draft: VillageSettings = {
  language: 'it',
  player: { sheet: 'player.png' },
  follower: { name: 'Matt', sheet: 'matt.png' },
  houses: [
    {
      id: 'hall',
      area: { column: 1, row: 2, columns: 3, rows: 4 },
      image: 'hall.png',
      nameKey: 'hall.name',
      shown: true,
      alwaysShown: true,
    },
    {
      id: 'post',
      area: { column: 6, row: 2, columns: 3, rows: 4 },
      image: 'post.png',
      nameKey: 'post.name',
      shown: true,
      director: { name: 'Sky', sheet: 'sky.png', width: 32, height: 48, position: { x: 100, y: 200 } },
    },
  ],
  weather: { city: 'Rome', service: 'met-norway' },
  joystick: 'right',
  showNames: true,
  youtube: '',
};

function errorsOf(changed: VillageSettings) {
  const result = checkSettings(changed);
  return result.ok ? {} : result.errors;
}

describe('typing a city', () => {
  const following: VillageSettings = { ...draft, weather: { ...draft.weather, fromLocation: true } };

  const oslo = { id: 3, name: 'Oslo', countryCode: 'NO', latitude: 59.9, longitude: 10.7 };

  it('is refused until a place is picked', () => {
    expect(errorsOf(writeField(following, 'weather.city', 'Oslo'))).toEqual({ 'weather.city': 'notPicked' });
  });

  it('is settled by picking a place, which applying keeps whole', () => {
    const result = checkSettings(pickPlace(writeField(following, 'weather.city', 'Os'), oslo));

    expect(result.ok && result.settings.weather).toEqual({ city: 'Oslo', place: oslo, service: 'met-norway' });
  });

  it('drops the place picked before', () => {
    expect(writeField(pickPlace(draft, oslo), 'weather.city', 'Os').weather.place).toBeUndefined();
  });

  it('leaves a city saved as free text to be applied as it is', () => {
    expect(checkSettings(writeField(draft, 'weather.service', 'open-meteo')).ok).toBe(true);
  });

  it('is undone when the search fails, the city staying what it was', () => {
    const changed = writeField(writeField(following, 'weather.service', 'open-meteo'), 'weather.city', 'Os');

    expect(keepCity(changed, following).weather).toEqual({ ...following.weather, service: 'open-meteo' });
  });

  it('is not done by changing something else', () => {
    const result = checkSettings(writeField(following, 'weather.service', 'open-meteo'));

    expect(result.ok && result.settings.weather.fromLocation).toBe(true);
  });
});

describe('checkSettings', () => {
  it('accepts good settings unchanged', () => {
    expect(checkSettings(draft)).toEqual({ ok: true, settings: draft });
  });

  it('trims names and the city, and drops an empty player name', () => {
    const result = checkSettings({
      ...draft,
      player: { sheet: 'player.png', name: '   ' },
      follower: { name: '  Rosa ', sheet: 'matt.png' },
      weather: { city: ' Oslo  ', service: 'open-meteo' },
    });

    expect(result).toEqual({
      ok: true,
      settings: {
        ...draft,
        follower: { name: 'Rosa', sheet: 'matt.png' },
        weather: { city: 'Oslo', service: 'open-meteo' },
      },
    });
  });

  it('refuses empty and too long names and cities, saying which field', () => {
    expect(errorsOf({ ...draft, follower: { name: ' ', sheet: 'matt.png' } })).toEqual({ 'follower.name': 'empty' });
    expect(errorsOf({ ...draft, follower: { name: 'x'.repeat(21), sheet: 'matt.png' } })).toEqual({ 'follower.name': 'tooLong' });
    expect(errorsOf({ ...draft, player: { sheet: 'p.png', name: 'x'.repeat(21) } })).toEqual({ 'player.name': 'tooLong' });
    expect(errorsOf({ ...draft, weather: { city: '', service: 'met-norway' } })).toEqual({ 'weather.city': 'empty' });
    expect(errorsOf({ ...draft, weather: { city: 'x'.repeat(61), service: 'met-norway' } })).toEqual({ 'weather.city': 'tooLong' });
  });

  it('refuses values that are not one of the choices', () => {
    const bad = (value: unknown) => value as never;

    expect(errorsOf({ ...draft, language: bad('fr') })).toEqual({ language: 'unknown' });
    expect(errorsOf({ ...draft, joystick: bad('middle') })).toEqual({ joystick: 'unknown' });
    expect(errorsOf({ ...draft, weather: { city: 'Rome', service: bad('other') } })).toEqual({ 'weather.service': 'unknown' });
  });

  it('refuses to hide a house that is always shown, and lets the others be hidden', () => {
    expect(errorsOf(writeField(draft, 'house.hall.shown', 'false'))).toEqual({ 'house.hall.shown': 'unknown' });
    expect(checkSettings(writeField(draft, 'house.post.shown', 'false')).ok).toBe(true);
  });

  it('checks and trims each director name', () => {
    expect(errorsOf(writeField(draft, 'house.post.director', ' '))).toEqual({ 'house.post.director': 'empty' });
    expect(errorsOf(writeField(draft, 'house.post.director', 'x'.repeat(21)))).toEqual({ 'house.post.director': 'tooLong' });
    const trimmed = checkSettings(writeField(draft, 'house.post.director', ' Dj '));
    expect(trimmed.ok && trimmed.settings.houses[1]!.director!.name).toBe('Dj');
  });

  it('takes a YouTube playlist link or nothing, and refuses anything else', () => {
    const link = 'https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG';
    const trimmed = checkSettings(writeField(draft, 'youtube', ` ${link} `));
    expect(trimmed.ok && readField(trimmed.settings, 'youtube')).toBe(link);
    expect(errorsOf(writeField(draft, 'youtube', 'https://example.com'))).toEqual({ youtube: 'notPlaylist' });
  });

  it('reports every problem at once', () => {
    expect(
      errorsOf({ ...draft, follower: { name: '', sheet: 'm.png' }, weather: { city: '', service: 'met-norway' } }),
    ).toEqual({ 'follower.name': 'empty', 'weather.city': 'empty' });
  });
});

describe('readField and writeField', () => {
  const fields: [string, string, string][] = [
    ['player.name', 'Lia', 'Lia'],
    ['follower.name', 'Rosa', 'Rosa'],
    ['weather.city', 'Oslo', 'Oslo'],
    ['weather.service', 'open-meteo', 'open-meteo'],
    ['language', 'en', 'en'],
    ['joystick', 'left', 'left'],
    ['showNames', 'false', 'false'],
    ['house.post.director', 'Dj', 'Dj'],
    ['house.post.shown', 'false', 'false'],
    ['house.hall.shown', 'true', 'true'],
  ];

  it.each(fields)('reads back what it wrote in %s', (field, value, expected) => {
    expect(readField(writeField(draft, field, value), field)).toBe(expected);
  });

  it('changes only the field it is given', () => {
    const changed = writeField(writeField(draft, 'house.post.shown', 'false'), 'house.post.director', 'Dj');

    expect(changed.houses[0]).toEqual(draft.houses[0]);
    expect(changed.houses[1]).toMatchObject({ shown: false, director: { name: 'Dj', sheet: 'sky.png' } });
    expect(writeField(draft, 'house.hall.director', 'Dj')).toEqual(draft);
    expect(writeField(draft, 'weather.city', 'Oslo').weather).toEqual({ city: 'Oslo', service: 'met-norway', unpicked: true });
  });

  it('keeps a value that is not a choice, for checkSettings to refuse', () => {
    expect(errorsOf(writeField(draft, 'joystick', 'middle'))).toEqual({ joystick: 'unknown' });
  });
});
