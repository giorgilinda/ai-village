import type { Point, VillageState } from '../core/village';

export type ShowLabel = (
  label: (NonNullable<VillageState['label']> & Point & { below: boolean }) | null,
) => void;

/** The HTML pop-up by a building; x and y are the screen point it hangs above, or below. */
export function createBuildingLabel(element: HTMLElement): ShowLabel {
  const name = element.querySelector('strong')!;
  const text = element.querySelector('span')!;
  return (label) => {
    element.hidden = !label;
    if (!label) return;
    // Only on a change, so that a screen reader announces it once.
    if (name.textContent !== label.name) name.textContent = label.name;
    if (text.textContent !== label.text) text.textContent = label.text;
    const half = element.offsetWidth / 2 + 8;
    element.style.left = `${Math.min(Math.max(label.x, half), window.innerWidth - half)}px`;
    const height = element.offsetHeight;
    const top = label.below ? label.y + 8 : label.y - height - 8;
    element.style.top = `${Math.min(Math.max(top, 8), window.innerHeight - height - 8)}px`;
  };
}
