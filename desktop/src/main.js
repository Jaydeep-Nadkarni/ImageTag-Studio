// ImageTag Studio — Electron main process.
//
// The production web build (client/dist) is served from a privileged custom
// scheme (app://bundle/) so the React router, IndexedDB and fetch behave like
// a normal secure origin. The renderer is fully sandboxed; it talks to the main
// process only through the small API in preload.js.
const { app, BrowserWindow, protocol, net, ipcMain, dialog, shell, Menu, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { convertImage } = require('./imageService');

const SCHEME = 'app';
const HOST = 'bundle';
const APP_URL = `${SCHEME}://${HOST}/`;
const DEV_URL = process.env.ITAG_DEV_URL || null;
const SMOKE_TEST = process.argv.includes('--smoke-test');
const WEB_ROOT = app.isPackaged
  ? path.join(process.resourcesPath, 'web')
  : path.join(__dirname, '..', '..', 'client', 'dist');

const OPENABLE = /\.(itag|jpe?g|png|webp|gif|bmp|avif|svg|tiff?|heic|heif)$/i;
const MAX_OPEN_BYTES = 400 * 1024 * 1024;

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

let mainWindow = null;
let rendererReady = false;
let allowClose = false;
const pendingFiles = [];
let lastSaveDir = null;

// ---- files opened by the OS / menu ---------------------------------------------------

function readOpenableFile(filePath) {
  try {
    if (!filePath || !OPENABLE.test(filePath)) return null;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > MAX_OPEN_BYTES) return null;
    const buf = fs.readFileSync(filePath);
    return { name: path.basename(filePath), data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength) };
  } catch (err) {
    console.error('Could not read', filePath, err);
    return null;
  }
}

function openFiles(paths) {
  for (const p of paths) {
    const file = readOpenableFile(p);
    if (!file) continue;
    if (rendererReady && mainWindow) mainWindow.webContents.send('file:open', file);
    else pendingFiles.push(file);
  }
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
}

function filesFromArgv(argv) {
  return argv.slice(app.isPackaged ? 1 : 2).filter((a) => !a.startsWith('-') && OPENABLE.test(a));
}

async function showOpenDialog(kind) {
  const filters =
    kind === 'project'
      ? [{ name: 'ImageTag Studio project', extensions: ['itag'] }]
      : [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif', 'svg', 'tif', 'tiff', 'heic', 'heif'] }];
  const res = await dialog.showOpenDialog(mainWindow, {
    title: kind === 'project' ? 'Open project' : 'New project from image',
    properties: ['openFile'],
    filters,
  });
  if (!res.canceled && res.filePaths[0]) openFiles([res.filePaths[0]]);
}

// ---- app protocol -----------------------------------------------------------------------

function registerAppProtocol() {
  const root = path.resolve(WEB_ROOT);
  protocol.handle(SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.host !== HOST) return new Response('Not found', { status: 404 });
    let rel;
    try {
      rel = decodeURIComponent(url.pathname);
    } catch {
      return new Response('Bad request', { status: 400 });
    }
    let file = path.resolve(root, `.${rel}`);
    if (file !== root && !file.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 });
    const exists = fs.existsSync(file) && fs.statSync(file).isFile();
    if (!exists) {
      // SPA routes (/editor/123) fall back to index.html; missing assets are 404s.
      if (path.extname(rel)) return new Response('Not found', { status: 404 });
      file = path.join(root, 'index.html');
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

// ---- window ---------------------------------------------------------------------------------

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#fafafa',
    title: 'ImageTag Studio',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      devTools: !app.isPackaged || SMOKE_TEST,
    },
  });

  const wc = mainWindow.webContents;
  const appOrigin = DEV_URL ? new URL(DEV_URL).origin : `${SCHEME}://${HOST}`;

  // Never open new Electron windows; send web links to the system browser.
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== appOrigin) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
  // The web app's "unsaved changes" beforeunload guard must not block closing;
  // the close handshake below flushes saves instead.
  wc.on('will-prevent-unload', (event) => event.preventDefault());

  mainWindow.once('ready-to-show', () => {
    if (!SMOKE_TEST) mainWindow.show();
  });

  // Ask the renderer to flush autosave before the window closes.
  mainWindow.on('close', (event) => {
    if (allowClose || !rendererReady) return;
    event.preventDefault();
    wc.send('app:before-close');
    setTimeout(() => {
      allowClose = true;
      mainWindow?.close();
    }, 4000); // safety net if the renderer never answers
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
    rendererReady = false;
    allowClose = false;
  });

  mainWindow.loadURL(DEV_URL || APP_URL);
  if (SMOKE_TEST) runSmokeTest(wc);
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const send = (cmd) => mainWindow?.webContents.send('menu:command', cmd);
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Project from Image…', accelerator: 'CmdOrCtrl+N', click: () => showOpenDialog('image') },
        { label: 'Open Project (.itag)…', accelerator: 'CmdOrCtrl+O', click: () => showOpenDialog('project') },
        { type: 'separator' },
        { label: 'All Projects', accelerator: 'CmdOrCtrl+Shift+H', click: () => send('show-projects') },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    // Clipboard roles only: undo/redo/select-all stay with the editor's own shortcuts.
    { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }] },
    {
      label: 'View',
      submenu: [
        { role: 'togglefullscreen' },
        ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }]),
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: 'About ImageTag Studio',
          click: () =>
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About ImageTag Studio',
              message: `ImageTag Studio ${app.getVersion()}`,
              detail: `Electron ${process.versions.electron} · Chromium ${process.versions.chrome}\nProjects are stored locally on this computer.`,
            }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---- IPC ---------------------------------------------------------------------------------------

function registerIpc() {
  ipcMain.handle('image:convert', async (event, data, opts) => {
    if (!event.senderFrame?.url?.startsWith(DEV_URL || APP_URL)) {
      throw new Error('Unauthorised sender');
    }
    return convertImage(data, opts || {});
  });
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    userData: app.isPackaged ? undefined : app.getPath('userData'),
  }));
  ipcMain.handle('app:renderer-ready', () => {
    rendererReady = true;
    return pendingFiles.splice(0, pendingFiles.length);
  });
  ipcMain.on('app:ready-to-close', () => {
    allowClose = true;
    mainWindow?.close();
  });

  // Remember the last folder used for exports.
  session.defaultSession.on('will-download', (_event, item) => {
    if (lastSaveDir) item.setSaveDialogOptions({ defaultPath: path.join(lastSaveDir, item.getFilename()) });
    item.once('done', (_e, state) => {
      if (state === 'completed' && item.getSavePath()) lastSaveDir = path.dirname(item.getSavePath());
    });
  });
}

// ---- smoke test (npm run smoke-test / ImageTag Studio.exe --smoke-test) ---------------------------

function runSmokeTest(wc) {
  const fail = (msg) => {
    console.log(`SMOKE ${JSON.stringify({ ok: false, error: msg })}`);
    app.exit(1);
  };
  const timer = setTimeout(() => fail('timeout'), 30000);
  wc.once('did-fail-load', (_e, code, desc) => fail(`load failed: ${code} ${desc}`));
  wc.once('did-finish-load', async () => {
    try {
      await new Promise((r) => setTimeout(r, 2500));
      // A real TIFF (which Chromium cannot decode) exercises native conversion end to end.
      const tiff = await require('sharp')({ create: { width: 2, height: 2, channels: 3, background: '#ffffff' } }).tiff().toBuffer();
      const tiffB64 = tiff.toString('base64');
      const pendingAtStart = filesFromArgv(process.argv).length > 0;
      const page = await wc.executeJavaScript(`(async () => {
        const db = await new Promise((res, rej) => { const r = indexedDB.open('itag-smoke'); r.onsuccess = () => { r.result.close(); res(true); }; r.onerror = () => rej(r.error); });
        const bridge = !!window.imagetagDesktop && window.imagetagDesktop.isDesktop;
        let conversion = null;
        if (bridge) {
          const bytes = Uint8Array.from(atob('${tiffB64}'), (c) => c.charCodeAt(0));
          const out = await window.imagetagDesktop.convertImage(bytes, { format: 'png' });
          conversion = { mime: out.mime, width: out.width, height: out.height, bytes: out.data.byteLength };
        }
        const projects = await new Promise((res) => {
          const r = indexedDB.open('imagetag-studio');
          r.onsuccess = () => {
            const db = r.result;
            if (!db.objectStoreNames.contains('projects')) { db.close(); res(0); return; }
            const c = db.transaction('projects').objectStore('projects').count();
            c.onsuccess = () => { db.close(); res(c.result); };
            c.onerror = () => { db.close(); res(-1); };
          };
          r.onerror = () => res(-1);
        });
        let opened = null;
        if (${pendingAtStart}) {
          for (let i = 0; i < 40 && !document.querySelector('.konvajs-content'); i++) await new Promise((r) => setTimeout(r, 250));
          await new Promise((r) => setTimeout(r, 500));
          opened = { path: location.pathname, canvas: !!document.querySelector('.konvajs-content'), layers: document.querySelectorAll('[role=option]').length, title: document.title };
        }
        return { projects, opened, title: document.title, heading: document.querySelector('header')?.innerText.slice(0, 40) || null, indexedDB: db, bridge, conversion, href: location.href };
      })()`);
      clearTimeout(timer);
      const ok =
        !!page.heading && page.indexedDB && page.bridge && page.conversion?.width === 2 && (!page.opened || page.opened.canvas);
      console.log(`SMOKE ${JSON.stringify({ ok, packaged: app.isPackaged, webRoot: WEB_ROOT, ...page })}`);
      app.exit(ok ? 0 : 1);
    } catch (err) {
      fail(String(err?.message || err));
    }
  });
}

// ---- lifecycle -----------------------------------------------------------------------------------

if (!SMOKE_TEST && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => openFiles(filesFromArgv(argv)));
  // macOS: double-clicked files / dropped on the dock icon
  app.on('open-file', (event, filePath) => {
    event.preventDefault();
    openFiles([filePath]);
  });

  app.whenReady().then(() => {
    registerAppProtocol();
    registerIpc();
    buildMenu();
    openFiles(filesFromArgv(process.argv));
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
