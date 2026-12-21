# Performance

The game is a Phaser canvas, so a phone's wait is the download of the code and the outdoor art, then the first
draw. Rooms load after the first frame (#87).

## Budget

`npm run build` ends with `scripts/check-budget.mjs`, which fails when the gzipped JavaScript passes:

| Part | Budget | At #86–#89 |
| --- | --- | --- |
| Phaser chunk (`phaser-*.js`) | 270 KB | 225 KB |
| The game (everything else) | 80 KB | 65 KB |

Going over means something heavy was imported. Look at why before raising the number in the script.
PNGs are recompressed in the build (`shrink-pngs` in `vite.config.ts`), and the Phaser build is trimmed
(`src/phaser-lean.cjs`): a new Phaser feature may need its file added there.

## Measuring a phone on slow 4G

```sh
npm i --no-save puppeteer-core
npm run build && npm run preview     # serves http://localhost:4173
node scripts/measure-startup.mjs     # CHROME=<path to chrome> URL=<address> to change the defaults
```

The script throttles like Lighthouse's mobile preset (150 ms latency, 1.6 Mbps down, 4x CPU slowdown) and
prints the first paint, the time until the village is drawn (the loading screen hides), and the bytes and
requests fetched by then. Run it a few times: a run varies by about 1 s with machine load.

For a second opinion: `npx lighthouse http://localhost:4173 --preset=perf --form-factor=mobile`.

## Numbers

| Step | Village drawn | Fetched before it | JS (gzip) |
| --- | --- | --- | --- |
| Start (#86) | ~14.6 s | ~1.6 MB | 382 KB in one file |
| Room art after first frame (#87) | ~12.0 s | 1.22 MB | 383 KB |
| Lean Phaser (#88) | 11.5–12.5 s | 1.14 MB | 290 KB |
| Lossless PNGs (#89) | ~8.8 s | 408 KB | 290 KB |

The loading screen paints at about 0.5 s. About 140 outdoor PNGs are still separate requests; whether that
matters on Vercel's HTTP/2 is #91.
