import { desktop } from './desktopBridge.js';

// Optional backend client. Every call degrades gracefully when the Express
// server is not running — the app never depends on it.
const BASE = import.meta.env.VITE_API_BASE || '/api';
let healthCache = null; // { ok, checkedAt, config }
const HEALTH_TTL = 30_000;

async function fetchWithTimeout(url, options = {}, timeout = 2500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function isBackendAvailable(force = false) {
  if (!force && healthCache && Date.now() - healthCache.checkedAt < HEALTH_TTL) return healthCache.ok;
  let ok = false;
  try {
    const res = await fetchWithTimeout(`${BASE}/health`, {}, 1500);
    if (res.ok) {
      const body = await res.json().catch(() => null);
      ok = body?.status === 'ok';
    }
  } catch {
    ok = false;
  }
  healthCache = { ok, checkedAt: Date.now() };
  return ok;
}

export async function getBackendConfig() {
  if (!(await isBackendAvailable())) return null;
  try {
    const res = await fetchWithTimeout(`${BASE}/config`);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/**
 * Convert an image the browser cannot decode (e.g. TIFF). In the desktop app
 * this runs natively in the main process; on the web it uses the optional
 * server. Resolves to a Blob or null when unavailable / failed.
 */
export async function processImageOnServer(file, { format = 'png', maxSize } = {}) {
  if (desktop) {
    try {
      const out = await desktop.convertImage(new Uint8Array(await file.arrayBuffer()), { format, maxSize });
      return new Blob([out.data], { type: out.mime });
    } catch {
      return null;
    }
  }
  if (!(await isBackendAvailable())) return null;
  const form = new FormData();
  form.append('image', file);
  form.append('format', format);
  if (maxSize) form.append('maxSize', String(maxSize));
  try {
    const res = await fetchWithTimeout(`${BASE}/process-image`, { method: 'POST', body: form }, 60_000);
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}
