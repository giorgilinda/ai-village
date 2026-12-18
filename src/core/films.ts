// The films showing in the country of the chosen city, from the village's own server function (api/films.ts), and
// what the cinema director says about them.

import type { Reply } from './chat';
import { geocodingUrl, type GetJson } from './weather';
import type { Language, Rect, Size } from './village';

export interface Film {
  /** TMDB's, by which the trailer is asked for. */
  id: number;
  title: string;
  /** The address of the poster's picture, for a film that has one. */
  poster: string | null;
  /** The story, in the chosen language; empty when TMDB has none. */
  overview: string;
  /** The day it came out, as 2026-12-01. */
  released: string | null;
  /** The audience's, out of 10. */
  score: number | null;
  /** By name, in the chosen language. */
  genres: string[];
  /** The original language, as two letters. */
  language: string | null;
  /** The age rating, in the system of the chosen city's country. */
  rating: string | null;
  /** Its age rating, or its genre when unrated, says a young child may see it. */
  forChildren: boolean;
}

/** What the list is narrowed to; a film must match every one that is set. */
export interface FilmFilters {
  genre?: string;
  language?: string;
  /** The lowest audience score. */
  score?: number;
  rating?: string;
  forChildren?: true;
}

export function matchingFilms(films: readonly Film[], { genre, language, score, rating, forChildren }: FilmFilters): Film[] {
  return films.filter(
    (film) =>
      (genre === undefined || film.genres.includes(genre)) &&
      (language === undefined || film.language === language) &&
      (score === undefined || (film.score !== null && film.score >= score)) &&
      (rating === undefined || film.rating === rating) &&
      (!forChildren || film.forChildren),
  );
}

/** What there is to filter these films by. */
export function filmChoices(films: readonly Film[]): { genres: string[]; languages: string[]; ratings: string[] } {
  const each = (values: (string | null)[]): string[] =>
    [...new Set(values.filter((value): value is string => value !== null))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return {
    genres: each(films.flatMap(({ genres }) => genres)),
    languages: each(films.map(({ language }) => language)),
    ratings: each(films.map(({ rating }) => rating)),
  };
}

/** What is asked for when a film is chosen from the list. */
export interface FilmDetails {
  genres: string[];
  /** The running time. */
  minutes: number | null;
  /** The age rating, in the system of the chosen city's country. */
  rating: string | null;
  /** The trailer, as a YouTube video. */
  video: string | null;
}

export const LOOKING_FOR_FILMS: Reply = { text: { it: 'Guardo subito cosa danno…', en: 'Let me look at what is on…' } };

export const FILMS_FOUND: Reply = { text: { it: 'Ecco i film in programmazione.', en: 'Here are the films now showing.' } };

export const NO_FILMS: Reply = {
  text: {
    it: 'Per ora non riesco ad avere la programmazione. Riprova più tardi.',
    en: 'I cannot get the programme just now. Try again later.',
  },
};

export const NONE_MATCHING: Reply = {
  text: {
    it: 'Per ora nessun film in programmazione corrisponde alle tue scelte. Puoi cambiarle nell’elenco.',
    en: 'No film showing now matches your choices. You can change them in the list.',
  },
};

export const suggesting = ({ title }: Film): Reply => ({
  text: { it: `Ti consiglio “${title}”: ecco la scheda.`, en: `I suggest “${title}”: here are its details.` },
});

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const onlyStrings = (values: unknown): string[] => (Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : []);

/** The country of a city, as two letters, or none if the city is not known. */
async function countryOf(getJson: GetJson, city: string): Promise<string | null> {
  const geocoding = (await getJson(geocodingUrl(city))) as { results?: { country_code?: unknown }[] };
  const country = geocoding.results?.[0]?.country_code;
  return typeof country === 'string' ? country : null;
}

/** Gives the films at each call, the most popular first, or null when none can be had; it never rejects. */
export function filmSource(getJson: GetJson, city: string): (language: Language) => Promise<Film[] | null> {
  return async (language) => {
    try {
      const country = await countryOf(getJson, city);
      if (!country) return null;
      const answer = await getJson(`/api/films?country=${encodeURIComponent(country)}&language=${language}`);
      if (!isRecord(answer) || !Array.isArray(answer.films)) return null;
      const films = answer.films.flatMap((film: unknown): Film[] =>
        isRecord(film) && typeof film.id === 'number' && typeof film.title === 'string'
          ? [
              {
                id: film.id,
                title: film.title,
                poster: typeof film.poster === 'string' ? film.poster : null,
                overview: typeof film.overview === 'string' ? film.overview : '',
                released: typeof film.released === 'string' ? film.released : null,
                score: typeof film.score === 'number' ? film.score : null,
                genres: onlyStrings(film.genres),
                language: typeof film.language === 'string' ? film.language : null,
                rating: typeof film.rating === 'string' ? film.rating : null,
                forChildren: film.forChildren === true,
              },
            ]
          : [],
      );
      return films.length > 0 ? films : null;
    } catch {
      return null;
    }
  };
}

/** Gives a film's details at each call, or null when they cannot be had; it never rejects. */
export function detailsSource(getJson: GetJson, city: string): (film: number, language: Language) => Promise<FilmDetails | null> {
  return async (film, language) => {
    try {
      const country = await countryOf(getJson, city);
      if (!country) return null;
      const answer = await getJson(`/api/films?film=${film}&country=${encodeURIComponent(country)}&language=${language}`);
      if (!isRecord(answer) || !Array.isArray(answer.genres)) return null;
      const { genres, minutes, rating, video } = answer;
      return {
        genres: onlyStrings(genres),
        minutes: typeof minutes === 'number' ? minutes : null,
        rating: typeof rating === 'string' ? rating : null,
        video: typeof video === 'string' ? video : null,
      };
    } catch {
      return null;
    }
  };
}

/** A web search for where and when a film plays in a city, since the village has no showtimes of its own. */
export function showtimesUrl(title: string, city: string, language: Language): string {
  const words = language === 'it' ? 'orari cinema' : 'cinema showtimes';
  return `https://www.google.com/search?q=${encodeURIComponent(`${title} ${words} ${city}`)}`;
}

/** The posters for this many frames: those of the first films that have one. None without films. */
export function topPosters(films: readonly Film[] | null, frames: number): string[] {
  return (films ?? []).flatMap(({ poster }) => (poster ? [poster] : [])).slice(0, frames);
}

/** Where to draw a picture in a frame: as large as fits without cropping or stretching it, in the middle. */
export function wholePoster(picture: Size, frame: Rect): Rect {
  const scale = Math.min(frame.width / picture.width, frame.height / picture.height);
  const width = Math.round(picture.width * scale);
  const height = Math.round(picture.height * scale);
  return { x: frame.x + Math.floor((frame.width - width) / 2), y: frame.y + Math.floor((frame.height - height) / 2), width, height };
}
