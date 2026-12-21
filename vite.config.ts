import { defineConfig, loadEnv, type Plugin } from 'vite';
import { GET as books } from './api/books.ts';
import { GET as films } from './api/films.ts';

const FUNCTIONS = { '/api/films': films, '/api/books': books };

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

export default defineConfig(({ mode }) => {
  // The key, from .env.local; only the server side sees it, as its name does not start with VITE_.
  const env = loadEnv(mode, process.cwd(), 'TMDB_');
  process.env.TMDB_READ_TOKEN ??= env.TMDB_READ_TOKEN;
  return {
    plugins: [localFunctions()],
    build: {
      rolldownOptions: {
        // Phaser is most of the code and changes least, so a new deploy of the game leaves its cached copy good.
        output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } },
      },
    },
  };
});
