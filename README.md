# AI Village

A small top-down village, built as a static site. See `docs/adr/` for the decisions.

- `npm install` once
- `npm run dev` to work locally
- `npm test` to run the tests
- `npm run build` to typecheck and build into `dist/`

Characters, names and translations live in `src/config.ts`. The rules live in `src/core/`, which
depends on neither Phaser nor the DOM; `src/render/` draws its state and forwards input to it.

The cinema's films and trailers come from TMDB through a server function, `api/films.ts`, which holds the key.
Set `TMDB_READ_TOKEN` (TMDB's "API Read Access Token") in Vercel, and in `.env.local` for local
work; `npm run dev` answers the function itself. Never give it a `VITE_` name, which would put it
in the site.

The library's passages come from Wikisource, or Project Gutenberg's mirror when that fails, through a server function,
`api/books.ts`, which needs no key. Its books are listed in that file. Its summaries come from the plot section of
Wikipedia (Open Library and Google Books as backups) through `api/summaries.ts`, also with no key.

The list of the city's cinemas comes from OpenStreetMap, which the page asks with no key.

Until a city is set in the settings, the village uses the player's, if the browser allows its location. The page rounds
the position and asks BigDataCloud's free client-side reverse geocoding for the city's name, with no key. Its
[fair use policy](https://www.bigdatacloud.com/docs/article/fair-use-policy-for-free-client-side-reverse-geocoding-api)
allows only the current position of the device that calls, so never call it from a server or a script.
