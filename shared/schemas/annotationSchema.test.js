import { describe, it, expect } from 'vitest';
import {
  createAnnotation,
  sanitizeAnnotation,
  sanitizeAnnotations,
  getStyleDefaults,
  getStyleKeys,
  isValidColor,
  ANNOTATION_TYPES,
} from './index.js';
import { sanitizeProjectData } from './projectSchema.js';

const img = { width: 4000, height: 2000 };

describe('annotation schema', () => {
  it('creates every annotation type with defaults', () => {
    for (const type of ANNOTATION_TYPES) {
      const props = type === 'shape' ? { kind: 'rect' } : {};
      const a = createAnnotation(type, props, img);
      expect(a.type).toBe(type);
      expect(a.id).toMatch(/^[\w-]+$/);
      expect(a.visible).toBe(true);
    }
  });

  it('scales pixel defaults with image resolution', () => {
    const small = createAnnotation('label', {}, { width: 1000, height: 800 });
    const big = createAnnotation('label', {}, img);
    expect(big.fontSize).toBeCloseTo(small.fontSize * 4, 6);
  });

  it('applies kind-specific defaults', () => {
    const h = createAnnotation('shape', { kind: 'highlight' }, img);
    expect(h.fill).toBe('#facc15');
    expect(h.opacity).toBe(0.4);
    const line = createAnnotation('shape', { kind: 'line', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }, img);
    expect(line.arrowEnd).toBe(false);
  });

  it('sanitises hostile or malformed data', () => {
    const a = sanitizeAnnotation({
      type: 'label',
      id: '<script>',
      title: 42,
      anchor: { x: 'abc', y: 1 },
      fontSize: 1e9,
      bgColor: 'url(javascript:alert(1))',
      connectorStyle: 'wavy',
      extra: 'dropped',
    });
    expect(a.id).not.toContain('<');
    expect(a.title).toBe('Label');
    expect(a.anchor).toEqual({ x: 0.5, y: 0.5 });
    expect(a.fontSize).toBe(2000);
    expect(a.bgColor).toBe('#ffffff');
    expect(a.connectorStyle).toBe('solid');
    expect(a.extra).toBeUndefined();
    expect(sanitizeAnnotation({ type: 'nope' })).toBeNull();
    expect(sanitizeAnnotation({ type: 'shape', kind: 'line', points: [] })).toBeNull();
  });

  it('dedupes ids', () => {
    const a = createAnnotation('marker', {}, img);
    const list = sanitizeAnnotations([a, { ...a }]);
    expect(list).toHaveLength(2);
    expect(list[0].id).not.toBe(list[1].id);
  });

  it('exposes style keys/defaults for reset', () => {
    expect(getStyleKeys('text')).toContain('fontSize');
    expect(getStyleKeys('text')).not.toContain('text');
    expect(getStyleDefaults('magnifier', img).magnification).toBe(2.5);
  });

  it('validates colours', () => {
    expect(isValidColor('#fff')).toBe(true);
    expect(isValidColor('rgba(1,2,3,0.5)')).toBe(true);
    expect(isValidColor('transparent')).toBe(true);
    expect(isValidColor('red; background:url(x)')).toBe(false);
  });
});

describe('project schema', () => {
  it('validates project data and rejects future versions', () => {
    const p = sanitizeProjectData({ name: '  ', image: { width: 10, height: 20, mimeType: 'image/png' }, annotations: [{ type: 'bad' }] });
    expect(p.name).toBe('Untitled project');
    expect(p.annotations).toEqual([]);
    expect(p.calibration.pxPerUnit).toBeNull();
    expect(() => sanitizeProjectData({ schemaVersion: 99, image: { width: 1, height: 1 } })).toThrow();
    expect(() => sanitizeProjectData({ image: { width: 0, height: 1 } })).toThrow();
  });
});
