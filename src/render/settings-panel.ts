import {
  checkSettings,
  keepCity,
  MAX_CITY_LENGTH,
  MAX_NAME_LENGTH,
  pickPlace,
  readField,
  writeField,
  type SettingsErrors,
} from '../core/settings-form';
import { JOYSTICK_SIDES, WEATHER_SERVICES, type VillageSettings } from '../core/settings';
import { placeLabels } from '../core/places';
import { LANGUAGES, type Language } from '../core/village';
import type { PickedPlace } from '../core/weather';
import { make } from './make';
import { onPress } from './on-press';

export interface SettingsPanelOptions {
  panel: HTMLElement;
  /** The button that opens the panel. */
  opener: HTMLElement;
  /** The settings in use, to start editing from; asked at each opening, as the city may arrive late. */
  saved: () => VillageSettings;
  /** The language on screen, which the language field starts from. */
  language: Language;
  /** The text for a key, in the language on screen. */
  text: (key: string) => string;
  /** The places of a name; rejects when they cannot be asked for. */
  search: (name: string) => Promise<PickedPlace[]>;
  /** Called with checked settings; the village is expected to start over with them. */
  apply: (settings: VillageSettings) => void;
  /** Called to go back to the defaults; the village is expected to start over. */
  reset: () => void;
}

/** How long the typing has to stop before the places are asked for. */
const SEARCH_AFTER_MS = 350;
/** The geocoder finds nothing for less. */
const SEARCH_FROM_LETTERS = 2;

/**
 * The HTML settings screen. It edits a draft, and nothing changes in the village until Apply, which
 * hands over checked settings.
 */
export function createSettingsPanel(options: SettingsPanelOptions): void {
  const { panel, opener, saved, language, text, search, apply, reset } = options;
  let draft = saved();
  let errors: SettingsErrors = {};
  /** The search waiting for the typing to stop, and the count that tells a late answer from the last one. */
  let waiting = 0;
  let searches = 0;
  opener.setAttribute('aria-label', text('settings.open'));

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

  /** The city: what is typed is searched for, and one of the places found is picked. */
  const cityRow = (): HTMLElement => {
    const wrapper = document.createElement('div');
    const field = textRow(text('settings.city'), 'weather.city', MAX_CITY_LENGTH);
    wrapper.append(field);
    const control = field.querySelector('input')!;
    const status = make('p', wrapper);
    status.setAttribute('role', 'status');
    const list = make('div', wrapper);
    list.className = 'places';

    /** The field's complaint is about text that has since gone. */
    const clearError = (): void => {
      delete errors['weather.city'];
      field.querySelector('small')?.remove();
    };

    const pick = (place: PickedPlace, label: string): void => {
      draft = pickPlace(draft, place);
      clearError();
      control.value = place.name;
      list.replaceChildren();
      status.textContent = label;
      panel.focus();
    };

    const run = async (asked: number): Promise<void> => {
      const name = control.value.trim();
      if (name.length < SEARCH_FROM_LETTERS) return;
      status.textContent = text('settings.search.searching');
      try {
        const places = await search(name);
        if (asked !== searches) return;
        status.textContent = places.length ? '' : text('settings.search.none');
        const labels = placeLabels(places);
        list.replaceChildren(...places.map((place, index) => button(labels[index]!, () => pick(place, labels[index]!))));
      } catch {
        if (asked !== searches) return;
        draft = keepCity(draft, saved());
        // The field says what Apply would save.
        control.value = draft.weather.city;
        clearError();
        status.textContent = text('settings.search.failed').replace('{city}', draft.weather.city);
      }
    };

    /** Asks for what is in the field, dropping what was asked before. */
    const lookUp = (afterMs: number): void => {
      window.clearTimeout(waiting);
      const asked = ++searches;
      list.replaceChildren();
      status.textContent = '';
      waiting = window.setTimeout(() => void run(asked), afterMs);
    };

    control.addEventListener('input', () => {
      clearError();
      lookUp(SEARCH_AFTER_MS);
    });
    const { place, unpicked } = draft.weather;
    // Drawn again with a search still to be settled, as after a refused Apply.
    if (unpicked) lookUp(0);
    else if (place) status.textContent = placeLabels([place])[0]!;
    return wrapper;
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

  /** A tick box, held in the draft as 'true' or 'false'. */
  const tickRow = (caption: string, field: string, locked: boolean): HTMLElement => {
    const control = document.createElement('input');
    control.type = 'checkbox';
    control.checked = readField(draft, field) === 'true';
    control.disabled = locked;
    control.addEventListener('change', () => write(field, String(control.checked)));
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

  const draw = (): void => {
    window.clearTimeout(waiting);
    searches++;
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
      heading('settings.display'),
      choiceRow(text('settings.language'), 'language', LANGUAGES.map((value) => [value, value.toUpperCase()] as const)),
      choiceRow(text('settings.joystick'), 'joystick', named(JOYSTICK_SIDES, (value) => `settings.${value}`)),
      heading('settings.you'),
      textRow(text('settings.player'), 'player.name', MAX_NAME_LENGTH),
      tickRow(text('settings.showNames'), 'showNames', false),
      heading('settings.weather'),
      cityRow(),
      choiceRow(text('settings.service'), 'weather.service', named(WEATHER_SERVICES, (value) => `service.${value}`)),
      heading('settings.houses'),
    );

    for (const { id, nameKey, alwaysShown, director, decor } of draft.houses) {
      form.append(tickRow(`${text('settings.show')}: ${text(nameKey)}`, `house.${id}.shown`, alwaysShown === true));
      // The town hall has none: its director is the chief of staff, the mayor.
      if (alwaysShown) form.append(textRow(text('settings.follower'), 'follower.name', MAX_NAME_LENGTH));
      if (director) form.append(textRow(`${text(nameKey)}: ${text('settings.director')}`, `house.${id}.director`, MAX_NAME_LENGTH));
      // The playlist is the radio's, so it sits with the radio house.
      if (decor?.radio) form.append(textRow(text('settings.youtube'), 'youtube', 200));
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
    draft = { ...saved(), language };
    errors = {};
    draw();
    panel.hidden = false;
    // Not into a field, which would raise the keyboard on a phone.
    panel.tabIndex = -1;
    panel.focus();
  });
}
