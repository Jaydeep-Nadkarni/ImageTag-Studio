// Pure geometry operations on annotations (normalised space).
import { generateId } from '@shared/schemas/index.js';

const addPt = (p, d) => ({ x: p.x + d.x, y: p.y + d.y });

/** Translate a whole annotation by a normalised delta. */
export function translateAnnotation(a, d) {
  switch (a.type) {
    case 'label':
      return { ...a, anchor: addPt(a.anchor, d), labelPos: addPt(a.labelPos, d) };
    case 'magnifier':
      return { ...a, source: addPt(a.source, d), dest: addPt(a.dest, d) };
    case 'text':
      return { ...a, x: a.x + d.x, y: a.y + d.y };
    case 'shape':
      if (a.points?.length && ['line', 'arrow', 'freehand'].includes(a.kind)) {
        return { ...a, points: a.points.map((p) => addPt(p, d)) };
      }
      return { ...a, x: a.x + d.x, y: a.y + d.y };
    case 'marker':
      return { ...a, pos: addPt(a.pos, d) };
    case 'measure':
      return { ...a, p1: addPt(a.p1, d), p2: addPt(a.p2, d) };
    default:
      return a;
  }
}

/** Deep-ish copy with a new id, offset slightly so the copy is visible. */
export function duplicateAnnotation(a, offset = { x: 0.02, y: 0.02 }) {
  const copy = translateAnnotation(structuredClone(a), offset);
  copy.id = generateId(a.type.slice(0, 3));
  copy.createdAt = Date.now();
  copy.name = a.name?.endsWith(' copy') ? a.name : `${a.name || a.type} copy`.slice(0, 120);
  return copy;
}

export function isPointShape(a) {
  return a.type === 'shape' && ['line', 'arrow', 'freehand'].includes(a.kind);
}

export function isBoxShape(a) {
  return a.type === 'shape' && !isPointShape(a);
}

/** Annotations that use the Konva Transformer for resize/rotate. */
export function usesTransformer(a) {
  return a.type === 'text' || isBoxShape(a);
}

/** Next marker number = highest numeric marker + 1. */
export function nextMarkerNumber(annotations) {
  let max = 0;
  for (const a of annotations) {
    if (a.type !== 'marker') continue;
    const n = parseInt(a.number, 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return String(max + 1);
}

/**
 * Renumber markers 1..n in layer order (bottom to top). By default only
 * auto-numbered markers are renumbered; `all` also resets custom numbers.
 */
export function renumberMarkers(annotations, { all = false } = {}) {
  let n = 0;
  let changed = false;
  const out = annotations.map((a) => {
    if (a.type !== 'marker' || (!a.autoNumber && !all)) return a;
    n += 1;
    const num = String(n);
    if (a.number === num && a.autoNumber) return a;
    changed = true;
    return { ...a, number: num, autoNumber: true };
  });
  return changed ? out : annotations;
}
