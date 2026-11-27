// Sandboxed preload: exposes a minimal, explicit API to the web app.
// No Node.js or Electron objects leak into the page.
const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, cb) {
  const handler = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('imagetagDesktop', {
  isDesktop: true,
  platform: process.platform,
  /** Convert an image (Uint8Array) natively. Resolves { data, mime, width, height }. */
  convertImage: (data, opts) => ipcRenderer.invoke('image:convert', data, opts),
  getInfo: () => ipcRenderer.invoke('app:info'),
  /** Signals the UI is ready; resolves with files the OS asked to open at launch. */
  rendererReady: () => ipcRenderer.invoke('app:renderer-ready'),
  /** Files opened later (double-click, File > Open, drag onto dock icon). */
  onOpenFile: (cb) => subscribe('file:open', cb),
  /** Menu commands such as "new-project" or "import-project". */
  onMenuCommand: (cb) => subscribe('menu:command', cb),
  /** The window is closing: flush unsaved work, then call readyToClose(). */
  onBeforeClose: (cb) => subscribe('app:before-close', cb),
  readyToClose: () => ipcRenderer.send('app:ready-to-close'),
});
