import { describe, expect, it } from 'vitest';
import { CALM_CONDITIONS, type Conditions, type Day } from './weather';
import { screenFrom } from './weather-screen';

const day = (date: string, sky: Day['sky'], minC: number, maxC: number): Day => ({ date, sky, minC, maxC, rainMm: 0 });

const real: Conditions = {
  weather: 'snow',
  sky: 'snow',
  celsius: -2.4,
  air: { windKmh: 12.3, windFrom: 90, hPa: 1010, rainMm: 0 },
  isDay: true,
  sun: null,
  days: [
    day('2026-12-17', 'snow', -3, 0),
    day('2026-12-18', 'cloudy', -3, 0.4),
    day('2026-12-19', 'rain', 1, 3),
    day('2026-12-20', 'partly', 0, 5),
    day('2026-12-21', 'clear', -1, 6),
    day('2026-12-22', 'storm', -4, -1),
    day('2026-12-23', 'fog', 0, 2),
  ],
};

describe('the screen of the weather room', () => {
  it('shows the city, the date, and the sky now with its temperature and wind', () => {
    const screen = screenFrom(real, 'Munich', 'en');
    expect(screen.title).toBe('MUNICH');
    expect(screen.date).toBe('Thu 17 Dec');
    expect(screen.now).toEqual({ sky: 'snow', temperature: '-2°C', text: 'Snow', wind: 'wind 12 km/h' });
  });

  it('speaks Italian', () => {
    const screen = screenFrom(real, 'Monaco', 'it');
    expect(screen.date).toBe('Gio 17 dic');
    expect(screen.now).toMatchObject({ text: 'Neve', wind: 'vento 12 km/h' });
    expect(screen.cards[0]?.label).toBe('Ven');
  });

  it('has a card for each of the five days after today, the warmest first, as 6/-1', () => {
    expect(screenFrom(real, 'Munich', 'en').cards).toEqual([
      { label: 'Fri', sky: 'cloudy', range: '0/-3' },
      { label: 'Sat', sky: 'rain', range: '3/1' },
      { label: 'Sun', sky: 'partly', range: '5/0' },
      { label: 'Mon', sky: 'clear', range: '6/-1' },
      { label: 'Tue', sky: 'storm', range: '-1/-4' },
    ]);
  });

  it('has fewer cards when the service says less', () => {
    expect(screenFrom({ ...real, days: real.days.slice(0, 3) }, 'Munich', 'en').cards).toHaveLength(2);
    expect(screenFrom({ ...real, days: [] }, 'Munich', 'en')).toMatchObject({ date: '', cards: [], now: { sky: 'snow' } });
  });

  it('looks windy when the wind is strong and the sky is otherwise calm, and only then', () => {
    const gale = { ...real.air, windKmh: 55 };
    expect(screenFrom({ ...real, sky: 'partly', air: gale }, 'Munich', 'en').now).toMatchObject({ sky: 'wind', text: 'Windy' });
    expect(screenFrom({ ...real, sky: 'snow', air: gale }, 'Munich', 'en').now?.sky).toBe('snow');
    expect(screenFrom({ ...real, sky: 'night', air: gale }, 'Munich', 'en').now?.sky).toBe('night');
  });

  it('leaves out what it does not know', () => {
    const little = { ...real, celsius: null, air: { ...real.air, windKmh: null } };
    expect(screenFrom(little, 'Munich', 'en').now).toMatchObject({ temperature: '', wind: '' });
  });

  it('says so when nothing is known', () => {
    expect(screenFrom(CALM_CONDITIONS, 'Munich', 'en')).toEqual({ title: 'MUNICH', date: '', cards: [], message: 'No signal' });
    expect(screenFrom(CALM_CONDITIONS, 'Munich', 'it').message).toBe('Nessun segnale');
  });
});
