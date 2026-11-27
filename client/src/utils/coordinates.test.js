import { describe, it, expect } from 'vitest';
import {
  normToImage,
  imageToNorm,
  imageToScreen,
  screenToImage,
  normToScreen,
  screenToNorm,
  zoomAroundPoint,
  fitViewport,
  resizeViewport,
  normDistancePx,
  normBoxToImage,
  imageBoxToNorm,
  snapAngle,
} from './coordinates.js';

const img = { width: 4000, height: 3000 };

describe('coordinate transforms', () => {
  it('round-trips normalised <-> image px', () => {
    const p = { x: 0.3125, y: 0.8 };
    const px = normToImage(p, img);
    expect(px).toEqual({ x: 1250, y: 2400 });
    expect(imageToNorm(px, img)).toEqual(p);
  });

  it('round-trips image <-> screen for arbitrary viewports', () => {
    for (const vp of [
      { zoom: 1, x: 0, y: 0 },
      { zoom: 0.137, x: 412.5, y: -88 },
      { zoom: 7.5, x: -12000, y: 300 },
    ]) {
      const p = { x: 1234.5, y: 987.25 };
      const back = screenToImage(imageToScreen(p, vp), vp);
      expect(back.x).toBeCloseTo(p.x, 9);
      expect(back.y).toBeCloseTo(p.y, 9);
    }
  });

  it('anchors stay attached to the same image point regardless of zoom/pan', () => {
    const anchor = { x: 0.42, y: 0.17 };
    const vps = [
      { zoom: 0.2, x: 10, y: 20 },
      { zoom: 3, x: -900, y: -400 },
    ];
    for (const vp of vps) {
      const s = normToScreen(anchor, img, vp);
      const n = screenToNorm(s, img, vp);
      expect(n.x).toBeCloseTo(anchor.x, 12);
      expect(n.y).toBeCloseTo(anchor.y, 12);
    }
  });

  it('zooms around the cursor without moving the point under it', () => {
    const vp = { zoom: 0.5, x: 30, y: 40 };
    const cursor = { x: 333, y: 222 };
    const before = screenToImage(cursor, vp);
    const next = zoomAroundPoint(vp, cursor, 2.3);
    const after = screenToImage(cursor, next);
    expect(next.zoom).toBe(2.3);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it('fits and centres the image in the container', () => {
    const vp = fitViewport(img, { width: 1000, height: 800 }, 50);
    expect(vp.zoom).toBeCloseTo(900 / 4000, 9);
    const tl = imageToScreen({ x: 0, y: 0 }, vp);
    const br = imageToScreen({ x: img.width, y: img.height }, vp);
    expect((tl.x + br.x) / 2).toBeCloseTo(500, 9);
    expect((tl.y + br.y) / 2).toBeCloseTo(400, 9);
  });

  it('keeps the centre point when the container resizes', () => {
    const vp = { zoom: 0.8, x: 100, y: 50 };
    const old = { width: 1200, height: 700 };
    const nu = { width: 900, height: 600 };
    const c0 = screenToImage({ x: 600, y: 350 }, vp);
    const c1 = screenToImage({ x: 450, y: 300 }, resizeViewport(vp, old, nu));
    expect(c1.x).toBeCloseTo(c0.x, 9);
    expect(c1.y).toBeCloseTo(c0.y, 9);
  });

  it('measures distances in true pixels on non-square images', () => {
    expect(normDistancePx({ x: 0, y: 0 }, { x: 0.75, y: 1 }, img)).toBeCloseTo(Math.hypot(3000, 3000), 9);
  });

  it('converts boxes both ways', () => {
    const box = { x: 0.1, y: 0.2, w: 0.25, h: 0.5 };
    const px = normBoxToImage(box, img);
    expect(px).toEqual({ x: 400, y: 600, width: 1000, height: 1500 });
    expect(imageBoxToNorm(px, img)).toEqual(box);
  });

  it('snaps angles to 45 degree steps', () => {
    const p = snapAngle({ x: 0, y: 0 }, { x: 10, y: 1 });
    expect(p.y).toBeCloseTo(0, 9);
    const q = snapAngle({ x: 0, y: 0 }, { x: 10, y: 9 });
    expect(q.x).toBeCloseTo(q.y, 9);
  });
});
