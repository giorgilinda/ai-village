/** The built address of each image in src/assets; the previews are only a reference for the look. */
const urls = import.meta.glob<string>(['../assets/*.png', '!../assets/preview-layout.png', '!../assets/cafe-room-v2-preview.png'], {
  eager: true,
  query: '?url',
  import: 'default',
});

/** The same for the sounds, which are kept as mp3 files. */
const soundUrls = import.meta.glob<string>('../assets/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function assetUrl(name: string): string {
  const url = urls[`../assets/${name}`];
  if (!url) throw new Error(`No image ${name} in src/assets`);
  return url;
}

/** `name` is the file's, without the `.mp3`. */
export function soundUrl(name: string): string {
  const url = soundUrls[`../assets/${name}.mp3`];
  if (!url) throw new Error(`No sound ${name} in src/assets`);
  return url;
}
