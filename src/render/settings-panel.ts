import {
  checkSettings,
  MAX_CITY_LENGTH,
  MAX_NAME_LENGTH,
  readField,
  writeField,
  type SettingsErrors,
} from '../core/settings-form';
import {
  FOLLOWER_ID,
  HOUSE_PURPOSES,
  JOYSTICK_SIDES,
  WEATHER_SERVICES,
  type VillageSettings,
} from '../core/settings';
import { LANGUAGES, type Language } from '../core/village';
import { onPress } from './on-press';

export interface SettingsPanelOptions {
  panel: HTMLElement;
  /** The button that opens the panel. */
  opener: HTMLElement;
  /** The settings in use, to start editing from. */
  saved: VillageSettings;
  /** The text for a key, in the language on screen. */
  text: (key: string) => string;
  /** Called with checked settings; the village is expected to start over with them. */
  apply: (settings: VillageSettings) => void;
  /** Called to go back to the defaults; the village is expected to start over. */
  reset: () => void;
}

/**
 * The HTML settings screen. It edits a draft, and nothing changes in the village until Apply, which
 * hands over checked settings. Changing language redraws it, keeping what was typed.
 */
export function createSettingsPanel(options: SettingsPanelOptions): (language: Language) => void {
  const { panel, opener, saved, text, apply, reset } = options;
  let draft = saved;
  let errors: SettingsErrors = {};
  let shown: Language = saved.language;

  /** A field's caption, its control and its error message, if it has one. */
  const row = (caption: string, field: string, control: HTMLElement): HTMLElement => {
    const wrapper = document.createElement('label');
    const name = document.createElement('span');
    name.textContent = caption;
    wrapper.append(name, control);
    const error = errors[field];
    if (error) {
      const message = document.createElement('small');
      message.setAttribute('role', 'alert');
      message.textContent = text(`settings.error.${error}`);
      wrapper.append(message);
    }
    return wrapper;
  };

  const write = (field: string, value: string): void => {
    draft = writeField(draft, field, value);
  };

  /** Typing changes the draft without a redraw, which would lose the cursor. */
  const textRow = (caption: string, field: string, maxLength: number): HTMLElement => {
    const control = document.createElement('input');
    control.type = 'text';
    control.value = readField(draft, field);
    // Room to type a too long value and be told, rather than being cut off silently.
    control.maxLength = maxLength * 2;
    control.addEventListener('input', () => write(field, control.value));
    return row(caption, field, control);
  };

  /** The choices are [value, caption] pairs. */
  const choiceRow = (caption: string, field: string, choices: (readonly [string, string])[]): HTMLElement => {
    const control = document.createElement('select');
    for (const [value, name] of choices) {
      const option = control.appendChild(document.createElement('option'));
      option.value = value;
      option.textContent = name;
    }
    control.value = readField(draft, field);
    control.addEventListener('change', () => write(field, control.value));
    return row(caption, field, control);
  };

  const named = (values: readonly string[], key: (value: string) => string) =>
    values.map((value) => [value, text(key(value))] as const);

  const button = (caption: string, press: () => void): HTMLButtonElement => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = caption;
    onPress(element, press);
    return element;
  };

  const heading = (key: string): HTMLElement => {
    const element = document.createElement('h3');
    element.textContent = text(key);
    return element;
  };

  /** "Name (#2, Town hall)": who they are in the village's small table of characters. */
  const whoCaption = (key: string, id: number): string => {
    const houses = draft.houses.filter((house) => house.directorId === id).map((house) => text(house.nameKey));
    return `${text(key)} (#${id}${houses.length ? `, ${houses.join(', ')}` : ''})`;
  };

  const draw = (): void => {
    const top = document.createElement('header');
    const title = document.createElement('strong');
    title.id = 'settings-title';
    title.textContent = text('settings.title');
    top.append(
      title,
      button(text('settings.close'), () => {
        panel.hidden = true;
        opener.focus();
      }),
    );

    const form = document.createElement('div');
    form.append(
      textRow(text('settings.player'), 'player.name', MAX_NAME_LENGTH),
      textRow(whoCaption('settings.follower', FOLLOWER_ID), 'follower.name', MAX_NAME_LENGTH),
      textRow(text('settings.city'), 'weather.city', MAX_CITY_LENGTH),
      choiceRow(text('settings.service'), 'weather.service', named(WEATHER_SERVICES, (value) => `service.${value}`)),
      choiceRow(text('settings.language'), 'language', LANGUAGES.map((value) => [value, value.toUpperCase()] as const)),
      choiceRow(text('settings.joystick'), 'joystick', named(JOYSTICK_SIDES, (value) => `settings.${value}`)),
    );

    if (draft.directors.length > 0) {
      form.append(heading('settings.directors'));
      for (const { id } of draft.directors) {
        form.append(textRow(whoCaption('settings.directorName', id), `director.${id}.name`, MAX_NAME_LENGTH));
      }
    }

    if (draft.houses.length > 0) {
      form.append(heading('settings.houses'));
      // Whoever can look after a house: the chief of staff, then the directors; '' is nobody.
      const people = [
        ['', text('settings.noDirector')],
        [String(FOLLOWER_ID), draft.follower.name],
        ...draft.directors.map(({ id, name }) => [String(id), name] as const),
      ] as const;
      for (const { id, nameKey } of draft.houses) {
        form.append(
          choiceRow(`${text(nameKey)}: ${text('settings.purpose')}`, `house.${id}.purpose`, named(HOUSE_PURPOSES, (value) => `purpose.${value}`)),
          choiceRow(`${text(nameKey)}: ${text('settings.director')}`, `house.${id}.directorId`, [...people]),
        );
      }
    }

    const actions = document.createElement('footer');
    actions.append(
      button(text('settings.apply'), () => {
        const checked = checkSettings(draft);
        if (checked.ok) return apply(checked.settings);
        errors = checked.errors;
        draw();
        // Redrawing lost the focus; the first problem is where to go next.
        panel.querySelector<HTMLElement>('label:has(small) :is(input, select)')?.focus();
      }),
      button(text('settings.reset'), reset),
    );

    panel.replaceChildren(top, form, actions);
  };

  onPress(opener, () => {
    draft = { ...saved, language: shown };
    errors = {};
    draw();
    panel.hidden = false;
    // Not into a field, which would raise the keyboard on a phone.
    panel.tabIndex = -1;
    panel.focus();
  });

  return (language) => {
    opener.setAttribute('aria-label', text('settings.open'));
    if (language === shown) return;
    shown = language;
    draft = { ...draft, language };
    if (!panel.hidden) draw();
  };
}
