/** A new element at the end of another. */
export const make = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement): HTMLElementTagNameMap[K] => parent.appendChild(document.createElement(tag));
