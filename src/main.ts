import Phaser from 'phaser';
import { defaultSettings, villageConfigFrom } from './config';
import { languageStore } from './core/language';
import { settingsStore } from './core/settings';
import { createVillage } from './core/village';
import { createBuildingLabel } from './render/building-label';
import { createChatPanel } from './render/chat-panel';
import { createLanguageToggle } from './render/language-toggle';
import { createMoveInput } from './render/move-input';
import { VillageScene } from './render/village-scene';

const readMove = createMoveInput(document.getElementById('joystick')!);
const showLabel = createBuildingLabel(document.getElementById('building-label')!);
const showChat = createChatPanel(document.getElementById('chat')!, (event) => scene.send(event));
const languages = languageStore(() => window.localStorage);
// Saved settings over the defaults; broken or missing data leaves the defaults.
const villageConfig = villageConfigFrom(settingsStore(() => window.localStorage, defaultSettings).load());
const showLanguage = createLanguageToggle(document.getElementById('language')!, (language) => {
  languages.save(language);
  scene.send({ type: 'setLanguage', language });
});
const scene: VillageScene = new VillageScene(villageConfig, createVillage(villageConfig, languages.load()), readMove, {
  showLabel,
  showChat,
  showLanguage,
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
