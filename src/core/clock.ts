/** How far the minute hand has turned clockwise from straight up, in degrees, creeping on with the seconds. */
export function minuteHandAngle(at: Date): number {
  return at.getMinutes() * 6 + at.getSeconds() * 0.1;
}
