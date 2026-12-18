// The cinemas of the chosen city, from OpenStreetMap with no key, and what the cinema director says about them.

import type { Reply } from './chat';
import type { KeyValueStorage } from './language';
import { coordinatesFrom, geocodingUrl, type Coordinates, type GetJson } from './weather';

export interface Cinema {
  name: string;
  /** Always http or https. */
  website: string;
  /** Whether the link is a web search for the name, as no website is listed. */
  search: boolean;
}

export const LOOKING_FOR_CINEMAS: Reply = { text: { it: 'Cerco i cinema della città…', en: 'Let me look for the cinemas in town…' } };

export const CINEMAS_FOUND: Reply = { text: { it: 'Ecco i cinema della città.', en: 'Here are the cinemas in town.' } };

export const NONE_IN_TOWN: Reply = {
  text: {
    it: 'Sulla mappa non trovo cinema vicino al centro della tua città.',
    en: 'I find no cinema on the map near the centre of your city.',
  },
};

export const NO_CINEMAS: Reply = {
  text: {
    it: 'Per ora non riesco ad avere l’elenco dei cinema. Riprova più tardi.',
    en: 'I cannot get the list of cinemas just now. Try again later.',
  },
};

type Wait = (ms: number) => Promise<unknown>;

/** How far from the city's centre a cinema still counts. */
const DISTANCE_M = 10_000;
/** The most OpenStreetMap's search can be asked for in one answer. */
const LIMIT = 40;
/** Its usage rules allow one request a second. */
const PAUSE_MS = 1100;
/** Two of one name this near are one cinema, mapped as a point and as its building; farther apart they are two. */
const SAME_WITHIN_M = 150;
const DEGREE_M = 111_000;
const KEY = 'ai-village.cinemas';

/** A part of the map, by the degrees of its edges. */
export interface Box {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** The box that holds all that is near enough to these coordinates. */
export function boxAround({ latitude, longitude }: Coordinates): Box {
  const north = DISTANCE_M / DEGREE_M;
  const east = north / Math.cos((latitude * Math.PI) / 180);
  return { west: longitude - east, south: latitude - north, east: longitude + east, north: latitude + north };
}

function quarters({ west, south, east, north }: Box): Box[] {
  const x = (west + east) / 2;
  const y = (south + north) / 2;
  return [
    { west, south, east: x, north: y },
    { west: x, south, east, north: y },
    { west, south: y, east: x, north },
    { west: x, south: y, east, north },
  ];
}

/** OpenStreetMap's own search, Nominatim, for the cinemas in a box. */
export function cinemasUrl({ west, south, east, north }: Box): string {
  const viewbox = [west, south, east, north].map((degrees) => degrees.toFixed(5)).join(',');
  return `https://nominatim.openstreetmap.org/search?format=jsonv2&amenity=cinema&bounded=1&extratags=1&limit=${LIMIT}&viewbox=${viewbox}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The address of a website as it is written in the map, which anyone can edit; null unless it is a web page's. */
function websiteFrom(listed: unknown): string | null {
  if (typeof listed !== 'string') return null;
  // Several are written with a semicolon between; the first will do.
  const written = listed.split(';')[0]!.trim();
  // A host has a dot and no spaces; without a scheme it is taken as https.
  const address = /^https?:\/\//i.test(written) ? written : /^[^\s/:]+\.[^\s:]+$/.test(written) ? `https://${written}` : null;
  return address && /^https?:\/\/[^\s/?#.]+\.[^\s/?#]+([/?#]\S*)?$/i.test(address) ? address : null;
}

/** Flat, which will do over these distances. */
function metresBetween(a: Coordinates, b: Coordinates): number {
  const east = (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(a.latitude - b.latitude, east) * DEGREE_M;
}

/** The cinemas among the places found that are near enough to the centre, once each and by name. */
export function cinemasFrom(places: readonly unknown[], city: string, centre: Coordinates): Cinema[] {
  const found: { name: string; website: string | null; at: Coordinates }[] = [];
  for (const place of places) {
    // The search also finds things that are only called a cinema.
    if (!isRecord(place) || place.category !== 'amenity' || place.type !== 'cinema') continue;
    const name = typeof place.name === 'string' ? place.name.trim() : '';
    const at = { latitude: Number(place.lat), longitude: Number(place.lon) };
    if (!name || !(metresBetween(at, centre) <= DISTANCE_M)) continue;
    const tags = isRecord(place.extratags) ? place.extratags : {};
    const website = websiteFrom(tags.website) ?? websiteFrom(tags['contact:website']);
    const twin = found.find((other) => other.name === name && metresBetween(other.at, at) <= SAME_WITHIN_M);
    if (twin) twin.website ??= website;
    else found.push({ name, website, at });
  }
  return found
    .map(({ name, website }) => ({
      name,
      website: website ?? `https://www.google.com/search?q=${encodeURIComponent(`${name} cinema ${city}`)}`,
      search: !website,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The city's cinemas, or null when they cannot be asked for. A search gives only some of what is in its box, often far
 * fewer than were asked for and without saying so, and more in a smaller one: so each quarter is searched.
 */
async function lookUp(getJson: GetJson, city: string, wait: Wait): Promise<Cinema[] | null> {
  try {
    const centre = coordinatesFrom(await getJson(geocodingUrl(city)));
    if (!centre) return null;
    const places: unknown[] = [];
    for (const [index, quarter] of quarters(boxAround(centre)).entries()) {
      if (index > 0) await wait(PAUSE_MS);
      const answer = await getJson(cinemasUrl(quarter));
      if (!Array.isArray(answer)) return null;
      places.push(...answer);
    }
    return cinemasFrom(places, city, centre);
  } catch {
    return null;
  }
}

const isCinema = (value: unknown): value is Cinema =>
  isRecord(value) && typeof value.name === 'string' && typeof value.website === 'string' && /^https?:\/\//i.test(value.website) && typeof value.search === 'boolean';

/** The last list had for this city. Storage may be missing, or throw on any use. */
function remembered(storage: () => KeyValueStorage | null, city: string): Cinema[] | null {
  try {
    const saved: unknown = JSON.parse(storage()?.getItem(KEY) ?? 'null');
    if (!isRecord(saved) || saved.city !== city || !Array.isArray(saved.cinemas)) return null;
    const cinemas = saved.cinemas.filter(isCinema);
    return cinemas.length > 0 ? cinemas : null;
  } catch {
    return null;
  }
}

/**
 * Gives the city's cinemas at each call: asked for anew, or else the last list had for that city. Empty when the map has
 * none there, and null when it cannot be asked and nothing is remembered; it never rejects.
 */
export function cinemaSource(getJson: GetJson, city: string, storage: () => KeyValueStorage | null, wait: Wait): () => Promise<Cinema[] | null> {
  return async () => {
    const cinemas = await lookUp(getJson, city, wait);
    if (!cinemas?.length) return remembered(storage, city) ?? cinemas;
    try {
      storage()?.setItem(KEY, JSON.stringify({ city, cinemas }));
    } catch {
      // Not remembered; the list is had all the same.
    }
    return cinemas;
  };
}
