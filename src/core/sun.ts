import type { Sun } from './weather';

const DAY_MS = 86_400_000;
const UNIX_EPOCH_JD = 2_440_587.5;
const J2000 = 2_451_545;
interface Place {
  latitude: number;
  longitude: number;
}

const rad = (degrees: number): number => (degrees * Math.PI) / 180;
const wrap = (degrees: number): number => ((degrees % 360) + 360) % 360;

/** The sun at a place on the day of `nowMs`: when it is at its highest, and the cosine of the half day it is up for (beyond 1 or -1, it never rises or never sets). */
function solve({ latitude, longitude }: Place, nowMs: number): { transit: number; cosHour: number } {
  // The solar day nearest to now, which has its noon here at about 12:00 UTC less the longitude.
  const n = Math.round(nowMs / DAY_MS + UNIX_EPOCH_JD - J2000 + longitude / 360);
  const mean = n - longitude / 360;
  const anomaly = wrap(357.5291 + 0.98560028 * mean);
  const center = 1.9148 * Math.sin(rad(anomaly)) + 0.02 * Math.sin(rad(2 * anomaly)) + 0.0003 * Math.sin(rad(3 * anomaly));
  const eclipticLongitude = wrap(anomaly + center + 180 + 102.9372);
  const transit = J2000 + mean + 0.0053 * Math.sin(rad(anomaly)) - 0.0069 * Math.sin(rad(2 * eclipticLongitude));
  const sinDeclination = Math.sin(rad(eclipticLongitude)) * Math.sin(rad(23.4397));
  const cosDeclination = Math.cos(Math.asin(sinDeclination));
  const cosHour = (Math.sin(rad(-0.833)) - Math.sin(rad(latitude)) * sinDeclination) / (Math.cos(rad(latitude)) * cosDeclination);
  return { transit, cosHour };
}

/** Sunrise and sunset on the day of `nowMs` at a place, by the usual sunrise equation (good to a few minutes). Null where the sun does not rise or set that day. */
export function sunAt(place: Place, nowMs: number): Sun | null {
  const { transit, cosHour } = solve(place, nowMs);
  if (cosHour < -1 || cosHour > 1) return null;
  const hour = Math.acos(cosHour) / (2 * Math.PI);
  const toMs = (julian: number): number => (julian - UNIX_EPOCH_JD) * DAY_MS;
  return { sunrise: toMs(transit - hour), sunset: toMs(transit + hour) };
}

/** Whether the sun is up all day (true) or not at all (false) at a place where it neither rises nor sets that day; null elsewhere. */
export function polarDayAt(place: Place, nowMs: number): boolean | null {
  const { cosHour } = solve(place, nowMs);
  return cosHour < -1 ? true : cosHour > 1 ? false : null;
}