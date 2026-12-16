/** Writes only on a change, so that a screen reader announces it once. */
export function setText(element: Element, text: string): void {
  if (element.textContent !== text) element.textContent = text;
}
