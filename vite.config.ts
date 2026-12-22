import { fileURLToPath } from 'node:url';
import { losslessCompressPng } from '@napi-rs/image';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { GET as books } from './api/books.ts';
import { GET as films } from './api/films.ts';
import { GET as news } from './api/news.ts';
import { GET as search } from './api/search.ts';
import { GET as summaries } from './api/summaries.ts';

const FUNCTIONS = { '/api/films': films, '/api/books': books, '/api/summaries': summaries, '/api/search': search, '/api/news': news };

/** In development the server functions, which Vercel runs when deployed, are answered by the dev server. */
const localFunctions = (): Plugin => ({
  name: 'local-functions',
  configureServer(server) {
    for (const [path, GET] of Object.entries(FUNCTIONS)) {
      server.middlewares.use(path, (request, response) => {
        void GET(new Request(new URL(request.url ?? '/', 'http://localhost'))).then(async (answer) => {
          response.writeHead(answer.status, Object.fromEntries(answer.headers));
          response.end(await answer.text());
        });
      });
    }
  },
});

/**
 * The art is saved by the drawing tools with a lot of slack, so the built copies are recompressed without
 * changing a pixel; the files in src/assets stay as drawn. Over slow mobile data the bytes are the wait.
 */
const shrinkPngs = (): Plugin => ({
  name: 'shrink-pngs',
  apply: 'build',
  async generateBundle(_options, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type !== 'asset' || !file.fileName.endsWith('.png')) continue;
      const source = Buffer.from(file.source);
      const smaller = await losslessCompressPng(source);
      if (smaller.length < source.length) file.source = smaller;
    }
  },
});

export default defineConfig(({ mode, command }) => {
  // The key, from .env.local; only the server side sees it, as its name does not start with VITE_.
  const env = loadEnv(mode, process.cwd(), 'TMDB_');
  process.env.TMDB_READ_TOKEN ??= env.TMDB_READ_TOKEN;
  process.env.GOOGLE_BOOKS_KEY ??= loadEnv(mode, process.cwd(), 'GOOGLE_').GOOGLE_BOOKS_KEY;
  return {
    plugins: [localFunctions(), shrinkPngs()],
    // The trimmed Phaser is for the built game; the dev server, which turns Phaser's modules into one itself, uses it whole.
    resolve: command === 'build' ? { alias: [
      { find: 'phaser3spectorjs', replacement: fileURLToPath(new URL('./src/spector-stub.cjs', import.meta.url)) },
      { find: /^phaser$/, replacement: fileURLToPath(new URL('./src/phaser-lean.cjs', import.meta.url)) }] } : {},
    build: {
      rolldownOptions: {
        // Phaser is most of the code and changes least, so a new deploy of the game leaves its cached copy good.
        output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } },
      },
    },
  };
});
