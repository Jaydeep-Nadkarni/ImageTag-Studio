import { memo, useCallback, useEffect, useRef } from 'react';
import { Stage, Layer, Image as KImage, Rect } from 'react-konva';
import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '@/stores/editorStore.js';
import { useViewportStore, useCursorStore } from '@/stores/viewportStore.js';
import { useDraftStore } from '@/stores/draftStore.js';
import { useUiStore } from '@/stores/uiStore.js';
import { useElementSize } from '@/hooks/useElementSize.js';
import { registerStage, unregisterStage } from '@/services/stageRegistry.js';
import { clientToScreen, screenToImage, imageToNorm, snapAngle, rectsIntersect, normalizeRect } from '@/utils/coordinates.js';
import { TOOLS } from '@/constants/tools.js';
import { createFromClick, createFromDrag, createFixedMagnifier } from '@/features/annotations/factory.js';
import { runCalibrationDialog } from '@/features/measurements/calibrationActions.js';
import AnnotationLayer from './AnnotationLayer.jsx';
import SelectionOverlay from './SelectionOverlay.jsx';
import DraftLayer from './DraftLayer.jsx';
import TextEditorOverlay from './TextEditorOverlay.jsx';

const editor = () => useEditorStore.getState();
const viewport = () => useViewportStore.getState();
const drafts = () => useDraftStore.getState();

const ImageLayer = memo(function ImageLayer({ image, width, height }) {
  return (
    <Layer name="image-layer" listening={false}>
      {image && <KImage image={image} width={width} height={height} />}
    </Layer>
  );
});

/** Screen-size-constant frame around the photo (UI only, never exported). */
function ImageFrame({ width, height }) {
  const zoom = useViewportStore((s) => s.zoom);
  return (
    <Rect
      x={-0.5 / zoom}
      y={-0.5 / zoom}
      width={width + 1 / zoom}
      height={height + 1 / zoom}
      stroke="rgba(0,0,0,0.12)"
      strokeWidth={1 / zoom}
      listening={false}
    />
  );
}

function ExportAreaOutline({ area }) {
  const zoom = useViewportStore((s) => s.zoom);
  if (!area) return null;
  return (
    <Rect
      x={area.x}
      y={area.y}
      width={area.width}
      height={area.height}
      stroke="#2563eb"
      strokeWidth={1.5 / zoom}
      dash={[6 / zoom, 4 / zoom]}
      listening={false}
    />
  );
}

/**
 * The interactive canvas. `readOnly` renders the same layers without editing
 * (used by the export preview so exports clone identical nodes).
 */
export default function CanvasStage({ image, readOnly = false, exportArea = null, backdrop = 'dots' }) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);
  const size = useElementSize(containerRef);
  const vp = useViewportStore(useShallow((s) => ({ zoom: s.zoom, x: s.x, y: s.y })));
  const imageSize = useEditorStore((s) => s.image);
  const tool = useEditorStore((s) => s.tool);
  const spaceDown = useDraftStore((s) => s.spaceDown);
  const gesture = useRef(null);

  useEffect(() => {
    if (size.width && size.height) viewport().setContainerSize(size);
  }, [size]);

  useEffect(() => {
    if (imageSize) viewport().setImageSize(imageSize);
  }, [imageSize]);

  const hasSize = size.width > 0 && size.height > 0;
  // Callback ref: react-konva may recreate the Konva stage (e.g. StrictMode
  // remounts), so always register whichever instance is current.
  const setStageRef = useCallback((node) => {
    if (stageRef.current && stageRef.current !== node) unregisterStage(stageRef.current);
    stageRef.current = node;
    if (node) registerStage(node);
  }, []);

  // ---- pointer helpers ------------------------------------------------------------

  const clientToImage = useCallback((clientX, clientY) => {
    const rect = containerRef.current.getBoundingClientRect();
    const v = viewport();
    return screenToImage(clientToScreen(clientX, clientY, rect), v);
  }, []);

  const reportCursor = useCallback(
    (clientX, clientY) => {
      const p = clientToImage(clientX, clientY);
      useCursorStore.getState().setCursor(p);
      return p;
    },
    [clientToImage]
  );

  // ---- gesture lifecycle (window listeners so drags can leave the canvas) ------------------

  const endGesture = useCallback(() => {
    window.removeEventListener('mousemove', onWindowMove); // eslint-disable-line no-use-before-define
    window.removeEventListener('mouseup', onWindowUp); // eslint-disable-line no-use-before-define
    gesture.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishDraw = useCallback((g) => {
    const st = editor();
    const d = drafts().draft;
    drafts().setDraft(null);
    if (!d) return;
    const minLen = 4 / viewport().zoom;
    if (g.tool === 'calibrate') {
      if (Math.hypot(d.current.x - d.start.x, d.current.y - d.start.y) < minLen) return;
      runCalibrationDialog(imageToNorm(d.start, st.image), imageToNorm(d.current, st.image));
      return;
    }
    const a = createFromDrag(g.tool, d.start, d.current, d.points, {
      image: st.image,
      annotations: st.annotations,
      toolOptions: st.toolOptions,
      minLen,
    });
    if (a) st.addAnnotation(a);
  }, []);

  const finishMarquee = useCallback(() => {
    const m = drafts().marquee;
    drafts().setMarquee(null);
    if (!m) return;
    const rect = normalizeRect(m.start, m.current);
    if (rect.width * viewport().zoom < 3 && rect.height * viewport().zoom < 3) return;
    const stage = stageRef.current;
    const layer = stage.findOne('.annotation-layer');
    const st = editor();
    const hits = [];
    for (const a of st.annotations) {
      if (!a.visible || a.locked) continue;
      const node = stage.findOne(`#${a.id}`);
      if (!node) continue;
      if (rectsIntersect(rect, node.getClientRect({ relativeTo: layer, skipShadow: true }))) hits.push(a.id);
    }
    const base = m.additive ? st.selectedIds.filter((id) => !hits.includes(id)) : [];
    st.setSelection([...base, ...hits]);
  }, []);

  const onWindowMove = useCallback(
    (e) => {
      const g = gesture.current;
      if (!g) return;
      if (g.type === 'pan') {
        viewport().panBy(e.clientX - g.lastX, e.clientY - g.lastY);
        g.lastX = e.clientX;
        g.lastY = e.clientY;
        return;
      }
      let p = reportCursor(e.clientX, e.clientY);
      if (g.type === 'draw') {
        const d = drafts().draft;
        if (!d) return;
        if (e.shiftKey && ['line', 'arrow', 'measure', 'calibrate'].includes(g.tool)) p = snapAngle(d.start, p);
        const points = g.tool === 'freehand' ? [...d.points, p] : d.points;
        drafts().setDraft({ ...d, current: p, points });
      } else if (g.type === 'marquee') {
        drafts().setMarquee({ ...drafts().marquee, current: p });
      }
    },
    [reportCursor]
  );

  const onWindowUp = useCallback(
    (e) => {
      const g = gesture.current;
      if (g?.type === 'draw') {
        onWindowMove(e);
        finishDraw(g);
      } else if (g?.type === 'marquee') {
        onWindowMove(e);
        finishMarquee();
      }
      if (g?.type === 'pan' && containerRef.current) containerRef.current.style.cursor = '';
      endGesture();
    },
    [onWindowMove, finishDraw, finishMarquee, endGesture]
  );

  const beginGesture = useCallback(
    (g) => {
      gesture.current = g;
      window.addEventListener('mousemove', onWindowMove);
      window.addEventListener('mouseup', onWindowUp);
    },
    [onWindowMove, onWindowUp]
  );

  useEffect(() => () => endGesture(), [endGesture]);

  // ---- stage events --------------------------------------------------------------------

  const onMouseDown = useCallback(
    (e) => {
      if (readOnly) {
        if (e.evt.button === 0 || e.evt.button === 1) {
          beginGesture({ type: 'pan', lastX: e.evt.clientX, lastY: e.evt.clientY });
        }
        return;
      }
      const st = editor();
      const evt = e.evt;
      const panning = evt.button === 1 || drafts().spaceDown || st.tool === 'pan';
      if (panning) {
        evt.preventDefault();
        containerRef.current.style.cursor = 'grabbing';
        beginGesture({ type: 'pan', lastX: evt.clientX, lastY: evt.clientY });
        return;
      }
      if (evt.button !== 0) return;
      if (st.editingTextId) {
        // Blurring the textarea commits the edit (see TextEditorOverlay).
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        if (editor().editingTextId) editor().setEditingText(null);
        return;
      }
      const stage = stageRef.current;
      const p = clientToImage(evt.clientX, evt.clientY);
      const tool = st.tool;

      if (tool === 'select') {
        if (e.target !== stage) return; // annotation nodes handle their own selection/drag
        const additive = evt.shiftKey || evt.metaKey || evt.ctrlKey;
        if (!additive) st.clearSelection();
        drafts().setMarquee({ start: p, current: p, additive });
        beginGesture({ type: 'marquee' });
        return;
      }

      const def = TOOLS[tool];
      const ctx = { image: st.image, annotations: st.annotations, toolOptions: st.toolOptions };

      if (tool === 'magnifier') {
        if (st.toolOptions.magnifierMode === 'fixed') {
          const pending = drafts().pendingSource;
          if (!pending) {
            drafts().setPendingSource(p);
          } else {
            drafts().setPendingSource(null);
            st.addAnnotation(createFixedMagnifier(pending, p, ctx));
            st.setTool('select');
          }
          return;
        }
        st.addAnnotation(createFromClick('magnifier', p, ctx));
        st.setTool('select');
        return;
      }

      if (def?.kind === 'click') {
        const a = createFromClick(tool, p, ctx);
        if (!a) return;
        st.addAnnotation(a);
        if (tool === 'text') {
          st.setTool('select');
          st.setEditingText(a.id);
        } else if (tool === 'label') {
          st.setTool('select');
          useUiStore.getState().requestFocus('title');
        }
        // markers stay in marker mode for rapid numbering
        return;
      }

      if (def?.kind === 'drag') {
        drafts().setDraft({ tool, start: p, current: p, points: [p] });
        beginGesture({ type: 'draw', tool });
      }
    },
    [readOnly, beginGesture, clientToImage]
  );

  const onMouseMove = useCallback(
    (e) => {
      if (!gesture.current) reportCursor(e.evt.clientX, e.evt.clientY);
    },
    [reportCursor]
  );

  const onMouseLeave = useCallback(() => {
    if (!gesture.current) useCursorStore.getState().setCursor(null);
  }, []);

  const onWheel = useCallback((e) => {
    e.evt.preventDefault();
    const evt = e.evt;
    const rect = containerRef.current.getBoundingClientRect();
    const pt = clientToScreen(evt.clientX, evt.clientY, rect);
    let dy = evt.deltaY;
    if (evt.deltaMode === 1) dy *= 33;
    else if (evt.deltaMode === 2) dy *= rect.height;
    const sensitivity = evt.ctrlKey ? 0.01 : 0.0015;
    const factor = Math.exp(-dy * sensitivity);
    const v = viewport();
    v.zoomAt(pt, v.zoom * factor);
  }, []);

  const cursor = readOnly
    ? 'grab'
    : spaceDown || tool === 'pan'
      ? 'grab'
      : tool === 'select'
        ? 'default'
        : tool === 'text'
          ? 'text'
          : 'crosshair';

  const backdropClass = `canvas-backdrop-${backdrop}`;

  return (
    <div ref={containerRef} className={`relative h-full w-full overflow-hidden ${backdropClass}`} style={{ cursor }}>
      {hasSize && (
        <Stage
          ref={setStageRef}
          width={size.width}
          height={size.height}
          scaleX={vp.zoom}
          scaleY={vp.zoom}
          x={vp.x}
          y={vp.y}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseLeave={onMouseLeave}
          onWheel={onWheel}
          onContextMenu={(e) => e.evt.preventDefault()}
        >
          <ImageLayer image={image} width={imageSize?.width} height={imageSize?.height} />
          <AnnotationLayer image={image} interactive={!readOnly} />
          <Layer name="ui-layer">
            {imageSize && <ImageFrame width={imageSize.width} height={imageSize.height} />}
            {!readOnly && <SelectionOverlay />}
            {!readOnly && <DraftLayer />}
            {readOnly && <ExportAreaOutline area={exportArea} />}
          </Layer>
        </Stage>
      )}
      {!readOnly && <TextEditorOverlay />}
    </div>
  );
}
