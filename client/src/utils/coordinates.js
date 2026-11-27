// Centralised coordinate transformations. NOTHING else in the app should do
// its own normalised <-> pixel <-> screen math.
//
// Three coordinate systems:
//
//  1. NORMALISED (storage)    x,y in 0..1 relative to the original image.
//                             All annotation positions are persisted like this.
//  2. IMAGE / LOGICAL CANVAS  original image pixels. The Konva world (every
//                             layer) is laid out 1 unit = 1 original image
//                             pixel, so "logical canvas" == "image px".
//                             Visual sizes (font, stroke, lens) live here.
//  3. SCREEN                  CSS pixels relative to the canvas container's
//                             top-left. Produced by the viewport transform
//                             (zoom + pan) applied to the Konva Stage.
//
//      screen = image * zoom + pan
//      image  = norm * imageSize
//
// Because zoom/pan only live on the Stage transform, annotations never move
// relative to the photo regardless of zoom, pan, resizing or export scale.

export const MIN_ZOOM = 0.01;
export const MAX_ZOOM = 40;

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// ---- normalised <-> image ----------------------------------------------------

export function normToImage(pt, imageSize) {
  return { x: pt.x * imageSize.width, y: pt.y * imageSize.height };
}

export function imageToNorm(pt, imageSize) {
  return { x: pt.x / imageSize.width, y: pt.y / imageSize.height };
}

export function normXToImage(x, imageSize) {
  return x * imageSize.width;
}
export function normYToImage(y, imageSize) {
  return y * imageSize.height;
}
export function imageXToNorm(x, imageSize) {
  return x / imageSize.width;
}
export function imageYToNorm(y, imageSize) {
  return y / imageSize.height;
}

/** Normalised box {x,y,w,h} -> image pixels. */
export function normBoxToImage(box, imageSize) {
  return {
    x: box.x * imageSize.width,
    y: box.y * imageSize.height,
    width: box.w * imageSize.width,
    height: box.h * imageSize.height,
  };
}

/** Image pixel box {x,y,width,height} -> normalised {x,y,w,h}. */
export function imageBoxToNorm(box, imageSize) {
  return {
    x: box.x / imageSize.width,
    y: box.y / imageSize.height,
    w: box.width / imageSize.width,
    h: box.height / imageSize.height,
  };
}

/** Converts a normalised delta (dx,dy) to image px. */
export function normDeltaToImage(d, imageSize) {
  return { x: d.x * imageSize.width, y: d.y * imageSize.height };
}
export function imageDeltaToNorm(d, imageSize) {
  return { x: d.x / imageSize.width, y: d.y / imageSize.height };
}

/** Array of normalised points -> flat [x0,y0,x1,y1,...] in image px (Konva Line format). */
export function normPointsToFlat(points, imageSize) {
  const out = new Array(points.length * 2);
  for (let i = 0; i < points.length; i++) {
    out[i * 2] = points[i].x * imageSize.width;
    out[i * 2 + 1] = points[i].y * imageSize.height;
  }
  return out;
}

// ---- image <-> screen ----------------------------------------------------------

/** viewport = { zoom, x, y } where x/y is the stage pan offset in screen px. */
export function imageToScreen(pt, viewport) {
  return { x: pt.x * viewport.zoom + viewport.x, y: pt.y * viewport.zoom + viewport.y };
}

export function screenToImage(pt, viewport) {
  return { x: (pt.x - viewport.x) / viewport.zoom, y: (pt.y - viewport.y) / viewport.zoom };
}

export function normToScreen(pt, imageSize, viewport) {
  return imageToScreen(normToImage(pt, imageSize), viewport);
}

export function screenToNorm(pt, imageSize, viewport) {
  return imageToNorm(screenToImage(pt, viewport), imageSize);
}

/** Image px length -> screen px length. */
export function imageLengthToScreen(len, viewport) {
  return len * viewport.zoom;
}
export function screenLengthToImage(len, viewport) {
  return len / viewport.zoom;
}

/** Browser client coordinates -> container-relative screen coordinates. */
export function clientToScreen(clientX, clientY, containerRect) {
  return { x: clientX - containerRect.left, y: clientY - containerRect.top };
}

/** Pointer position on a Konva stage, in image px. */
export function getPointerImagePos(stage) {
  const p = stage?.getPointerPosition();
  if (!p) return null;
  return screenToImage(p, { zoom: stage.scaleX(), x: stage.x(), y: stage.y() });
}

// ---- viewport operations ---------------------------------------------------------

/** Zoom so that `screenPoint` stays fixed (zoom around cursor). */
export function zoomAroundPoint(viewport, screenPoint, nextZoom) {
  const zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
  const imgPt = screenToImage(screenPoint, viewport);
  return { zoom, x: screenPoint.x - imgPt.x * zoom, y: screenPoint.y - imgPt.y * zoom };
}

/** Viewport that fits the whole image inside the container with padding. */
export function fitViewport(imageSize, containerSize, padding = 48) {
  const availW = Math.max(10, containerSize.width - padding * 2);
  const availH = Math.max(10, containerSize.height - padding * 2);
  const zoom = clamp(Math.min(availW / imageSize.width, availH / imageSize.height), MIN_ZOOM, MAX_ZOOM);
  return centerViewport(imageSize, containerSize, zoom);
}

/** Viewport with a given zoom centred on the image. */
export function centerViewport(imageSize, containerSize, zoom) {
  return {
    zoom,
    x: (containerSize.width - imageSize.width * zoom) / 2,
    y: (containerSize.height - imageSize.height * zoom) / 2,
  };
}

/** Keep the image point at the centre of the old container at the centre of the new one. */
export function resizeViewport(viewport, oldSize, newSize) {
  if (!oldSize.width || !oldSize.height) return viewport;
  const center = screenToImage({ x: oldSize.width / 2, y: oldSize.height / 2 }, viewport);
  return {
    zoom: viewport.zoom,
    x: newSize.width / 2 - center.x * viewport.zoom,
    y: newSize.height / 2 - center.y * viewport.zoom,
  };
}

/** Rectangle in screen px of the visible area, expressed in image px. */
export function visibleImageRect(viewport, containerSize) {
  const tl = screenToImage({ x: 0, y: 0 }, viewport);
  const br = screenToImage({ x: containerSize.width, y: containerSize.height }, viewport);
  return { x: tl.x, y: tl.y, width: br.x - tl.x, height: br.y - tl.y };
}

// ---- misc geometry ------------------------------------------------------------------

export function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Pixel distance between two NORMALISED points (correct for non-square images). */
export function normDistancePx(a, b, imageSize) {
  return distance(normToImage(a, imageSize), normToImage(b, imageSize));
}

export function rectsIntersect(a, b) {
  return !(b.x > a.x + a.width || b.x + b.width < a.x || b.y > a.y + a.height || b.y + b.height < a.y);
}

export function normalizeRect(p1, p2) {
  return {
    x: Math.min(p1.x, p2.x),
    y: Math.min(p1.y, p2.y),
    width: Math.abs(p2.x - p1.x),
    height: Math.abs(p2.y - p1.y),
  };
}

/** Snap a point to 45 degree increments around an origin (shift-drag). */
export function snapAngle(origin, pt, stepDeg = 45) {
  const dx = pt.x - origin.x;
  const dy = pt.y - origin.y;
  const len = Math.hypot(dx, dy);
  const step = (stepDeg * Math.PI) / 180;
  const ang = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: origin.x + Math.cos(ang) * len, y: origin.y + Math.sin(ang) * len };
}
