// Single source of truth for the annotation data model.
//
// Every annotation type is described by a field spec. The same spec drives:
//   - default values when creating annotations (createAnnotation)
//   - validation/sanitising of untrusted data (sanitizeAnnotation)
//   - "reset style" in the inspector (getStyleKeys / getStyleDefaults)
//
// Geometry conventions
//   * Positions ("point" fields) are NORMALISED image coordinates: x/y in 0..1
//     relative to the original image width/height. Values slightly outside 0..1
//     are allowed (e.g. a label placed beside the photo).
//   * Box sizes w/h on shapes are normalised per axis (w * imageWidth = px).
//   * Visual sizes (font size, stroke width, lens size...) are ORIGINAL IMAGE
//     PIXELS. Fields flagged `scale: true` get their default multiplied by the
//     image "unit" (max(width, height) / 1000) so defaults look right on any
//     resolution.

import {
  ANNOTATION_TYPES,
  SHAPE_KINDS,
  MEASURE_KINDS,
  DASH_STYLES,
  CONNECTOR_STYLES,
  FONT_KEYS,
  LIMITS,
} from './constants.js';

const POINT_MIN = -2;
const POINT_MAX = 3;

const f = {
  num: (def, min, max, extra = {}) => ({ kind: 'num', def, min, max, ...extra }),
  int: (def, min, max, extra = {}) => ({ kind: 'int', def, min, max, ...extra }),
  str: (def, max, extra = {}) => ({ kind: 'str', def, max, ...extra }),
  nstr: (def, max, extra = {}) => ({ kind: 'nstr', def, max, ...extra }),
  bool: (def, extra = {}) => ({ kind: 'bool', def, ...extra }),
  color: (def, extra = {}) => ({ kind: 'color', def, ...extra }),
  enm: (def, options, extra = {}) => ({ kind: 'enum', def, options, ...extra }),
  point: (def = { x: 0.5, y: 0.5 }) => ({ kind: 'point', def }),
  points: () => ({ kind: 'points', def: [] }),
};

const STYLE = { style: true };
const SCALED_STYLE = { style: true, scale: true };

const COMMON = {
  name: f.str('', LIMITS.maxName),
  visible: f.bool(true),
  locked: f.bool(false),
  opacity: f.num(1, 0, 1, STYLE),
};

export const TYPE_SPECS = {
  label: {
    anchor: f.point(),
    labelPos: f.point({ x: 0.55, y: 0.4 }),
    autoPlace: f.bool(true),
    title: f.str('Label', LIMITS.maxTitle),
    description: f.str('', LIMITS.maxDescription),
    number: f.nstr(null, 12),
    showNumber: f.bool(false),
    fontFamily: f.enm('sans', FONT_KEYS, STYLE),
    fontSize: f.num(16, 2, 2000, SCALED_STYLE),
    textColor: f.color('#18181b', STYLE),
    bgColor: f.color('#ffffff', STYLE),
    borderColor: f.color('#d4d4d8', STYLE),
    borderWidth: f.num(1, 0, 500, SCALED_STYLE),
    padding: f.num(10, 0, 1000, SCALED_STYLE),
    cornerRadius: f.num(4, 0, 1000, SCALED_STYLE),
    boxWidth: f.num(220, 10, 50000, SCALED_STYLE),
    connectorStyle: f.enm('solid', CONNECTOR_STYLES, STYLE),
    connectorShape: f.enm('straight', ['straight', 'elbow'], STYLE),
    connectorColor: f.color('#18181b', STYLE),
    connectorWidth: f.num(1.5, 0.1, 500, SCALED_STYLE),
    dotShape: f.enm('circle', ['circle', 'ring', 'none'], STYLE),
    dotRadius: f.num(5, 0.5, 1000, SCALED_STYLE),
    dotColor: f.color('#2563eb', STYLE),
    dotStrokeColor: f.color('#ffffff', STYLE),
    dotStrokeWidth: f.num(2, 0, 500, SCALED_STYLE),
  },

  magnifier: {
    source: f.point(),
    dest: f.point({ x: 0.7, y: 0.3 }),
    mode: f.enm('movable', ['movable', 'fixed']),
    shape: f.enm('circle', ['circle', 'square'], STYLE),
    size: f.num(200, 8, 50000, SCALED_STYLE),
    magnification: f.num(2.5, 1, 10, STYLE),
    cornerRadius: f.num(10, 0, 5000, SCALED_STYLE),
    borderColor: f.color('#ffffff', STYLE),
    borderWidth: f.num(4, 0, 500, SCALED_STYLE),
    outsideColor: f.color('#e4e4e7', STYLE),
    shadow: f.bool(true, STYLE),
    showConnector: f.bool(true, STYLE),
    connectorStyle: f.enm('solid', CONNECTOR_STYLES, STYLE),
    connectorColor: f.color('#ffffff', STYLE),
    connectorWidth: f.num(2, 0.1, 500, SCALED_STYLE),
    showSourceIndicator: f.bool(true, STYLE),
  },

  text: {
    x: f.num(0.4, POINT_MIN, POINT_MAX),
    y: f.num(0.4, POINT_MIN, POINT_MAX),
    width: f.num(260, 4, 50000, { scale: true }),
    rotation: f.num(0, -360, 360),
    text: f.str('Text', LIMITS.maxText),
    fontFamily: f.enm('sans', FONT_KEYS, STYLE),
    fontSize: f.num(24, 2, 2000, SCALED_STYLE),
    lineHeight: f.num(1.25, 0.6, 4, STYLE),
    bold: f.bool(false, STYLE),
    italic: f.bool(false, STYLE),
    underline: f.bool(false, STYLE),
    align: f.enm('left', ['left', 'center', 'right'], STYLE),
    color: f.color('#18181b', STYLE),
    bgColor: f.color('transparent', STYLE),
    borderColor: f.color('transparent', STYLE),
    borderWidth: f.num(0, 0, 500, STYLE),
    padding: f.num(6, 0, 1000, SCALED_STYLE),
    cornerRadius: f.num(0, 0, 1000, STYLE),
  },

  shape: {
    kind: f.enm('rect', SHAPE_KINDS),
    // line / arrow / freehand
    points: f.points(),
    // box kinds (top-left of the un-rotated box, rotation around top-left)
    x: f.num(0.4, POINT_MIN, POINT_MAX),
    y: f.num(0.4, POINT_MIN, POINT_MAX),
    w: f.num(0.2, 0, 10),
    h: f.num(0.2, 0, 10),
    rotation: f.num(0, -360, 360),
    stroke: f.color('#ef4444', STYLE),
    fill: f.color('transparent', STYLE),
    strokeWidth: f.num(4, 0, 1000, SCALED_STYLE),
    dash: f.enm('solid', DASH_STYLES, STYLE),
    cornerRadius: f.num(16, 0, 5000, SCALED_STYLE),
    arrowStart: f.bool(false, STYLE),
    arrowEnd: f.bool(true, STYLE),
    pointerSize: f.num(16, 1, 2000, SCALED_STYLE),
    smoothing: f.num(0.3, 0, 1, STYLE),
  },

  marker: {
    pos: f.point(),
    number: f.str('1', 12),
    autoNumber: f.bool(true),
    title: f.str('', LIMITS.maxTitle),
    description: f.str('', LIMITS.maxDescription),
    showTitle: f.bool(false, STYLE),
    shape: f.enm('circle', ['circle', 'square'], STYLE),
    size: f.num(32, 4, 5000, SCALED_STYLE),
    fontFamily: f.enm('sans', FONT_KEYS, STYLE),
    bgColor: f.color('#2563eb', STYLE),
    textColor: f.color('#ffffff', STYLE),
    borderColor: f.color('#ffffff', STYLE),
    borderWidth: f.num(2, 0, 500, SCALED_STYLE),
    titleColor: f.color('#18181b', STYLE),
    titleBg: f.color('#ffffff', STYLE),
  },

  measure: {
    kind: f.enm('distance', MEASURE_KINDS),
    p1: f.point({ x: 0.3, y: 0.5 }),
    p2: f.point({ x: 0.7, y: 0.5 }),
    color: f.color('#f97316', STYLE),
    strokeWidth: f.num(2, 0.1, 500, SCALED_STYLE),
    endCap: f.enm('arrow', ['arrow', 'tick', 'none'], STYLE),
    capSize: f.num(12, 1, 2000, SCALED_STYLE),
    showLabel: f.bool(true, STYLE),
    labelPrefix: f.str('', 60),
    fontSize: f.num(14, 2, 2000, SCALED_STYLE),
    labelColor: f.color('#18181b', STYLE),
    labelBg: f.color('#ffffff', STYLE),
    precision: f.int(-1, -1, 8),
  },
};

const DEFAULT_NAMES = {
  label: 'Label',
  magnifier: 'Magnifier',
  text: 'Text',
  shape: 'Shape',
  marker: 'Marker',
  measure: 'Measurement',
};

const COLOR_RE =
  /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|transparent|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/i;

export function isValidColor(value) {
  return typeof value === 'string' && COLOR_RE.test(value.trim());
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function sanitizeField(spec, value, fallback) {
  switch (spec.kind) {
    case 'num': {
      const n = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(n)) return fallback;
      return clamp(n, spec.min ?? -Infinity, spec.max ?? Infinity);
    }
    case 'int': {
      const n = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(n)) return fallback;
      return clamp(Math.round(n), spec.min ?? -Infinity, spec.max ?? Infinity);
    }
    case 'str':
      if (typeof value !== 'string') return fallback;
      return value.slice(0, spec.max ?? 10000);
    case 'nstr':
      if (value === null) return null;
      if (typeof value === 'number' && Number.isFinite(value)) return String(value).slice(0, spec.max);
      if (typeof value !== 'string') return fallback;
      return value.slice(0, spec.max ?? 10000);
    case 'bool':
      return typeof value === 'boolean' ? value : fallback;
    case 'color':
      return isValidColor(value) ? value.trim() : fallback;
    case 'enum':
      return spec.options.includes(value) ? value : fallback;
    case 'point':
      return sanitizePoint(value) ?? fallback;
    case 'points': {
      if (!Array.isArray(value)) return fallback;
      const out = [];
      for (const p of value.slice(0, LIMITS.maxPoints)) {
        const sp = sanitizePoint(p);
        if (sp) out.push(sp);
      }
      return out;
    }
    default:
      return fallback;
  }
}

function sanitizePoint(p) {
  if (!p || typeof p !== 'object') return null;
  const x = Number(p.x);
  const y = Number(p.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: clamp(x, POINT_MIN, POINT_MAX), y: clamp(y, POINT_MIN, POINT_MAX) };
}

function cloneDefault(def) {
  if (Array.isArray(def)) return def.map((p) => ({ ...p }));
  if (def && typeof def === 'object') return { ...def };
  return def;
}

/** Image "unit": scales pixel-based defaults to the image resolution. */
export function imageUnit(imageSize) {
  if (!imageSize || !imageSize.width || !imageSize.height) return 1;
  return Math.max(0.25, Math.max(imageSize.width, imageSize.height) / 1000);
}

function roundScaled(v) {
  return Math.round(v * 100) / 100;
}

/** Returns the full spec (common + type specific) for a type. */
export function getSpec(type) {
  const spec = TYPE_SPECS[type];
  if (!spec) throw new Error(`Unknown annotation type: ${type}`);
  return { ...COMMON, ...spec };
}

export function getStyleKeys(type) {
  const spec = getSpec(type);
  return Object.keys(spec).filter((k) => spec[k].style);
}

/** Default values for the style fields of a type, scaled to the image. */
export function getStyleDefaults(type, imageSize, kind) {
  const unit = imageUnit(imageSize);
  const spec = getSpec(type);
  const out = {};
  for (const key of getStyleKeys(type)) {
    const s = spec[key];
    out[key] = s.scale ? roundScaled(s.def * unit) : cloneDefault(s.def);
  }
  return applyKindDefaults(type, kind, out, unit);
}

function applyKindDefaults(type, kind, values, unit) {
  if (type === 'shape' && kind === 'highlight') {
    values.fill = '#facc15';
    values.stroke = 'transparent';
    values.strokeWidth = 0;
    values.opacity = 0.4;
  }
  if (type === 'shape' && (kind === 'line' || kind === 'arrow')) {
    values.arrowEnd = kind === 'arrow';
  }
  if (type === 'shape' && kind === 'freehand') {
    values.strokeWidth = roundScaled(5 * unit);
  }
  return values;
}

let idCounter = 0;
export function generateId(prefix = 'a') {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

/**
 * Create a new annotation with all defaults applied.
 * @param {string} type annotation type
 * @param {object} props overrides (geometry, content, style)
 * @param {{width:number,height:number}} imageSize used for scale-aware defaults
 */
export function createAnnotation(type, props = {}, imageSize) {
  const spec = getSpec(type);
  const unit = imageUnit(imageSize);
  const base = { id: generateId(type.slice(0, 3)), type, createdAt: Date.now() };
  for (const [key, s] of Object.entries(spec)) {
    base[key] = s.scale ? roundScaled(s.def * unit) : cloneDefault(s.def);
  }
  base.name = DEFAULT_NAMES[type];
  const kind = props.kind ?? base.kind;
  Object.assign(base, applyKindDefaults(type, kind, {}, unit));
  return sanitizeAnnotation({ ...base, ...props, id: props.id ?? base.id, type });
}

/**
 * Validate and sanitise an annotation from an untrusted source.
 * Unknown keys are dropped, invalid values fall back to defaults.
 * Returns null if the object cannot be an annotation at all.
 */
export function sanitizeAnnotation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!ANNOTATION_TYPES.includes(raw.type)) return null;
  const spec = getSpec(raw.type);
  const out = {
    id: typeof raw.id === 'string' && /^[\w-]{1,64}$/.test(raw.id) ? raw.id : generateId(raw.type.slice(0, 3)),
    type: raw.type,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
  };
  for (const [key, s] of Object.entries(spec)) {
    out[key] = sanitizeField(s, raw[key], cloneDefault(s.def));
  }
  if (!out.name) out.name = DEFAULT_NAMES[raw.type];
  // Structural requirements per type
  if (out.type === 'shape' && ['line', 'arrow', 'freehand'].includes(out.kind) && out.points.length < 2) {
    return null;
  }
  return out;
}

export function sanitizeAnnotations(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list.slice(0, LIMITS.maxAnnotations)) {
    const a = sanitizeAnnotation(raw);
    if (!a) continue;
    if (seen.has(a.id)) a.id = generateId(a.type.slice(0, 3));
    seen.add(a.id);
    out.push(a);
  }
  return out;
}
