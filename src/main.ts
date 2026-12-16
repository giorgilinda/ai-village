import Phaser from 'phaser';
import { villageConfig } from './config';
import { createBuildingLabel } from './render/building-label';
import { createChatPanel } from './render/chat-panel';
import { createMoveInput } from './render/move-input';
import { VillageScene } from './render/village-scene';

const readMove = createMoveInput(document.getElementById('joystick')!);
const showLabel = createBuildingLabel(document.getElementById('building-label')!);
const showChat = createChatPanel(document.getElementById('chat')!, (event) => scene.send(event));
const scene: VillageScene = new VillageScene(villageConfig, readMove, showLabel, showChat);

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  // Phaser's smoothing caps frames at 16ms at times, which walks in slow motion on a slow device.
  fps: { smoothStep: false },
  // Only the canvas itself takes taps, not the controls and labels laid over it.
  input: { windowEvents: false },
  scene,
});
