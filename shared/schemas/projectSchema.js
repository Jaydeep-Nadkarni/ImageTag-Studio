// Project-level data model: metadata, calibration and canvas settings.
// Annotation validation lives in annotationSchema.js.

import { SCHEMA_VERSION, LIMITS, SUPPORTED_IMAGE_MIME, UNITS } from './constants.js';
import { sanitizeAnnotations, isValidColor } from './annotationSchema.js';

export function defaultCalibration() {
  return {
    pxPerUnit: null, // null => uncalibrated, measurements shown in px
    unit: 'px',
    precision: 2,
    refP1: null, // normalised reference points used for calibration
    refP2: null,
    refDistance: null,
  };
}

export function defaultSettings() {
  return {
    background: '#ffffff', // export background (JPG / overflow area)
    canvasBackdrop: 'dots',
  };
}

const num = (v, fb, min = -Infinity, max = Infinity) =>
  Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Number(v))) : fb;

function sanitizePoint(p) {
  if (!p || typeof p !== 'object') return null;
  const x = Number(p.x);
  const y = Number(p.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

export function sanitizeCalibration(raw) {
  const def = defaultCalibration();
  if (!raw || typeof raw !== 'object') return def;
  const pxPerUnit = num(raw.pxPerUnit, null, 1e-9, 1e12);
  const unit =
    typeof raw.unit === 'string' && raw.unit.trim() && raw.unit.length <= 12 ? raw.unit.trim() : def.unit;
  return {
    pxPerUnit: unit === 'px' ? null : pxPerUnit,
    unit: UNITS.includes(unit) || /^[\p{L}\d .]{1,12}$/u.test(unit) ? unit : 'px',
    precision: Math.round(num(raw.precision, def.precision, 0, 8)),
    refP1: sanitizePoint(raw.refP1),
    refP2: sanitizePoint(raw.refP2),
    refDistance: num(raw.refDistance, null, 0, 1e12),
  };
}

export function sanitizeSettings(raw) {
  const def = defaultSettings();
  if (!raw || typeof raw !== 'object') return def;
  return {
    background: isValidColor(raw.background) ? raw.background : def.background,
    canvasBackdrop: ['dots', 'plain', 'checker'].includes(raw.canvasBackdrop) ? raw.canvasBackdrop : def.canvasBackdrop,
  };
}

export function sanitizeImageMeta(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Missing image metadata');
  const width = Math.round(Number(raw.width));
  const height = Math.round(Number(raw.height));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error('Invalid image dimensions');
  }
  if (width > LIMITS.maxImageSide || height > LIMITS.maxImageSide) throw new Error('Image is too large');
  const mimeType = SUPPORTED_IMAGE_MIME.includes(raw.mimeType) ? raw.mimeType : 'image/png';
  return {
    width,
    height,
    mimeType,
    fileName: typeof raw.fileName === 'string' ? raw.fileName.slice(0, 255) : 'image',
    size: Number.isFinite(raw.size) ? raw.size : 0,
  };
}

/**
 * Validate the JSON part of a project (everything except the image blob).
 * Throws on unrecoverable problems, sanitises everything else.
 */
export function sanitizeProjectData(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Project data is not an object');
  const now = Date.now();
  const schemaVersion = Number(raw.schemaVersion ?? 1);
  if (!Number.isFinite(schemaVersion) || schemaVersion > SCHEMA_VERSION) {
    throw new Error(`Unsupported project schema version ${raw.schemaVersion}`);
  }
  return {
    id: typeof raw.id === 'string' ? raw.id.slice(0, 64) : null,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, LIMITS.maxName) : 'Untitled project',
    schemaVersion: SCHEMA_VERSION,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    image: sanitizeImageMeta(raw.image),
    annotations: sanitizeAnnotations(raw.annotations),
    calibration: sanitizeCalibration(raw.calibration),
    settings: sanitizeSettings(raw.settings),
  };
}
