import { describe, expect, it } from 'vitest';
import type { Passage } from './books';
import { mockReplies } from './chat';
import { languageStore, type KeyValueStorage } from './language';
import type { News } from './news';
import type { TableKit } from './interior';
import type { Seat } from './interior';
import { SERVING_MS } from './drinks';
import { areaRect, createVillage, isPaved, lawnAt, step, tileArea, tileAt, type DirectorConfig, type VillageConfig, type VillageEvent } from './village';

const strings = {
  it: {
    'player.name': 'Giocatrice di prova', 'hall.name': 'Municipio', 'post.name': 'Posta',
    'chat.close': 'Chiudi', 'quiz.choice': '{name}',
    'prompt.mail': 'Posta?', 'reply.mail': 'Due lettere finte', 'prompt.day': 'Oggi?', 'reply.day': 'Niente di vero',
    'prompt.brief': 'Il briefing?', 'reply.brief': 'Un briefing finto', 'prompt.read5': '5 minuti', 'prompt.read10': '10 minuti',
  },
  en: {
    'player.name': 'Test player', 'hall.name': 'Town hall', 'post.name': 'Post office',
    'chat.close': 'Close', 'quiz.choice': '{name}',
    'prompt.mail': 'Mail?', 'reply.mail': 'Two made-up letters', 'prompt.day': 'Today?', 'reply.day': 'Nothing real',
    'prompt.brief': 'The briefing?', 'reply.brief': 'A made-up briefing', 'prompt.read5': '5 minutes', 'prompt.read10': '10 minutes',
  },
};

const config: VillageConfig = {
  chat: {
    prompts: [
      { id: 'mail', textKey: 'prompt.mail' },
      { id: 'day', textKey: 'prompt.day' },
    ],
    replies: mockReplies(strings),
  },
  nameMs: 3000,
  feet: 40,
  map: {
    width: 1000,
    height: 2000,
    tile: 10,
    ground: { image: 'ground.png', grass: [0], flowers: [], path: [0] },
    paths: [],
  },
  player: { nameKey: 'player.name', sheet: 'player.png', width: 30, height: 40, speed: 100, spawn: { x: 500, y: 900 } },
  // Pixels 600-700 x 600-700 and 200-300 x 1200-1300, both clear of the spawn point's row and column.
  buildings: [building('hall', 60, 60), building('post', 20, 120)],
  follower: { name: 'Aiutante', sheet: 'follower.png', width: 30, height: 40, speed: 125, distance: 60, spawn: { x: 464, y: 948 } },
  directors: [],
  defaultLanguage: 'it',
  strings,
};

describe('village core', () => {
  it('places the player at the spawn point, named by the configuration', () => {
    const state = step(config, createVillage(config), [{ type: 'tick', dtMs: 16 }]);

    expect(state.language).toBe('it');
    expect(state.player).toEqual({ x: 500, y: 900, name: 'Giocatrice di prova' });
  });

  describe('movement', () => {
    it('moves the player along the movement vector at the configured speed', () => {
      const state = run({ type: 'move', x: -1, y: 0 }, { type: 'tick', dtMs: 500 });

      expect(state.player).toMatchObject({ x: 450, y: 900 });
    });

    it('keeps moving on later ticks until the vector returns to zero', () => {
      const state = run(
        { type: 'move', x: 0, y: 1 },
        { type: 'tick', dtMs: 100 },
        { type: 'tick', dtMs: 100 },
        { type: 'move', x: 0, y: 0 },
        { type: 'tick', dtMs: 100 },
      );

      expect(state.player).toMatchObject({ x: 500, y: 920 });
    });

    it('is no faster on diagonals, and slower when the joystick is barely pushed', () => {
      const diagonal = run({ type: 'move', x: 1, y: 1 }, { type: 'tick', dtMs: 1000 });
      const gentle = run({ type: 'move', x: 0.5, y: 0 }, { type: 'tick', dtMs: 1000 });

      expect(diagonal.player.x).toBeCloseTo(500 + 100 / Math.SQRT2);
      expect(diagonal.player.y).toBeCloseTo(900 + 100 / Math.SQRT2);
      expect(gentle.player.x).toBeCloseTo(550);
    });
  });

  describe('map bounds', () => {
    // The player is 30 x 40, so its centre stops half a body from each edge.
    it.each([
      ['left', -1, 0, { x: 15, y: 900 }],
      ['right', 1, 0, { x: 985, y: 900 }],
      ['top', 0, -1, { x: 500, y: 20 }],
      ['bottom', 0, 1, { x: 500, y: 1980 }],
    ])('keeps the whole player inside the %s edge', (_edge, x, y, stop) => {
      const state = run({ type: 'move', x, y }, { type: 'tick', dtMs: 60_000 });

      expect(state.player).toMatchObject(stop);
    });
  });

  describe('feet', () => {
    // The 40 pixel figure has 10 pixels of feet, so the head goes over what the feet stand at.
    const small: VillageConfig = { ...config, feet: 10, player: { ...config.player, spawn: { x: 650, y: 900 } } };

    it('stops with the feet at the foot of a building, not the head', () => {
      // The hall's bottom edge is at 700; the middle of the feet is half their height below it.
      expect(step(small, createVillage(small), up(60)).player).toMatchObject({ x: 650, y: 705 });
    });

    it('goes through a gap as high as the feet', () => {
      const gap: VillageConfig = { ...small, map: { ...small.map, trees: { image: 'tree.png', at: [{ column: 60, row: 85 }, { column: 60, row: 87 }] } } };
      // Trees at 850-860 and 870-880, with 10 pixels between them: the feet fit, the whole body would not.
      const state = step(gap, { ...createVillage(gap), player: { ...createVillage(gap).player, x: 580, y: 865 } }, right(0.5));

      expect(state.player.x).toBeGreaterThan(620);
    });
  });

  describe('directors', () => {
    // 585-615 x 880-920, on the row the player walks along from the spawn point.
    const post = {
      id: 'post', name: 'Posta-san', sheet: 'director.png', width: 30, height: 40, position: { x: 600, y: 900 },
      chat: { prompts: [{ id: 'brief', textKey: 'prompt.brief' }], replies: mockReplies(strings) },
    };
    const withPost: VillageConfig = { ...config, directors: [post] };

    it('stands still where the configuration puts them, under their own name', () => {
      const state = step(withPost, createVillage(withPost), [{ type: 'tick', dtMs: 5000 }]);

      expect(state.directors).toMatchObject([{ id: 'post', name: 'Posta-san', x: 600, y: 900, facing: 'down' }]);
    });

    it('is solid: the player stops at them', () => {
      const state = step(withPost, createVillage(withPost), right(60));

      // Half a body from the director's left edge.
      expect(state.player).toMatchObject({ x: 570, y: 900 });
    });

    it('is solid for the follower too', () => {
      const village = { ...withPost, follower: { ...config.follower, spawn: { x: 540, y: 900 } } };
      const state = step(village, createVillage(village), [{ type: 'move', x: 1, y: 0 }, { type: 'tick', dtMs: 5000 }]);

      expect(Math.abs(state.follower.x - 600)).toBeGreaterThanOrEqual(30 - 1e-6);
    });

    describe('chat', () => {
      const tapDirector: VillageEvent = { type: 'tapDirector', id: 'post' };
      const talk = (...events: VillageEvent[]) => step(withPost, createVillage(withPost), events);

      it('opens under the director\'s name, with their own prompts', () => {
        expect(talk(tapDirector).chat).toEqual({
          name: 'Posta-san',
          close: 'Chiudi',
          prompts: [{ id: 'brief', text: 'Il briefing?' }],
          messages: [],
        });
      });

      it('answers in the active language', () => {
        const state = step(withPost, createVillage(withPost, 'en'), [tapDirector, { type: 'prompt', prompt: 'brief' }]);

        expect(state.chat?.messages).toEqual([
          { from: 'player', author: 'Test player', text: 'The briefing?' },
          { from: 'follower', author: 'Posta-san', text: 'A made-up briefing' },
        ]);
      });

      it('keeps a talk apart from the follower\'s', () => {
        const ask = (prompt: string): VillageEvent => ({ type: 'prompt', prompt });
        const state = talk({ type: 'tapFollower' }, ask('mail'), { type: 'closeChat' }, tapDirector);
        expect(state.chat?.messages).toEqual([]);

        const back = step(withPost, state, [ask('brief'), { type: 'closeChat' }, { type: 'tapFollower' }]);
        expect(back.chat?.name).toBe('Aiutante');
        expect(back.chat?.messages.map((message) => message.text)).toEqual(['Posta?', 'Due lettere finte']);
      });

      it('faces the player while they talk, and faces front again after', () => {
        // The player is 100 to the left of the director.
        expect(talk(tapDirector).directors[0]).toMatchObject({ facing: 'left' });
        expect(talk(tapDirector, { type: 'closeChat' }).directors[0]).toMatchObject({ facing: 'down' });
      });

      it('faces along the longer distance to the player', () => {
        const above = { ...withPost, player: { ...config.player, spawn: { x: 590, y: 700 } } };
        const below = { ...withPost, player: { ...config.player, spawn: { x: 590, y: 1100 } } };
        const right = { ...withPost, player: { ...config.player, spawn: { x: 700, y: 905 } } };
        const facing = (village: VillageConfig) => step(village, createVillage(village), [tapDirector]).directors[0]!.facing;

        expect([facing(above), facing(below), facing(right)]).toEqual(['up', 'down', 'right']);
      });

      it('ignores a tap on someone who is not a director', () => {
        expect(talk({ type: 'tapDirector', id: 'nobody' }).chat).toBeNull();
      });
    });
  });

  describe('quiz', () => {
    const host = {
      id: 'post', name: 'Posta-san', sheet: 'director.png', width: 30, height: 40, position: { x: 600, y: 900 },
      chat: { prompts: [{ id: 'brief', textKey: 'prompt.brief' }, { id: 'quiz', textKey: 'prompt.quiz' }], replies: mockReplies(strings), quizPrompt: 'quiz' },
    };
    const withHost: VillageConfig = { ...config, directors: [host] };
    const question = { text: 'Which one?', choices: ['A$$', 'B', 'C', 'D'].map((text) => ({ it: text, en: text })), correct: 2 };
    const ask = (prompt: string): VillageEvent => ({ type: 'prompt', prompt });
    const arrive: VillageEvent = { type: 'question', question };
    const talk = (...events: VillageEvent[]) => step(withHost, createVillage(withHost), [{ type: 'tapDirector', id: 'post' }, ...events]);
    const ids = (state: ReturnType<typeof talk>) => state.chat!.prompts.map(({ id }) => id);
    const said = (state: ReturnType<typeof talk>) => state.chat!.messages.map(({ text }) => text);

    it('wants a question when asked, and cannot be asked again while it does', () => {
      const state = talk(ask('quiz'), ask('quiz'));

      expect(state.quiz).toEqual({ with: 'post', question: null });
      expect(ids(state)).toEqual(['brief']);
      expect(said(state)).toEqual(['prompt.quiz', 'Un attimo, pesco una domanda in inglese…']);
    });

    it('asks the question with one button for each choice', () => {
      const state = talk(ask('quiz'), arrive);

      expect(said(state).at(-1)).toBe('Which one?');
      expect(state.chat!.prompts).toEqual([
        { id: 'quiz-0', text: 'A$$' },
        { id: 'quiz-1', text: 'B' },
        { id: 'quiz-2', text: 'C' },
        { id: 'quiz-3', text: 'D' },
      ]);
    });

    it.each([
      ['quiz-2', 'C', 'Esatto! Ne vuoi un’altra?'],
      ['quiz-0', 'A$$', 'No, la risposta giusta era “C”. Ne vuoi un’altra?'],
    ])('says whether %s is right, and offers another', (answer, chosen, verdict) => {
      const state = talk(ask('quiz'), arrive, ask(answer));

      expect(said(state).slice(-2)).toEqual([chosen, verdict]);
      expect(ids(state)).toEqual(['brief', 'quiz']);
      expect(state.quiz).toBeNull();
    });

    it('says calmly that there is no question, and can be asked again', () => {
      const state = talk(ask('quiz'), { type: 'question', question: null });

      expect(said(state).at(-1)).toContain('Ora non riesco');
      expect(ids(state)).toEqual(['brief', 'quiz']);
    });

    it('keeps the question while the chat is shut or with someone else, and not among their prompts', () => {
      const away = talk(ask('quiz'), { type: 'closeChat' }, arrive, { type: 'tapFollower' });
      expect(ids(away)).toEqual(['mail', 'day']);

      const back = step(withHost, away, [{ type: 'closeChat' }, { type: 'tapDirector', id: 'post' }]);
      expect(said(back).at(-1)).toBe('Which one?');
      expect(ids(back)).toHaveLength(4);
    });

    it('credits the source of the questions once the quiz has been asked for', () => {
      expect(talk().chat!.credit).toBeUndefined();
      expect(talk(ask('quiz')).chat!.credit?.map(({ text }) => text)).toEqual(['Open Trivia DB', 'CC BY-SA 4.0']);
    });
  });

  describe('reading', () => {
    const seat = (x: number, y: number) => ({ at: { x, y }, facing: 'down' as const, figure: { x, y: y + 6, depth: y } });
    const nearest = seat(150, 230);
    const farther = seat(330, 200);
    const keeper: DirectorConfig = {
      id: 'post', name: 'Clio', sheet: 'director.png', width: 30, height: 40, position: { x: 600, y: 900 },
      chat: { prompts: [{ id: 'brief', textKey: 'prompt.brief' }, { id: 'read-5', textKey: 'prompt.read5' }, { id: 'read-10', textKey: 'prompt.read10' }, { id: 'sum-30', textKey: 'prompt.sum30' }, { id: 'find', textKey: 'prompt.find' }], replies: mockReplies(strings), searchPrompt: 'find', readPrompts: { 'read-5': { minutes: 5, kind: 'passage' }, 'read-10': { minutes: 10, kind: 'passage' }, 'sum-30': { minutes: 30, kind: 'summary' } } },
    };
    // The hall at pixels 600-700 x 600-700, whose room has two seats, the player's entry being nearer to the first.
    const room = (seats: Seat[]): VillageConfig => ({
      ...config,
      directors: [keeper],
      buildings: [{ ...building('hall', 60, 60), interior: { image: 'room.png', size: { width: 400, height: 300 }, door: { x: 30, width: 40 }, entry: { x: 200, y: 250 }, exit: { x: 180, y: 275, width: 40, height: 25 }, walls: [{ x: 0, y: 0, width: 400, height: 100 }], visitSeats: seats } }],
      player: { ...config.player, spawn: { x: 650, y: 800 } },
    });
    const library = room([nearest, farther]);
    const passage: Passage = { title: 'Pinocchio', author: 'Collodi', language: 'it', text: 'C’era una volta…', words: 4, source: 'wikisource', link: 'https://it.wikisource.org/wiki/x', credit: 'Testo da Wikisource' };
    const ask = (prompt: string): VillageEvent => ({ type: 'prompt', prompt });
    const arrive = (minutes = 5, found: typeof passage | null = passage): VillageEvent => ({ type: 'passage', minutes, passage: found });
    const ticks = (seconds: number): VillageEvent[] => Array.from({ length: Math.round(seconds * 10) }, () => ({ type: 'tick' as const, dtMs: 100 }));
    const inRoom = (where: VillageConfig) => step(where, createVillage(where), up(2));
    /** In the room, talking to the keeper. */
    const talk = (where: VillageConfig, ...events: VillageEvent[]) => step(where, inRoom(where), [{ type: 'tapDirector', id: 'post' }, ...events]);
    const said = (state: ReturnType<typeof inRoom>) => state.chat!.messages.map(({ text }) => text);

    it('closes the chat when asked, and sets off for the free seat nearest, wanting a passage of that length', () => {
      const state = talk(library, ask('read-10'));

      expect(state.chatOpen).toBe(false);
      expect(state.reading).toMatchObject({ with: 'post', minutes: 10, passage: null, stage: 'going', ms: 0 });
      expect(state.reading!.route.at(-1)).toEqual(nearest.at);
    });

    it('wants summaries, not a passage, when asked for them, and also for the summaries picked from a shelf', () => {
      expect(talk(library, ask('sum-30')).reading).toMatchObject({ minutes: 30, kind: 'summary', passage: null, stage: 'going' });
      expect(talk(library, ask('read-5')).reading).toMatchObject({ kind: 'passage' });
      const shelved: VillageConfig = { ...library, buildings: library.buildings.map((each) => ({ ...each, interior: { ...each.interior!, bookSpots: [{ x: 0, y: 0, width: 100, height: 90 }] } })) };
      const choosing = step(shelved, inRoom(shelved), [{ type: 'pickBook' }]);
      expect(step(shelved, choosing, [{ type: 'readBook', minutes: 10, kind: 'summary' }]).reading).toMatchObject({ minutes: 10, kind: 'summary' });
      expect(step(shelved, choosing, [{ type: 'readBook', minutes: 10 }]).reading).toMatchObject({ kind: 'passage' });
    });

    it('offers the lengths for a book picked from a shelf, and sets off the same way for the one chosen', () => {
      const shelved: VillageConfig = { ...library, buildings: library.buildings.map((each) => ({ ...each, interior: { ...each.interior!, bookSpots: [{ x: 0, y: 0, width: 100, height: 90 }] } })) };
      const choosing = step(shelved, inRoom(shelved), [{ type: 'pickBook' }]);
      expect(choosing).toMatchObject({ choosingBook: true, reading: null });

      const state = step(shelved, choosing, [{ type: 'readBook', minutes: 30 }]);
      expect(state.choosingBook).toBe(false);
      expect(state.chatOpen).toBe(false);
      expect(state.reading).toMatchObject({ with: 'hall', minutes: 30, passage: null, stage: 'going' });
      expect(state.reading!.route.at(-1)).toEqual(nearest.at);
      expect(step(shelved, state, ticks(1))).toMatchObject({ sitting: { player: nearest } });
    });

    it('picks no book where the room has no shelves, outdoors, while reading, or with the chat open', () => {
      const shelved: VillageConfig = { ...library, buildings: library.buildings.map((each) => ({ ...each, interior: { ...each.interior!, bookSpots: [{ x: 0, y: 0, width: 100, height: 90 }] } })) };
      const pick: VillageEvent = { type: 'pickBook' };
      expect(step(library, inRoom(library), [pick]).reading).toBeNull();
      expect(step(shelved, createVillage(shelved), [pick]).reading).toBeNull();
      expect(step(shelved, step(shelved, inRoom(shelved), [{ type: 'tapDirector', id: 'post' }]), [pick]).reading).toBeNull();
      const reading = step(shelved, inRoom(shelved), [pick]);
      expect(step(shelved, reading, [pick]).reading).toBe(reading.reading);
    });

    it('reads nothing for a length that is not offered, or when none was being chosen, and lets the choice go', () => {
      const shelved: VillageConfig = { ...library, buildings: library.buildings.map((each) => ({ ...each, interior: { ...each.interior!, bookSpots: [{ x: 0, y: 0, width: 100, height: 90 }] } })) };
      const choosing = step(shelved, inRoom(shelved), [{ type: 'pickBook' }]);
      expect(step(shelved, choosing, [{ type: 'readBook', minutes: 7 }]).reading).toBeNull();
      expect(step(shelved, inRoom(shelved), [{ type: 'readBook', minutes: 5 }]).reading).toBeNull();
      expect(step(shelved, choosing, [{ type: 'closeBookChoice' }]).choosingBook).toBe(false);
      expect(step(shelved, choosing, [{ type: 'tapDirector', id: 'post' }]).choosingBook).toBe(false);
    });

    describe('in the open view', () => {
      const other: Passage = { ...passage, title: 'Alice', language: 'en' };
      const open = () => step(library, talk(library, ask('read-5'), arrive()), ticks(3));
      const browsed = (...events: VillageEvent[]) => step(library, open(), events);

      it('asks for another book, keeping the one being read until it comes, and goes back to the one before', () => {
        expect(open().reading).toMatchObject({ stage: 'open', replacing: false, earlier: [], request: 0 });
        const asked = browsed({ type: 'nextBook' });
        expect(asked.reading).toMatchObject({ passage, replacing: true, request: 1 });

        const came = step(library, asked, [arrive(5, other)]);
        expect(came.reading).toMatchObject({ passage: other, replacing: false, earlier: [passage] });

        const back = step(library, came, [{ type: 'previousBook' }]);
        expect(back.reading).toMatchObject({ passage, earlier: [] });
        expect(step(library, back, [{ type: 'previousBook' }]).reading).toEqual(back.reading);
      });

      it('asks for the books of another language, and for nothing when it is the one it is', () => {
        const same = browsed({ type: 'bookLanguage', language: 'it' });
        expect(same.reading).toMatchObject({ replacing: false, request: 0 });
        const asked = browsed({ type: 'bookLanguage', language: 'en' });
        expect(asked.reading).toMatchObject({ language: 'en', replacing: true, request: 1 });
        expect(step(library, asked, [arrive(5, other)]).reading).toMatchObject({ passage: other, language: 'en' });
      });

      it('keeps the passage and says so when no other can be had, and does nothing while one is on its way', () => {
        const asked = browsed({ type: 'nextBook' });
        expect(step(library, asked, [{ type: 'nextBook' }, { type: 'previousBook' }, { type: 'bookLanguage', language: 'en' }]).reading).toEqual(asked.reading);
        const failed = step(library, asked, [arrive(5, null)]);
        expect(failed.reading).toMatchObject({ passage, replacing: false, failed: true, earlier: [] });
        expect(step(library, failed, [{ type: 'nextBook' }]).reading).toMatchObject({ failed: false, replacing: true });
      });

      it('does nothing before the book is open', () => {
        const going = talk(library, ask('read-5'));
        expect(step(library, going, [{ type: 'nextBook' }]).reading).toEqual(going.reading);
      });
    });

    describe('the search for books', () => {
      const shelved: VillageConfig = { ...library, buildings: library.buildings.map((each) => ({ ...each, interior: { ...each.interior!, bookSpots: [{ x: 0, y: 0, width: 100, height: 90 }] } })) };

      it('opens when Clio is asked, with the chat still open, and when the card catalogue or the shelves are tapped', () => {
        expect(talk(library, ask('find')).bookSearch).toEqual({ with: 'post', browse: false });
        expect(talk(library, ask('find')).chatOpen).toBe(true);
        expect(step(shelved, inRoom(shelved), [{ type: 'pickBook', opens: 'search' }]).bookSearch).toEqual({ with: 'hall', browse: false });
        expect(step(shelved, inRoom(shelved), [{ type: 'pickBook', opens: 'browse' }]).bookSearch).toEqual({ with: 'hall', browse: true });
        // The desk offers the lengths, as before.
        expect(step(shelved, inRoom(shelved), [{ type: 'pickBook' }])).toMatchObject({ choosingBook: true, bookSearch: null });
      });

      it('takes the place of the lengths on offer when the furniture is tapped meanwhile', () => {
        const choosing = step(shelved, inRoom(shelved), [{ type: 'pickBook' }]);
        expect(step(shelved, choosing, [{ type: 'pickBook', opens: 'search' }])).toMatchObject({ choosingBook: false, bookSearch: { with: 'hall', browse: false } });
      });

      it('opens from the furniture only in a room that has it, with nothing else going on', () => {
        expect(step(library, inRoom(library), [{ type: 'pickBook', opens: 'search' }]).bookSearch).toBeNull();
        expect(step(shelved, createVillage(shelved), [{ type: 'pickBook', opens: 'search' }]).bookSearch).toBeNull();
      });

      it('closes, and has the director say calmly that books cannot be had when the search fails', () => {
        const open = step(shelved, inRoom(shelved), [{ type: 'pickBook', opens: 'search' }]);
        expect(step(shelved, open, [{ type: 'closeBookSearch' }]).bookSearch).toBeNull();
        const failed = step(shelved, open, [{ type: 'bookSearchFailed' }]);
        expect(failed).toMatchObject({ bookSearch: null, chatOpen: true, talkingTo: 'hall' });
        expect(step(shelved, createVillage(shelved), [{ type: 'bookSearchFailed' }]).chatOpen).toBe(false);
      });

      it('starts reading a book found, as the library has it, in its language, and only for the first passage', () => {
        const open = talk(library, ask('find'));
        const state = step(library, open, [{ type: 'readFound', title: 'I Malavoglia', language: 'it', minutes: 10 }]);
        expect(state).toMatchObject({ bookSearch: null, chatOpen: false, reading: { with: 'post', minutes: 10, kind: 'passage', book: 'I Malavoglia', language: 'it', stage: 'going' } });

        const reading = step(library, state, [arrive(10), ...ticks(3), { type: 'nextBook' }]);
        expect(reading.reading!.book).toBeUndefined();
        expect(step(library, createVillage(library), [{ type: 'readFound', title: 'x', language: 'it', minutes: 5 }]).reading).toBeNull();
        expect(step(library, open, [{ type: 'readFound', title: 'x', language: 'it', minutes: 7 }]).reading).toBeNull();
      });
    });

    it('walks there, sits, and takes a moment to open the book before the passage opens over the village', () => {
      const asked = talk(library, ask('read-5'), arrive());
      // About half a second to walk the 54 pixels there.
      const seated = step(library, asked, ticks(1));
      expect(seated.sitting.player).toEqual(nearest);
      expect(seated.reading).toMatchObject({ stage: 'opening' });

      const early = step(library, seated, ticks(0.5));
      expect(early.reading!.stage).toBe('opening');

      const opened = step(library, seated, ticks(1.5));
      expect(opened.reading).toMatchObject({ stage: 'open', passage });
    });

    it('goes on opening the book until the passage arrives, and opens it at once when it does', () => {
      const waiting = step(library, talk(library, ask('read-5')), ticks(6));
      expect(waiting.reading).toMatchObject({ stage: 'opening', passage: null });

      expect(step(library, waiting, [arrive()]).reading).toMatchObject({ stage: 'open', passage });
    });

    it('stands where it is, and opens the book there, when no seat is free', () => {
      const standing = room([]);
      const asked = talk(standing, ask('read-5'), arrive());
      const before = asked.player;
      const state = step(standing, asked, ticks(3));

      expect(state.sitting.player).toBeUndefined();
      expect(state.player).toEqual(before);
      expect(state.reading).toMatchObject({ stage: 'open', passage });
    });

    it('stands in the village, where there are no seats, in the same way', () => {
      const state = step(library, step(library, createVillage(library), [{ type: 'tapDirector', id: 'post' }, ask('read-5'), arrive()]), ticks(3));

      expect(state.place).toBeNull();
      expect(state.reading).toMatchObject({ stage: 'open', passage });
    });

    it('wants no other passage than the one it asked for, so an answer to an earlier length is ignored', () => {
      const first = talk(library, ask('read-5'));
      const moved = step(library, first, [{ type: 'move', x: 1, y: 0 }, { type: 'move', x: 0, y: 0 }]);
      expect(moved.reading).toBeNull();

      const again = step(library, moved, [{ type: 'tapDirector', id: 'post' }, ask('read-10'), arrive(5)]);
      expect(again.reading).toMatchObject({ minutes: 10, passage: null });
      expect(step(library, again, [arrive(10)]).reading).toMatchObject({ minutes: 10, passage });
    });

    it('is given up by walking away, or tapping someone, but not once the passage is open', () => {
      const going = talk(library, ask('read-5'), arrive());
      expect(step(library, going, [{ type: 'move', x: 1, y: 0 }]).reading).toBeNull();
      expect(step(library, going, [{ type: 'tapFollower' }]).reading).toBeNull();

      const open = step(library, going, ticks(6));
      expect(open.reading!.stage).toBe('open');
      expect(step(library, open, [{ type: 'move', x: 1, y: 0 }, ...ticks(1)]).reading!.stage).toBe('open');
    });

    it('says calmly that there is none, in the chat opened again, which can ask again', () => {
      const state = step(library, talk(library, ask('read-5')), [arrive(5, null)]);

      expect(state.reading).toBeNull();
      expect(state.chatOpen).toBe(true);
      expect(said(state).at(-1)).toBe('Per ora non riesco ad avere un testo. Riprova più tardi.');
      expect(state.chat!.prompts.map(({ id }) => id)).toContain('read-5');
    });

    it('closes back to the room, where the player stays seated and the chat is shut', () => {
      const open = step(library, talk(library, ask('read-5'), arrive()), ticks(6));
      const state = step(library, open, [{ type: 'closeReading' }]);

      expect(state.reading).toBeNull();
      expect(state.chatOpen).toBe(false);
      expect(state.sitting.player).toEqual(nearest);
    });
  });

  describe('buildings', () => {
    // The hall spans 600-700 on both axes, and the player is 30 x 40.
    it.each([
      ['left', [up(2.5), right(60)], { x: 585, y: 650 }],
      ['right', [right(2.5), up(2.5), left(60)], { x: 715, y: 650 }],
      ['top', [up(4), right(1.5), down(60)], { x: 650, y: 580 }],
      ['bottom', [right(1.5), up(60)], { x: 650, y: 720 }],
    ])('stops the player at the %s wall', (_wall, walks, stop) => {
      const state = run(...walks.flat());

      expect(state.player).toMatchObject(stop);
    });

    it('stops the player at the fountain in the village square', () => {
      // The fountain spans 450-550 x 700-800, right above the spawn point.
      const area = { column: 45, row: 70, columns: 10, rows: 10 };
      const square = { area, image: 'square.png', fountain: { area, image: 'fountain-6f.png' } };
      const withSquare = { ...config, map: { ...config.map, square } };

      const state = step(withSquare, createVillage(withSquare), up(60));

      expect(state.player).toMatchObject({ x: 500, y: 820 });
    });

    it('stops the player at a tree', () => {
      // The tile spans 500-510 x 700-710, right above the spawn point.
      const planted = withTrees({ column: 50, row: 70 });

      const state = step(planted, createVillage(planted), up(60));

      expect(state.player).toMatchObject({ x: 500, y: 730 });
    });

    it('slides the player along a wall pushed at an angle', () => {
      const state = run(...up(2.5), ...right(60), ...walkFor(1, 1, -1));

      expect(state.player.x).toBe(585);
      expect(state.player.y).toBeCloseTo(650 - 100 / Math.SQRT2);
    });

    it('slides sideways along a wall the player is pushed up into', () => {
      const state = run(...right(1.5), ...up(60), ...walkFor(0.5, 1, -1));

      expect(state.player.x).toBeCloseTo(650 + 50 / Math.SQRT2);
      expect(state.player.y).toBe(720);
    });
  });

  describe('buildings added to the configuration', () => {
    it('are solid', () => {
      const grown = { ...config, buildings: [...config.buildings, building('barn', 45, 70)] };

      // The barn spans 450-550 x 700-800, right above the spawn point.
      const state = step(grown, createVillage(grown), up(60));

      expect(state.player).toMatchObject({ x: 500, y: 820 });
    });
  });

  describe('follower', () => {
    it('starts at its spawn point, named by the configuration', () => {
      expect(run().follower).toEqual({ x: 464, y: 948, name: 'Aiutante' });
    });

    it('takes a new name from the configuration, in every language', () => {
      const renamed = { ...config, follower: { ...config.follower, name: 'Rosa' } };

      for (const defaultLanguage of ['it', 'en'] as const) {
        expect(createVillage({ ...renamed, defaultLanguage }).follower.name).toBe('Rosa');
      }
    });

    it('trails the player by the configured distance, however gently the player walks', () => {
      expect(play(config, right(2)).state.follower).toMatchObject({ x: 640, y: 900 });
      expect(play(config, walkFor(10, 0.2, 0)).state.follower.x).toBeCloseTo(640);
    });

    it('keeps up on a diagonal, and stops with the player', () => {
      const walking = play(config, walkFor(4, 1, 1)).state;
      const stopped = play(config, [...walkFor(4, 1, 1), ...walkFor(1, 0, 0)]).state;

      expect(Math.hypot(walking.player.x - walking.follower.x, walking.player.y - walking.follower.y)).toBeCloseTo(60, 0);
      expect(stopped.follower).toEqual(walking.follower);
    });

    it('takes the way the player took round a turn', () => {
      const turning = play(config, [...right(2), ...down(0.3)]).state.follower;
      const after = play(config, [...right(2), ...down(2)]).state.follower;

      expect(turning.y).toBe(900);
      expect(after.x).toBeCloseTo(700);
      expect(after.y).toBeCloseTo(1040);
    });

    it('stops when the player stops', () => {
      const { state } = play(config, [...right(2), ...walkFor(1, 0, 0)]);

      expect(state.follower).toMatchObject({ x: 640, y: 900 });
    });

    it('waits, without a detour, when the player turns back', () => {
      const { state, seen } = play(config, [...right(2), ...left(0.2)]);

      expect(Math.max(...seen.map((follower) => follower.x))).toBeCloseTo(640);
      expect(state.follower.x).toBeCloseTo(640);
    });

    it('is pushed along, never walked onto, when the player walks into it', () => {
      const { state, onTop } = play(config, [...right(2), ...left(2)]);

      expect(onTop).toBe(0);
      expect(state.player.x).toBeCloseTo(500);
      expect(state.follower).toMatchObject({ x: 470, y: 900 });
    });

    it('gets out of the way, without stopping the player, when pinned against an edge', () => {
      const { state, seen, onTop } = play(config, left(6));

      expect(onTop).toBe(0);
      expect(state.player.x).toBe(15);
      expect(seen.every((follower) => follower.x >= 15)).toBe(true);
    });

    // Once round the hall: under it, up its left side, over it.
    const roundTheHall = [...right(1.5), ...up(3), ...left(1), ...up(1.4), ...right(1), ...down(2)];

    it('never enters a building', () => {
      const { seen } = play(config, roundTheHall);

      expect(seen.filter((follower) => insideAny(config, follower))).toEqual([]);
    });

    it('never enters a tree', () => {
      const planted = withTrees({ column: 49, row: 70 }, { column: 52, row: 68 });

      // Up past the first tree, over it and back down on its other side.
      const { seen } = play(planted, [...right(0.3), ...up(2.6), ...left(0.6), ...down(1.5)]);
      const trees = planted.map.trees!.at.map((tile) => areaRect(planted, tileArea(tile)));

      expect(seen.filter((follower) => overlapsAny(planted, follower, trees))).toEqual([]);
    });

    it('follows the player through a narrow gap and catches up', () => {
      // Two buildings 40 pixels apart, above the spawn point.
      const narrow = { ...config, buildings: [building('west', 38, 70), building('east', 52, 70)] };

      const { state, seen } = play(narrow, [...up(4), ...right(1), ...walkFor(2, 0, 0)]);

      expect(seen.filter((follower) => insideAny(narrow, follower))).toEqual([]);
      expect(Math.hypot(state.player.x - state.follower.x, state.player.y - state.follower.y)).toBeLessThan(61);
      expect(state.follower.y).toBeLessThan(700);
    });
  });

  describe('chat', () => {
    const tapFollower: VillageEvent = { type: 'tapFollower' };
    const close: VillageEvent = { type: 'closeChat' };
    const ask = (prompt: string): VillageEvent => ({ type: 'prompt', prompt });
    const mail = [
      { from: 'player', author: 'Giocatrice di prova', text: 'Posta?' },
      { from: 'follower', author: 'Aiutante', text: 'Due lettere finte' },
    ];

    it('is closed until the follower is tapped', () => {
      expect(run().chat).toBeNull();
      expect(run(tapFollower).chat).toEqual({
        name: 'Aiutante',
        close: 'Chiudi',
        prompts: [
          { id: 'mail', text: 'Posta?' },
          { id: 'day', text: 'Oggi?' },
        ],
        messages: [],
      });
    });

    it('closes, and lets the player walk again', () => {
      const state = run(tapFollower, close, ...right(1));

      expect(state.chat).toBeNull();
      expect(state.player.x).toBe(600);
    });

    it('adds the prompt and a reply', () => {
      expect(run(tapFollower, ask('mail')).chat?.messages).toEqual(mail);
    });

    it('accumulates repeated prompts, and keeps them for the next time it opens', () => {
      const state = run(tapFollower, ask('mail'), ask('day'), ask('mail'), close, tapFollower);

      expect(state.chat?.messages.map((message) => message.text)).toEqual([
        'Posta?', 'Due lettere finte', 'Oggi?', 'Niente di vero', 'Posta?', 'Due lettere finte',
      ]);
    });

    it('takes its replies from whatever reply source is configured', () => {
      const replies = () => ({ text: { it: 'Risposta vera', en: 'Real answer' } });
      const real = { ...config, chat: { ...config.chat, replies } };

      const state = step(real, createVillage(real), [tapFollower, ask('day')]);

      expect(state.chat?.messages[1]).toMatchObject({ text: 'Risposta vera' });
    });

    it('ignores a prompt that does not exist, or one sent while closed', () => {
      expect(run(tapFollower, ask('nothing')).chat?.messages).toEqual([]);
      expect(run(ask('mail'), tapFollower).chat?.messages).toEqual([]);
    });

    it('freezes the follower and the player while open', () => {
      // Short of catching up: the follower still has ground to cover.
      const walking = play(config, right(1)).state;
      const frozen = step(config, walking, [tapFollower, ...right(1)]);

      expect(frozen.follower).toEqual(walking.follower);
      expect(frozen.player).toEqual(walking.player);
    });

    it('does not open when the player only bumps into the follower', () => {
      expect(play(config, [...right(2), ...left(2)]).state.chat).toBeNull();
    });
  });

  describe('language', () => {
    it('starts with the painted names in Italian', () => {
      const state = createVillage(config);

      expect(state.captions).toEqual({ buildings: { hall: 'Municipio', post: 'Posta' }, menu: expect.any(Object) });
    });

    it('shows every visible string in the chosen language', () => {
      const state = step(config, createVillage(config, 'en'), [
        { type: 'tap', building: 'hall' },
        { type: 'tapFollower' },
        { type: 'prompt', prompt: 'mail' },
      ]);

      expect(state.language).toBe('en');
      expect(state.player.name).toBe('Test player');
      expect(state.captions).toEqual({ buildings: { hall: 'Town hall', post: 'Post office' }, menu: expect.any(Object) });
      expect(state.chat).toEqual({
        name: 'Aiutante',
        close: 'Close',
        prompts: [{ id: 'mail', text: 'Mail?' }, { id: 'day', text: 'Today?' }],
        messages: [
          { from: 'player', author: 'Test player', text: 'Mail?' },
          { from: 'follower', author: 'Aiutante', text: 'Two made-up letters' },
        ],
      });
    });

    it('restores the saved choice', () => {
      const storage = memoryStorage();
      languageStore(() => storage).save('en');

      const state = createVillage(config, languageStore(() => storage).load());

      expect(state.language).toBe('en');
      expect(state.player.name).toBe('Test player');
    });

    it.each([
      ['nothing is saved', () => memoryStorage()],
      ['the saved value is not a language', () => memoryStorage('fr')],
      ['there is no storage', () => null],
      // As Chrome does when the site is not allowed to store data.
      ['reaching storage throws', () => fail()],
      ['reading it throws', () => ({ getItem: fail, setItem: fail })],
    ])('falls back to the default when %s', (_case, storage: () => KeyValueStorage | null) => {
      const store = languageStore(storage);

      expect(createVillage(config, store.load()).language).toBe('it');
      expect(() => store.save('en')).not.toThrow();
    });
  });

  describe('camera', () => {
    const viewport: VillageEvent = { type: 'viewport', width: 400, height: 800 };

    it('follows the player', () => {
      const state = run(viewport, { type: 'move', x: 1, y: 0 }, { type: 'tick', dtMs: 1000 });

      expect(state.camera).toEqual({ x: 600, y: 900, zoom: 1 });
    });

    it.each([
      ['top left', -1, { x: 200, y: 400 }],
      ['bottom right', 1, { x: 800, y: 1600 }],
    ])('stops at the %s corner of the map', (_corner, direction, stop) => {
      const state = run(
        viewport,
        { type: 'move', x: direction, y: 0 },
        { type: 'tick', dtMs: 60_000 },
        { type: 'move', x: 0, y: direction },
        { type: 'tick', dtMs: 60_000 },
      );

      expect(state.camera).toMatchObject(stop);
    });

    it('keeps everyone where they are when the screen is rotated', () => {
      const before = run(viewport, ...right(1));

      const after = step(config, before, [{ type: 'viewport', width: 800, height: 400 }]);

      expect(after.player).toEqual(before.player);
      expect(after.follower).toEqual(before.follower);
      expect(after.camera).toEqual({ x: 600, y: 900, zoom: 1 });
    });

    it('zooms in rather than show beyond the map on a screen larger than it', () => {
      const state = run({ type: 'viewport', width: 1500, height: 800 });

      // 1000 map pixels stretched over 1500 screen pixels leaves 1000 x 533 of the map in view.
      expect(state.camera).toEqual({ x: 500, y: 900, zoom: 1.5 });
    });
  });
});

/** Walks in frame-sized ticks, keeping every place the follower was. */
function play(village: VillageConfig, walks: VillageEvent[]) {
  let state = createVillage(village);
  const seen = [state.follower];
  // Frames in which the two bodies overlap.
  let onTop = 0;
  for (const event of walks) {
    const frames = event.type === 'tick' ? Math.round(event.dtMs / 20) : 1;
    for (let frame = 0; frame < frames; frame++) {
      state = step(village, state, [event.type === 'tick' ? { type: 'tick', dtMs: 20 } : event]);
      seen.push(state.follower);
      const { player, follower } = state;
      const across = (village.player.width + village.follower.width) / 2 - 1e-6;
      const down = (village.player.height + village.follower.height) / 2 - 1e-6;
      if (Math.abs(player.x - follower.x) < across && Math.abs(player.y - follower.y) < down) onTop++;
    }
  }
  return { state, seen, onTop };
}

function insideAny(village: VillageConfig, follower: { x: number; y: number }) {
  const walls = village.buildings.map((candidate) => areaRect(village, candidate.area));
  return overlapsAny(village, follower, walls);
}

function overlapsAny(village: VillageConfig, { x, y }: { x: number; y: number }, walls: ReturnType<typeof areaRect>[]) {
  const { width, height } = village.follower;
  // A hair of tolerance, for rounding along the walls.
  return walls.some((wall) => {
    return (
      x + width / 2 > wall.x + 1e-6 &&
      x - width / 2 < wall.x + wall.width - 1e-6 &&
      y + height / 2 > wall.y + 1e-6 &&
      y - height / 2 < wall.y + wall.height - 1e-6
    );
  });
}

describe('fence and gate', () => {
  // The fence runs around pixels 400-600 x 850-950, with the player inside at 500, 900.
  const fenced: VillageConfig = {
    ...config,
    map: {
      ...config.map,
      fence: { area: { column: 40, row: 85, columns: 20, rows: 10 } },
      gate: { at: { x: 500, y: 950 }, width: 60, height: 50, opening: 30, closedImage: 'closed.png', openImage: 'open.png' },
    },
  };
  const walk = (events: VillageEvent[]) => step(fenced, createVillage(fenced), events);

  it('stops the player at each side of the fence', () => {
    expect(walk(left(5)).player.x).toBe(425);
    expect(walk(right(5)).player.x).toBe(575);
    expect(walk(up(5)).player.y).toBe(880);
  });

  it('stops the player at the closed gate', () => {
    expect(walk(down(5)).player.y).toBe(920);
  });

  it('lets the player through the gate once it is open', () => {
    const state = walk([{ type: 'toggleGate' }, ...down(2)]);

    expect(state.gateOpen).toBe(true);
    expect(state.player.y).toBeGreaterThan(950);
  });

  it('keeps the posts of an open gate solid', () => {
    const open = walk([{ type: 'toggleGate' }, { type: 'move', x: 0, y: 0 }]);
    const state = step(fenced, { ...open, player: { ...open.player, x: 480, y: 900 } }, down(5));

    expect(state.player.y).toBe(920);
  });

  it('closes the gate again on a second tap, unless someone is standing in it', () => {
    const clear = (events: VillageEvent[]) => {
      const start = createVillage(fenced);
      return step(fenced, { ...start, follower: { ...start.follower, x: 450, y: 880 } }, events);
    };
    expect(clear([{ type: 'toggleGate' }, { type: 'toggleGate' }]).gateOpen).toBe(false);
    const start = createVillage(fenced);
    const inside = step(fenced, { ...start, follower: { ...start.follower, x: 450, y: 880 } }, [{ type: 'toggleGate' }]);
    const standing = { ...inside, player: { ...inside.player, x: 500, y: 940 } };
    expect(step(fenced, standing, [{ type: 'toggleGate' }]).gateOpen).toBe(true);
  });

  it('starts with the gate closed, and tapping with no gate changes nothing else', () => {
    expect(createVillage(fenced).gateOpen).toBe(false);
    expect(step(config, createVillage(config), [{ type: 'toggleGate' }]).player).toEqual(createVillage(config).player);
  });
});

describe('names shown by a tap', () => {
  const tick = (ms: number): VillageEvent => ({ type: 'tick', dtMs: ms });

  it('starts with no name on show', () => {
    expect(createVillage(config).named).toEqual({});
  });

  it('shows the name of a tapped building, a director and the follower', () => {
    expect(run({ type: 'tap', building: 'hall' }).named).toEqual({ hall: 3000 });
    const director = { id: 'post', name: 'Posta-san', sheet: 'director.png', width: 30, height: 40, position: { x: 600, y: 900 }, chat: config.chat };
    const withDirector = { ...config, directors: [director] };
    expect(step(withDirector, createVillage(withDirector), [{ type: 'tapDirector', id: 'post' }]).named).toEqual({ post: 3000 });
    expect(run({ type: 'tapFollower' }).named).toEqual({ follower: 3000 });
  });

  it('keeps each name for its own time, then takes it away', () => {
    const state = run({ type: 'tap', building: 'hall' }, tick(2000), { type: 'tapFollower' }, tick(500));

    expect(state.named).toEqual({ hall: 500, follower: 2500 });
    expect(step(config, state, [tick(600)]).named).toEqual({ follower: 1900 });
  });

  it('ignores a tap on something that is not a building', () => {
    expect(run({ type: 'tap', building: 'nowhere' }).named).toEqual({});
  });

  it('starts the time over when the same one is tapped again', () => {
    expect(run({ type: 'tap', building: 'hall' }, tick(2000), { type: 'tap', building: 'hall' }).named).toEqual({ hall: 3000 });
  });

  it('counts the time down under the chat too', () => {
    expect(run({ type: 'tapFollower' }, tick(1000)).named).toEqual({ follower: 2000 });
  });

  it('shows no names when they are switched off', () => {
    const off = { ...config, nameMs: 0 };

    expect(step(off, createVillage(off), [{ type: 'tap', building: 'hall' }, { type: 'tapFollower' }]).named).toEqual({});
  });
});

describe('a room behind a door', () => {
  const strip = (name: string) => ({ left: name + '-l.png', mid: name + '-m.png', right: name + '-r.png', endWidth: 10, midWidth: 20, height: 30 });
  const piece = { image: 'p.png', size: { width: 10, height: 10 } };
  const kit: TableKit = {
    table: strip('table'),
    rug: strip('rug'),
    chairs: { north: piece, south: piece, headWest: piece, headEast: piece },
    notepad: piece,
    centerpiece: piece,
    tableTop: 150,
    rugTop: 140,
    centreX: 200,
    maxDirectors: 14,
  };
  // The hall is at pixels 600-700 x 600-700; its door is the middle 40 of its front.
  const housed: VillageConfig = {
    ...config,
    buildings: [
      {
        ...building('hall', 60, 60),
        interior: {
          image: 'room.png',
          size: { width: 400, height: 300 },
          door: { x: 30, width: 40 },
          entry: { x: 200, y: 250 },
          exit: { x: 180, y: 275, width: 40, height: 25 },
          walls: [{ x: 0, y: 0, width: 400, height: 100 }],
          kit,
        },
      },
    ],
    player: { ...config.player, spawn: { x: 650, y: 800 } },
  };
  const walk = (events: VillageEvent[], from = createVillage(housed)) => step(housed, from, events);
  const inside = () => walk(up(2));

  it('starts in the village', () => {
    expect(createVillage(housed).place).toBeNull();
  });

  it('goes into the room on walking up into the door', () => {
    const state = inside();

    expect(state.place).toBe('hall');
    expect(state.player).toMatchObject({ x: 200, y: 250 });
    expect(state.follower).toMatchObject({ y: 250 });
  });

  it('stays out when walking into the wall beside the door', () => {
    const beside = { ...createVillage(housed), player: { ...createVillage(housed).player, x: 610, y: 800 } };

    expect(walk(up(2), beside).place).toBeNull();
  });

  it('keeps the player in the room, and out of the table and the walls', () => {
    expect(walk(left(10), inside()).player.x).toBe(15);
    expect(walk(up(10), inside()).player.y).toBeGreaterThanOrEqual(120);
  });

  it('frames the camera on the room, not on the village', () => {
    const state = walk([{ type: 'viewport', width: 400, height: 300 }, { type: 'tick', dtMs: 16 }], inside());

    expect(state.camera).toMatchObject({ x: 200, y: 150, zoom: 1 });
  });

  it('draws back to show the whole table when the player sits at it on a narrow screen', () => {
    const narrow: VillageEvent = { type: 'viewport', width: 100, height: 300 };
    const standing = walk([narrow, { type: 'tick', dtMs: 16 }], inside());
    // The west head is 16 clear of the table's end, which is at 180 with no director to widen it.
    const head = { ...standing.player, x: 164, y: 164 };
    const seated = walk([{ type: 'move', x: 0, y: 0 }, { type: 'tick', dtMs: 16 }], { ...standing, player: head });

    expect(seated.sitting.player).toBeDefined();
    const { x, zoom } = seated.camera;
    // The view is wide enough for all of the table, from the west head's chair to the east head's.
    expect(zoom).toBeLessThan(1);
    expect(x).toBe(200);
    expect(100 / zoom).toBeGreaterThanOrEqual(40 + 2 * 3 + 2 * 12);
  });

  it('goes back out on walking into the exit, below the door', () => {
    const state = walk(down(2), inside());

    expect(state.place).toBeNull();
    expect(state.player).toMatchObject({ x: 650, y: 724 });
  });

  it('sizes the table for the directors of the houses, not the residents', () => {
    const director = (id: string, resident?: true) => ({
      chat: config.chat, id, name: id, sheet: 's.png', width: 30, height: 40, position: { x: 1, y: 1 }, ...(resident ? { resident } : {}),
    });
    const crowded = { ...housed, directors: [director('a'), director('b'), director('guard', true)] };
    // Two directors make a table 180-220 wide; a third seat would make it 170-230 and block x = 240.
    const start = { ...createVillage(crowded), place: 'hall', player: { ...createVillage(crowded).player, x: 240, y: 125 } };
    const state = step(crowded, start, [{ type: 'move', x: 0, y: 1 }, { type: 'tick', dtMs: 1000 }]);

    expect(state.player.y).toBeGreaterThan(150);
  });

  describe('a director who stays in the room', () => {
    const director = { chat: config.chat, id: 'weather', name: 'Nuvola', sheet: 's.png', width: 30, height: 40, position: { x: 200, y: 200 }, place: 'hall' };
    const withDirector = { ...housed, directors: [director] };

    it('is in the way inside the room', () => {
      const state = step(withDirector, step(withDirector, createVillage(withDirector), up(2)), up(10));

      expect(state.place).toBe('hall');
      // The player's top meets the director's bottom.
      expect(state.player.y).toBeCloseTo(240);
    });

    it('is not in the way in the village, whatever the room pixels say', () => {
      const out = { ...withDirector, directors: [{ ...director, position: { x: 500, y: 850 } }] };
      const start = { ...createVillage(out), player: { ...createVillage(out).player, x: 500, y: 900 } };
      const state = step(out, start, up(1));

      expect(state.player.y).toBeCloseTo(800);
    });
  });

  it('can have no table, for a room that does not meet', () => {
    const { kit: _table, ...bare } = housed.buildings[0]!.interior!;
    const open = { ...housed, buildings: [{ ...housed.buildings[0]!, interior: bare }] };
    const start = { ...createVillage(open), place: 'hall', player: { ...createVillage(open).player, x: 200, y: 200 } };
    const state = step(open, start, [{ type: 'move', x: 0, y: -1 }, { type: 'tick', dtMs: 700 }]);

    // Where the table would stand, the player walks through, up to the wall.
    expect(state.player.y).toBeLessThan(150);
    expect(state.player.y).toBeGreaterThanOrEqual(120);
  });
});

function memoryStorage(saved?: string): KeyValueStorage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => saved ?? items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

function fail(): never {
  throw new Error('storage is blocked');
}

function run(...events: VillageEvent[]) {
  return step(config, createVillage(config), events);
}

function withTrees(...at: { column: number; row: number }[]): VillageConfig {
  return { ...config, map: { ...config.map, trees: { image: 'tree.png', at } } };
}

function building(id: string, column: number, row: number) {
  const area = { column, row, columns: 10, rows: 10 };
  return { id, area, image: `${id}.png`, nameKey: `${id}.name` };
}

function walkFor(seconds: number, x: number, y: number): VillageEvent[] {
  return [
    { type: 'move', x, y },
    { type: 'tick', dtMs: seconds * 1000 },
  ];
}

function left(seconds: number) {
  return walkFor(seconds, -1, 0);
}

function right(seconds: number) {
  return walkFor(seconds, 1, 0);
}

function up(seconds: number) {
  return walkFor(seconds, 0, -1);
}

function down(seconds: number) {
  return walkFor(seconds, 0, 1);
}

describe('snow', () => {
  const snowy: VillageConfig = {
    ...config,
    map: {
      ...config.map,
      snow: {
        ground: 'g.png',
        trees: 't.png',
        fountain: 'f.png',
        buildings: {},
        snowmen: { image: 's.png', frame: { width: 32, height: 48 }, at: [{ column: 50, row: 70, frame: 0 }] },
        piles: { image: 'p.png', frame: { width: 24, height: 14 }, at: [] },
        footprints: { image: 'fp.png', frame: { width: 12, height: 12 }, stride: 16, lifetimeMs: 2500, max: 8 },
      },
    },
  };

  it('stops the player at a snowman', () => {
    // The tile spans 500-510 x 700-710, right above the spawn point.
    const state = step(snowy, createVillage(snowy), up(60));

    expect(state.player).toMatchObject({ x: 500, y: 730 });
  });

  it('finds the tile of a point, and whether it is paved', () => {
    const paved = { ...config, map: { ...config.map, paths: [{ column: 3, row: 4, columns: 1, rows: 2 }] } };
    const at = tileAt(paved, { x: 35, y: 45 });

    expect(at).toEqual({ column: 3, row: 4 });
    expect(isPaved(paved, at)).toBe(true);
    expect(isPaved(paved, { column: 4, row: 4 })).toBe(false);
  });
});

describe('lawnAt', () => {
  const lawn: VillageConfig = {
    ...config,
    map: { ...config.map, paths: [{ column: 3, row: 4, columns: 1, rows: 2 }], trees: { image: 't.png', at: [{ column: 8, row: 8 }] } },
  };

  it('is grass that is free', () => {
    expect(lawnAt(lawn, { x: 150, y: 150 })).toBe(true);
  });

  it('is not a path, a tree or a building', () => {
    expect(lawnAt(lawn, { x: 35, y: 45 })).toBe(false);
    expect(lawnAt(lawn, { x: 85, y: 85 })).toBe(false);
    expect(lawnAt(lawn, { x: 650, y: 650 })).toBe(false);
  });
});

describe('the newspaper', () => {
  // The hall at pixels 600-700 x 600-700, whose room has a pile of newspapers.
  const cafe: VillageConfig = {
    ...config,
    buildings: [{ ...building('hall', 60, 60), interior: { image: 'room.png', size: { width: 400, height: 300 }, door: { x: 30, width: 40 }, entry: { x: 200, y: 250 }, exit: { x: 180, y: 275, width: 40, height: 25 }, walls: [{ x: 0, y: 0, width: 400, height: 100 }], newspapers: { x: 0, y: 0, width: 60, height: 40 } } }],
    player: { ...config.player, spawn: { x: 650, y: 800 } },
  };
  const inside = () => step(cafe, createVillage(cafe), up(2));
  const pick: VillageEvent = { type: 'pickNewspaper' };
  const wait: VillageEvent[] = Array.from({ length: 20 }, () => ({ type: 'tick' as const, dtMs: 100 }));
  const picked = () => step(cafe, inside(), [pick]);
  const opened = () => step(cafe, picked(), wait);
  const lowered = () => step(cafe, opened(), [{ type: 'closeNewspaper' }]);

  it('is unfolded in the hand first, and then opens over the village', () => {
    expect(inside().newspaper).toBeNull();
    expect(inside().papers).toEqual([]);
    expect(picked().newspaper).toEqual({ news: null, stage: 'unfolding', ms: 0 });
    expect(picked().papers).toEqual(['player', 'follower']);
    expect(opened().newspaper).toMatchObject({ stage: 'open' });
  });

  const news: News = { city: 'Roma', headlines: [{ title: 'A Roma nevica', source: 'Il Post', link: 'https://x.example/', published: '2026-12-22T09:00:00.000Z' }] };

  it('shows the news that arrive, or that there are none', () => {
    expect(step(cafe, opened(), [{ type: 'news', news }]).newspaper).toMatchObject({ news });
    expect(step(cafe, opened(), [{ type: 'news', news: null }]).newspaper).toMatchObject({ news: 'unavailable' });
  });

  it('stays in the hand once closed, and opens again at once from the pile', () => {
    const closed = step(cafe, opened(), [{ type: 'news', news }, { type: 'closeNewspaper' }]);

    expect(closed.newspaper).toMatchObject({ news, stage: 'lowered' });
    expect(closed.papers).toEqual(['player', 'follower']);
    expect(step(cafe, closed, [pick]).newspaper).toMatchObject({ news, stage: 'open' });
  });

  it('asks again for news that could not be had', () => {
    const closed = step(cafe, opened(), [{ type: 'news', news: null }, { type: 'closeNewspaper' }]);

    expect(step(cafe, closed, [pick]).newspaper).toMatchObject({ news: null, stage: 'open' });
  });

  it('is put back on walking off, also while being unfolded', () => {
    for (const before of [picked(), lowered()]) {
      const after = step(cafe, before, [{ type: 'move', x: 1, y: 0 }]);

      expect(after.newspaper).toBeNull();
      expect(after.papers).toEqual([]);
    }
  });

  it('keeps the player still while open, even one who was walking', () => {
    const walking = step(cafe, inside(), [{ type: 'move', x: 1, y: 0 }, pick, ...wait]);
    const later = step(cafe, walking, [{ type: 'tick', dtMs: 500 }, { type: 'move', x: -1, y: 0 }, { type: 'tick', dtMs: 500 }]);

    expect(later.player).toEqual(walking.player);
    expect(later.newspaper).toMatchObject({ stage: 'open' });
  });

  it('is not hurried by a second tap on the pile', () => {
    expect(step(cafe, picked(), [pick]).newspaper).toMatchObject({ stage: 'unfolding' });
  });

  it('does not open over a chat started while it was being unfolded', () => {
    const state = step(cafe, picked(), [{ type: 'tapFollower' }, ...wait]);

    expect(state.newspaper).toMatchObject({ stage: 'lowered' });
  });

  it('is not to be had outdoors, or with the chat open', () => {
    expect(step(cafe, createVillage(cafe), [pick]).newspaper).toBeNull();
    expect(step(cafe, inside(), [{ type: 'tapFollower' }, pick]).newspaper).toBeNull();
  });
});

describe('ordering at the café', () => {
  const cup = { x: 120, y: 190, depth: 200 };
  const seat: Seat = { at: { x: 100, y: 200 }, facing: 'right', figure: { x: 100, y: 220, depth: 220 }, cup };
  // The café at pixels 600-700 x 600-700, whose room has a menu and one seat.
  const cafe: VillageConfig = {
    ...config,
    buildings: [{ ...building('hall', 60, 60), interior: { image: 'room.png', size: { width: 400, height: 300 }, door: { x: 30, width: 40 }, entry: { x: 200, y: 250 }, exit: { x: 180, y: 275, width: 40, height: 25 }, walls: [{ x: 0, y: 0, width: 400, height: 100 }], visitSeats: [seat], menu: { area: { x: 0, y: 0, width: 60, height: 40 }, names: [] } } }],
    player: { ...config.player, spawn: { x: 650, y: 800 } },
  };
  const inside = () => step(cafe, createVillage(cafe), up(2));
  const tap: VillageEvent = { type: 'pickMenu' };
  const wait: VillageEvent[] = Array.from({ length: 20 }, () => ({ type: 'tick' as const, dtMs: 100 }));
  const ordered = (item: 'matcha' | 'icecream' = 'matcha') => step(cafe, inside(), [tap, { type: 'order', item }]);
  const served = () => step(cafe, ordered(), wait);

  it('offers the menu when it is tapped in the café', () => {
    expect(inside().choosingOrder).toBe(false);
    expect(step(cafe, inside(), [tap]).choosingOrder).toBe(true);
    expect(step(cafe, inside(), [tap, { type: 'closeOrder' }]).choosingOrder).toBe(false);
  });

  it('is not to be had outdoors, or with the chat open', () => {
    expect(step(cafe, createVillage(cafe), [tap]).choosingOrder).toBe(false);
    expect(step(cafe, inside(), [{ type: 'tapFollower' }, tap]).choosingOrder).toBe(false);
    expect(step(cafe, inside(), [{ type: 'order', item: 'matcha' }]).order).toBeNull();
  });

  it('gives up the menu on walking off', () => {
    expect(step(cafe, inside(), [tap, { type: 'move', x: 1, y: 0 }]).choosingOrder).toBe(false);
  });

  it('is served by the director first, and then had by the player and the chief of staff', () => {
    expect(ordered().choosingOrder).toBe(false);
    expect(ordered().order).toMatchObject({ player: 'matcha', ms: 0 });
    expect(ordered().served).toEqual({});
    expect(served().served.player).toBe('matcha');
    expect(served().served.follower).toBeDefined();
    expect(served().served.follower).not.toBe('matcha');
  });

  it('can be ice cream', () => {
    expect(step(cafe, ordered('icecream'), wait).served.player).toBe('icecream');
  });

  it('is replaced by ordering again', () => {
    const again = step(cafe, served(), [tap, { type: 'order', item: 'icecream' }, ...wait]);

    expect(again.served.player).toBe('icecream');
  });

  it('is kept while walking about the café, and goes on leaving', () => {
    const walked = step(cafe, served(), left(0.5));

    expect(walked.place).toBe('hall');
    expect(walked.served.player).toBe('matcha');

    const gone = step(cafe, walked, [...right(0.5), ...down(2)]);
    expect(gone.place).toBeNull();
    expect(gone.order).toBeNull();
    expect(gone.served).toEqual({});
  });
});

describe('ordering again at the café', () => {
  const cafe: VillageConfig = {
    ...config,
    buildings: [{ ...building('hall', 60, 60), interior: { image: 'room.png', size: { width: 400, height: 300 }, door: { x: 30, width: 40 }, entry: { x: 200, y: 250 }, exit: { x: 180, y: 275, width: 40, height: 25 }, walls: [], menu: { area: { x: 0, y: 0, width: 60, height: 40 }, names: [] } } }],
    player: { ...config.player, spawn: { x: 650, y: 800 } },
  };

  it('keeps what was had until the new order is served', () => {
    const served = step(cafe, createVillage(cafe), [...up(2), { type: 'pickMenu' }, { type: 'order', item: 'matcha' }, { type: 'tick', dtMs: SERVING_MS }]);
    const again = step(cafe, served, [{ type: 'pickMenu' }, { type: 'order', item: 'lemonade' }]);

    expect(again.served).toEqual(served.served);
    expect(step(cafe, again, [{ type: 'tick', dtMs: SERVING_MS }]).served.player).toBe('lemonade');
  });
});
