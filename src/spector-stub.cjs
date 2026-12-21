// Phaser's debug build of its WebGL renderer wants the Spector.js inspector, which the game does not ship. This stands in
// for it, so that the debug tool is not part of the bundle; the renderer only asks it to exist.
class Spector {
  constructor() {
    this.onCapture = { add() {} };
  }
}

module.exports = { Spector };
