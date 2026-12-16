// The village core: all rules, no renderer and no DOM. Events in, state out.

export type Language = 'it' | 'en';

export type TranslationKey = string;

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface CharacterConfig extends Size {
  nameKey: TranslationKey;
  color: number;
}

export interface VillageConfig {
  map: Size & { color: number };
  player: CharacterConfig & { spawn: Point };
  defaultLanguage: Language;
  strings: Record<Language, Record<TranslationKey, string>>;
}

export type VillageEvent = { type: 'tick'; dtMs: number };

export interface VillageState {
  language: Language;
  /** x and y are the centre of the character, in map pixels. */
  player: Point & { name: string };
}

export function createVillage(config: VillageConfig): VillageState {
  const language = config.defaultLanguage;
  return {
    language,
    player: { ...config.player.spawn, name: translate(config, language, config.player.nameKey) },
  };
}

export function step(
  _config: VillageConfig,
  state: VillageState,
  _events: readonly VillageEvent[],
): VillageState {
  // Nothing moves yet, so no event changes the village.
  return state;
}

function translate(config: VillageConfig, language: Language, key: TranslationKey): string {
  return config.strings[language][key] ?? key;
}
