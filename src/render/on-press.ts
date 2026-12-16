/** A click, or a tap by a second finger, such as while the other is still on the joystick. */
export function onPress(button: Element, press: () => void): void {
  button.addEventListener('click', press);
  // Browsers send no click for any finger but the first one down.
  button.addEventListener('pointerup', (event) => {
    if (!(event as PointerEvent).isPrimary) press();
  });
}
