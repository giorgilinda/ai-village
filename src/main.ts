import Phaser from 'phaser';
import { villageConfig } from './config';
import { VillageScene } from './render/village-scene';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: new VillageScene(villageConfig),
});
