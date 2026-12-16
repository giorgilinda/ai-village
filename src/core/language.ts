// Remembering the chosen language. The storage itself is handed in, as the core has no browser.

import { LANGUAGES, type Language } from './village';

const KEY = 'ai-village.language';

/** The part of the browser's storage that is used. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LanguageStore {
  /** The saved choice, if there is a usable one. */
  load(): Language | undefined;
  save(language: Language): void;
}

/**
 * Storage may be missing, or throw on any use, even on being reached for; the village then works on
 * without remembering.
 */
export function languageStore(storage: () => KeyValueStorage | null): LanguageStore {
  return {
    load() {
      try {
        const saved = storage()?.getItem(KEY);
        return LANGUAGES.find((language) => language === saved);
      } catch {
        return undefined;
      }
    },
    save(language) {
      try {
        storage()?.setItem(KEY, language);
      } catch {
        // Not remembered; nothing else depends on it.
      }
    },
  };
}
