// A lean build of Phaser: the same as phaser/src/phaser.js without the parts the game never uses (physics,
// actions, curves, create), which Phaser's own docs describe as a custom build. See #88.
require('phaser/src/polyfills/requestVideoFrame');

const CONST = require('phaser/src/const');
const Extend = require('phaser/src/utils/object/Extend');

const Phaser = Extend(false, {
  Animations: require('phaser/src/animations'),
  BlendModes: require('phaser/src/renderer/BlendModes'),
  Cache: require('phaser/src/cache'),
  Cameras: { Scene2D: require('phaser/src/cameras/2d') },
  Core: require('phaser/src/core'),
  Class: require('phaser/src/utils/Class'),
  Data: require('phaser/src/data'),
  Display: require('phaser/src/display'),
  DOM: require('phaser/src/dom'),
  Events: require('phaser/src/events'),
  FX: require('phaser/src/fx'),
  Game: require('phaser/src/core/Game'),
  GameObjects: require('./phaser-lean-gameobjects.cjs'),
  Geom: require('phaser/src/geom'),
  Input: require('phaser/src/input'),
  Loader: require('phaser/src/loader'),
  Math: require('phaser/src/math'),
  Plugins: require('phaser/src/plugins'),
  Renderer: require('phaser/src/renderer'),
  Scale: require('phaser/src/scale'),
  ScaleModes: require('phaser/src/renderer/ScaleModes'),
  Scene: require('phaser/src/scene/Scene'),
  Scenes: require('phaser/src/scene'),
  Structs: require('phaser/src/structs'),
  Textures: require('phaser/src/textures'),
  Tilemaps: require('phaser/src/tilemaps'),
  Time: require('phaser/src/time'),
  Tweens: require('phaser/src/tweens'),
  Utils: require('phaser/src/utils'),
}, CONST);

module.exports = Phaser;
globalThis.Phaser = Phaser;
