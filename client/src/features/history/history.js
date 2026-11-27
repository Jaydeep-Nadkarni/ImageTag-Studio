// Snapshot-based undo/redo. Snapshots hold references to immutable annotation
// objects, so consecutive snapshots share unchanged items (cheap memory-wise).

export const HISTORY_LIMIT = 200;
const MERGE_WINDOW_MS = 1200;

export function createHistory() {
  return { past: [], future: [], lastMergeKey: null, lastTime: 0 };
}

export function takeSnapshot(state) {
  return { annotations: state.annotations, calibration: state.calibration, settings: state.settings };
}

export function snapshotsEqual(a, b) {
  return a.annotations === b.annotations && a.calibration === b.calibration && a.settings === b.settings;
}

/**
 * Record `before` as an undo point. If `mergeKey` matches the previous entry
 * within the merge window, the previous entry is kept instead (coalescing
 * keystrokes / slider moves into one step).
 */
export function pushHistory(history, before, mergeKey = null) {
  const now = Date.now();
  if (mergeKey && history.lastMergeKey === mergeKey && now - history.lastTime < MERGE_WINDOW_MS) {
    return { ...history, future: [], lastTime: now };
  }
  const past = history.past.length >= HISTORY_LIMIT ? history.past.slice(1) : history.past.slice();
  past.push(before);
  return { past, future: [], lastMergeKey: mergeKey, lastTime: now };
}

export function undoHistory(history, current) {
  if (!history.past.length) return null;
  const past = history.past.slice(0, -1);
  const target = history.past[history.past.length - 1];
  return {
    history: { past, future: [current, ...history.future], lastMergeKey: null, lastTime: 0 },
    snapshot: target,
  };
}

export function redoHistory(history, current) {
  if (!history.future.length) return null;
  const [target, ...future] = history.future;
  return {
    history: { past: [...history.past, current], future, lastMergeKey: null, lastTime: 0 },
    snapshot: target,
  };
}
