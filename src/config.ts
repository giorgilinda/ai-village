import { mockReplies, type ChatConfig } from './core/chat';
import { CINEMA_QUESTIONS, cinemaReplies } from './core/cinema-talk';
import { applySettings, type VillageBase, type VillageSettings } from './core/settings';
import type { Instruments, ScreenLayout } from './core/instruments';
import type { InteriorConfig, Seat, TableKit } from './core/interior';
import { CAFE_QUESTIONS, cafeReplies } from './core/cafe-talk';
import { LIBRARY_QUESTIONS, LIBRARY_READINGS, libraryReplies } from './core/library-talk';
import type { VillageConfig, Facing } from './core/village';
import type { SpaConfig } from './core/spa';
import { SPA_QUESTIONS, spaReplies } from './core/spa-talk';
import { RADIO_QUESTIONS, radioReplies, SILENT_RADIO, type RadioNews } from './core/radio-talk';
import { WEATHER_QUESTIONS, weatherReplies } from './core/weather-talk';
import type { Conditions } from './core/weather';

const strings: VillageConfig['strings'] = {
  it: {
    'character.player': 'Tu',
    'building.townHall': 'Municipio',
    'building.weather': 'Casa del meteo',
    'building.spa': 'Casa del relax',
    'building.radio': 'Casa della radio',
    'building.cinema': 'Cinema',
    'building.library': 'Biblioteca',
    'building.cafe': 'Caffè',
    'prompt.cafe-hello': 'Ciao!',
    'prompt.cafe-headlines': 'Che notizie ci sono?',
    'prompt.cafe-newspaper': 'Mi dai il giornale?',
    'prompt.cafe-order': 'Vorrei ordinare',
    'order.title': 'Cosa prendi?',
    'order.hot': 'Caldo',
    'order.cold': 'Freddo',
    'drink.espresso': 'espresso',
    'drink.cappuccino': 'cappuccino',
    'drink.matcha': 'matcha latte',
    'drink.hot-chocolate': 'cioccolata calda',
    'drink.iced-tea': 'tè freddo',
    'drink.iced-coffee': 'caffè freddo',
    'drink.iced-matcha': 'matcha latte freddo',
    'drink.lemonade': 'limonata',
    'drink.icecream': 'gelato',
    'prompt.library-hello': 'Ciao!',
    'prompt.library-search': 'Cerca un libro',
    'search.title': 'Cerca un libro',
    'search.browse': 'Sugli scaffali',
    'search.byAuthor': 'Per autore',
    'search.bySubject': 'Per argomento',
    'search.placeholderAuthor': 'Un autore, ad esempio Calvino',
    'search.placeholderSubject': 'Un argomento, ad esempio mare',
    'search.go': 'Cerca',
    'search.looking': 'Cerco…',
    'search.none': 'Nessun libro trovato.',
    'search.noMatch': 'Nessun libro con questi filtri.',
    'search.filters': 'Filtri',
    'search.author': 'Autore',
    'search.subject': 'Argomento',
    'search.era': 'Periodo',
    'search.era.before1900': 'Prima del 1900',
    'search.era.1900s': '1900–1999',
    'search.era.2000s': 'Dal 2000',
    'search.availability': 'Disponibilità',
    'search.read': 'Si legge qui',
    'search.preview': 'Anteprima',
    'search.neither': 'Né lettura né anteprima',
    'search.readHere': 'Leggi qui per',
    'search.minutes': 'min',
    'search.previewHere': 'Anteprima su Google Libri',
    'search.description': 'Nessuna descrizione.',
    'search.back': '‹ Risultati',
    'search.moreInfo': 'Scheda del libro',
    'search.by': 'di',
    'search.credit': 'Dati da Open Library e Google Libri',
    'prompt.library-read-5': 'Leggo per 5 minuti',
    'prompt.library-read-10': 'Leggo per 10 minuti',
    'prompt.library-read-30': 'Leggo per 30 minuti',
    'prompt.library-summary-5': 'Riassunti per 5 minuti',
    'prompt.library-summary-10': 'Riassunti per 10 minuti',
    'prompt.library-summary-30': 'Riassunti per 30 minuti',
    'reading.summaries': 'Riassunti',
    'reading.source': 'Vai alla fonte',
    'reading.previous': '‹ Precedente',
    'reading.next': 'Altro libro ›',
    'reading.loading': 'Cerco un altro testo…',
    'reading.failed': 'Per ora non riesco ad avere un altro testo.',
    'newspaper.title': 'La Gazzetta di {city}',
    'newspaper.loading': 'Il giornale sta arrivando…',
    'newspaper.credit': 'Titoli da Google News',
    'bookChoice.title': 'Per quanto vuoi leggere?',
    'bookChoice.passages': 'Un passo di un libro',
    'bookChoice.summaries': 'Riassunti di libri',
    'prompt.cinema-hello': 'Ciao!',
    'prompt.cinema-showing': 'Cosa danno?',
    'prompt.cinema-trailer': 'Consigliami un trailer',
    'prompt.cinema-nearby': 'Quali cinema ci sono?',
    'cinemas.title': 'I cinema in città',
    'cinemas.website': 'Sito web',
    'cinemas.search': 'Cerca sul web',
    'films.title': 'Al cinema',
    'films.showtimes': 'Cerca gli orari',
    'films.filters': 'Filtri',
    'films.children': 'Bambini',
    'films.suitable': 'Adatto ai bambini',
    'films.language': 'Lingua originale',
    'films.noMatch': 'Nessun film corrisponde alle tue scelte.',
    'films.back': 'Indietro',
    'films.released': 'Uscita',
    'films.score': 'Voto del pubblico',
    'films.genre': 'Genere',
    'films.minutes': 'Durata',
    'films.rating': 'Classificazione',
    'films.unrated': 'non indicata',
    'films.looking': 'Cerco la scheda…',
    'films.unavailable': 'Per ora non riesco ad avere la scheda. Riprova più tardi.',
    'films.noTrailer': 'Di questo film non c’è ancora un trailer.',
    'films.project': 'Proietta il trailer',
    'films.comeIn': 'Vieni in sala e te lo proietto sullo schermo.',
    'films.stop': 'Ferma la proiezione',
    'radio.title': 'Radio',
    'radio.play': 'Ascolta',
    'radio.pause': 'Pausa',
    'radio.station': 'Stazione',
    'radio.volume': 'Volume',
    'radio.close': 'Chiudi',
    'radio.searching': 'Cerco le stazioni…',
    'radio.loading': 'Mi collego…',
    'radio.failed': 'Questa stazione ora non si sente. Provane un’altra.',
    'radio.failedPlaylist': 'La playlist ora non si sente. Riprova più tardi.',
    'radio.source': 'Sorgente',
    'radio.source.stream': 'Stazioni',
    'radio.shuffle': 'Casuale',
    'radio.previous': 'Brano precedente',
    'radio.next': 'Brano successivo',
    'radio.source.youtube': 'YouTube',
    'prompt.radio-hello': 'Ciao!',
    'prompt.radio-quiz': 'Quiz musicale!',
    'quiz.choice': '{name}',
    'prompt.radio-playing': "Cosa c'è in onda?",
    'prompt.radio-suggest': 'Che stazione mi consigli?',
    'prompt.spa-hello': 'Ciao Eirene!',
    'prompt.spa-tense': 'Mi sento teso',
    'prompt.spa-sleep': 'Non riesco a dormire',
    'prompt.spa-focus': 'Devo concentrarmi',
    'prompt.spa-work': 'Devo lavorare',
    'spa.pattern.relax': 'Relax',
    'spa.pattern.sleep': 'Sonno',
    'spa.pattern.focus': 'Concentrazione',
    'spa.pomodoro': 'Pomodoro',
    'spa.in': 'Inspira',
    'spa.hold': 'Trattieni',
    'spa.out': 'Espira',
    'spa.phase.work': 'Lavoro',
    'spa.phase.break': 'Pausa',
    'spa.phase.longBreak': 'Pausa lunga',
    'spa.round': 'Giro',
    'spa.stop': 'Ferma',
    'chat.close': 'Chiudi',
    'settings.open': 'Impostazioni',
    'settings.title': 'Impostazioni',
    'settings.apply': 'Applica',
    'settings.reset': 'Ripristina',
    'settings.close': 'Chiudi',
    'settings.player': 'Il tuo nome (vuoto: "Tu")',
    'settings.follower': 'Nome del sindaco (capo di gabinetto)',
    'settings.city': 'Città',
    'settings.search.searching': 'Cerco…',
    'settings.search.none': 'Nessun luogo ha questo nome.',
    'settings.search.failed': 'La ricerca non è disponibile: la città resta {city}.',
    'settings.service': 'Servizio meteo',
    'settings.language': 'Lingua',
    'settings.joystick': 'Joystick',
    'settings.youtube': 'Playlist YouTube per la radio (link)',
    'settings.showNames': 'Mostra i nomi al tocco',
    'settings.left': 'Sinistra',
    'settings.right': 'Destra',
    'settings.display': 'Visualizzazione',
    'settings.you': 'Tu',
    'settings.weather': 'Meteo',
    'settings.houses': 'Case',
    'settings.show': 'Mostra la casa',
    'settings.director': 'Direttore',
    'settings.error.empty': 'Non può essere vuoto.',
    'settings.error.tooLong': 'È troppo lungo.',
    'settings.error.unknown': 'Scelta non valida.',
    'settings.error.notPicked': 'Scegli un luogo tra quelli trovati.',
    'settings.error.notPlaylist': 'Non è il link di una playlist di YouTube.',
    'service.met-norway': 'MET Norway',
    'service.open-meteo': 'Open-Meteo',
    'prompt.call': 'Chiama {name}',
    'prompt.callAll': 'Chiama tutti',
    'reply.call': 'Subito, chiamo {name}.',
    'reply.callAll': 'Subito, li chiamo tutti.',
    'prompt.guard-who': 'Chi sei?',
    'prompt.guard-doing': 'Cosa fai qui?',
    'prompt.guard-quiet': 'Tutto tranquillo?',
    'prompt.guard-exit': 'Posso uscire?',
    'reply.guard-who': 'Bruno. Guardia.',
    'reply.guard-doing': 'Guardo il cancello.',
    'reply.guard-quiet': 'Finora.',
    'reply.guard-exit': 'Non oggi.',
    'prompt.emails': 'Ci sono email importanti?',
    'prompt.unsubscribe': 'Da cosa posso disiscrivermi?',
    'prompt.calendar': 'Cosa ho in calendario oggi?',
    'prompt.weather-now': "Com'è il tempo adesso?",
    'prompt.weather-today': 'Che tempo farà oggi?',
    'prompt.weather-tomorrow': 'E domani?',
    'prompt.weather-umbrella': "Mi serve l'ombrello?",
    'reply.emails':
      'Due email sembrano importanti: la bolletta della luce in scadenza venerdì e Mario Rossi che chiede di spostare la riunione.',
    'reply.unsubscribe':
      'Tre newsletter che non apri da un mese: Offerte Lampo, Viaggi Sognati e Ricette del Giorno.',
    'reply.calendar': 'Oggi: 10:00 riunione di squadra, 13:00 pranzo con Giulia, 17:30 dentista.',
  },
  en: {
    'character.player': 'You',
    'building.townHall': 'Town hall',
    'building.weather': 'Weather house',
    'building.spa': 'Spa house',
    'building.radio': 'Radio house',
    'building.cinema': 'Cinema',
    'building.library': 'Library',
    'building.cafe': 'Café',
    'prompt.cafe-hello': 'Hello!',
    'prompt.cafe-headlines': 'What’s in the news?',
    'prompt.cafe-newspaper': 'May I have the newspaper?',
    'prompt.cafe-order': 'I would like to order',
    'order.title': 'What will you have?',
    'order.hot': 'Warm',
    'order.cold': 'Cold',
    'drink.espresso': 'espresso',
    'drink.cappuccino': 'cappuccino',
    'drink.matcha': 'matcha latte',
    'drink.hot-chocolate': 'hot chocolate',
    'drink.iced-tea': 'iced tea',
    'drink.iced-coffee': 'iced coffee',
    'drink.iced-matcha': 'iced matcha latte',
    'drink.lemonade': 'lemonade',
    'drink.icecream': 'ice cream',
    'prompt.library-hello': 'Hello!',
    'prompt.library-search': 'Find a book',
    'search.title': 'Find a book',
    'search.browse': 'On the shelves',
    'search.byAuthor': 'By author',
    'search.bySubject': 'By subject',
    'search.placeholderAuthor': 'An author, for example Calvino',
    'search.placeholderSubject': 'A subject, for example sea',
    'search.go': 'Search',
    'search.looking': 'Looking…',
    'search.none': 'No books found.',
    'search.noMatch': 'No books match these filters.',
    'search.filters': 'Filters',
    'search.author': 'Author',
    'search.subject': 'Subject',
    'search.era': 'Period',
    'search.era.before1900': 'Before 1900',
    'search.era.1900s': '1900–1999',
    'search.era.2000s': 'From 2000',
    'search.availability': 'Availability',
    'search.read': 'Can be read here',
    'search.preview': 'Preview',
    'search.neither': 'No reading or preview',
    'search.readHere': 'Read here for',
    'search.minutes': 'min',
    'search.previewHere': 'Preview on Google Books',
    'search.description': 'No description.',
    'search.back': '‹ Results',
    'search.moreInfo': 'Page of the book',
    'search.by': 'by',
    'search.credit': 'Data from Open Library and Google Books',
    'prompt.library-read-5': 'Read for 5 minutes',
    'prompt.library-read-10': 'Read for 10 minutes',
    'prompt.library-read-30': 'Read for 30 minutes',
    'prompt.library-summary-5': 'Summaries for 5 minutes',
    'prompt.library-summary-10': 'Summaries for 10 minutes',
    'prompt.library-summary-30': 'Summaries for 30 minutes',
    'reading.summaries': 'Summaries',
    'reading.source': 'Go to the source',
    'reading.previous': '‹ Previous',
    'reading.next': 'Next book ›',
    'reading.loading': 'Finding another text…',
    'reading.failed': 'I cannot get another text just now.',
    'newspaper.title': 'The {city} Gazette',
    'newspaper.loading': 'The newspaper is on its way…',
    'newspaper.credit': 'Headlines from Google News',
    'bookChoice.title': 'How long do you want to read?',
    'bookChoice.passages': 'A passage of a book',
    'bookChoice.summaries': 'Summaries of books',
    'prompt.cinema-hello': 'Hello!',
    'prompt.cinema-showing': 'What is showing?',
    'prompt.cinema-trailer': 'Recommend a trailer',
    'prompt.cinema-nearby': 'Which cinemas are there?',
    'cinemas.title': 'Cinemas in town',
    'cinemas.website': 'Website',
    'cinemas.search': 'Search the web',
    'films.title': 'Now showing',
    'films.showtimes': 'Find showtimes',
    'films.filters': 'Filters',
    'films.children': 'Children',
    'films.suitable': 'Suitable for children',
    'films.language': 'Original language',
    'films.noMatch': 'No film matches your choices.',
    'films.back': 'Back',
    'films.released': 'Released',
    'films.score': 'Audience score',
    'films.genre': 'Genre',
    'films.minutes': 'Running time',
    'films.rating': 'Age rating',
    'films.unrated': 'not given',
    'films.looking': 'Looking it up…',
    'films.unavailable': 'I cannot get the details just now. Try again later.',
    'films.noTrailer': 'There is no trailer for this film yet.',
    'films.project': 'Project the trailer',
    'films.comeIn': 'Come into the theatre and I will put it on the screen.',
    'films.stop': 'Stop the projection',
    'radio.title': 'Radio',
    'radio.play': 'Play',
    'radio.pause': 'Pause',
    'radio.station': 'Station',
    'radio.volume': 'Volume',
    'radio.close': 'Close',
    'radio.searching': 'Looking for stations…',
    'radio.loading': 'Connecting…',
    'radio.failed': 'This station will not play now. Try another one.',
    'radio.failedPlaylist': 'The playlist will not play now. Try again later.',
    'radio.source': 'Source',
    'radio.source.stream': 'Stations',
    'radio.shuffle': 'Shuffle',
    'radio.previous': 'Previous song',
    'radio.next': 'Next song',
    'radio.source.youtube': 'YouTube',
    'prompt.radio-hello': 'Hello!',
    'prompt.radio-quiz': 'Music quiz!',
    'quiz.choice': '{name}',
    'prompt.radio-playing': "What's playing?",
    'prompt.radio-suggest': 'Which station do you suggest?',
    'prompt.spa-hello': 'Hello Eirene!',
    'prompt.spa-tense': 'I feel tense',
    'prompt.spa-sleep': "I can't sleep",
    'prompt.spa-focus': 'I need to focus',
    'prompt.spa-work': 'I have to work',
    'spa.pattern.relax': 'Relax',
    'spa.pattern.sleep': 'Sleep',
    'spa.pattern.focus': 'Concentration',
    'spa.pomodoro': 'Pomodoro',
    'spa.in': 'In',
    'spa.hold': 'Hold',
    'spa.out': 'Out',
    'spa.phase.work': 'Work',
    'spa.phase.break': 'Break',
    'spa.phase.longBreak': 'Long break',
    'spa.round': 'Round',
    'spa.stop': 'Stop',
    'chat.close': 'Close',
    'settings.open': 'Settings',
    'settings.title': 'Settings',
    'settings.apply': 'Apply',
    'settings.reset': 'Reset',
    'settings.close': 'Close',
    'settings.player': 'Your name (empty: "You")',
    'settings.follower': 'Name of the mayor (chief of staff)',
    'settings.city': 'City',
    'settings.search.searching': 'Searching…',
    'settings.search.none': 'No place has this name.',
    'settings.search.failed': 'The search is not available: the city stays {city}.',
    'settings.service': 'Weather service',
    'settings.language': 'Language',
    'settings.joystick': 'Joystick',
    'settings.youtube': 'YouTube playlist for the radio (link)',
    'settings.showNames': 'Show names when tapped',
    'settings.left': 'Left',
    'settings.right': 'Right',
    'settings.display': 'Display',
    'settings.you': 'You',
    'settings.weather': 'Weather',
    'settings.houses': 'Houses',
    'settings.show': 'Show the house',
    'settings.director': 'Director',
    'settings.error.empty': 'This cannot be empty.',
    'settings.error.tooLong': 'This is too long.',
    'settings.error.unknown': 'This choice is not valid.',
    'settings.error.notPicked': 'Pick one of the places found.',
    'settings.error.notPlaylist': 'This is not the link to a YouTube playlist.',
    'service.met-norway': 'MET Norway',
    'service.open-meteo': 'Open-Meteo',
    'prompt.call': 'Call {name}',
    'prompt.callAll': 'Call everyone',
    'reply.call': 'On it, calling {name}.',
    'reply.callAll': 'On it, calling them all.',
    'prompt.guard-who': 'Who are you?',
    'prompt.guard-doing': 'What are you doing here?',
    'prompt.guard-quiet': 'All quiet?',
    'prompt.guard-exit': 'Can I go out?',
    'reply.guard-who': 'Bruno. Guard.',
    'reply.guard-doing': 'Watching the gate.',
    'reply.guard-quiet': 'So far.',
    'reply.guard-exit': 'Not today.',
    'prompt.emails': 'Any important emails?',
    'prompt.unsubscribe': 'What can I unsubscribe from?',
    'prompt.calendar': "What's in my calendar today?",
    'prompt.weather-now': 'How is the weather now?',
    'prompt.weather-today': 'What will it be like today?',
    'prompt.weather-tomorrow': 'And tomorrow?',
    'prompt.weather-umbrella': 'Do I need an umbrella?',
    'reply.emails':
      'Two emails look important: the electricity bill due on Friday, and Mario Rossi asking to move the meeting.',
    'reply.unsubscribe':
      "Three newsletters you haven't opened in a month: Flash Deals, Dream Trips and Recipe of the Day.",
    'reply.calendar': 'Today: 10:00 team meeting, 13:00 lunch with Giulia, 17:30 dentist.',
  },
};

/** What the settings do not decide: the map, the speeds and the texts. */
const base: VillageBase = {
  map: {
    width: 960,
    height: 1920,
    tile: 32,
    ground: { image: 'tileset.png', grass: [0, 1, 2], flowers: [3, 4], path: [5, 6, 7] },
    // From the town hall's door southwards, down to the gate; the weather and spa houses' paths join it at the square.
    paths: [
      { column: 24, row: 24, columns: 2, rows: 3 },
      { column: 19, row: 27, columns: 7, rows: 2 },
      { column: 5, row: 24, columns: 2, rows: 3 },
      { column: 5, row: 27, columns: 6, rows: 2 },
      // From the radio house's door to the long path.
      { column: 7, row: 40, columns: 2, rows: 3 },
      { column: 9, row: 41, columns: 5, rows: 2 },
      // From the cinema's door to the long path.
      { column: 21, row: 40, columns: 2, rows: 3 },
      { column: 16, row: 41, columns: 5, rows: 2 },
      // From the library's door to the long path.
      { column: 7, row: 53, columns: 2, rows: 3 },
      { column: 9, row: 54, columns: 5, rows: 2 },
      // From the café's door to the long path.
      { column: 22, row: 53, columns: 2, rows: 3 },
      { column: 16, row: 54, columns: 6, rows: 2 },
      { column: 14, row: 24, columns: 2, rows: 36 },
      // The last stretch, as wide as the gate's opening.
      { column: 14, row: 55, columns: 3, rows: 5 },
    ],
    // Halfway between the two buildings.
    square: {
      area: { column: 11, row: 27, columns: 8, rows: 6 },
      image: 'village-square.png',
      fountain: {
        area: { column: 14, row: 29, columns: 2, rows: 2 },
        image: 'fountain-6f.png',
      },
    },
    // Along the path from the town hall to the gate, a pair at a time, just off its edges.
    lamps: {
      image: 'street-lamp.png',
      frame: { width: 32, height: 80 },
      // The middle of the glass.
      lantern: { x: 16, y: 17 },
      at: [800, 1120, 1312, 1504, 1696].flatMap((y) => [{ x: 436, y }, { x: 524, y }]),
    },
    // Either side of the square.
    trees: {
      image: 'tree.png',
      at: [
        { column: 10, row: 26 },
        { column: 19, row: 32 },
      ],
      // Two on top of the crown, and two bats under its edge.
      perches: [
        { x: -5, y: -42 },
        { x: 8, y: -40 },
        { x: -9, y: -19, hang: true },
        { x: 9, y: -19, hang: true },
      ],
    },
    // Around the whole map, from the third row so that the fence's top is not cut off by the map's edge.
    fence: { area: { column: 0, row: 2, columns: 30, rows: 58 } },
    // Fades in over the village while it is cold, and out when it is warm again.
    snow: {
      ground: 'tileset-snow.png',
      trees: 'tree-snow.png',
      fountain: 'fountain-frozen.png',
      buildings: { 'town-hall': 'town-hall-snow.png', weather: 'weather-house-snow-clean.png', spa: 'yoga-house-snow.png', radio: 'radio-house-snow-base.png', cinema: 'cinema-house-snow-base.png', library: 'library-house-snow-base.png', cafe: 'cafe-house-snow.png' },
      // On the lawns beside the square, out of the paths.
      snowmen: {
        image: 'snowmen.png',
        frame: { width: 32, height: 48 },
        at: [
          { column: 8, row: 29, frame: 0 },
          { column: 9, row: 31, frame: 1 },
          { column: 21, row: 29, frame: 2 },
        ],
      },
      piles: {
        image: 'snow-piles.png',
        frame: { width: 24, height: 14 },
        at: [
          { x: 150, y: 1000, frame: 2 },
          { x: 860, y: 1100, frame: 0 },
          { x: 200, y: 1400, frame: 1 },
          { x: 760, y: 1470, frame: 2 },
          { x: 70, y: 1000, frame: 0 },
        ],
      },
      // Each print lasts a few seconds, the oldest going first.
      footprints: { image: 'footprints.png', frame: { width: 12, height: 12 }, stride: 16, lifetimeMs: 2500, max: 48 },
    },
    // On the lawns, off the paths: three sizes of puddle, each with a look of its own.
    puddles: {
      image: 'puddles.png',
      frame: { width: 48, height: 24 },
      at: [
        { x: 112, y: 816, size: 0, look: 0 },
        { x: 80, y: 1104, size: 1, look: 2 },
        { x: 200, y: 1400, size: 2, look: 1 },
        { x: 820, y: 1000, size: 1, look: 3 },
        { x: 700, y: 1420, size: 2, look: 0 },
        { x: 760, y: 1470, size: 0, look: 2 },
      ],
    },
    // Three birds, each crossing the sky now and then, at a height, speed and direction of its own.
    birds: {
      image: 'birds-fly.png',
      frame: { width: 16, height: 14 },
      framesPerSecond: 10,
      slots: 3,
      kinds: 2,
      speed: { min: 30, max: 50 },
      wait: { min: 0, max: 90 },
      sky: { min: 200, max: 1500 },
    },
    // By night the owls and the bats take the place of the birds.
    nightBirds: [
      { image: 'owls-fly.png', frame: { width: 24, height: 20 }, framesPerSecond: 10, slots: 1, kinds: 2, speed: { min: 25, max: 40 }, wait: { min: 0, max: 120 }, sky: { min: 200, max: 1500 } },
      { image: 'bats-fly.png', frame: { width: 26, height: 16 }, framesPerSecond: 12, slots: 2, kinds: 2, speed: { min: 50, max: 80 }, wait: { min: 0, max: 60 }, sky: { min: 200, max: 1500 } },
    ],
    // Birds by day, and owls and bats by night, on the trees' and the roofs' perches; the first frame of each is at rest.
    perching: {
      birds: { image: 'birds-sit.png', frame: { width: 16, height: 14 }, kinds: 2 },
      owls: { image: 'owls-perch.png', frame: { width: 14, height: 20 }, kinds: 2 },
      bats: { image: 'bats-hang.png', frame: { width: 10, height: 14 }, kinds: 2 },
    },
    fireflies: { count: 30, minCelsius: 12 },
    ambient: {
      smoke: { image: 'smoke-8f.png', frame: { width: 32, height: 56 }, framesPerSecond: 6 },
      flag: { image: 'flag-red-6f.png', frame: { width: 24, height: 44 }, framesPerSecond: 8 },
      pole: 'flagpole.png',
    },
    // At the south edge, on the line of the path; the player starts inside.
    gate: {
      // Centred on a tile, so that its wings end on the edges of the fence tiles beside it.
      at: { x: 496, y: 1920 },
      width: 224,
      height: 160,
      opening: 96,
      // The art has 8 rows of hedge under the wall, which the fence does not.
      sink: 8,
      closedImage: 'villa-gate-closed.png',
      openImage: 'villa-gate-open.png',
    },
  },
  nameMs: 3000,
  // A third of the 48 pixels of a figure: the head can go over what the feet stand beside.
  feet: 16,
  player: {
    nameKey: 'character.player',
    width: 32,
    height: 48,
    // In the square, just below the fountain.
    spawn: { x: 480, y: 1048 },
    speed: 176,
  },
  follower: {
    width: 32,
    height: 48,
    spawn: { x: 416, y: 1048 },
    speed: 220,
    distance: 64,
  },
  chat: {
    prompts: [
      { id: 'emails', textKey: 'prompt.emails' },
      { id: 'unsubscribe', textKey: 'prompt.unsubscribe' },
      { id: 'calendar', textKey: 'prompt.calendar' },
    ],
    // Made-up answers for now. Real ones come from another reply source here.
    replies: mockReplies(strings),
  },
  // The raised arm and the sitting figures, for every character who walks.
  poses: Object.fromEntries(
    [
      ['player-walk.png', 'player'],
      ['follower-walk.png', 'matt'],
      ['bodyguard-walk.png', 'bodyguard'],
      ['weather-director-walk.png', 'nuvola'],
      ['eirene-walk.png', 'eirene'],
      ['radio-director-walk.png', 'radio'],
      ['cinema-director-walk.png', 'cinema'],
      ['library-director-walk.png', 'library'],
      ['cafe-director-walk.png', 'cafe'],
    ].map(([walk, who]) => [walk, { holding: `pose-${who}-walk.png`, sit: `sit-${who}.png`, sitHolding: `pose-${who}-sit.png` }]),
  ),
  // Just inside the gate, on the path. Not tied to a house, so the settings cannot hide him.
  residents: [
    {
      id: 'bodyguard',
      name: 'Bruno',
      sheet: 'bodyguard-walk.png',
      width: 32,
      height: 48,
      position: { x: 496, y: 1796 },
      // He says little.
      chat: {
        prompts: ['who', 'doing', 'quiet', 'exit'].map((id) => ({ id: `guard-${id}`, textKey: `prompt.guard-${id}` })),
        replies: mockReplies(strings),
      },
    },
  ],
  // The directors of the houses stroll about, go home to rest, and come when the chief of staff calls them.
  wander: {
    speed: 64,
    hurry: 140,
    rest: { min: 1500, max: 5000 },
    home: { min: 6000, max: 15000 },
    outings: { min: 2, max: 5 },
    reach: { min: 96, max: 288 },
    phoneMs: 2500,
    patienceMs: 5000,
    giveUpMs: 60000,
    near: 44,
    // Now and then a stroll ends in another director's house.
    visit: { chance: 0.25, stay: { min: 8000, max: 20000 }, most: 2, paperChance: 0.5, orderChance: 0.6 },
  },
  strings,
};

const strip = (name: string, endWidth: number, midWidth: number, height: number) => ({
  left: `${name}-left.png`,
  mid: `${name}-mid.png`,
  right: `${name}-right.png`,
  endWidth,
  midWidth,
  height,
});

/** The table is drawn from these pieces and grows with the directors; see the table kit that came with the art. */
const meetingKit: TableKit = {
  table: strip('table', 32, 64, 92),
  rug: strip('rug', 70, 64, 150),
  chairs: {
    north: { image: 'chair-north.png', size: { width: 28, height: 33 } },
    south: { image: 'chair-south.png', size: { width: 28, height: 29 } },
    headWest: { image: 'chair-head-west.png', size: { width: 29, height: 45 } },
    headEast: { image: 'chair-head-east.png', size: { width: 29, height: 45 } },
  },
  notepad: { image: 'notepad.png', size: { width: 14, height: 10 } },
  centerpiece: { image: 'table-centerpiece.png', size: { width: 28, height: 18 } },
  tableTop: 224,
  rugTop: 186,
  centreX: 320,
  maxDirectors: 14,
};

/** In the room's own pixels: the way out is the doormat at the bottom. */
const townHallRoom: InteriorConfig = {
  image: 'interior-town-hall-v3-empty.png',
  size: { width: 640, height: 384 },
  // The door in the front of the building, under the clock tower.
  door: { x: 96, width: 64 },
  entry: { x: 320, y: 358 },
  exit: { x: 288, y: 368, width: 64, height: 16 },
  walls: [
    // The back wall down to the floor, the side walls, the hearth stone of the fireplace, and the pots of the plants:
    // only the foot of each pot, which leaves a way between the table and the pot below it.
    { x: 0, y: 0, width: 640, height: 166 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 290, y: 155, width: 60, height: 12 },
    { x: 27, y: 177, width: 27, height: 16 },
    { x: 587, y: 177, width: 27, height: 16 },
    { x: 31, y: 345, width: 27, height: 16 },
  ],
  kit: meetingKit,
  // The two panes in the back wall, inside their frames.
  windows: [
    { x: 54, y: 36, width: 116, height: 88 },
    { x: 470, y: 36, width: 116, height: 88 },
  ],
  fire: {
    flames: { image: 'fire-flames-6f.png', frame: { width: 32, height: 44 }, framesPerSecond: 8 },
    flamesAt: { x: 304, y: 109 },
    glow: { image: 'fire-glow-6f.png', frame: { width: 96, height: 56 }, framesPerSecond: 8 },
    glowAt: { x: 272, y: 163 },
  },
};

/** Where each instrument sits on the house's art, in its pixels. The art's own dials are left bare for these. */
const weatherInstruments: Instruments = {
  thermometer: { image: 'weather-house-thermometer-12f.png', frame: { width: 4, height: 35 }, at: { x: 58, y: 129 } },
  barometer: { image: 'weather-house-barometer-9f.png', frame: { width: 16, height: 16 }, at: { x: 113, y: 140 } },
  vane: { image: 'weather-house-vane-8f.png', frame: { width: 40, height: 16 }, at: { x: 76, y: 0 } },
  anemometer: { image: 'weather-house-anemometer-6f.png', frame: { width: 24, height: 16 }, at: { x: 128, y: 12 } },
  rainGauge: { image: 'weather-house-raingauge-6f.png', frame: { width: 7, height: 10 }, at: { x: 13, y: 172 } },
  beacon: { image: 'weather-house-beacon-2f.png', frame: { width: 10, height: 10 }, at: { x: 47, y: 17 } },
  // The board's cells: the sun, the rain and the snow, each with its icon.
  board: {
    image: 'weather-house-board-highlight.png',
    frame: { width: 20, height: 13 },
    cells: { sun: { x: 135, y: 132 }, rain: { x: 135, y: 142 }, snow: { x: 154, y: 142 } },
  },
};

/** In the room's own pixels, from the room's layout that came with the art. */
/** The forecast on the big screen of the weather room; the art leaves the screen dark. */
const weatherScreen: ScreenLayout = {
  icons: { large: { image: 'weather-icons-32.png', size: 32 }, small: { image: 'weather-icons-16.png', size: 16 } },
  header: { x: 212, y: 22, width: 220, height: 14 },
  title: { x: 218, y: 24 },
  date: { x: 426, y: 24 },
  now: { icon: { x: 224, y: 44 }, temperature: { x: 224, y: 80 }, text: { x: 224, y: 93 }, wind: { x: 224, y: 106 } },
  cards: { first: { x: 296, y: 40, width: 26, height: 80 }, pitch: 28, label: 4, icon: 19, range: 43 },
};

const weatherRoom: InteriorConfig = {
  image: 'interior-weather-house-clean.png',
  size: { width: 640, height: 384 },
  // The door in the front of the building, with a little room either side of it.
  door: { x: 78, width: 36 },
  entry: { x: 320, y: 352 },
  exit: { x: 288, y: 366, width: 64, height: 18 },
  walls: [
    // The back wall and the side walls, then the cabinet under the screen, the globe, the sandbag of the balloon,
    // the umbrella stand and the plants. The rug in the middle is for walking on.
    { x: 0, y: 0, width: 640, height: 166 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 216, y: 166, width: 208, height: 16 },
    { x: 26, y: 204, width: 36, height: 54 },
    { x: 588, y: 260, width: 24, height: 16 },
    { x: 244, y: 338, width: 28, height: 26 },
    { x: 14, y: 310, width: 42, height: 58 },
    { x: 590, y: 308, width: 38, height: 60 },
  ],
  // The glass of the window in the back wall, inside its frame.
  windows: [{ x: 468, y: 34, width: 102, height: 84 }],
  // Under the screen, by the window and by the globe.
  visitSpots: [
    { at: { x: 250, y: 204 }, facing: 'down' },
    { at: { x: 500, y: 204 }, facing: 'down' },
    { at: { x: 92, y: 236 }, facing: 'down' },
  ],
  instruments: {
    screen: weatherScreen,
    needle: { image: 'weather-room-needle-5f.png', frame: { width: 40, height: 40 }, at: { x: 110, y: 38 } },
  },
};

/** One breathing session lasts five minutes; the pomodoro's lengths are easy to change here. */
export const spaConfig: SpaConfig = {
  sessionMinutes: 5,
  // In seconds: in, hold, out, hold.
  patterns: [
    { id: 'relax', in: 4, holdIn: 4, out: 4, holdOut: 4 },
    { id: 'sleep', in: 4, holdIn: 7, out: 8, holdOut: 0 },
    { id: 'focus', in: 5, holdIn: 0, out: 5, holdOut: 0 },
  ],
  pomodoro: { workMinutes: 25, breakMinutes: 5, rounds: 4, longBreakMinutes: 15 },
};

/** In the room's own pixels. The way out is the doormat at the bottom. */
const spaRoom: InteriorConfig = {
  image: 'interior-yoga-house.png',
  size: { width: 640, height: 384 },
  // The sliding door in the front of the building, with a little room either side of it.
  door: { x: 79, width: 36 },
  entry: { x: 320, y: 340 },
  exit: { x: 288, y: 366, width: 64, height: 18 },
  walls: [
    // The back wall and the side walls, then the shelf of towels, the low table, the bath and the plants, and the
    // singing bowl on the mat. The mat itself is for walking on.
    { x: 0, y: 0, width: 640, height: 166 },
    { x: 288, y: 168, width: 66, height: 28 },
    { x: 68, y: 170, width: 160, height: 14 },
    { x: 305, y: 240, width: 32, height: 20 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 24, y: 196, width: 42, height: 72 },
    { x: 450, y: 180, width: 172, height: 120 },
    { x: 10, y: 296, width: 52, height: 72 },
    { x: 588, y: 300, width: 44, height: 68 },
  ],
  // By the koi bath, the rolled mats and the towels.
  visitSpots: [
    { at: { x: 426, y: 244 }, facing: 'down' },
    { at: { x: 150, y: 208 }, facing: 'down' },
    { at: { x: 96, y: 240 }, facing: 'down' },
  ],
  // On the mat, in front of the low table.
  bowl: { animation: { image: 'singing-bowl-4f.png', frame: { width: 28, height: 18 }, framesPerSecond: 4 }, at: { x: 307, y: 240 } },
  // The koi of the bath: the picture is made to lie over the water, with its lily and flower where the room's own are.
  pond: { animation: { image: 'yoga-room-koi-48f.png', frame: { width: 146, height: 92 }, framesPerSecond: 6 }, at: { x: 461, y: 192 } },
  // Four mats: purple, green, pink and blue. One is picked for each session, and is missing from the rolled ones
  // that lie along the back wall until it is rolled up again.
  mats: {
    image: 'yoga-mats.png',
    frame: { width: 32, height: 88 },
    rolled: { image: 'yoga-mats-rolled.png', frame: { width: 40, height: 14 }, at: { x: 68, y: 170 } },
  },
};

const overlay = (image: string, width: number, height: number, framesPerSecond: number, x: number, y: number) => ({
  animation: { image, frame: { width, height }, framesPerSecond },
  at: { x, y },
});

/** The radio's speaker, the same size indoors and out. */
const speakerArt = (image: string) => ({ image, frame: { width: 64, height: 96 }, framesPerSecond: 8 });
/** The waves and the notes that come out of a speaker whose top left corner is here. */
const speakerSound = (x: number, y: number) => [overlay('radio-speaker-waves-4f.png', 120, 88, 4, x - 28, y + 3), overlay('radio-notes-12f.png', 96, 84, 12, x - 16, y - 60)];

/** In the room's own pixels. The way out is the doormat at the bottom. */
const radioRoom: InteriorConfig = {
  image: 'interior-radio-house.png',
  size: { width: 640, height: 384 },
  // The door in the front of the building, with a little room either side of it.
  door: { x: 78, width: 36 },
  entry: { x: 320, y: 340 },
  exit: { x: 288, y: 366, width: 64, height: 18 },
  walls: [
    // The back wall and the side walls, then the turntable, the mixing desk, the foot of the microphone, the speaker
    // and the plants. The rug and the cable are for walking on.
    { x: 0, y: 0, width: 640, height: 166 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 24, y: 166, width: 128, height: 30 },
    { x: 168, y: 166, width: 218, height: 47 },
    { x: 394, y: 192, width: 12, height: 14 },
    { x: 524, y: 278, width: 64, height: 28 },
    { x: 10, y: 300, width: 50, height: 68 },
    { x: 584, y: 300, width: 46, height: 68 },
  ],
  // By the turntable, the mixing desk and the speaker.
  visitSpots: [
    { at: { x: 90, y: 220 }, facing: 'down' },
    { at: { x: 240, y: 236 }, facing: 'down' },
    { at: { x: 492, y: 296 }, facing: 'down' },
  ],
  radio: {
    speaker: { still: 'radio-speaker.png', playing: speakerArt('radio-speaker-play-4f.png'), at: { x: 524, y: 204 } },
    sound: speakerSound(524, 204),
    // The sign on the wall, the record on the turntable and the meter on the desk.
    playing: [
      overlay('radio-room-onair-2f.png', 76, 44, 2, 282, 12),
      overlay('radio-room-record-4f.png', 54, 20, 8, 47, 158),
      overlay('radio-room-vu-4f.png', 60, 8, 8, 316, 175),
    ],
  },
};

/** The cinema's seats, three rows either side of the aisle: the bottom of each row, and the left seat of each side. */
const SEAT_ROWS = [262, 306, 350];
const SEAT_SIDES = [88, 392];
const SEATS_PER_SIDE = 6;
const SEAT_WIDTH = 32;

/** In the room's own pixels, from the room's layout that came with the art. The way out is the doormat at the bottom. */
const cinemaRoom: InteriorConfig = {
  image: 'interior-cinema-house.png',
  size: { width: 640, height: 384 },
  // The double door in the front of the building, with a little room either side of it.
  door: { x: 78, width: 36 },
  entry: { x: 320, y: 336 },
  exit: { x: 288, y: 360, width: 64, height: 24 },
  walls: [
    // The back wall with the screen and the stage, and the side walls, then the popcorn machine and the plants.
    { x: 0, y: 0, width: 640, height: 214 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 18, y: 260, width: 54, height: 40 },
    { x: 10, y: 300, width: 50, height: 68 },
    { x: 584, y: 300, width: 46, height: 68 },
    // The backs of the seats, leaving the aisle and the room between the rows to walk in.
    ...SEAT_ROWS.flatMap((y) => SEAT_SIDES.map((x) => ({ x: x - SEAT_WIDTH / 2, y: y - 12, width: SEATS_PER_SIDE * SEAT_WIDTH, height: 12 }))),
  ],
  silent: true,
  // Any seat may be taken by another director who drops in, from the space in front of its back.
  visitSeats: SEAT_ROWS.flatMap((y) =>
    SEAT_SIDES.flatMap((left) =>
      Array.from({ length: SEATS_PER_SIDE }, (_, seat) => {
        const x = left + seat * SEAT_WIDTH;
        // Seen from behind, so drawn just under the seat.
        return { at: { x, y: y - 20 }, facing: 'up' as const, figure: { x, y, depth: y - 0.1 } };
      }),
    ),
  ),
  posterFrames: [
    { x: 30, y: 50, width: 52, height: 80 },
    { x: 558, y: 50, width: 52, height: 80 },
  ],
  screen: { image: 'cinema-screen-standby.png', at: { x: 176, y: 28 }, size: { width: 288, height: 162 } },
  // Red seats, with a blue row in the middle.
  furniture: SEAT_ROWS.flatMap((y, row) =>
    SEAT_SIDES.flatMap((left) =>
      Array.from({ length: SEATS_PER_SIDE }, (_, seat) => ({ image: row === 1 ? 'cinema-seat-blue.png' : 'cinema-seat.png', x: left + seat * SEAT_WIDTH, y })),
    ),
  ),
  loops: [overlay('cinema-room-popcorn-4f.png', 44, 20, 6, 23, 238)],
  // The beam from the back of the room, and the screen's light flickering over the seats.
  projectionLights: [
    overlay('cinema-projector-beam.png', 640, 200, 1, 0, 200),
    { ...overlay('cinema-room-glow-3f.png', 480, 150, 8, 80, 200), blend: 'screen' },
  ],
};

/** The library's chairs at the reading table and its armchairs, each at the middle of its bottom edge. */
const libraryChairs = [
  ...[84, 144].map((x) => ({ image: 'chair-north.png', x, y: 258 })),
  ...[84, 144].map((x) => ({ image: 'chair-south.png', x, y: 316 })),
  // Side by side, left of the small table: the room's layout has one on its right, over the plant and out of reach.
  ...[464, 518].map((x) => ({ image: 'library-armchair.png', x, y: 340 })),
];

/** How each kind is sat in: the way the sitter looks, and where the figure and the walk to it are, up from the chair. */
const librarySitting: Record<string, { facing: Facing; walkTo: number; figure: number; depth: number }> = {
  // As at the meeting table: just over a chair, and just under one whose back is towards the viewer.
  'chair-north.png': { facing: 'down', walkTo: 4, figure: 2, depth: 0.1 },
  'chair-south.png': { facing: 'up', walkTo: 6, figure: 13, depth: -0.1 },
  'library-armchair.png': { facing: 'down', walkTo: 18, figure: 0, depth: 0.1 },
};

const librarySeats: Seat[] = libraryChairs.map(({ image, x, y }) => {
  const { facing, walkTo, figure, depth } = librarySitting[image]!;
  return { at: { x, y: y - walkTo }, facing, figure: { x, y: y - figure, depth: y + depth } };
});

/** In the room's own pixels, from the room's layout that came with the art. The way out is the doormat at the bottom. */
const libraryRoom: InteriorConfig = {
  image: 'interior-library-house.png',
  size: { width: 640, height: 384 },
  // The double door in the front of the building, with a little room either side of it.
  door: { x: 86, width: 36 },
  entry: { x: 320, y: 336 },
  exit: { x: 288, y: 360, width: 64, height: 24 },
  walls: [
    // The back wall and the side walls, then the desk, the card catalogue and the globe, the reading table, the small
    // table by the armchairs, their backs, and the plants.
    { x: 0, y: 0, width: 640, height: 166 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 240, y: 176, width: 160, height: 40 },
    { x: 440, y: 170, width: 76, height: 40 },
    { x: 190, y: 176, width: 34, height: 38 },
    { x: 48, y: 262, width: 132, height: 38 },
    { x: 548, y: 300, width: 30, height: 44 },
    { x: 442, y: 296, width: 44, height: 16 },
    { x: 496, y: 296, width: 44, height: 16 },
    { x: 21, y: 322, width: 26, height: 48 },
    { x: 597, y: 322, width: 26, height: 48 },
  ],
  // The big window between the bookshelves, under the clock.
  windows: [{ x: 264, y: 36, width: 112, height: 112 }],
  visitSeats: librarySeats,
  // Where a book can be picked: the two bookcases either side of the window (which open the list to browse), the desk, and the card catalogue (which opens the search).
  bookSpots: [
    { x: 12, y: 14, width: 208, height: 138, opens: 'browse' },
    { x: 424, y: 14, width: 204, height: 138, opens: 'browse' },
    { x: 240, y: 172, width: 160, height: 44 },
    { x: 440, y: 170, width: 76, height: 40, opens: 'search' },
  ],
  furniture: libraryChairs,
  // The hand of the clock over the window, which tells the time.
  clockHand: { image: 'library-clock-hand.png', at: { x: 320, y: 16 }, pivot: { x: 1, y: 11 } },
  // The glow of the lamps on the desk and on the reading table.
  loops: [
    { x: 260, y: 176 },
    { x: 162, y: 264 },
  ].map(({ x, y }) => ({ ...overlay('library-room-lamp-glow-2f.png', 44, 34, 2, x - 22, y - 17), blend: 'add' as const })),
};

/** A seat facing this way, its sitting figure's bottom edge at x and y, walked to from `walkTo` pixels above. */
const cafeSeat = (facing: Facing, x: number, y: number, { walkTo = 4, depth = y + 0.1 } = {}): Seat => ({ at: { x, y: y - walkTo }, facing, figure: { x, y, depth }, ...cupFor(x, y) });

/**
 * Where the drink of whoever sits at a place goes: on the top of which table, by the table's middle at its bottom edge,
 * and how far from the middle of the top, towards the sitter. The seat at the far end of the wall sofa reaches none.
 */
const cafeCups: { seat: [number, number]; table: [number, number]; off: [number, number] }[] = [
  { seat: [110, 306], table: [110, 330], off: [0, -5] },
  { seat: [144, 324], table: [110, 330], off: [12, 0] },
  { seat: [110, 340], table: [110, 330], off: [13, 3] },
  { seat: [68, 317], table: [110, 330], off: [-12, 0] },
  { seat: [246, 274], table: [246, 300], off: [0, -5] },
  { seat: [280, 294], table: [246, 300], off: [12, 0] },
  { seat: [212, 294], table: [246, 300], off: [-12, 0] },
  { seat: [594, 256], table: [560, 262], off: [12, 0] },
  { seat: [526, 256], table: [560, 262], off: [-12, 0] },
  { seat: [520, 298], table: [520, 318], off: [0, -4] },
  { seat: [520, 326], table: [520, 318], off: [12, 2] },
  { seat: [93, 193], table: [110, 238], off: [-7, 0] },
  { seat: [127, 193], table: [110, 238], off: [7, 0] },
];

/** How far above the bottom of a table of each picture the middle of its top is. */
const cafeTableTops: Record<string, number> = { 'cafe-table-round.png': 29, 'cafe-table-small.png': 24 };

function cupFor(x: number, y: number): Pick<Seat, 'cup'> {
  const set = cafeCups.find(({ seat }) => seat[0] === x && seat[1] === y);
  if (!set) return {};
  const [tableX, tableY] = set.table;
  const table = cafeTables.find((each) => each.x === tableX && each.y === tableY)!;
  return { cup: { x: tableX + set.off[0], y: tableY - cafeTableTops[table.image]! + set.off[1], depth: tableY + 0.15 } };
}

/** The menu board on the wall, as on the art's layout: each name beside its icon, the warm drinks on the left. */
const cafeMenu: NonNullable<InteriorConfig['menu']> = {
  area: { x: 262, y: 10, width: 224, height: 86 },
  // On the counter, beside the director.
  // Just over the counter, which is sorted at its bottom edge.
  serving: [{ x: 484, y: 172, depth: 212.1 }, { x: 502, y: 172, depth: 212.1 }],
  names: [289, 401].flatMap((x) => [35, 50, 65, 80].map((y) => ({ x, y, width: 80, height: 11 }))),
};

/** The café's chairs, each at the middle of its bottom edge, by the way whoever sits in them looks. */
const cafeChairs = {
  down: [{ x: 110, y: 306 }, { x: 246, y: 274 }, { x: 520, y: 298 }],
  left: [{ x: 144, y: 324 }, { x: 280, y: 294 }, { x: 594, y: 256 }],
  right: [{ x: 212, y: 294 }, { x: 526, y: 256 }],
  up: [{ x: 110, y: 340 }, { x: 520, y: 326 }],
};

/** The café's tables and sofas, each at the middle of its bottom edge. */
const cafeTables = [
  { image: 'cafe-table-round.png', x: 110, y: 330 },
  { image: 'cafe-table-round.png', x: 246, y: 300 },
  { image: 'cafe-table-round.png', x: 560, y: 262 },
  { image: 'cafe-table-small.png', x: 520, y: 318 },
  { image: 'cafe-table-small.png', x: 110, y: 238 },
];
const cafeWallSofa = { image: 'cafe-sofa-right-2.png', x: 64, y: 330 };
const cafeWindowSofa = { image: 'cafe-sofa-down-2.png', x: 110, y: 196 };

const cafeSeats: Seat[] = [
  ...(['down', 'left', 'right'] as const).flatMap((facing) => cafeChairs[facing].map(({ x, y }) => cafeSeat(facing, x, y))),
  // Between the back of the chair and its front.
  ...cafeChairs.up.map(({ x, y }) => cafeSeat('up', x, y, { walkTo: 2 })),
  // Two on the sofa by the left wall, one behind the other, and two side by side on the one under the window.
  ...[cafeWallSofa.y - 50, cafeWallSofa.y - 13].map((y) => cafeSeat('right', cafeWallSofa.x + 4, y, { depth: cafeWallSofa.y + 0.1 })),
  ...[-17, 17].map((across) => cafeSeat('down', cafeWindowSofa.x + across, cafeWindowSofa.y - 3, { depth: cafeWindowSofa.y + 0.1 })),
];

/** In the room's own pixels, as on the room's preview that came with the art. The way out is the doormat at the bottom. */
const cafeRoom: InteriorConfig = {
  image: 'interior-cafe-house-v2.png',
  size: { width: 640, height: 384 },
  // The door in the front of the building.
  door: { x: 112, width: 36 },
  entry: { x: 320, y: 336 },
  exit: { x: 288, y: 360, width: 64, height: 24 },
  walls: [
    // The back wall and the side walls, the counter, the tables, the sofas clear of their seats, and the plants.
    { x: 0, y: 0, width: 640, height: 166 },
    { x: 0, y: 0, width: 12, height: 384 },
    { x: 628, y: 0, width: 12, height: 384 },
    { x: 260, y: 166, width: 360, height: 46 },
    // Narrower than the table tops, for the chairs beside them to be got at.
    ...cafeTables.map(({ x, y }) => ({ x: x - 16, y: y - 16, width: 32, height: 14 })),
    // The backs of the sofas, by the side wall and under the window.
    { x: 38, y: 240, width: 14, height: 90 },
    { x: 68, y: 166, width: 84, height: 14 },
    { x: 12, y: 322, width: 30, height: 48 },
    { x: 598, y: 322, width: 30, height: 48 },
  ],
  // The window with the awning.
  windows: [{ x: 35, y: 25, width: 135, height: 58 }],
  visitSeats: cafeSeats,
  // The rack on the wall.
  newspapers: { x: 186, y: 116, width: 52, height: 40 },
  menu: cafeMenu,
  furniture: [
    { image: 'cafe-counter.png', x: 440, y: 212 },
    // The newspapers, in the rack on the wall.
    { image: 'cafe-newspaper-pile-3.png', x: 212, y: 152 },
    ...cafeChairs.down.map((at) => ({ image: 'cafe-chair-down.png', ...at })),
    ...cafeChairs.left.map((at) => ({ image: 'cafe-chair-left.png', ...at })),
    ...cafeChairs.right.map((at) => ({ image: 'cafe-chair-right.png', ...at })),
    ...cafeChairs.up.flatMap((at) => [
      { image: 'cafe-chair-up-back.png', ...at },
      { image: 'cafe-chair-up-front.png', ...at, depth: at.y + 0.2 },
    ]),
    ...cafeTables,
    cafeWallSofa,
    cafeWindowSofa,
  ],
  loops: [
    overlay('cafe-room-string-lights-4f.png', 640, 34, 3, 0, 0),
    // Around the two wall lamps.
    ...[255, 503].map((x) => ({ ...overlay('cafe-room-sconce-glow-2f.png', 36, 30, 2, x - 18, 42), blend: 'add' as const })),
    // Over the espresso machine, and the cups on the shelf.
    overlay('cafe-room-espresso-steam-4f.png', 16, 20, 6, 322, 105),
    ...[448, 520].map((x) => overlay('cafe-room-cup-steam-4f.png', 10, 12, 5, x, 92)),
  ],
};

/** What the owner can change, and what it is until they do. */
export const defaultSettings: VillageSettings = {
  language: 'it',
  player: { sheet: 'player-walk.png' },
  // The chief of staff. To rename him, change the name here.
  follower: { name: 'Matt', sheet: 'follower-walk.png' },
  // Each house comes with its director, if it has one; add houses and directors here.
  houses: [
    {
      id: 'town-hall',
      area: { column: 11, row: 18, columns: 8, rows: 6 },
      image: 'town-hall.png',
      nameKey: 'building.townHall',
      // The chimney is on the right of the roof; the pole stands on the lawn beside the building.
      interior: townHallRoom,
      decor: { chimney: { x: 205, y: 26 }, flagpole: { column: 19, row: 23 } },
      // The four windows of the front, as on the picture.
      litWindows: [23, 53, 187, 217].map((x) => ({ x, y: 113, width: 17, height: 25 })),
      // On the roof's top edge, left and right of the clock tower, and under the eaves between the windows.
      perches: [
        { x: 45, y: 46 },
        { x: 85, y: 46 },
        { x: 165, y: 46 },
        { x: 46, y: 88, hang: true },
        { x: 210, y: 88, hang: true },
      ],
      // The mayor is the chief of staff, so the town hall has no director of its own.
      shown: true,
      alwaysShown: true,
    },
    {
      id: 'weather',
      // Left of the town hall; its door, in the middle of the front, lines up with the path to the square.
      area: { column: 3, row: 18, columns: 6, rows: 6 },
      image: 'weather-house-clean.png',
      nameKey: 'building.weather',
      interior: weatherRoom,
      decor: { instruments: weatherInstruments },
      litWindows: [{ x: 19, y: 133, width: 29, height: 23 }],
      // On the ridge between the weather vane and the dish, and under the eaves.
      perches: [
        { x: 78, y: 44 },
        { x: 118, y: 44 },
        { x: 28, y: 113, hang: true },
        { x: 122, y: 113, hang: true },
      ],
      shown: true,
      // Beside the rug, under the screen. The name is a choice to change in the settings, or here.
      director: { name: 'Nuvola', sheet: 'weather-director-walk.png', width: 32, height: 48, position: { x: 380, y: 248 } },
    },
    {
      id: 'spa',
      // Right of the town hall; its door lines up with the path that joins the square's. The picture is 16 pixels
      // shorter than the area and stands on its bottom edge, so the spots below are counted from the area's top.
      area: { column: 22, row: 18, columns: 6, rows: 6 },
      image: 'yoga-house.png',
      nameKey: 'building.spa',
      interior: spaRoom,
      // The round window, the paper of the sliding door, and the square window on the right.
      litWindows: [
        { x: 27, y: 107, width: 22, height: 22, round: true },
        { x: 70, y: 100, width: 54, height: 60 },
        { x: 142, y: 108, width: 24, height: 24 },
      ],
      // On the ridge of the lower roof, either side of the upper one, and under the eaves.
      perches: [
        { x: 58, y: 50 },
        { x: 138, y: 50 },
        { x: 30, y: 90, hang: true },
        { x: 162, y: 90, hang: true },
      ],
      // The pond at the front left is part of the picture; the koi swim round it, small to fit its water.
      decor: {
        // Hung from the hook under the right eave.
        chime: { animation: { image: 'yoga-house-chime-4f.png', frame: { width: 12, height: 22 }, framesPerSecond: 3 }, at: { x: 178, y: 97 } },
        koi: {
          pond: { x: 36, y: 163, radiusX: 22, radiusY: 3 },
          image: 'koi-swim-6f.png',
          frame: { width: 28, height: 14 },
          framesPerSecond: 8,
          scale: 0.5,
          fish: [
            { row: 0, lapSeconds: 14, phase: 0, clockwise: true },
            { row: 2, lapSeconds: 19, phase: 0.55, clockwise: false },
            { row: 1, lapSeconds: 23, phase: 0.25, clockwise: true },
          ],
        },
      },
      shown: true,
      // On the left of the mat, beside the bowl, where she sits while she rests. Eirene is the Greek goddess of peace,
      // and her name means peace.
      director: {
        name: 'Eirene',
        sheet: 'eirene-walk.png',
        width: 32,
        height: 48,
        position: { x: 268, y: 252 },
        seated: { sheet: 'eirene-meditate-2f.png', framesPerSecond: 1 },
      },
    },
    {
      id: 'radio',
      // Below the square, on the west side; its door lines up with a path of its own to the long one.
      area: { column: 5, row: 34, columns: 6, rows: 6 },
      image: 'radio-house-base.png',
      nameKey: 'building.radio',
      interior: radioRoom,
      // The glass of the door.
      litWindows: [{ x: 84, y: 126, width: 25, height: 24 }],
      // On the roof's top edge, either side of the sign, and under the eaves.
      perches: [
        { x: 60, y: 72 },
        { x: 132, y: 72 },
        { x: 30, y: 100, hang: true },
        { x: 162, y: 100, hang: true },
      ],
      decor: {
        radio: {
          dial: overlay('radio-house-dial-8f.png', 40, 40, 3, 128, 111),
          // The sign over the door and the light at the top of the mast.
          playing: [overlay('radio-house-onair-2f.png', 45, 15, 2, 74, 102), overlay('radio-house-beacon-2f.png', 16, 16, 1, 144, -3)],
          // On the lawn to the right of the house, short of the lamps along the long path.
          speaker: {
            area: { column: 11, row: 39, columns: 2, rows: 1 },
            still: 'radio-speaker.png',
            playing: speakerArt('radio-speaker-play-4f.png'),
            snow: { still: 'radio-speaker-snow.png', playing: speakerArt('radio-speaker-snow-play-4f.png') },
            sound: speakerSound(0, 0),
          },
        },
      },
      shown: true,
      // In front of the mixing desk. An aria is a song for one voice, and air is what carries it.
      director: { name: 'Aria', sheet: 'radio-director-walk.png', width: 32, height: 48, position: { x: 360, y: 248 } },
    },
    {
      id: 'cinema',
      // Below the square, on the east side, across the long path from the radio house. The picture is 16 pixels wider
      // than the area and centred on it.
      area: { column: 19, row: 34, columns: 6, rows: 6 },
      image: 'cinema-house-base.png',
      nameKey: 'building.cinema',
      interior: cinemaRoom,
      // The ticket booth's window, and the glass of the two doors.
      litWindows: [
        { x: 23, y: 140, width: 26, height: 23 },
        { x: 87, y: 148, width: 14, height: 13 },
        { x: 110, y: 148, width: 14, height: 13 },
      ],
      // The two small ones beside the doors.
      posterFrames: [
        { x: 156, y: 133, width: 16, height: 26 },
        { x: 178, y: 133, width: 16, height: 26 },
      ],
      // On the sign and the cornice, and under the eaves.
      perches: [
        { x: 104, y: 15 },
        { x: 40, y: 71 },
        { x: 168, y: 71 },
        { x: 34, y: 88, hang: true },
        { x: 174, y: 88, hang: true },
      ],
      decor: {
        // The neon of the sign and the bulbs under the awning.
        lights: [overlay('cinema-house-neon-2f.png', 76, 20, 2, 66, 29), overlay('cinema-house-bulbs-4f.png', 112, 8, 6, 50, 123)],
        // From the two lamps on the roof.
        searchlights: overlay('cinema-house-beams-8f.png', 208, 96, 4, 0, -37),
      },
      shown: true,
      // In front of the screen. Lumi comes from lumen, light.
      director: { name: 'Lumi', sheet: 'cinema-director-walk.png', width: 32, height: 48, position: { x: 320, y: 238 } },
    },
    {
      id: 'library',
      // Below the radio house, on the west side, with a path of its own to the long one. The picture is 16 pixels wider
      // than the area and centred on it.
      area: { column: 5, row: 47, columns: 6, rows: 6 },
      image: 'library-house-base.png',
      nameKey: 'building.library',
      interior: libraryRoom,
      // The two tall windows, and the fanlight over the doors.
      litWindows: [
        { x: 26, y: 106, width: 22, height: 50 },
        { x: 163, y: 106, width: 22, height: 50 },
        { x: 92, y: 117, width: 25, height: 15, round: true },
      ],
      // On the roofs either side of the gable, and under their eaves.
      perches: [
        { x: 40, y: 63 },
        { x: 168, y: 63 },
        { x: 20, y: 88, hang: true },
        { x: 188, y: 88, hang: true },
      ],
      decor: {
        lights: [
          // The owl on the roof, which blinks now and then.
          { animation: { image: 'library-house-owl-2f.png', frame: { width: 14, height: 20 }, framesPerSecond: 7, sequence: [1, 0, 0, 0, 0, 0, 0, 0] }, at: { x: 97, y: 22 } },
        ],
      },
      shown: true,
      // In front of the desk. Clio is the muse of history.
      director: { name: 'Clio', sheet: 'library-director-walk.png', width: 32, height: 48, position: { x: 320, y: 236 } },
    },
    {
      id: 'cafe',
      // Below the cinema, on the east side, facing the library across the long path. The picture is 16 pixels shorter
      // than the area and stands on its bottom edge.
      area: { column: 19, row: 47, columns: 6, rows: 6 },
      image: 'cafe-house.png',
      nameKey: 'building.cafe',
      interior: cafeRoom,
      // The shop window, and the glass of the door.
      litWindows: [
        { x: 27, y: 97, width: 61, height: 51 },
        { x: 116, y: 105, width: 30, height: 29 },
      ],
      // On the roof's top edge, left of the chimney, and under the eaves.
      perches: [
        { x: 50, y: 29 },
        { x: 110, y: 29 },
        { x: 12, y: 61, hang: true },
        { x: 180, y: 61, hang: true },
      ],
      decor: {
        // The smoke from the chimney, and the steam from the cup on the table outside.
        lights: [overlay('cafe-house-chimney-steam-6f.png', 20, 40, 6, 135, -32), overlay('cafe-house-cup-steam-4f.png', 12, 14, 5, 165, 127)],
      },
      shown: true,
      // Behind the counter, which hides the legs, and past its left end when called. A moka is the pot coffee is made in at home.
      director: { name: 'Moka', sheet: 'cafe-director-walk.png', width: 32, height: 48, position: { x: 458, y: 179 }, stays: true, wayOut: { x: 240, y: 179 } },
    },
  ],
  weather: { city: 'Rome', service: 'met-norway', fromLocation: true },
  joystick: 'right',
  showNames: true,
  youtube: '',
};

/** A director's questions, whose words are under "prompt." and their id. */
const promptsFor = (ids: readonly string[]): ChatConfig['prompts'] => ids.map((id) => ({ id, textKey: `prompt.${id}` }));

/** The village, built from the settings saved in the browser over the defaults. */
export function villageConfigFrom(settings: VillageSettings, conditions: () => Conditions, radioNews: () => RadioNews = () => SILENT_RADIO): VillageConfig {
  const weather: ChatConfig = {
    prompts: promptsFor(WEATHER_QUESTIONS),
    // The conditions are asked for at each question, as they arrive after the village is built.
    replies: weatherReplies(conditions),
  };
  const spa: ChatConfig = {
    prompts: promptsFor(SPA_QUESTIONS),
    replies: spaReplies(spaConfig),
  };
  const radio: ChatConfig = {
    prompts: promptsFor(RADIO_QUESTIONS),
    // As with the weather, what the radio is doing is asked for at each question.
    replies: radioReplies(radioNews),
    quizPrompt: 'radio-quiz',
  };
  const cinema: ChatConfig = {
    prompts: promptsFor(CINEMA_QUESTIONS),
    replies: cinemaReplies(),
    listPrompt: 'cinema-showing',
    pickPrompt: 'cinema-trailer',
    cinemasPrompt: 'cinema-nearby',
  };
  const library: ChatConfig = {
    prompts: promptsFor(LIBRARY_QUESTIONS),
    replies: libraryReplies(),
    readPrompts: LIBRARY_READINGS,
    searchPrompt: 'library-search',
  };
  const cafe: ChatConfig = {
    prompts: promptsFor(CAFE_QUESTIONS),
    replies: cafeReplies(),
    headlinesPrompt: 'cafe-headlines',
    paperPrompt: 'cafe-newspaper',
    orderPrompt: 'cafe-order',
  };
  return applySettings({ ...base, chats: { weather, spa, radio, cinema, library, cafe } }, settings);
}
