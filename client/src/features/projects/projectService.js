import { db } from '@/services/db.js';
import { SCHEMA_VERSION, generateId } from '@shared/schemas/index.js';
import { defaultCalibration, defaultSettings, sanitizeProjectData } from '@shared/schemas/projectSchema.js';
import { prepareImageFile, createThumbnailBlob } from '@/features/image/imageLoader.js';
import { primeProjectImage } from '@/features/image/imageCache.js';

function nameFromFile(fileName) {
  const base = String(fileName || 'Untitled').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : 'Untitled project';
}

/** Create a project from an uploaded image file. Returns the project record. */
export async function createProjectFromFile(file) {
  const prepared = await prepareImageFile(file);
  const now = Date.now();
  const id = generateId('prj');
  const project = {
    id,
    name: nameFromFile(prepared.meta.fileName),
    schemaVersion: SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    image: prepared.meta,
    annotations: [],
    calibration: defaultCalibration(),
    settings: defaultSettings(),
  };
  let thumb = null;
  try {
    thumb = await createThumbnailBlob(prepared.img, prepared.meta.width, prepared.meta.height);
  } catch {
    /* thumbnail is optional */
  }
  await db.transaction('rw', db.projects, db.images, db.thumbnails, async () => {
    await db.projects.add(project);
    await db.images.put({ id, blob: prepared.blob });
    if (thumb) await db.thumbnails.put({ id, blob: thumb, updatedAt: now });
  });
  primeProjectImage(id, prepared.img, prepared.url);
  return project;
}

export async function listProjects() {
  return db.projects.orderBy('updatedAt').reverse().toArray();
}

export async function getProject(id) {
  const rec = await db.projects.get(id);
  if (!rec) return null;
  // Validate on read: protects the editor from corrupted / older records.
  const clean = sanitizeProjectData(rec);
  clean.id = rec.id;
  return clean;
}

export async function saveProjectDocument(id, doc) {
  const updatedAt = Date.now();
  const changes = {
    name: doc.name,
    annotations: doc.annotations,
    calibration: doc.calibration,
    settings: doc.settings,
    updatedAt,
    schemaVersion: SCHEMA_VERSION,
  };
  const count = await db.projects.update(id, changes);
  if (!count) throw new Error('Project no longer exists.');
  return updatedAt;
}

export async function renameProject(id, name) {
  const clean = String(name || '').trim().slice(0, 120) || 'Untitled project';
  await db.projects.update(id, { name: clean, updatedAt: Date.now() });
  return clean;
}

export async function duplicateProject(id) {
  const src = await db.projects.get(id);
  if (!src) throw new Error('Project not found.');
  const img = await db.images.get(id);
  const thumb = await db.thumbnails.get(id);
  const now = Date.now();
  const newId = generateId('prj');
  const copy = {
    ...structuredClone(src),
    id: newId,
    name: `${src.name} copy`.slice(0, 120),
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction('rw', db.projects, db.images, db.thumbnails, async () => {
    await db.projects.add(copy);
    if (img) await db.images.put({ id: newId, blob: img.blob });
    if (thumb) await db.thumbnails.put({ id: newId, blob: thumb.blob, updatedAt: now });
  });
  return copy;
}

export async function deleteProject(id) {
  await db.transaction('rw', db.projects, db.images, db.thumbnails, async () => {
    await db.projects.delete(id);
    await db.images.delete(id);
    await db.thumbnails.delete(id);
  });
}

export async function saveThumbnail(id, blob) {
  await db.thumbnails.put({ id, blob, updatedAt: Date.now() });
}

export async function getThumbnail(id) {
  return db.thumbnails.get(id);
}

export async function getImageBlob(id) {
  const rec = await db.images.get(id);
  return rec?.blob || null;
}

/** Store a fully validated imported project. */
export async function storeImportedProject(project, imageBlob, thumbBlob) {
  await db.transaction('rw', db.projects, db.images, db.thumbnails, async () => {
    await db.projects.add(project);
    await db.images.put({ id: project.id, blob: imageBlob });
    if (thumbBlob) await db.thumbnails.put({ id: project.id, blob: thumbBlob, updatedAt: Date.now() });
  });
  return project;
}
