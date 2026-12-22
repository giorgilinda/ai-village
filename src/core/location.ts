// The city the village is in: the one the player picked, else where the player is, else the default.

import type { VillageSettings } from './settings';
import { coordinatesFrom, findTown, metresBetween, type City, type Coordinates, type GetJson } from './weather';
import type { Language } from './village';

/** How long to wait for the player's city, the answer to the browser's question included, before doing without. */
export const LOCATION_TIMEOUT_MS = 15_000;

/** How far from the player the town found by a name may be, to be taken for the player's own. */
const NEAR_M = 50_000;

/** Free and keyless, for calls from the browser of the device whose position it is. One decimal is about 10 km. */
function reverseGeocodingUrl({ latitude, longitude }: Coordinates, language: Language): string {
  return `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude.toFixed(1)}&longitude=${longitude.toFixed(1)}&localityLanguage=${language}`;
}

export interface LocationServices {
  /** Where the player is, or null when it cannot be had. */
  position: () => Promise<Coordinates | null>;
  getJson: GetJson;
  language: Language;
  wait: (ms: number) => Promise<void>;
}

/** The name of the player's city, only if the weather and the rest, which go by name, would find it where the player is. */
async function localCity({ position, getJson, language }: LocationServices): Promise<string | null> {
  const here = await position();
  if (!here) return null;
  const named = (await getJson(reverseGeocodingUrl(here, language))) as { city?: unknown; locality?: unknown } | null;
  for (const name of [named?.city, named?.locality]) {
    if (typeof name !== 'string' || !name.trim()) continue;
    const found = coordinatesFrom(await findTown(getJson, name));
    if (found && metresBetween(here, found) <= NEAR_M) return name;
  }
  return null;
}

/** Never rejects. The position is asked for only when the player has chosen no city. */
export async function cityOfVillage(weather: VillageSettings['weather'], services: LocationServices): Promise<City> {
  if (!weather.fromLocation) return weather.place ?? weather.city;
  const local = await Promise.race([
    localCity(services).catch(() => null),
    services.wait(LOCATION_TIMEOUT_MS).then(() => null),
  ]);
  return local ?? weather.city;
}
