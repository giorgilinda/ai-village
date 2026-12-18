import { defineConfig, loadEnv, type Plugin } from 'vite';
import { GET } from './api/films.ts';

/** In development the server functions, which Vercel runs when deployed, are answered by the dev server. */
const localFunctions = (): Plugin => ({
  name: 'local-functions',
  configureServer(server) {
    server.middlewares.use('/api/films', (request, response) => {
      void GET(new Request(new URL(request.url ?? '/', 'http://localhost'))).then(async (answer) => {
        response.writeHead(answer.status, Object.fromEntries(answer.headers));
        response.end(await answer.text());
      });
    });
  },
});

export default defineConfig(({ mode }) => {
  // The key, from .env.local; only the server side sees it, as its name does not start with VITE_.
  const env = loadEnv(mode, process.cwd(), 'TMDB_');
  process.env.TMDB_READ_TOKEN ??= env.TMDB_READ_TOKEN;
  return { plugins: [localFunctions()] };
});
