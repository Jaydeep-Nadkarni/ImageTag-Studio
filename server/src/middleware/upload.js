import multer from 'multer';
import { config } from '../utils/config.js';
import { HttpError } from '../utils/validate.js';

const ACCEPTED = /^image\/(jpeg|png|webp|gif|bmp|avif|tiff|heic|heif|svg\+xml)$/;
const EXT = /\.(jpe?g|png|webp|gif|bmp|avif|tiff?|heic|heif|svg)$/i;

// Memory storage: uploads are processed and discarded, never written to disk.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1, fields: 10 },
  fileFilter(req, file, cb) {
    const okType = ACCEPTED.test(file.mimetype);
    const okOctet = file.mimetype === 'application/octet-stream' && EXT.test(file.originalname);
    if (okType || okOctet) cb(null, true);
    else cb(new HttpError(415, 'Unsupported file type. Upload an image.', 'unsupported_type'));
  },
}).single('image');

export function requireFile(req, res, next) {
  if (!req.file?.buffer?.length) {
    return next(new HttpError(400, 'No image uploaded (multipart field name "image").', 'missing_file'));
  }
  next();
}
