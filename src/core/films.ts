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

export const suggesting = ({ title }: Film): Reply => ({
  text: { it: `Ti consiglio “${title}”: ecco la scheda.`, en: `I suggest “${title}”: here are its details.` },
});

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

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
        genres: genres.filter((genre): genre is string => typeof genre === 'string'),
        minutes: typeof minutes === 'number' ? minutes : null,
        rating: typeof rating === 'string' ? rating : null,
        video: typeof video === 'string' ? video : null,
      };
    } catch {
      return null;
    }
  };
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
