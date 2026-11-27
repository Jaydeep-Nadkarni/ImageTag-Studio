// Development: start (or reuse) the Vite dev server, then launch Electron
// pointed at it so the renderer hot-reloads.
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const DEV_URL = process.env.ITAG_DEV_URL || 'http://localhost:5173';
const root = path.join(__dirname, '..');
const isWin = process.platform === 'win32';

function ping() {
  return new Promise((resolve) => {
    const req = http.get(DEV_URL, (res) => {
      res.resume();
      resolve(res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => req.destroy());
  });
}

async function waitForServer(timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await ping()) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

(async () => {
  let vite = null;
  if (!(await ping())) {
    vite = spawn(isWin ? 'npm.cmd' : 'npm', ['--prefix', path.join(root, '..', 'client'), 'run', 'dev'], {
      stdio: 'inherit',
      shell: isWin,
    });
    if (!(await waitForServer())) {
      console.error(`Vite dev server did not start at ${DEV_URL}`);
      vite.kill();
      process.exit(1);
    }
  }
  const electronBin = require('electron');
  const child = spawn(electronBin, ['.'], { cwd: root, stdio: 'inherit', env: { ...process.env, ITAG_DEV_URL: DEV_URL } });
  child.on('exit', (code) => {
    if (vite) vite.kill();
    process.exit(code ?? 0);
  });
})();
