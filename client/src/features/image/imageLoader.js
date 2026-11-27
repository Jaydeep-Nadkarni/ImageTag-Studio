import { LIMITS, SUPPORTED_IMAGE_MIME } from '@shared/schemas/constants.js';
import { canvasToBlob } from '@/utils/file.js';
import { processImageOnServer } from '@/services/apiClient.js';
import { isDesktop } from '@/services/desktopBridge.js';

const EXT_TO_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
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
};

export const ACCEPT_ATTR = 'image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.svg,.tif,.tiff,.heic,.heif';

export class ImageImportError extends Error {}

export function guessMime(file) {
  if (file.type) return file.type;
  const ext = (file.name || '').split('.').pop()?.toLowerCase();
  return EXT_TO_MIME[ext] || '';
}

/** Decode a blob into an HTMLImageElement using an object URL. Caller owns the URL. */
export async function decodeBlob(blob) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageImportError('The image could not be decoded. The file may be corrupt or unsupported.');
  }
  return { img, url, width: img.naturalWidth, height: img.naturalHeight };
}

async function rasterizeSvg(file) {
  const { img, url, width, height } = await decodeBlob(file);
  try {
    let w = width || 1600;
    let h = height || 1200;
    const scale = Math.max(1, 2000 / Math.max(w, h));
    w = Math.round(w * scale);
    h = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    return await canvasToBlob(canvas, 'image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Validate an uploaded file and return a browser-decodable blob with metadata.
 * Falls back to the optional server for formats browsers can't decode.
 */
export async function prepareImageFile(file) {
  if (!file) throw new ImageImportError('No file selected.');
  if (file.size > LIMITS.maxImageBytes) {
    throw new ImageImportError(`File is too large (max ${Math.round(LIMITS.maxImageBytes / 1048576)} MB).`);
  }
  let mime = guessMime(file);
  let blob = file;

  if (mime === 'image/svg+xml') {
    blob = await rasterizeSvg(file);
    mime = 'image/png';
  } else if (!SUPPORTED_IMAGE_MIME.includes(mime)) {
    if (!mime.startsWith('image/') && !['image/tiff', 'image/heic', 'image/heif'].includes(mime)) {
      throw new ImageImportError('Unsupported file type. Please choose a JPG, PNG, WebP, GIF, BMP, AVIF or SVG image.');
    }
    const converted = await processImageOnServer(file, { format: 'png' });
    if (!converted) {
      throw new ImageImportError(
        isDesktop
          ? `This ${mime.replace('image/', '').toUpperCase()} file could not be converted. It may be corrupt or use an unsupported variant.`
          : `This browser cannot open ${mime.replace('image/', '').toUpperCase()} images. Start the optional server to convert it, or convert it to JPG/PNG first.`
      );
    }
    blob = converted;
    mime = converted.type || 'image/png';
  }

  let decoded;
  try {
    decoded = await decodeBlob(blob);
  } catch (err) {
    // Last resort: maybe the server can read it (e.g. odd JPEG variants)
    const converted = await processImageOnServer(file, { format: 'png' });
    if (!converted) throw err;
    blob = converted;
    mime = 'image/png';
    decoded = await decodeBlob(blob);
  }

  const { width, height, url } = decoded;
  if (!width || !height) {
    URL.revokeObjectURL(url);
    throw new ImageImportError('The image has no dimensions.');
  }
  if (width > LIMITS.maxImageSide || height > LIMITS.maxImageSide || width * height > LIMITS.maxImagePixels) {
    URL.revokeObjectURL(url);
    throw new ImageImportError(
      `Image is too large (${width}×${height}). Maximum is ${LIMITS.maxImagePixels / 1e6} megapixels and ${LIMITS.maxImageSide}px per side.`
    );
  }
  return {
    blob,
    img: decoded.img,
    url,
    meta: {
      width,
      height,
      mimeType: SUPPORTED_IMAGE_MIME.includes(mime) ? mime : 'image/png',
      fileName: file.name || 'image',
      size: blob.size,
    },
  };
}

/** Downscaled JPEG thumbnail from an image or canvas source. */
export async function createThumbnailBlob(source, sourceW, sourceH, maxSide = 480) {
  const scale = Math.min(1, maxSide / Math.max(sourceW, sourceH));
  const w = Math.max(1, Math.round(sourceW * scale));
  const h = Math.max(1, Math.round(sourceH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return canvasToBlob(canvas, 'image/jpeg', 0.82);
}
