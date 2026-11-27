import { create } from 'zustand';
import {
  zoomAroundPoint,
  fitViewport,
  centerViewport,
  resizeViewport,
  clamp,
  MIN_ZOOM,
  MAX_ZOOM,
} from '@/utils/coordinates.js';

// Viewport state is kept out of the document store so zooming/panning never
// re-renders annotation components.
export const useViewportStore = create((set, get) => ({
  zoom: 1,
  x: 0,
  y: 0,
  containerSize: { width: 0, height: 0 },
  imageSize: null,
  hasFitted: false,

  setImageSize(imageSize) {
    set({ imageSize, hasFitted: false });
  },

  setViewport(v) {
    set({ zoom: clamp(v.zoom ?? get().zoom, MIN_ZOOM, MAX_ZOOM), x: v.x ?? get().x, y: v.y ?? get().y });
  },

  setContainerSize(size) {
    const s = get();
    if (s.imageSize && !s.hasFitted && size.width > 0 && size.height > 0) {
      set({ containerSize: size, ...fitViewport(s.imageSize, size), hasFitted: true });
      return;
    }
    if (size.width === s.containerSize.width && size.height === s.containerSize.height) return;
    const next = s.containerSize.width ? resizeViewport({ zoom: s.zoom, x: s.x, y: s.y }, s.containerSize, size) : {};
    set({ containerSize: size, ...next });
  },

  zoomAt(screenPoint, nextZoom) {
    const s = get();
    set(zoomAroundPoint({ zoom: s.zoom, x: s.x, y: s.y }, screenPoint, nextZoom));
  },

  zoomBy(factor) {
    const s = get();
    const c = { x: s.containerSize.width / 2, y: s.containerSize.height / 2 };
    s.zoomAt(c, s.zoom * factor);
  },

  zoomTo(zoom) {
    const s = get();
    s.zoomAt({ x: s.containerSize.width / 2, y: s.containerSize.height / 2 }, zoom);
  },

  fit() {
    const s = get();
    if (!s.imageSize || !s.containerSize.width) return;
    set({ ...fitViewport(s.imageSize, s.containerSize), hasFitted: true });
  },

  actualSize() {
    const s = get();
    if (!s.imageSize) return;
    set(centerViewport(s.imageSize, s.containerSize, 1));
  },

  panBy(dx, dy) {
    set({ x: get().x + dx, y: get().y + dy });
  },
}));

export const ZOOM_PRESETS = [0.1, 0.25, 0.5, 1, 2, 4, 8];
export { MIN_ZOOM, MAX_ZOOM };

// Cursor position in image px — high-frequency, consumed only by the status bar.
export const useCursorStore = create((set) => ({
  cursor: null,
  setCursor: (cursor) => set({ cursor }),
}));
