import { describe, it, expect } from 'vitest';
import { measureGeometry, formatLength, calibrationFromPoints, isCalibrated, readableAngle } from './measure.js';

const img = { width: 1000, height: 500 };

describe('measurements', () => {
  it('measures distance in image pixels', () => {
    const g = measureGeometry({ kind: 'distance', p1: { x: 0, y: 0 }, p2: { x: 0.3, y: 0.8 } }, img);
    expect(g.lengthPx).toBeCloseTo(500, 9);
  });

  it('measures horizontal and vertical components only', () => {
    const h = measureGeometry({ kind: 'horizontal', p1: { x: 0.1, y: 0.1 }, p2: { x: 0.5, y: 0.9 } }, img);
    expect(h.lengthPx).toBeCloseTo(400, 9);
    expect(h.p2.y).toBe(h.p1.y);
    const v = measureGeometry({ kind: 'vertical', p1: { x: 0.1, y: 0.1 }, p2: { x: 0.5, y: 0.9 } }, img);
    expect(v.lengthPx).toBeCloseTo(400, 9);
    expect(v.p2.x).toBe(v.p1.x);
  });

  it('shows pixels when uncalibrated', () => {
    expect(formatLength(123.6, { pxPerUnit: null, unit: 'px', precision: 2 })).toBe('124 px');
    expect(isCalibrated({ pxPerUnit: null, unit: 'px' })).toBe(false);
  });

  it('converts with calibration and precision', () => {
    const cal = calibrationFromPoints({ x: 0, y: 0 }, { x: 0.4, y: 0 }, 50, 'mm', img, 3);
    expect(cal.pxPerUnit).toBeCloseTo(8, 9);
    expect(formatLength(100, cal)).toBe('12.500 mm');
    expect(formatLength(100, cal, 1)).toBe('12.5 mm');
  });

  it('rejects degenerate calibration', () => {
    expect(() => calibrationFromPoints({ x: 0.2, y: 0.2 }, { x: 0.2, y: 0.2 }, 5, 'cm', img)).toThrow();
    expect(() => calibrationFromPoints({ x: 0, y: 0 }, { x: 0.2, y: 0.2 }, 0, 'cm', img)).toThrow();
  });

  it('keeps label text upright', () => {
    expect(readableAngle({ x: 10, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(0, 9);
    expect(Math.abs(readableAngle({ x: 0, y: 10 }, { x: 0, y: 0 }))).toBeLessThanOrEqual(90);
  });
});
