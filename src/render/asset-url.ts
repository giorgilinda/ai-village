/** The built address of each image in src/assets; the preview is only a reference for the look. */
const urls = import.meta.glob<string>(['../assets/*.png', '!../assets/preview-layout.png'], {
  eager: true,
  query: '?url',
  import: 'default',
});

export function assetUrl(name: string): string {
  const url = urls[`../assets/${name}`];
  if (!url) throw new Error(`No image ${name} in src/assets`);
  return url;
}
