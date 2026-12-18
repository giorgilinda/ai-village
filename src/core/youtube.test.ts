import { describe, expect, it } from 'vitest';
import { playlistIdFrom } from './youtube';

const ID = 'PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG';

describe('the playlist of a YouTube link', () => {
  it.each([
    `https://www.youtube.com/playlist?list=${ID}`,
    `https://youtube.com/playlist?list=${ID}&si=abc`,
    `https://m.youtube.com/playlist?list=${ID}`,
    `https://music.youtube.com/playlist?list=${ID}`,
    `https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=${ID}&index=2`,
    `https://youtu.be/dQw4w9WgXcQ?list=${ID}`,
    `  www.youtube.com/playlist?list=${ID}  `,
  ])('is read from %s', (link) => {
    expect(playlistIdFrom(link)).toBe(ID);
  });

  it.each([
    '',
    'my songs',
    ID,
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/playlist?list=',
    'https://www.youtube.com/playlist?list=a b<script>',
    `https://example.com/playlist?list=${ID}`,
    `https://youtube.com.example.com/playlist?list=${ID}`,
    `https://www.youtube.com/channel/abc?list=${ID}`,
    `ftp://www.youtube.com/playlist?list=${ID}`,
    // Watch later and liked videos are private to their owner, and cannot be embedded.
    'https://www.youtube.com/playlist?list=WL',
  ])('is not in "%s"', (link) => {
    expect(playlistIdFrom(link)).toBeNull();
  });
});
