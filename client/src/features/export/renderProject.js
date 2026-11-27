// Offscreen rendering of a project at ORIGINAL image resolution (× scale),
// independent of the editor viewport. We clone the live image + annotation
// layers into a detached Konva stage with an identity transform, so the export
// uses exactly the same nodes (including live magnifier clipping) as the editor.
import Konva from 'konva';
import { canvasToBlob } from '@/utils/file.js';

export const MAX_EXPORT_SIDE = 16384;
export const MAX_EXPORT_PIXELS = 160_000_000;

/** Export area in image px: the photo bounds, or photo ∪ every visible annotation. */
export function computeExportArea(stage, imageSize, mode = 'image') {
  const imageRect = { x: 0, y: 0, width: imageSize.width, height: imageSize.height };
  if (mode !== 'content' || !stage) return imageRect;
  const layer = stage.findOne('.annotation-layer');
  if (!layer || !layer.getChildren().length) return imageRect;
  const r = layer.getClientRect({ relativeTo: layer });
  if (!Number.isFinite(r.width) || r.width <= 0) return imageRect;
  const pad = Math.round(Math.max(imageSize.width, imageSize.height) * 0.02);
  const x0 = Math.floor(Math.min(0, r.x - pad));
  const y0 = Math.floor(Math.min(0, r.y - pad));
  const x1 = Math.ceil(Math.max(imageSize.width, r.x + r.width + pad));
  const y1 = Math.ceil(Math.max(imageSize.height, r.y + r.height + pad));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Largest usable scale for an area given browser canvas limits. */
export function clampScale(area, scale) {
  const bySide = MAX_EXPORT_SIDE / Math.max(area.width, area.height);
  const byArea = Math.sqrt(MAX_EXPORT_PIXELS / (area.width * area.height));
  return Math.max(0.01, Math.min(scale, bySide, byArea));
}

/**
 * Render to an HTMLCanvasElement.
 * @param {Konva.Stage} stage live stage containing image-layer and annotation-layer
 * @param {object} opts { area, scale, background, includeImage, includeAnnotations, excludeTypes }
 */
export function renderProjectCanvas(stage, opts) {
  const {
    area,
    scale = 1,
    background = null,
    includeImage = true,
    includeAnnotations = true,
    excludeTypes = [],
  } = opts;
  if (!stage) throw new Error('Canvas is not ready yet.');
  const usedScale = clampScale(area, scale);
  const width = Math.max(1, Math.round(area.width));
  const height = Math.max(1, Math.round(area.height));

  const container = document.createElement('div');
  const off = new Konva.Stage({ container, width, height });
  try {
    if (background && background !== 'transparent') {
      const bg = new Konva.Layer({ listening: false });
      bg.add(new Konva.Rect({ x: 0, y: 0, width, height, fill: background }));
      off.add(bg);
    }
    const layers = [];
    if (includeImage) layers.push(stage.findOne('.image-layer'));
    if (includeAnnotations) layers.push(stage.findOne('.annotation-layer'));
    for (const layer of layers) {
      if (!layer) continue;
      const clone = layer.clone({ listening: false, x: -area.x, y: -area.y, visible: true });
      for (const type of excludeTypes) clone.find(`.type-${type}`).forEach((n) => n.destroy());
      off.add(clone);
    }
    const canvas = off.toCanvas({ pixelRatio: usedScale });
    return { canvas, scale: usedScale, width: canvas.width, height: canvas.height };
  } finally {
    off.destroy();
  }
}

export async function renderProjectBlob(stage, opts, type = 'image/png', quality) {
  const { canvas, scale } = renderProjectCanvas(stage, opts);
  const blob = await canvasToBlob(canvas, type, quality);
  canvas.width = 0; // release memory early
  canvas.height = 0;
  return { blob, scale };
}

/** Small JPEG for the dashboard. */
export async function renderThumbnail(stage, imageSize, maxSide = 480) {
  const scale = Math.min(1, maxSide / Math.max(imageSize.width, imageSize.height));
  const { blob } = await renderProjectBlob(
    stage,
    { area: { x: 0, y: 0, width: imageSize.width, height: imageSize.height }, scale, background: '#ffffff' },
    'image/jpeg',
    0.8
  );
  return blob;
}
