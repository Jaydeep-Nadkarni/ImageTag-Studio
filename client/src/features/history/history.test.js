import { describe, it, expect } from 'vitest';
import { createHistory, pushHistory, undoHistory, redoHistory, HISTORY_LIMIT } from './history.js';

const snap = (n) => ({ annotations: [n], calibration: {}, settings: {} });

describe('history', () => {
  it('undoes and redoes snapshots in order', () => {
    let h = createHistory();
    h = pushHistory(h, snap(0));
    h = pushHistory(h, snap(1));
    const u1 = undoHistory(h, snap(2));
    expect(u1.snapshot).toEqual(snap(1));
    const u2 = undoHistory(u1.history, u1.snapshot);
    expect(u2.snapshot).toEqual(snap(0));
    const r1 = redoHistory(u2.history, u2.snapshot);
    expect(r1.snapshot).toEqual(snap(1));
    expect(undoHistory(createHistory(), snap(0))).toBeNull();
  });

  it('coalesces entries with the same merge key', () => {
    let h = createHistory();
    h = pushHistory(h, snap(0), 'a:title');
    h = pushHistory(h, snap(1), 'a:title');
    h = pushHistory(h, snap(2), 'a:title');
    expect(h.past).toHaveLength(1);
    h = pushHistory(h, snap(3), 'a:desc');
    expect(h.past).toHaveLength(2);
  });

  it('clears redo on new edits and caps the stack', () => {
    let h = createHistory();
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = pushHistory(h, snap(i));
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    const u = undoHistory(h, snap(999));
    expect(u.history.future).toHaveLength(1);
    const after = pushHistory(u.history, snap(1000));
    expect(after.future).toHaveLength(0);
  });
});
