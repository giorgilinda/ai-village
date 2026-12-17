import Phaser from 'phaser';
import { defaultSettings, villageConfigFrom } from './config';
import { languageStore } from './core/language';
import { settingsStore } from './core/settings';
import { createVillage } from './core/village';
import { fetchWeather, type Conditions, type Weather } from './core/weather';
import { createChatPanel } from './render/chat-panel';
import { createLanguageToggle } from './render/language-toggle';
import { createMoveInput } from './render/move-input';
import { createSettingsPanel } from './render/settings-panel';
import { VillageScene } from './render/village-scene';

const joystick = document.getElementById('joystick')!;
const readMove = createMoveInput(joystick);
const showChat = createChatPanel(document.getElementById('chat')!, (event) => scene.send(event));
const languages = languageStore(() => window.localStorage);
// Saved settings over the defaults; broken or missing data leaves the defaults.
const settings = settingsStore(() => window.localStorage, defaultSettings);
const saved = settings.load();
const villageConfig = villageConfigFrom(saved);
joystick.dataset.side = saved.joystick;

const showToggle = createLanguageToggle(document.getElementById('language')!, (language) => {
  languages.save(language);
  scene.send({ type: 'setLanguage', language });
});
const initial = createVillage(villageConfig, languages.load());
let language = initial.language;
// Changes show after a restart, which is the explicit apply.
const setSettingsLanguage = createSettingsPanel({
  panel: document.getElementById('settings')!,
  opener: document.getElementById('settings-open')!,
  saved,
  text: (key) => villageConfig.strings[language][key] ?? key,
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
const showLanguage: typeof showToggle = (next, label) => {
  language = next;
  showToggle(next, label);
  setSettingsLanguage(next);
};
const weather = fetchWeather((url) => fetch(url).then((response) => response.json()), saved.weather);
const scene: VillageScene = new VillageScene(villageConfig, initial, readMove, {
  showChat,
  showLanguage,
  weather,
});

// Two buttons to try each weather and temperature, starting from the real ones.
const WEATHER_ICONS: Record<Weather, string> = { sun: '☀️', rain: '🌧️', snow: '❄️' };
const WEATHER_ORDER: Weather[] = ['sun', 'rain', 'snow'];
/** What a press of the two buttons changes the temperature by, from this one when the real one is not known. */
const TEMPERATURE_STEP = 2;
const TEMPERATURE_START = 10;
const weatherTry = document.getElementById('weather-try')!;
const [colder, warmer] = document.querySelectorAll<HTMLButtonElement>('#temperature-try button');
const temperatureShown = document.querySelector('#temperature-try output')!;
let tried: Conditions = { weather: 'sun', celsius: null };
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
  tried = { ...tried, weather: WEATHER_ORDER[(WEATHER_ORDER.indexOf(tried.weather) + 1) % WEATHER_ORDER.length]! };
  showTried();
});
const changeTemperature = (by: number) => (): void => {
  tried = { ...tried, celsius: (tried.celsius ?? TEMPERATURE_START) + by };
  showTried();
};
colder!.addEventListener('click', changeTemperature(-TEMPERATURE_STEP));
warmer!.addEventListener('click', changeTemperature(TEMPERATURE_STEP));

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
