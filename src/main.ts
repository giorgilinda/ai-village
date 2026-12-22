import Phaser from 'phaser';
import { defaultSettings, spaConfig, villageConfigFrom } from './config';
import { bookSearch } from './core/book-search';
import { passageSource, READING_MINUTES } from './core/books';
import { cinemaSource } from './core/cinemas';
import { detailsSource, filmSource } from './core/films';
import { languageStore } from './core/language';
import { cityOfVillage } from './core/location';
import { newsSource } from './core/news';
import { searchPlaces } from './core/places';
import { quizSource } from './core/quiz';
import { settingsStore } from './core/settings';
import { SILENT_RADIO } from './core/radio-talk';
import { createVillage } from './core/village';
import { playlistIdFrom } from './core/youtube';
import { CALM_CONDITIONS, cityName, fetchWeather, type Conditions, type Coordinates, type Weather } from './core/weather';
import { createChatPanel } from './render/chat-panel';
import { createCinemasPanel } from './render/cinemas-panel';
import { createFilmsPanel } from './render/films-panel';
import { createMoveInput } from './render/move-input';
import { createNewspaperPanel } from './render/newspaper-panel';
import { onPress } from './render/on-press';
import { createOrderChoice } from './render/order-choice';
import { createProjection } from './render/projection';
import { createRadioPanel } from './render/radio-panel';
import { createBookChoice } from './render/book-choice';
import { createBookSearchPanel } from './render/book-search-panel';
import { createReadingPanel } from './render/reading-panel';
import { createSettingsPanel } from './render/settings-panel';
import { createSpaPanel } from './render/spa-panel';
import { VillageScene } from './render/village-scene';

/** How long a quiz or films request may take before the director says there is nothing to be had. */
const REQUEST_TIMEOUT_MS = 8000;

const joystick = document.getElementById('joystick')!;
const readMove = createMoveInput(joystick);
const showChat = createChatPanel(document.getElementById('chat')!, (event) => scene.send(event));
const languages = languageStore(() => window.localStorage);
// Saved settings over the defaults; broken or missing data leaves the defaults.
const settings = settingsStore(() => window.localStorage, defaultSettings);
const saved = settings.load();
const villageConfig = villageConfigFrom(saved, () => tried, () => radio?.news() ?? SILENT_RADIO);
joystick.dataset.side = saved.joystick;
/** The village's city as far as it is known. */
let cityShown = saved.weather.city;

const initial = createVillage(villageConfig, languages.load(), Math.floor(Math.random() * 2 ** 32));
const { language } = initial;
document.documentElement.lang = language;
// The language is chosen in the settings; like the rest, it shows after a restart, which is the explicit apply.
createSettingsPanel({
  panel: document.getElementById('settings')!,
  opener: document.getElementById('settings-open')!,
  saved: () => ({ ...saved, weather: { ...saved.weather, city: cityShown } }),
  language,
  text: (key) => villageConfig.strings[language][key] ?? key,
  search: (name) => searchPlaces(getJson, name, language),
  apply: (next) => {
    settings.save(next);
    languages.save(next.language);
    window.location.reload();
  },
  reset: () => {
    settings.reset();
    languages.save(defaultSettings.language);
    window.location.reload();
  },
});
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const nextQuestion = quizSource((url) => fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }).then((response) => response.json()), {
  now: Date.now,
  wait,
  random: Math.random,
});
/** Reads an address as JSON, giving up after this long; an error's answer counts as none. */
const getJsonWithin = (ms: number) => (url: string): Promise<unknown> =>
  fetch(url, { signal: AbortSignal.timeout(ms) }).then((response) => {
    if (!response.ok) throw new Error(`${response.status}`);
    return response.json();
  });
const getJson = getJsonWithin(REQUEST_TIMEOUT_MS);
/** Where the player is, or null when the browser has no location or may not say. */
const position = (): Promise<Coordinates | null> =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    // A position of a few minutes ago is near enough for a city.
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) => resolve({ latitude, longitude }),
      () => resolve(null),
      { maximumAge: 10 * 60_000 },
    );
  });
// The player's city can take a while, so whatever needs it waits for it, and the village does not.
const cityFound = cityOfVillage(saved.weather, { position, getJson, language, wait });
void cityFound.then((city) => {
  cityShown = cityName(city);
});
const weather = cityFound.then((city) =>
  fetchWeather((url) => fetch(url).then((response) => response.json()), { ...saved.weather, city }),
);
const sources = cityFound.then((city) => ({
  films: filmSource(getJson, city),
  filmDetails: detailsSource(getJson, city),
  cinemas: cinemaSource(getJson, city, () => window.localStorage, wait),
  news: newsSource(getJson, city),
}));
const films = () => sources.then((source) => source.films(language));
const showCinemas = createCinemasPanel({
  panel: document.getElementById('cinemas')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  close: () => scene.send({ type: 'closeCinemas' }),
});
const passages = passageSource(getJson);
const showNewspaper = createNewspaperPanel({
  panel: document.getElementById('newspaper')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  language,
  city: () => cityShown,
  close: () => scene.send({ type: 'closeNewspaper' }),
});
const showReading = createReadingPanel({
  panel: document.getElementById('reading')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  close: () => scene.send({ type: 'closeReading' }),
  previous: () => scene.send({ type: 'previousBook' }),
  next: () => scene.send({ type: 'nextBook' }),
  chooseLanguage: (chosen) => scene.send({ type: 'bookLanguage', language: chosen }),
});
const showBookChoice = createBookChoice({
  panel: document.getElementById('book-choice')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  minutes: READING_MINUTES,
  choose: (minutes, kind) => scene.send({ type: 'readBook', minutes, kind }),
  close: () => scene.send({ type: 'closeBookChoice' }),
});
const showOrderChoice = createOrderChoice({
  panel: document.getElementById('order-choice')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  choose: (item) => scene.send({ type: 'order', item }),
  close: () => scene.send({ type: 'closeOrder' }),
});
const showBookSearch = createBookSearchPanel({
  panel: document.getElementById('book-search')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  language,
  search: bookSearch(getJson),
  close: () => scene.send({ type: 'closeBookSearch' }),
  failed: () => scene.send({ type: 'bookSearchFailed' }),
  read: ({ title, language: bookLanguage }, minutes) => scene.send({ type: 'readFound', title, language: bookLanguage, minutes }),
});
const showFilms = createFilmsPanel({
  panel: document.getElementById('films')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  language,
  city: () => cityShown,
  close: () => scene.send({ type: 'closeFilms' }),
  filter: (filters) => scene.send({ type: 'filterFilms', filters }),
  choose: (id) => scene.send({ type: 'chooseFilm', id }),
  back: () => scene.send({ type: 'backToFilms' }),
  project: () => scene.send({ type: 'project' }),
  // Only a room with a screen can project.
  hasScreen: (place) => villageConfig.buildings.some(({ id, interior }) => id === place && interior?.screen),
});
const showProjection = createProjection({
  box: document.getElementById('projection')!,
  text: (key) => villageConfig.strings[language][key] ?? key,
  stop: () => scene.send({ type: 'stopProjection' }),
});
const showSpa = createSpaPanel({
  panel: document.getElementById('spa')!,
  config: spaConfig,
  building: 'spa',
  text: (key) => villageConfig.strings[language][key] ?? key,
  onBell: () => scene.ringBowl(),
});
// A hidden radio house has no radio, so nothing of it can sound.
const radio = villageConfig.buildings.some(({ id }) => id === 'radio')
  ? createRadioPanel({
      panel: document.getElementById('radio')!,
      bar: document.getElementById('radio-bar')!,
      video: document.getElementById('youtube')!,
      city: cityFound,
      playlist: playlistIdFrom(saved.youtube),
      text: (key) => villageConfig.strings[language][key] ?? key,
    })
  : null;
const loadingScreen = document.getElementById('loading')!;
const loadingBar = loadingScreen.querySelector<HTMLElement>('div div')!;
const scene: VillageScene = new VillageScene(villageConfig, initial, readMove, {
  loading: (progress) => {
    loadingBar.style.width = `${Math.round(progress * 100)}%`;
  },
  loaded: () => {
    loadingScreen.hidden = true;
  },
  waiting: (waiting) => {
    loadingScreen.hidden = !waiting;
  },
  showChat,
  showSpa,
  showRadio: (place, quiet, distance) => radio?.show(place, quiet, distance) ?? false,
  openRadio: () => radio?.open(),
  lookUpRadio: () => radio?.lookUpStations(),
  nextQuestion,
  fetchFilms: films,
  fetchPassage: passages,
  showReading,
  fetchNews: () => sources.then((source) => source.news(language)),
  showNewspaper,
  showBookChoice,
  showOrderChoice,
  showBookSearch,
  fetchCinemas: () => sources.then((source) => source.cinemas()),
  showCinemas,
  fetchDetails: (id) => sources.then((source) => source.filmDetails(id, language)),
  // Asked for only when there is somewhere to put the posters. A change of city restarts the village, which asks again.
  nowShowing: villageConfig.buildings.some(({ posterFrames, interior }) => posterFrames ?? interior?.posterFrames) ? films() : Promise.resolve(null),
  showFilms,
  showProjection,
  weather,
  city: () => cityShown,
});

// The testing aids stay folded away until asked for.
const testing = document.getElementById('testing')!;
const testingOpen = document.getElementById('testing-open')!;
onPress(testingOpen, () => {
  testing.hidden = !testing.hidden;
  testingOpen.setAttribute('aria-expanded', String(!testing.hidden));
});

// Two buttons to try each weather and temperature, starting from the real ones.
const WEATHER_ICONS: Record<Weather, string> = { sun: '☀️', rain: '🌧️', snow: '❄️' };
const WEATHER_ORDER: Weather[] = ['sun', 'rain', 'snow'];
/** What a press of the two buttons changes the temperature by, from this one when the real one is not known. */
const TEMPERATURE_STEP = 2;
const TEMPERATURE_START = 10;
const weatherTry = document.getElementById('weather-try')!;
const [colder, warmer] = document.querySelectorAll<HTMLButtonElement>('#testing [data-step]');
const temperatureShown = document.querySelector('#testing output')!;
let tried: Conditions = CALM_CONDITIONS;
const showLabels = (): void => {
  weatherTry.textContent = WEATHER_ICONS[tried.weather];
  temperatureShown.textContent = tried.celsius === null ? '?°' : `${Math.round(tried.celsius)}°`;
};
const showTried = (): void => {
  showLabels();
  scene.showConditions(tried);
};
showLabels();
// The scene shows the real conditions by itself; the buttons only follow.
void weather.then((real) => {
  tried = real;
  showLabels();
});
weatherTry.addEventListener('click', () => {
  const next = WEATHER_ORDER[(WEATHER_ORDER.indexOf(tried.weather) + 1) % WEATHER_ORDER.length]!;
  // The screen shows what the sky looks like, so a tried weather brings its own sky.
  tried = { ...tried, weather: next, sky: next === 'sun' ? 'clear' : next };
  showTried();
});
const changeTemperature = (by: number) => (): void => {
  tried = { ...tried, celsius: (tried.celsius ?? TEMPERATURE_START) + by };
  showTried();
};
colder!.addEventListener('click', changeTemperature(-TEMPERATURE_STEP));
warmer!.addEventListener('click', changeTemperature(TEMPERATURE_STEP));

// A third button forces night, then day, and then follows the sun of the city again.
const NIGHT_TRIES: (boolean | null)[] = [null, true, false];
const NIGHT_ICONS = ['🕐', '🌙', '🌞'];
const nightTry = document.getElementById('night-try')!;
let nightTried = 0;
nightTry.textContent = NIGHT_ICONS[nightTried]!;
nightTry.addEventListener('click', () => {
  nightTried = (nightTried + 1) % NIGHT_TRIES.length;
  nightTry.textContent = NIGHT_ICONS[nightTried]!;
  scene.forceNight(NIGHT_TRIES[nightTried]!);
});

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  // Whole pixels, so that the art does not shimmer as the camera moves.
  render: { pixelArt: true, roundPixels: true },
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  // Phaser's smoothing caps frames at 16ms at times, which walks in slow motion on a slow device.
  fps: { smoothStep: false },
  // Only the canvas itself takes taps, not the controls and labels laid over it.
  input: { windowEvents: false },
  scene,
});
