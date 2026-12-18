import { limitToUnit, type Point } from '../core/village';

const KEY_DIRECTIONS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

/**
 * Reads the on-screen joystick and the keyboard. Returns a function giving the current movement
 * vector; the joystick wins while it is held.
 */
export function createMoveInput(joystick: HTMLElement): () => Point {
  const knob = joystick.firstElementChild as HTMLElement;
  const keys = new Set<string>();
  let stick: Point | null = null;
  let pointerId: number | null = null;

  const drag = (event: PointerEvent): void => {
    const box = joystick.getBoundingClientRect();
    const radius = box.width / 2;
    const { x, y } = limitToUnit({
      x: (event.clientX - box.left - radius) / radius,
      y: (event.clientY - box.top - radius) / radius,
    });
    stick = { x, y };
    knob.style.transform = `translate(${x * radius}px, ${y * radius}px)`;
  };

  const release = (event: PointerEvent): void => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    stick = null;
    knob.style.transform = '';
  };

  joystick.addEventListener('pointerdown', (event) => {
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    joystick.setPointerCapture(pointerId);
    drag(event);
  });
  joystick.addEventListener('pointermove', (event) => {
    if (event.pointerId === pointerId) drag(event);
  });
  joystick.addEventListener('pointerup', release);
  joystick.addEventListener('pointercancel', release);
  joystick.addEventListener('lostpointercapture', release);
  // A long press must not open the browser's menu.
  joystick.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Whether the focus was last moved with Tab, and not by a click or a tap. */
  let tabbing = false;
  window.addEventListener('pointerdown', () => (tabbing = false), { capture: true });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') tabbing = true;
    // Leave browser shortcuts such as Ctrl+W alone.
    if (event.ctrlKey || event.metaKey || event.altKey || !(event.code in KEY_DIRECTIONS)) return;
    const control = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('input, select, textarea') : null;
    if (control) {
      // Typing and filling in the settings are not walking, and nor is working a control reached with Tab. A slider or
      // a list that was only clicked, as the radio's, gives the keys back.
      if (tabbing || control.matches('textarea, input:not([type=range])') || control.closest('#settings')) return;
      control.blur();
    }
    event.preventDefault();
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    // macOS reports no release for keys let go while Cmd was held.
    if (event.key === 'Meta') keys.clear();
    keys.delete(event.code);
  });
  // Key releases are not reported to a page that has lost focus.
  window.addEventListener('blur', () => keys.clear());

  return () => {
    if (stick) return stick;
    const sum = { x: 0, y: 0 };
    for (const code of keys) {
      sum.x += KEY_DIRECTIONS[code]!.x;
      sum.y += KEY_DIRECTIONS[code]!.y;
    }
    // Holding both a letter and its arrow counts once.
    return { x: Math.sign(sum.x), y: Math.sign(sum.y) };
  };
}
