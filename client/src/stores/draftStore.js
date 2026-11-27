import { create } from 'zustand';

// Transient pointer-gesture state (drawing previews, marquee, pending fixed
// magnifier source). Only the draft layer subscribes, so drawing never
// re-renders annotations.
export const useDraftStore = create((set) => ({
  draft: null, // { tool, start, current, points, shift } in image px
  marquee: null, // { start, current } in image px
  pendingSource: null, // image px — fixed magnifier waiting for destination
  calibrationLine: null, // { start, current } in image px
  spaceDown: false,
  setDraft: (draft) => set({ draft }),
  setMarquee: (marquee) => set({ marquee }),
  setPendingSource: (pendingSource) => set({ pendingSource }),
  setSpaceDown: (spaceDown) => set({ spaceDown }),
  reset: () => set({ draft: null, marquee: null, pendingSource: null }),
}));
