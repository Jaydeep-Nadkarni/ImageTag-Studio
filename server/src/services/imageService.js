import sharp from 'sharp';
import { config } from '../utils/config.js';
import { HttpError } from '../utils/validate.js';

sharp.cache({ memory: 256, files: 0 });

function open(buffer) {
  return sharp(buffer, { limitInputPixels: config.maxPixels, failOn: 'error', animated: false });
}

export async function readMetadata(buffer) {
  try {
    const m = await open(buffer).metadata();
    if (!m.width || !m.height) throw new Error('no dimensions');
    return { format: m.format, width: m.width, height: m.height, hasAlpha: !!m.hasAlpha, orientation: m.orientation || 1 };
  } catch {
    throw new HttpError(422, 'The file could not be read as an image.', 'unreadable_image');
  }
}

/**
 * Convert / resize an image. Applies EXIF orientation so the browser shows
 * the photo upright, and strips metadata from the output.
 */
export async function processImage(buffer, { format, maxSize, quality, rotate }) {
  await readMetadata(buffer);
  let pipeline = open(buffer).rotate(); // auto-orient from EXIF
  if (rotate) pipeline = pipeline.rotate(rotate);
  if (maxSize) pipeline = pipeline.resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true });
  if (format === 'jpeg') pipeline = pipeline.flatten({ background: '#ffffff' }).jpeg({ quality, mozjpeg: true });
  else if (format === 'webp') pipeline = pipeline.webp({ quality });
  else pipeline = pipeline.png({ compressionLevel: 6 });
  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
  return { data, info, mime: format === 'jpeg' ? 'image/jpeg' : `image/${format}` };
}

export async function generateThumbnail(buffer, { size, quality }) {
  await readMetadata(buffer);
  const { data, info } = await open(buffer)
    .rotate()
    .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality })
    .toBuffer({ resolveWithObject: true });
  return { data, info };
}

export function capabilities() {
  const f = sharp.format;
  const can = (k) => !!(f[k] && f[k].input && (f[k].input.buffer || f[k].input.file));
  return {
    input: ['jpeg', 'png', 'webp', 'gif', 'tiff', 'avif', 'heif', 'svg'].filter(can),
    output: ['png', 'jpeg', 'webp'],
    sharp: sharp.versions,
  };
}
