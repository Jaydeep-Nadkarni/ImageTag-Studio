import { describe, it, expect } from 'vitest';
import { computeMagnifier, connectorBetween } from './magnifierGeometry.js';

const img = { width: 2000, height: 1000 };
const base = {
  shape: 'circle',
  size: 200,
  magnification: 4,
  cornerRadius: 10,
  showConnector: true,
  connectorStyle: 'solid',
};

describe('magnifier geometry', () => {
  it('maps the source point to the lens centre', () => {
    const a = { ...base, source: { x: 0.5, y: 0.5 }, dest: { x: 0.2, y: 0.3 } };
    const g = computeMagnifier(a, img);
    // the source pixel (1000,500) lands at crop-relative position * mag inside the lens
    const sx = g.draw.x + (g.src.x - g.crop.x) * g.mag;
    const sy = g.draw.y + (g.src.y - g.crop.y) * g.mag;
    expect(sx).toBeCloseTo(g.dst.x, 9);
    expect(sy).toBeCloseTo(g.dst.y, 9);
    expect(g.crop.width).toBeCloseTo(50, 9);
    expect(g.draw.width).toBeCloseTo(200, 9);
  });

  it('keeps source independent from destination and magnification', () => {
    const a = { ...base, source: { x: 0.3, y: 0.4 }, dest: { x: 0.8, y: 0.8 } };
    const g1 = computeMagnifier(a, img);
    const g2 = computeMagnifier({ ...a, dest: { x: 0.1, y: 0.1 }, magnification: 9 }, img);
    expect(g2.src).toEqual(g1.src);
    expect(g2.region.x + g2.region.width / 2).toBeCloseTo(g1.src.x, 9);
  });

  it('clamps the crop at image boundaries and offsets the drawing', () => {
    const a = { ...base, source: { x: 0, y: 0 }, dest: { x: 0.5, y: 0.5 } };
    const g = computeMagnifier(a, img);
    expect(g.crop).toEqual({ x: 0, y: 0, width: 25, height: 25 });
    // Image starts at lens centre (half the lens shows the outside colour)
    expect(g.draw.x).toBeCloseTo(g.dst.x, 9);
    expect(g.draw.y).toBeCloseTo(g.dst.y, 9);
  });

  it('returns no crop when the region is fully outside the image', () => {
    const a = { ...base, source: { x: 1.5, y: 0.5 }, dest: { x: 0.5, y: 0.5 } };
    expect(computeMagnifier(a, img).crop).toBeNull();
  });

  it('clamps magnification to 1..10', () => {
    const a = { ...base, source: { x: 0.5, y: 0.5 }, dest: { x: 0.2, y: 0.2 }, magnification: 50 };
    expect(computeMagnifier(a, img).mag).toBe(10);
  });

  it('builds connectors between edges and omits them when overlapping', () => {
    const c = connectorBetween({ x: 0, y: 0 }, { x: 100, y: 0 }, 10, 20, 'circle');
    expect(c).toEqual([10, 0, 80, 0]);
    expect(connectorBetween({ x: 0, y: 0 }, { x: 25, y: 0 }, 10, 20, 'circle')).toBeNull();
    const sq = connectorBetween({ x: 0, y: 0 }, { x: 100, y: 100 }, 10, 20, 'square');
    expect(sq[0]).toBeCloseTo(10, 9);
    expect(sq[2]).toBeCloseTo(80, 9);
  });
});
