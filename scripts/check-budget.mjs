// Fails the build when the code a phone must download before the game starts grows past its budget.
// Run after `vite build`; the sizes are gzipped, as the browser receives them.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const KB = 1024;
// About 15% above what #86-#89 reached (Phaser 232 KB, the game 65 KB), so growth shows without noise failing it.
const BUDGET = { phaser: 270 * KB, game: 80 * KB };

const dir = new URL('../dist/assets/', import.meta.url);
const sizes = { phaser: 0, game: 0 };
for (const file of readdirSync(dir).filter((name) => name.endsWith('.js'))) {
  const gzipped = gzipSync(readFileSync(new URL(file, dir))).length;
  sizes[file.startsWith('phaser-') ? 'phaser' : 'game'] += gzipped;
}

let failed = false;
for (const [part, limit] of Object.entries(BUDGET)) {
  const over = sizes[part] > limit;
  failed ||= over;
  console.log(`${over ? 'OVER ' : 'ok   '} ${part}: ${(sizes[part] / KB).toFixed(1)} KB gzip of ${limit / KB} KB`);
}
if (failed) {
  console.error('Start-up budget exceeded: see docs/performance.md before raising it.');
  process.exit(1);
}
