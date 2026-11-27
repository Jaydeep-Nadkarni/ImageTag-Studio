import { create } from 'zustand';

let toastId = 0;
let dialogId = 0;

export const useUiStore = create((set, get) => ({
  leftPanelOpen: true,
  rightPanelOpen: true,
  layersOpen: true,
  saveStatus: 'saved', // saved | unsaved | saving | error
  lastSavedAt: null,
  focusRequest: null, // { field, nonce } — inspector focuses this field
  toasts: [],
  dialogs: [],

  togglePanel(key) {
    set({ [key]: !get()[key] });
  },
  setSaveStatus(saveStatus, extra = {}) {
    set({ saveStatus, ...extra });
  },
  requestFocus(field) {
    set({ focusRequest: { field, nonce: Date.now() } });
  },

  toast(message, { type = 'info', duration = 3500 } = {}) {
    const id = ++toastId;
    set({ toasts: [...get().toasts, { id, message, type }] });
    if (duration) setTimeout(() => get().dismissToast(id), duration);
    return id;
  },
  dismissToast(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },

  /** Opens a dialog and resolves with its result. kind: confirm | prompt | custom */
  openDialog(config) {
    return new Promise((resolve) => {
      const id = ++dialogId;
      set({ dialogs: [...get().dialogs, { id, ...config, resolve }] });
    });
  },
  closeDialog(id, result) {
    const d = get().dialogs.find((x) => x.id === id);
    set({ dialogs: get().dialogs.filter((x) => x.id !== id) });
    d?.resolve(result);
  },
}));

export const toast = (message, opts) => useUiStore.getState().toast(message, opts);
export const confirmDialog = (opts) => useUiStore.getState().openDialog({ kind: 'confirm', ...opts });
export const promptDialog = (opts) => useUiStore.getState().openDialog({ kind: 'prompt', ...opts });
export const openDialog = (opts) => useUiStore.getState().openDialog(opts);
