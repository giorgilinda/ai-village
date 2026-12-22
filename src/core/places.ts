// Searching for the city by name, so that the player picks one place among those of that name.

import { LANGUAGES, type Language } from './village';
import { biggestFirst, geocodingUrl, isTown, type GetJson, type PickedPlace, type Place } from './weather';

/** How many places are offered at most. */
const OFFERED = 8;

const optionalText = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() !== '' ? value : undefined);

/** A place with all that is needed to find it again, or null when something of that is missing. */
export function readPlace(raw: unknown): PickedPlace | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, name, countryCode, latitude, longitude, region, district, country } = raw as Record<string, unknown>;
  if (typeof id !== 'number' || !optionalText(name) || !optionalText(countryCode)) return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const extra = { region: optionalText(region), district: optionalText(district), country: optionalText(country) };
  return {
    id,
    name: name as string,
    countryCode: countryCode as string,
    latitude: latitude as number,
    longitude: longitude as number,
    ...Object.fromEntries(Object.entries(extra).filter(([, value]) => value)),
  };
}

const fromGeocoder = ({ id, name, country_code, latitude, longitude, admin1, admin2, country }: Place): PickedPlace | null =>
  readPlace({ id, name, countryCode: country_code, latitude, longitude, region: admin1, district: admin2, country });

/**
 * The places of this name, the biggest first; none when nothing matches. Unlike the rest of the village it rejects when
 * the search cannot be made, so that the form can say which of the two it is. Both languages are asked, as the geocoder
 * finds Romania for Roma in English, and each place keeps the name the village's language gives it.
 */
export async function searchPlaces(getJson: GetJson, name: string, language: Language): Promise<PickedPlace[]> {
  const languages = [language, ...LANGUAGES.filter((other) => other !== language)];
  const answers = await Promise.all(languages.map((one) => getJson(geocodingUrl(name, one))));
  const places = answers.flatMap((answer) => (answer as { results?: Place[] } | null)?.results ?? []);
  const once = [...new Map(places.reverse().map((place) => [place.id, place])).values()].reverse();
  const towns = once.filter(isTown);
  return (towns.length ? towns : once)
    .sort(biggestFirst)
    .flatMap((place) => fromGeocoder(place) ?? [])
    .slice(0, OFFERED);
}

/** The name, region and country, each once. */
const label = (parts: (string | undefined)[]): string => [...new Set(parts.filter(Boolean))].join(', ');

/** What each place is listed as: with its district too when region and country do not tell it from another. */
export function placeLabels(places: PickedPlace[]): string[] {
  const short = places.map(({ name, region, country }) => label([name, region, country]));
  return places.map(({ name, district, region, country }, index) =>
    short.indexOf(short[index]!) === short.lastIndexOf(short[index]!) ? short[index]! : label([name, district, region, country]),
  );
}
