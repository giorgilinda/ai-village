// A YouTube playlist's link, as the owner pastes it. The player itself is the renderer's.

/** The host, the path and the query of a link, whose start is often left off when copied. The core has no URL. */
const LINK = /^(?:https?:\/\/)?([^/?#\s:@]+)(\/[^?#\s]*)?\?([^#\s]*)(?:#\S*)?$/i;

const HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'];

/** The id of the playlist a link is to, or none if it is not a link to a YouTube playlist. */
export function playlistIdFrom(link: string): string | null {
  const [, host = '', path = '', query = ''] = LINK.exec(link.trim()) ?? [];
  // A playlist has its own page, and also comes along with one of its videos.
  const onYouTube = HOSTS.includes(host.toLowerCase()) && (path === '/playlist' || path === '/watch');
  if (!onYouTube && host.toLowerCase() !== 'youtu.be') return null;
  const id = query.split('&').find((part) => part.startsWith('list='))?.slice('list='.length);
  return id && /^[\w-]{10,}$/.test(id) ? id : null;
}
