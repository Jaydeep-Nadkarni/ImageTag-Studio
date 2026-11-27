import { processImage, generateThumbnail } from '../services/imageService.js';
import { intParam, enumParam } from '../utils/validate.js';
import { config } from '../utils/config.js';

function send(res, data, mime, info) {
  res.set({
    'Content-Type': mime,
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
    'X-Image-Width': String(info.width),
    'X-Image-Height': String(info.height),
  });
  res.send(data);
}

export async function processImageHandler(req, res, next) {
  try {
    const format = enumParam(req.body.format, { name: 'format', options: ['png', 'jpeg', 'jpg', 'webp'], fallback: 'png' });
    const rotate = intParam(req.body.rotate, { name: 'rotate', min: -270, max: 270, fallback: 0 });
    const opts = {
      format: format === 'jpg' ? 'jpeg' : format,
      maxSize: intParam(req.body.maxSize, { name: 'maxSize', min: 16, max: config.maxOutputSide, fallback: undefined }),
      quality: intParam(req.body.quality, { name: 'quality', min: 1, max: 100, fallback: 90 }),
      rotate: rotate % 90 === 0 ? rotate : 0,
    };
    const { data, info, mime } = await processImage(req.file.buffer, opts);
    send(res, data, mime, info);
  } catch (err) {
    next(err);
  }
}

export async function thumbnailHandler(req, res, next) {
  try {
    const size = intParam(req.body.size, { name: 'size', min: 16, max: 2048, fallback: 480 });
    const quality = intParam(req.body.quality, { name: 'quality', min: 1, max: 100, fallback: 80 });
    const { data, info } = await generateThumbnail(req.file.buffer, { size, quality });
    send(res, data, 'image/jpeg', info);
  } catch (err) {
    next(err);
  }
}
