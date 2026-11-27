import Dexie from 'dexie';

// IndexedDB layout. Image blobs are kept apart from project metadata so the
// dashboard can list projects without touching (potentially huge) originals.
export const db = new Dexie('imagetag-studio');

db.version(1).stores({
  projects: 'id, name, updatedAt, createdAt',
  images: 'id', // { id: projectId, blob }
  thumbnails: 'id', // { id: projectId, blob, updatedAt }
});

export async function estimateStorage() {
  try {
    if (navigator.storage?.estimate) return await navigator.storage.estimate();
  } catch {
    /* ignore */
  }
  return null;
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* ignore */
  }
  return false;
}
