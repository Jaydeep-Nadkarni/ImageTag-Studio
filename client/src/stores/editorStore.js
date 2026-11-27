import { create } from 'zustand';
import { getStyleDefaults } from '@shared/schemas/index.js';
import { defaultCalibration, defaultSettings } from '@shared/schemas/projectSchema.js';
import {
  createHistory,
  takeSnapshot,
  snapshotsEqual,
  pushHistory,
  undoHistory,
  redoHistory,
} from '@/features/history/history.js';
import {
  translateAnnotation,
  duplicateAnnotation,
  renumberMarkers as renumberMarkersFn,
} from '@/features/annotations/geometry.js';

export const DEFAULT_TOOL_OPTIONS = {
  magnifierShape: 'circle',
  magnifierMode: 'movable',
  measureKind: 'distance',
};

const emptyDoc = () => ({
  projectId: null,
  loaded: false,
  name: '',
  image: null,
  createdAt: 0,
  updatedAt: 0,
  annotations: [],
  calibration: defaultCalibration(),
  settings: defaultSettings(),
  revision: 0,
  selectedIds: [],
  editingTextId: null,
  history: createHistory(),
  tx: null,
});

const indexById = (list, id) => list.findIndex((a) => a.id === id);

export const useEditorStore = create((set, get) => ({
  ...emptyDoc(),
  tool: 'select',
  toolOptions: { ...DEFAULT_TOOL_OPTIONS },

  // ---- lifecycle ---------------------------------------------------------------

  loadDocument(project) {
    set({
      ...emptyDoc(),
      projectId: project.id,
      loaded: true,
      name: project.name,
      image: project.image,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      annotations: project.annotations || [],
      calibration: project.calibration || defaultCalibration(),
      settings: project.settings || defaultSettings(),
      tool: 'select',
    });
  },

  resetDocument() {
    set({ ...emptyDoc(), tool: 'select' });
  },

  getDocument() {
    const s = get();
    return { name: s.name, annotations: s.annotations, calibration: s.calibration, settings: s.settings };
  },

  // ---- core commit -------------------------------------------------------------

  /**
   * Apply a change to the document as one undoable step.
   * recipe(state) returns a partial {annotations?, calibration?, settings?}.
   */
  commit(recipe, { mergeKey = null, history = true, selectedIds } = {}) {
    const s = get();
    if (s.tx) {
      // Inside a gesture: just apply, the transaction records history.
      const partial = recipe(s);
      if (partial) set({ ...partial, ...(selectedIds ? { selectedIds } : null) });
      return;
    }
    const before = takeSnapshot(s);
    const partial = recipe(s);
    if (!partial) return;
    const next = { ...before, ...partial };
    if (snapshotsEqual(before, next)) {
      if (selectedIds) set({ selectedIds });
      return;
    }
    set({
      ...partial,
      history: history ? pushHistory(s.history, before, mergeKey) : s.history,
      revision: s.revision + 1,
      ...(selectedIds ? { selectedIds } : null),
    });
  },

  // ---- gesture transactions ------------------------------------------------------

  beginTransaction() {
    const s = get();
    if (s.tx) return;
    set({ tx: { before: takeSnapshot(s), originals: new Map(s.annotations.map((a) => [a.id, a])) } });
  },

  /** Update annotations during a gesture (no history entry, no autosave tick). */
  updateTransient(recipe) {
    const s = get();
    const annotations = recipe(s.annotations, s.tx?.originals);
    if (annotations && annotations !== s.annotations) set({ annotations });
  },

  endTransaction() {
    const s = get();
    if (!s.tx) return;
    const { before } = s.tx;
    const now = takeSnapshot(s);
    if (snapshotsEqual(before, now)) {
      set({ tx: null });
      return;
    }
    set({ tx: null, history: pushHistory(s.history, before), revision: s.revision + 1 });
  },

  cancelTransaction() {
    const s = get();
    if (!s.tx) return;
    set({ ...s.tx.before, tx: null });
  },

  /** Translate the given annotations from their transaction originals by a normalised delta. */
  translateFromOriginals(ids, delta) {
    const s = get();
    const originals = s.tx?.originals;
    if (!originals) return;
    const idSet = new Set(ids);
    const annotations = s.annotations.map((a) => {
      if (!idSet.has(a.id) || a.locked) return a;
      const orig = originals.get(a.id) || a;
      return translateAnnotation(orig, delta);
    });
    set({ annotations });
  },

  // ---- undo / redo -----------------------------------------------------------------

  undo() {
    const s = get();
    if (s.tx) return;
    const res = undoHistory(s.history, takeSnapshot(s));
    if (!res) return;
    const ids = new Set(res.snapshot.annotations.map((a) => a.id));
    set({
      ...res.snapshot,
      history: res.history,
      revision: s.revision + 1,
      selectedIds: s.selectedIds.filter((id) => ids.has(id)),
      editingTextId: null,
    });
  },

  redo() {
    const s = get();
    if (s.tx) return;
    const res = redoHistory(s.history, takeSnapshot(s));
    if (!res) return;
    const ids = new Set(res.snapshot.annotations.map((a) => a.id));
    set({
      ...res.snapshot,
      history: res.history,
      revision: s.revision + 1,
      selectedIds: s.selectedIds.filter((id) => ids.has(id)),
      editingTextId: null,
    });
  },

  // ---- annotation CRUD ---------------------------------------------------------------

  addAnnotation(annotation, { select = true } = {}) {
    get().commit((s) => ({ annotations: [...s.annotations, annotation] }), {
      selectedIds: select ? [annotation.id] : undefined,
    });
    return annotation;
  },

  /** patch: object or (annotation) => partial */
  updateAnnotation(id, patch, opts = {}) {
    get().commit((s) => {
      const i = indexById(s.annotations, id);
      if (i < 0) return null;
      const cur = s.annotations[i];
      const p = typeof patch === 'function' ? patch(cur) : patch;
      if (!p) return null;
      const changed = Object.keys(p).some((k) => p[k] !== cur[k]);
      if (!changed) return null;
      const annotations = s.annotations.slice();
      annotations[i] = { ...cur, ...p };
      return { annotations };
    }, opts);
  },

  updateAnnotations(ids, patch, opts = {}) {
    const idSet = new Set(ids);
    get().commit((s) => {
      let changed = false;
      const annotations = s.annotations.map((a) => {
        if (!idSet.has(a.id)) return a;
        const p = typeof patch === 'function' ? patch(a) : patch;
        if (!p || !Object.keys(p).some((k) => p[k] !== a[k])) return a;
        changed = true;
        return { ...a, ...p };
      });
      return changed ? { annotations } : null;
    }, opts);
  },

  removeAnnotations(ids) {
    const idSet = new Set(ids);
    if (!idSet.size) return;
    get().commit((s) => ({ annotations: s.annotations.filter((a) => !idSet.has(a.id)) }), {
      selectedIds: get().selectedIds.filter((id) => !idSet.has(id)),
    });
  },

  deleteSelected() {
    const s = get();
    const ids = s.selectedIds.filter((id) => {
      const a = s.annotations.find((x) => x.id === id);
      return a && !a.locked;
    });
    s.removeAnnotations(ids);
  },

  duplicateSelected() {
    const s = get();
    if (!s.selectedIds.length) return;
    const idSet = new Set(s.selectedIds);
    const copies = s.annotations.filter((a) => idSet.has(a.id)).map((a) => duplicateAnnotation(a));
    s.commit((st) => ({ annotations: [...st.annotations, ...copies] }), { selectedIds: copies.map((c) => c.id) });
  },

  nudgeSelected(delta) {
    const s = get();
    const ids = new Set(s.selectedIds);
    if (!ids.size) return;
    s.commit(
      (st) => ({ annotations: st.annotations.map((a) => (ids.has(a.id) && !a.locked ? translateAnnotation(a, delta) : a)) }),
      { mergeKey: `nudge:${s.selectedIds.join(',')}` }
    );
  },

  resetStyle(ids) {
    const s = get();
    const idSet = new Set(ids);
    s.commit((st) => ({
      annotations: st.annotations.map((a) =>
        idSet.has(a.id) ? { ...a, ...getStyleDefaults(a.type, st.image, a.kind) } : a
      ),
    }));
  },

  // ---- selection ----------------------------------------------------------------------

  setSelection(ids) {
    const cur = get().selectedIds;
    if (cur.length === ids.length && cur.every((id, i) => id === ids[i])) return;
    set({ selectedIds: ids });
  },
  toggleSelection(id) {
    const cur = get().selectedIds;
    set({ selectedIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  },
  clearSelection() {
    if (get().selectedIds.length) set({ selectedIds: [] });
  },
  selectAll() {
    set({ selectedIds: get().annotations.filter((a) => a.visible && !a.locked).map((a) => a.id) });
  },

  // ---- z-order -------------------------------------------------------------------------

  reorderSelected(direction) {
    const s = get();
    const sel = new Set(s.selectedIds);
    if (!sel.size) return;
    s.commit((st) => {
      const list = st.annotations.slice();
      if (direction === 'front') {
        return { annotations: [...list.filter((a) => !sel.has(a.id)), ...list.filter((a) => sel.has(a.id))] };
      }
      if (direction === 'back') {
        return { annotations: [...list.filter((a) => sel.has(a.id)), ...list.filter((a) => !sel.has(a.id))] };
      }
      if (direction === 'forward') {
        for (let i = list.length - 2; i >= 0; i--) {
          if (sel.has(list[i].id) && !sel.has(list[i + 1].id)) [list[i], list[i + 1]] = [list[i + 1], list[i]];
        }
      } else if (direction === 'backward') {
        for (let i = 1; i < list.length; i++) {
          if (sel.has(list[i].id) && !sel.has(list[i - 1].id)) [list[i], list[i - 1]] = [list[i - 1], list[i]];
        }
      }
      return { annotations: list };
    });
  },

  /** Move one annotation to an absolute index in the array (layers drag & drop). */
  moveAnnotationToIndex(id, toIndex) {
    get().commit((s) => {
      const from = indexById(s.annotations, id);
      if (from < 0) return null;
      const list = s.annotations.slice();
      const [item] = list.splice(from, 1);
      const idx = Math.max(0, Math.min(list.length, toIndex));
      list.splice(idx, 0, item);
      return { annotations: list };
    });
  },

  toggleVisible(id) {
    const a = get().annotations.find((x) => x.id === id);
    if (!a) return;
    get().updateAnnotation(id, { visible: !a.visible });
    if (a.visible) set({ selectedIds: get().selectedIds.filter((x) => x !== id) });
  },

  toggleLocked(id) {
    const a = get().annotations.find((x) => x.id === id);
    if (a) get().updateAnnotation(id, { locked: !a.locked });
  },

  renumberMarkers(all = false) {
    get().commit((s) => {
      const annotations = renumberMarkersFn(s.annotations, { all });
      return annotations === s.annotations ? null : { annotations };
    });
  },

  // ---- document-level -------------------------------------------------------------------

  setName(name) {
    const clean = String(name || '').slice(0, 120);
    const s = get();
    if (clean === s.name) return;
    set({ name: clean, revision: s.revision + 1 });
  },

  setCalibration(patch, opts = {}) {
    get().commit((s) => ({ calibration: { ...s.calibration, ...patch } }), opts);
  },

  setSettings(patch, opts = {}) {
    get().commit((s) => ({ settings: { ...s.settings, ...patch } }), opts);
  },

  // ---- tools ------------------------------------------------------------------------------

  setTool(tool) {
    if (get().tool === tool) return;
    set({ tool, editingTextId: null });
  },
  setToolOption(key, value) {
    set({ toolOptions: { ...get().toolOptions, [key]: value } });
  },
  setEditingText(id) {
    set({ editingTextId: id });
  },
}));

// Convenience selectors
export const selectSelectedAnnotations = (s) => {
  if (!s.selectedIds.length) return [];
  const ids = new Set(s.selectedIds);
  return s.annotations.filter((a) => ids.has(a.id));
};

export const canUndo = (s) => s.history.past.length > 0;
export const canRedo = (s) => s.history.future.length > 0;
