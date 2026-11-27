// Holds the active Konva stage so non-React code (export, thumbnails) can
// reach the rendered layers without prop drilling.
let activeStage = null;
const listeners = new Set();

export function registerStage(stage) {
  activeStage = stage;
  listeners.forEach((fn) => fn(stage));
}

export function unregisterStage(stage) {
  if (activeStage === stage) activeStage = null;
}

export function getActiveStage() {
  return activeStage;
}

export function onStageChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
