// Builds new annotations from tool gestures. Input points are IMAGE PX; the
// factory converts them to normalised storage via the coordinate utilities.
import { createAnnotation, imageUnit } from '@shared/schemas/index.js';
import { imageToNorm, imageBoxToNorm, normalizeRect, distance } from '@/utils/coordinates.js';
import { defaultDestination } from '@/features/magnifier/magnifierGeometry.js';
import { nextMarkerNumber } from './geometry.js';
import { TOOLS } from '@/constants/tools.js';

function countOf(annotations, type, kind) {
  return annotations.filter((a) => a.type === type && (!kind || a.kind === kind)).length;
}

/** Annotation for a single-click tool, or null. */
export function createFromClick(tool, ptPx, { image, annotations, toolOptions }) {
  const pt = imageToNorm(ptPx, image);
  switch (tool) {
    case 'label': {
      const n = countOf(annotations, 'label') + 1;
      return createAnnotation('label', { anchor: pt, labelPos: pt, autoPlace: true, title: `Label ${n}`, name: `Label ${n}` }, image);
    }
    case 'text': {
      const n = countOf(annotations, 'text') + 1;
      return createAnnotation('text', { x: pt.x, y: pt.y, name: `Text ${n}` }, image);
    }
    case 'marker': {
      const number = nextMarkerNumber(annotations);
      return createAnnotation('marker', { pos: pt, number, name: `Marker ${number}` }, image);
    }
    case 'magnifier': {
      const proto = createAnnotation('magnifier', { shape: toolOptions.magnifierShape }, image);
      const dest = defaultDestination(ptPx, proto.size, image);
      const n = countOf(annotations, 'magnifier') + 1;
      return { ...proto, source: pt, dest: imageToNorm(dest, image), mode: 'movable', name: `Magnifier ${n}` };
    }
    default:
      return null;
  }
}

/** Fixed-position magnifier from a chosen source and destination. */
export function createFixedMagnifier(srcPx, destPx, { image, annotations, toolOptions }) {
  const n = countOf(annotations, 'magnifier') + 1;
  return createAnnotation(
    'magnifier',
    {
      source: imageToNorm(srcPx, image),
      dest: imageToNorm(destPx, image),
      mode: 'fixed',
      shape: toolOptions.magnifierShape,
      name: `Callout ${n}`,
    },
    image
  );
}

/** Decimate freehand points closer than `minDist` image px. */
export function simplifyPoints(points, minDist) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    if (distance(points[i], out[out.length - 1]) >= minDist) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * Annotation for a drag tool. `minLen` is the minimum gesture length in image
 * px (derived from zoom so tiny accidental drags are ignored).
 */
export function createFromDrag(tool, startPx, endPx, pointsPx, { image, annotations, toolOptions, minLen }) {
  const def = TOOLS[tool];
  const len = distance(startPx, endPx);
  const unit = imageUnit(image);

  if (tool === 'measure') {
    if (len < minLen) return null;
    const n = countOf(annotations, 'measure') + 1;
    return createAnnotation(
      'measure',
      { kind: toolOptions.measureKind, p1: imageToNorm(startPx, image), p2: imageToNorm(endPx, image), name: `Measurement ${n}` },
      image
    );
  }

  const kind = def?.shapeKind;
  if (!kind) return null;
  const n = countOf(annotations, 'shape', kind) + 1;
  const name = `${def.label} ${n}`;

  if (kind === 'line' || kind === 'arrow') {
    if (len < minLen) return null;
    return createAnnotation('shape', { kind, points: [imageToNorm(startPx, image), imageToNorm(endPx, image)], name }, image);
  }

  if (kind === 'freehand') {
    const pts = simplifyPoints(pointsPx, Math.max(0.5, minLen / 6));
    if (pts.length < 2) return null;
    return createAnnotation('shape', { kind, points: pts.map((p) => imageToNorm(p, image)), name }, image);
  }

  // Box kinds
  let rect = normalizeRect(startPx, endPx);
  if (rect.width < minLen && rect.height < minLen) {
    // Treat as a click: create a default-sized shape centred at the click.
    const s = 160 * unit;
    const h = kind === 'circle' ? s : s * 0.7;
    rect = { x: startPx.x - s / 2, y: startPx.y - h / 2, width: s, height: h };
  } else if (kind === 'circle') {
    const side = Math.max(rect.width, rect.height);
    rect = {
      x: endPx.x < startPx.x ? startPx.x - side : startPx.x,
      y: endPx.y < startPx.y ? startPx.y - side : startPx.y,
      width: side,
      height: side,
    };
  }
  return createAnnotation('shape', { kind, ...imageBoxToNorm(rect, image), name }, image);
}
