// What the weather director says: pre-defined answers to pre-defined questions, from the real conditions.

import type { Reply, ReplySource } from './chat';
import type { Language } from './village';
import { isKnown, weatherOf, type Conditions, type Day, type Sky } from './weather';
import { SKY_TEXT, skyNow } from './weather-screen';

/** The questions to ask, by the id the chat uses. */
export const WEATHER_QUESTIONS = ['weather-now', 'weather-today', 'weather-tomorrow', 'weather-umbrella'] as const;

/** The words of the screen, in the middle of a sentence. */
const skyWord = (language: Language, sky: Sky): string => SKY_TEXT[language][sky].toLowerCase();

/** Where the wind comes from, by eighths of the circle starting from north. */
const COMPASS: Record<Language, string[]> = {
  it: ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'],
  en: ['the north', 'the north-east', 'the east', 'the south-east', 'the south', 'the south-west', 'the west', 'the north-west'],
};

const compass = (language: Language, degrees: number): string => COMPASS[language][Math.round((((degrees % 360) + 360) % 360) / 45) % 8]!;

/** Below this much water, a day counts as dry. */
const WORTH_MENTIONING_MM = 0.2;

const degrees = (celsius: number): string => `${Math.round(celsius)}°`;

/** The service said nothing: the village is calm and the director says so calmly. */
const UNKNOWN: Reply = {
  text: { it: 'Non riesco a vedere il cielo adesso. Riprova più tardi.', en: "I can't see the sky right now. Try again later." },
};

const both = (text: (language: Language) => string): Reply => ({ text: { it: text('it'), en: text('en') } });

function now(conditions: Conditions): Reply {
  const { celsius, air } = conditions;
  return both((language) => {
    const it = language === 'it';
    const parts = [`${it ? 'Adesso' : 'Now'}: ${skyWord(language, skyNow(conditions))}${celsius === null ? '' : `, ${Math.round(celsius)}°C`}.`];
    if (air.windKmh !== null && air.windFrom !== null) {
      const speed = Math.round(air.windKmh);
      parts.push(it ? `Vento da ${compass(language, air.windFrom)} a ${speed} km/h.` : `Wind from ${compass(language, air.windFrom)} at ${speed} km/h.`);
    }
    if (air.hPa !== null) parts.push(it ? `Pressione ${Math.round(air.hPa)} hPa.` : `Pressure ${Math.round(air.hPa)} hPa.`);
    return parts.join(' ');
  });
}

function day(label: Record<Language, string>, forDay: Day | undefined): Reply {
  if (!forDay) return both((language) => (language === 'it' ? `Per ${label.it.toLowerCase()} non ho previsioni.` : `I have no forecast for ${label.en.toLowerCase()}.`));
  return both((language) => {
    const it = language === 'it';
    const rain = forDay.rainMm >= WORTH_MENTIONING_MM ? (it ? ` Cadranno circa ${Math.round(forDay.rainMm * 10) / 10} mm d'acqua.` : ` About ${Math.round(forDay.rainMm * 10) / 10} mm of water will fall.`) : '';
    const range = it ? `tra ${degrees(forDay.minC)} e ${degrees(forDay.maxC)}` : `between ${degrees(forDay.minC)} and ${degrees(forDay.maxC)}`;
    return `${label[language]}: ${skyWord(language, forDay.sky)}, ${range}.${rain}`;
  });
}

function umbrella({ weather, sky, days }: Conditions): Reply {
  // The wet sky now, or the one to come today.
  const today = days[0]?.sky;
  const wet = weather !== 'sun' ? sky : today !== undefined && weatherOf(today) !== 'sun' ? today : undefined;
  return both((language) => {
    const it = language === 'it';
    if (wet === undefined) return it ? 'No, oggi resta asciutto.' : 'No, it stays dry today.';
    return it ? `Sì, portalo: oggi c'è ${skyWord(language, wet)}.` : `Yes, take it: there is ${skyWord(language, wet)} today.`;
  });
}

/** Answers for the weather director. Conditions are asked for at each question, as they change. */
export function weatherReplies(conditions: () => Conditions): ReplySource {
  return (question) => {
    const current = conditions();
    if (!isKnown(current)) return UNKNOWN;
    switch (question) {
      case 'weather-now':
        return now(current);
      case 'weather-today':
        return day({ it: 'Oggi', en: 'Today' }, current.days[0]);
      case 'weather-tomorrow':
        return day({ it: 'Domani', en: 'Tomorrow' }, current.days[1]);
      case 'weather-umbrella':
        return umbrella(current);
      default:
        return UNKNOWN;
    }
  };
}
