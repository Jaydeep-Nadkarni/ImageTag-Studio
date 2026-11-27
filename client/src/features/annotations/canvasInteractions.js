// Stable, module-level Konva event handlers for annotation nodes. They talk to
// the stores directly so node components stay memoised (handler identity
// never changes).
import { useEditorStore } from '@/stores/editorStore.js';
import { useUiStore } from '@/stores/uiStore.js';
import { imageDeltaToNorm, imageToNorm } from '@/utils/coordinates.js';
import { layoutLabel } from './labelLayout.js';

const editor = () => useEditorStore.getState();

function setCursor(e, cursor) {
  const stage = e.target.getStage();
  if (stage) stage.container().style.cursor = cursor;
}

function annId(e) {
  return e.currentTarget?.getAttr('annId') || e.target.getAttr('annId');
}

// ---- selection ------------------------------------------------------------------

export function onAnnotationPointerDown(e) {
  const st = editor();
  if (st.tool !== 'select') return;
  if (e.evt.button !== undefined && e.evt.button !== 0) return;
  const id = annId(e);
  if (!id) return;
  const additive = e.evt.shiftKey || e.evt.metaKey || e.evt.ctrlKey;
  if (additive) st.toggleSelection(id);
  else if (!st.selectedIds.includes(id)) st.setSelection([id]);
}

export function onAnnotationEnter(e) {
  if (editor().tool === 'select') setCursor(e, 'move');
}
export function onAnnotationLeave(e) {
  if (editor().tool === 'select') setCursor(e, '');
}

// ---- whole-annotation translation (root group) -------------------------------------
// The root group sits at (0,0); during a drag Konva moves it, we read that offset as
// the delta, apply it to all selected annotations from their pre-drag originals and
// reset the group back to (0,0) so geometry stays defined by the data only.

let translateIds = [];

export function onTranslateStart(e) {
  if (e.target !== e.currentTarget) return;
  const st = editor();
  const id = annId(e);
  if (!st.selectedIds.includes(id)) st.setSelection([id]);
  translateIds = editor().selectedIds.slice();
  st.beginTransaction();
}

function applyTranslate(e) {
  const node = e.target;
  const st = editor();
  if (!st.image) return;
  const delta = imageDeltaToNorm(node.position(), st.image);
  st.translateFromOriginals(translateIds, delta);
  node.position({ x: 0, y: 0 });
}

export function onTranslateMove(e) {
  if (e.target !== e.currentTarget) return;
  applyTranslate(e);
}

export function onTranslateEnd(e) {
  if (e.target !== e.currentTarget) return;
  // The group is reset to (0,0) after every move; only a pending offset needs applying.
  const p = e.target.position();
  if (p.x !== 0 || p.y !== 0) applyTranslate(e);
  editor().endTransaction();
  translateIds = [];
}

// ---- label box (moves label only, never the anchor) ----------------------------------

export function onLabelBoxDragStart(e) {
  e.cancelBubble = true;
  const st = editor();
  const id = annId(e);
  st.setSelection([id]);
  st.beginTransaction();
}

function applyLabelBox(e) {
  e.cancelBubble = true;
  const st = editor();
  const id = annId(e);
  const pos = imageToNorm(e.target.position(), st.image);
  st.updateTransient((list) => list.map((a) => (a.id === id ? { ...a, labelPos: pos, autoPlace: false } : a)));
}

export function onLabelBoxDragMove(e) {
  applyLabelBox(e);
}
export function onLabelBoxDragEnd(e) {
  applyLabelBox(e);
  editor().endTransaction();
}

/** Freeze an auto-placed label at its current computed position. */
export function freezeLabelPosition(a, imageSize) {
  const L = layoutLabel(a, imageSize);
  return { labelPos: imageToNorm({ x: L.box.x, y: L.box.y }, imageSize), autoPlace: false };
}

export function onLabelDblClick(e) {
  const id = annId(e);
  editor().setSelection([id]);
  useUiStore.getState().requestFocus('title');
}

// ---- magnifier lens (moves destination only, never the source) -------------------------

export function onLensDragStart(e) {
  e.cancelBubble = true;
  const st = editor();
  st.setSelection([annId(e)]);
  st.beginTransaction();
}

function applyLens(e) {
  e.cancelBubble = true;
  const st = editor();
  const id = annId(e);
  const dest = imageToNorm(e.target.position(), st.image);
  st.updateTransient((list) => list.map((a) => (a.id === id ? { ...a, dest } : a)));
}

export function onLensDragMove(e) {
  applyLens(e);
}
export function onLensDragEnd(e) {
  applyLens(e);
  editor().endTransaction();
}

// ---- text ----------------------------------------------------------------------------------

export function onTextDblClick(e) {
  const id = annId(e);
  const st = editor();
  const a = st.annotations.find((x) => x.id === id);
  if (!a || a.locked) return;
  st.setSelection([id]);
  st.setEditingText(id);
}

export function onMarkerDblClick(e) {
  const id = annId(e);
  editor().setSelection([id]);
  useUiStore.getState().requestFocus('title');
}

/** Props shared by every annotation's root group. */
export function rootProps(a, interactive) {
  const live = interactive && !a.locked;
  return {
    id: a.id,
    name: `annotation-root type-${a.type}`,
    annId: a.id,
    opacity: a.opacity,
    listening: live,
    draggable: live,
    onMouseDown: onAnnotationPointerDown,
    onTouchStart: onAnnotationPointerDown,
    onMouseEnter: onAnnotationEnter,
    onMouseLeave: onAnnotationLeave,
    onDragStart: onTranslateStart,
    onDragMove: onTranslateMove,
    onDragEnd: onTranslateEnd,
  };
}
