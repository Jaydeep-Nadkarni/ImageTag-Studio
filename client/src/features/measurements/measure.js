// Measurement math. Lengths are always computed in ORIGINAL IMAGE PIXELS
// (from normalised points × image size) and then converted with the project
// calibration. Uncalibrated projects report pixels.
import { normToImage } from '@/utils/coordinates.js';

/** Geometry of a measurement in image px: drawn segment + measured pixel length. */
export function measureGeometry(a, imageSize) {
  const p1 = normToImage(a.p1, imageSize);
  const p2raw = normToImage(a.p2, imageSize);
  let p2 = p2raw;
  let extension = null;
  if (a.kind === 'horizontal') {
    p2 = { x: p2raw.x, y: p1.y };
    extension = [p2raw.x, p2raw.y, p2.x, p2.y];
  } else if (a.kind === 'vertical') {
    p2 = { x: p1.x, y: p2raw.y };
    extension = [p2raw.x, p2raw.y, p2.x, p2.y];
  }
  const lengthPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  return { p1, p2, p2raw, extension, lengthPx };
}

export function isCalibrated(cal) {
  return !!(cal && cal.pxPerUnit && cal.unit && cal.unit !== 'px');
}

export function convertLength(lengthPx, cal) {
  if (!isCalibrated(cal)) return { value: lengthPx, unit: 'px' };
  return { value: lengthPx / cal.pxPerUnit, unit: cal.unit };
}

export function formatLength(lengthPx, cal, precisionOverride = -1) {
  const { value, unit } = convertLength(lengthPx, cal);
  let precision = precisionOverride >= 0 ? precisionOverride : unit === 'px' ? 0 : cal?.precision ?? 2;
  precision = Math.max(0, Math.min(8, precision));
  return `${value.toFixed(precision)} ${unit}`;
}

export function measurementLabel(a, imageSize, cal) {
  const { lengthPx } = measureGeometry(a, imageSize);
  const text = formatLength(lengthPx, cal, a.precision);
  return a.labelPrefix ? `${a.labelPrefix} ${text}` : text;
}

/** Calibration from two normalised points and a known real-world distance. */
export function calibrationFromPoints(p1, p2, knownDistance, unit, imageSize, precision = 2) {
  const a = normToImage(p1, imageSize);
  const b = normToImage(p2, imageSize);
  const px = Math.hypot(b.x - a.x, b.y - a.y);
  if (!(px > 0) || !(knownDistance > 0)) throw new Error('Calibration needs a non-zero line and distance.');
  return { pxPerUnit: px / knownDistance, unit, precision, refP1: p1, refP2: p2, refDistance: knownDistance };
}

/** Angle in degrees normalised to keep label text upright (-90..90). */
export function readableAngle(p1, p2) {
  let deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  if (deg < -90) deg += 180;
  return deg;
}
