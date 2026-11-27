import { db } from '@/services/db.js';
import { decodeBlob } from './imageLoader.js';

// Keeps decoded originals for open projects and revokes object URLs when
// released, so large photos don't leak memory between projects.
const cache = new Map(); // projectId -> { promise, url, img, refs }

export function getProjectImage(projectId) {
  let entry = cache.get(projectId);
  if (!entry) {
    entry = { refs: 0, url: null, img: null, promise: null };
    entry.promise = (async () => {
      const rec = await db.images.get(projectId);
      if (!rec?.blob) throw new Error('The original image for this project is missing.');
      const decoded = await decodeBlob(rec.blob);
      entry.url = decoded.url;
      entry.img = decoded.img;
      return decoded.img;
    })();
    entry.promise.catch(() => cache.delete(projectId));
    cache.set(projectId, entry);
  }
  entry.refs += 1;
  return entry.promise;
}

export function releaseProjectImage(projectId) {
  const entry = cache.get(projectId);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs <= 0) {
    // Delay slightly so editor -> export navigation can reuse the decoded image.
    setTimeout(() => {
      const current = cache.get(projectId);
      if (current === entry && entry.refs <= 0) {
        if (entry.url) URL.revokeObjectURL(entry.url);
        cache.delete(projectId);
      }
    }, 3000);
  }
}

/** Seed the cache with an already decoded image (right after upload). */
export function primeProjectImage(projectId, img, url) {
  if (cache.has(projectId)) return;
  cache.set(projectId, { refs: 0, url, img, promise: Promise.resolve(img) });
  releaseProjectImage(projectId); // schedules cleanup unless someone takes a ref
  const entry = cache.get(projectId);
  if (entry) entry.refs = 0;
}
