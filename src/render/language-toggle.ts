import { LANGUAGES, type Language } from '../core/village';
import { onPress } from './on-press';

/** label names the group of buttons to screen readers. */
export type ShowLanguage = (language: Language, label: string) => void;

/** The HTML toggle, a button for each language. Called on every frame. */
export function createLanguageToggle(element: HTMLElement, choose: (language: Language) => void): ShowLanguage {
  const buttons = [...element.querySelectorAll('button')];
  for (const button of buttons) {
    const own = LANGUAGES.find((language) => language === button.lang)!;
    onPress(button, () => choose(own));
  }
  let shown: Language | null = null;
  return (language, label) => {
    if (language === shown) return;
    shown = language;
    document.documentElement.lang = language;
    element.setAttribute('aria-label', label);
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.lang === language));
  };
}
