import { describe, expect, it } from 'vitest';
import { checkSettings, readField, writeField } from './settings-form';
import type { VillageSettings } from './settings';

const draft: VillageSettings = {
  language: 'it',
  player: { sheet: 'player.png' },
  follower: { name: 'Matt', sheet: 'matt.png' },
  directors: [{ id: 2, name: 'Sky', sheet: 'sky.png', width: 32, height: 48, position: { x: 1, y: 2 } }],
  houses: [
    {
      id: 'hall',
      area: { column: 1, row: 2, columns: 3, rows: 4 },
      image: 'hall.png',
      nameKey: 'hall.name',
      labelKey: 'soon',
      purpose: 'coming-soon',
    },
  ],
  weather: { city: 'Rome', service: 'met-norway' },
  joystick: 'right',
  coldBelowC: 10,
};

function errorsOf(changed: VillageSettings) {
  const result = checkSettings(changed);
  return result.ok ? {} : result.errors;
}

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
    expect(errorsOf({ ...draft, houses: [{ ...draft.houses[0]!, purpose: bad('casino') }] })).toEqual({
      'house.hall.purpose': 'unknown',
    });
  });

  it('refuses a house that uses a director who does not exist, and accepts one who does', () => {
    expect(errorsOf({ ...draft, houses: [{ ...draft.houses[0]!, directorId: 99 }] })).toEqual({
      'house.hall.directorId': 'unknown',
    });
    expect(checkSettings({ ...draft, houses: [{ ...draft.houses[0]!, directorId: 2 }] }).ok).toBe(true);
    expect(checkSettings({ ...draft, houses: [{ ...draft.houses[0]!, directorId: 1 }] }).ok).toBe(true);
  });

  it('checks each director name', () => {
    expect(errorsOf({ ...draft, directors: [{ ...draft.directors[0]!, name: '' }] })).toEqual({ 'director.2.name': 'empty' });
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
    ['director.2.name', 'Dj', 'Dj'],
    ['house.hall.purpose', 'radio', 'radio'],
    ['house.hall.directorId', '2', '2'],
  ];

  it.each(fields)('reads back what it wrote in %s', (field, value, expected) => {
    expect(readField(writeField(draft, field, value), field)).toBe(expected);
  });

  it('changes only the field it is given', () => {
    const changed = writeField(writeField(draft, 'house.hall.purpose', 'radio'), 'house.hall.directorId', '2');

    expect(changed.houses[0]).toMatchObject({ purpose: 'radio', directorId: 2 });
    expect(writeField(changed, 'house.hall.directorId', '').houses[0]).toEqual({ ...draft.houses[0], purpose: 'radio' });
    expect(writeField(draft, 'weather.city', 'Oslo').weather).toEqual({ city: 'Oslo', service: 'met-norway' });
  });

  it('keeps a value that is not a choice, for checkSettings to refuse', () => {
    expect(errorsOf(writeField(draft, 'joystick', 'middle'))).toEqual({ joystick: 'unknown' });
  });
});
