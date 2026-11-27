import { FONT_STACKS } from '@shared/schemas/constants.js';

/** Konva dash array for a dash style relative to the stroke width. */
export function dashArray(style, width) {
  const w = Math.max(0.5, width || 1);
  if (style === 'dashed') return [w * 4, w * 2.5];
  if (style === 'dotted') return [0.001, w * 2.2];
  return undefined;
}

export function lineCapFor(style) {
  return style === 'dotted' ? 'round' : 'round';
}

export function fontStack(key) {
  return FONT_STACKS[key] || FONT_STACKS.sans;
}

export function konvaFontStyle(bold, italic) {
  if (bold && italic) return 'italic bold';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'normal';
}

export function hasColor(c) {
  return c && c !== 'transparent';
}
