// Native image conversion for the desktop app (replaces the optional Express
// server). Mirrors server/src/services/imageService.js.
const sharp = require('sharp');

const MAX_PIXELS = 150_000_000;
const MAX_BYTES = 200 * 1024 * 1024;
const FORMATS = ['png', 'jpeg', 'webp'];

sharp.cache({ memory: 256, files: 0 });

/**
 * Convert an image the browser engine cannot decode (TIFF, HEIF, ...) into a
 * browser-friendly format. Applies EXIF orientation and strips metadata.
 * @param {Uint8Array} data
 * @param {{ format?: string, maxSize?: number, quality?: number }} opts
 * @returns {Promise<{ data: Uint8Array, mime: string, width: number, height: number }>}
 */
async function convertImage(data, opts = {}) {
  if (!(data instanceof Uint8Array) || !data.byteLength) throw new Error('No image data.');
  if (data.byteLength > MAX_BYTES) throw new Error('Image is too large.');
  const format = FORMATS.includes(opts.format) ? opts.format : opts.format === 'jpg' ? 'jpeg' : 'png';
  const quality = Number.isInteger(opts.quality) && opts.quality >= 1 && opts.quality <= 100 ? opts.quality : 90;
  const maxSize = Number.isInteger(opts.maxSize) && opts.maxSize >= 16 && opts.maxSize <= 16384 ? opts.maxSize : null;

  const input = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const open = () => sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error', animated: false });
  const meta = await open().metadata().catch(() => null);
  if (!meta?.width || !meta?.height) throw new Error('The file could not be read as an image.');

  let pipeline = open().rotate();
  if (maxSize) pipeline = pipeline.resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true });
  if (format === 'jpeg') pipeline = pipeline.flatten({ background: '#ffffff' }).jpeg({ quality, mozjpeg: true });
  else if (format === 'webp') pipeline = pipeline.webp({ quality });
  else pipeline = pipeline.png({ compressionLevel: 6 });
  const { data: out, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return {
    data: new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
    mime: format === 'jpeg' ? 'image/jpeg' : `image/${format}`,
    width: info.width,
    height: info.height,
  };
}

module.exports = { convertImage };
