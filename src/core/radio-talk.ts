// What the radio director says: a hello, what is playing, and a station to try; her quiz is in quiz.ts. Only words:
// nothing here plays or stops.

import type { Reply, ReplySource } from './chat';
import { startRadio, type RadioState, type Station } from './radio';

/** The questions to ask, by the id the chat uses. */
export const RADIO_QUESTIONS = ['radio-hello', 'radio-playing', 'radio-suggest', 'radio-quiz'] as const;

/** A video of the playlist, as YouTube names it and its channel. */
export interface Song {
  title: string;
  author: string;
}

/** What the radio is doing, and what it has to offer. */
export interface RadioNews {
  state: RadioState;
  /** The playlist's current one, if YouTube says. */
  song: Song | null;
  /** The last station heard. */
  last: Station | null;
  /** The city's stations, or the backups; none before the lookup. */
  offered: Station[];
  /** Whether they are the city's own, and not the backups. */
  local: boolean;
}

export const SILENT_RADIO: RadioNews = {
  state: startRadio({ source: 'stream', shuffle: false, station: null, volume: 0 }),
  song: null,
  last: null,
  offered: [],
  local: false,
};

const reply = (it: string, en: string): Reply => ({ text: { it, en } });

const HELLO = reply(
  'Ciao, qui si va in onda! Chiedimi cosa suona o quale stazione ti consiglio, oppure facciamo un quiz musicale: le domande sono solo in inglese.',
  'Hello, we are on air! Ask me what is playing or which station I suggest, or shall we play a music quiz?',
);

/** The channels YouTube makes for an artist's music are named after them, with this at the end. */
const ARTIST_CHANNEL = / - Topic$/;

function songPlaying(song: Song | null): Reply {
  if (!song) return reply('In onda ora: la tua playlist di YouTube.', 'Now playing: your YouTube playlist.');
  const { title, author } = song;
  const artist = ARTIST_CHANNEL.test(author) ? author.replace(ARTIST_CHANNEL, '') : null;
  return reply(
    `In onda ora: “${title}”${artist ? ` di ${artist}` : ''}, dalla tua playlist di YouTube.`,
    `Now playing: “${title}”${artist ? ` by ${artist}` : ''}, from your YouTube playlist.`,
  );
}

function playing({ state: { on, held, source, status, station }, song }: RadioNews): Reply {
  if (!on) return reply('Adesso non suona niente.', 'Nothing is playing right now.');
  if (held) return reply('Per ora la radio fa silenzio.', 'The radio is quiet for now.');
  if (source === 'youtube') {
    return status === 'playing'
      ? songPlaying(song)
      : reply('Mi sto collegando alla tua playlist di YouTube.', 'I am connecting to your YouTube playlist.');
  }
  // A radio that is on a stream has its station.
  const { name } = station!;
  return status === 'playing' ? reply(`In onda ora: ${name}.`, `Now playing: ${name}.`) : reply(`Mi sto collegando a ${name}.`, `I am connecting to ${name}.`);
}

function suggestion({ state, last, offered, local }: RadioNews): Reply {
  // Something else than what the player heard last, has on, or has just seen fail.
  const tried = state.source === 'stream' && (state.on || state.status === 'failed') ? state.station : null;
  const pick = offered.find(({ url }) => url !== last?.url && url !== tried?.url) ?? offered[0];
  if (!pick) return reply('Sto cercando le stazioni: chiedimelo di nuovo tra un attimo.', 'I am looking for stations: ask me again in a moment.');
  if (!local) {
    return reply(`Ora non riesco ad avere le stazioni della zona. Intanto prova ${pick.name}.`, `I can't get the local stations right now. Meanwhile, try ${pick.name}.`);
  }
  return reply(`Ti consiglio ${pick.name}, tra le più ascoltate qui intorno.`, `I suggest ${pick.name}, one of the most listened to around here.`);
}

/** Answers for the radio director. The radio is asked for its news at each question. */
export function radioReplies(news: () => RadioNews): ReplySource {
  return (question) => {
    switch (question) {
      case 'radio-playing':
        return playing(news());
      case 'radio-suggest':
        return suggestion(news());
      default:
        return HELLO;
    }
  };
}
