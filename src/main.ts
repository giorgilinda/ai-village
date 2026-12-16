import Phaser from 'phaser';
import { villageConfig } from './config';
import { createMoveInput } from './render/move-input';
import { VillageScene } from './render/village-scene';

const readMove = createMoveInput(document.getElementById('joystick')!);

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  // Phaser's smoothing caps frames at 16ms at times, which walks in slow motion on a slow device.
  fps: { smoothStep: false },
  scene: new VillageScene(villageConfig, readMove),
});
