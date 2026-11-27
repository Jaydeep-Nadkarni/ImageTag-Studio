// Magnifier math. Everything is computed in ORIGINAL IMAGE PIXELS from the
// normalised `source` and `dest` fields, which are fully independent.
//
// The lens shows the square region of side `size / magnification` centred on
// the source point, scaled by `magnification` to fill a lens of side `size`
// centred on `dest`. The visible part of that region is clamped to the image
// bounds; whatever falls outside the photo shows `outsideColor`.

import { normToImage } from '@/utils/coordinates.js';

export function computeMagnifier(a, imageSize) {
  const src = normToImage(a.source, imageSize);
  const dst = normToImage(a.dest, imageSize);
  const size = Math.max(1, a.size);
  const half = size / 2;
  const mag = Math.min(10, Math.max(1, a.magnification));
  const regionSize = size / mag;

  // Region of the original image being magnified (may extend past the edges).
  const region = { x: src.x - regionSize / 2, y: src.y - regionSize / 2, width: regionSize, height: regionSize };

  // Intersect with image bounds -> the crop actually drawn.
  const cx0 = Math.max(0, region.x);
  const cy0 = Math.max(0, region.y);
  const cx1 = Math.min(imageSize.width, region.x + region.width);
  const cy1 = Math.min(imageSize.height, region.y + region.height);
  const hasCrop = cx1 > cx0 && cy1 > cy0;
  const crop = hasCrop ? { x: cx0, y: cy0, width: cx1 - cx0, height: cy1 - cy0 } : null;

  // Where the crop lands inside the lens (lens top-left = dst - half).
  const lensBox = { x: dst.x - half, y: dst.y - half, width: size, height: size };
  const draw = hasCrop
    ? {
        x: lensBox.x + (crop.x - region.x) * mag,
        y: lensBox.y + (crop.y - region.y) * mag,
        width: crop.width * mag,
        height: crop.height * mag,
      }
    : null;

  const radius = a.shape === 'circle' ? half : Math.min(a.cornerRadius, half);
  const indicatorHalf = regionSize / 2;

  return {
    src,
    dst,
    size,
    half,
    mag,
    region,
    crop,
    draw,
    lensBox,
    radius,
    indicatorHalf,
    connector: a.showConnector && a.connectorStyle !== 'none' ? connectorBetween(src, dst, indicatorHalf, half, a.shape) : null,
  };
}

/** Distance from a shape's centre to its edge along unit direction (ux, uy). */
function edgeDistance(halfSize, ux, uy, shape) {
  if (shape === 'circle') return halfSize;
  const m = Math.max(Math.abs(ux), Math.abs(uy));
  return m > 0 ? halfSize / m : halfSize;
}

/** Line from the source indicator's edge to the lens edge; null if they overlap. */
export function connectorBetween(src, dst, srcHalf, lensHalf, shape) {
  const dx = dst.x - src.x;
  const dy = dst.y - src.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  const ux = dx / len;
  const uy = dy / len;
  const a = edgeDistance(srcHalf, ux, uy, shape);
  const b = edgeDistance(lensHalf, ux, uy, shape);
  if (a + b >= len) return null;
  return [src.x + ux * a, src.y + uy * a, dst.x - ux * b, dst.y - uy * b];
}

/** Default destination for a new movable magnifier: offset diagonally, kept on-image when possible. */
export function defaultDestination(srcPx, size, imageSize) {
  const off = size * 0.85;
  const candidates = [
    { x: srcPx.x + off, y: srcPx.y - off },
    { x: srcPx.x - off, y: srcPx.y - off },
    { x: srcPx.x + off, y: srcPx.y + off },
    { x: srcPx.x - off, y: srcPx.y + off },
  ];
  const half = size / 2;
  const fits = (c) => c.x - half >= 0 && c.y - half >= 0 && c.x + half <= imageSize.width && c.y + half <= imageSize.height;
  return candidates.find(fits) || candidates[0];
}

/** Rounded rect path using only methods available on Konva's Context wrapper. */
export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}
