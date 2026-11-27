// Bridge so UI (Ctrl+S, Save button, navigation) can trigger an immediate save
// handled by the active useAutosave instance.
let saver = null;

export function registerSaver(fn) {
  saver = fn;
  return () => {
    if (saver === fn) saver = null;
  };
}

export async function saveNow() {
  if (saver) return saver();
  return null;
}
