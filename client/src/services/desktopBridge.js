// Access to the Electron preload API (desktop/src/preload.js). In a normal
// browser `desktop` is null and every caller falls back to web behaviour.
export const desktop = typeof window !== 'undefined' && window.imagetagDesktop?.isDesktop ? window.imagetagDesktop : null;
export const isDesktop = !!desktop;

const EXT_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  heic: 'image/heic',
  heif: 'image/heif',
  itag: 'application/x-imagetag',
};

/** Turn a { name, data } payload from the main process into a File. */
export function payloadToFile({ name, data }) {
  const ext = String(name).split('.').pop().toLowerCase();
  return new File([data], name, { type: EXT_MIME[ext] || '' });
}
