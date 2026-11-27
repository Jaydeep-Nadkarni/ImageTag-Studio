// Pure layout for point labels. Shared by the editor renderer and export
// (both render the same Konva nodes), so positions always match.
import Konva from 'konva';
import { FONT_STACKS, imageUnit } from '@shared/schemas/index.js';
import { normToImage } from '@/utils/coordinates.js';

let measurer = null;
const cache = new Map();
const CACHE_LIMIT = 3000;

/** Height of wrapped text using Konva's own text layout (identical to rendering). */
export function measureTextHeight({ text, fontSize, fontFamily, fontStyle = 'normal', width, lineHeight = 1.2 }) {
  if (!text) return 0;
  const key = `${text}\u0000${fontSize}\u0000${fontFamily}\u0000${fontStyle}\u0000${width}\u0000${lineHeight}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  if (!measurer) measurer = new Konva.Text({ wrap: 'word' });
  measurer.setAttrs({ text, fontSize, fontFamily, fontStyle, width, lineHeight, padding: 0 });
  const h = measurer.height();
  if (cache.size > CACHE_LIMIT) cache.clear();
  cache.set(key, h);
  return h;
}

/** Width of a single line of text (no wrapping). */
export function measureTextWidth({ text, fontSize, fontFamily, fontStyle = 'normal' }) {
  if (!text) return 0;
  if (!measurer) measurer = new Konva.Text({ wrap: 'word' });
  measurer.setAttrs({ text, fontSize, fontFamily, fontStyle, width: undefined, padding: 0 });
  return measurer.getTextWidth();
}

/** Area of rect r inside bounds. */
function insideArea(r, b) {
  const w = Math.max(0, Math.min(r.x + r.width, b.width) - Math.max(r.x, 0));
  const h = Math.max(0, Math.min(r.y + r.height, b.height) - Math.max(r.y, 0));
  return w * h;
}

/** Choose a box position around the anchor that keeps the label inside the image. */
export function computeAutoLabelPosition(anchor, w, h, imageSize, gap) {
  const candidates = [
    { x: anchor.x + gap, y: anchor.y - gap - h }, // NE
    { x: anchor.x - gap - w, y: anchor.y - gap - h }, // NW
    { x: anchor.x + gap, y: anchor.y + gap }, // SE
    { x: anchor.x - gap - w, y: anchor.y + gap }, // SW
  ];
  let best = candidates[0];
  let bestScore = -1;
  const full = w * h;
  for (const c of candidates) {
    const score = insideArea({ ...c, width: w, height: h }, imageSize);
    if (score >= full - 0.5) return c;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** Closest point on a rectangle's border to p (or null when p is inside). */
export function closestPointOnRect(p, r) {
  const inside = p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;
  if (inside) return null;
  return {
    x: Math.max(r.x, Math.min(r.x + r.width, p.x)),
    y: Math.max(r.y, Math.min(r.y + r.height, p.y)),
  };
}

export function connectorPoints(anchor, box, shape) {
  const t = closestPointOnRect(anchor, box);
  if (!t) return null;
  if (shape === 'elbow') {
    const onSide = t.x === box.x || t.x === box.x + box.width;
    const onTopBottom = t.y === box.y || t.y === box.y + box.height;
    if (onSide && !onTopBottom) return [anchor.x, anchor.y, anchor.x, t.y, t.x, t.y];
    return [anchor.x, anchor.y, t.x, anchor.y, t.x, t.y];
  }
  return [anchor.x, anchor.y, t.x, t.y];
}

/**
 * Layout of a label annotation in image px.
 * Returns { anchor, box, title, desc, badge, connector, gap }.
 */
export function layoutLabel(a, imageSize) {
  const anchor = normToImage(a.anchor, imageSize);
  const fontFamily = FONT_STACKS[a.fontFamily] || FONT_STACKS.sans;
  const pad = a.padding;
  const titleSize = a.fontSize;
  const descSize = a.fontSize * 0.85;
  const hasNumber = a.showNumber && a.number != null && a.number !== '';
  const badgeD = hasNumber ? a.fontSize * 1.5 : 0;
  const badgeGap = hasNumber ? a.fontSize * 0.5 : 0;
  const innerW = Math.max(4, a.boxWidth - pad * 2 - badgeD - badgeGap);
  const description = a.description || '';
  const titleText = a.title || (description ? '' : 'Untitled');
  const titleH = measureTextHeight({ text: titleText, fontSize: titleSize, fontFamily, fontStyle: 'bold', width: innerW, lineHeight: 1.2 });
  const descH = measureTextHeight({ text: description, fontSize: descSize, fontFamily, width: innerW, lineHeight: 1.3 });
  const gapTD = titleText && description ? a.fontSize * 0.35 : 0;
  const contentH = Math.max(titleH + gapTD + descH, badgeD);
  const width = a.boxWidth;
  const height = contentH + pad * 2;

  const gap = Math.max(24 * imageUnit(imageSize), a.dotRadius * 3);
  const pos = a.autoPlace
    ? computeAutoLabelPosition(anchor, width, height, imageSize, gap)
    : normToImage(a.labelPos, imageSize);
  const box = { x: pos.x, y: pos.y, width, height };
  const textX = pad + badgeD + badgeGap;
  return {
    anchor,
    box,
    fontFamily,
    title: { text: titleText, x: textX, y: pad, width: innerW, fontSize: titleSize },
    desc: description
      ? { text: description, x: textX, y: pad + titleH + gapTD, width: innerW, fontSize: descSize }
      : null,
    badge: hasNumber ? { cx: pad + badgeD / 2, cy: pad + badgeD / 2, r: badgeD / 2, text: String(a.number) } : null,
    connector: a.connectorStyle === 'none' ? null : connectorPoints(anchor, box, a.connectorShape),
  };
}
