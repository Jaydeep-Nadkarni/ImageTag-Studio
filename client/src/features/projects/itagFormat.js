import JSZip from 'jszip';
import {
  ITAG_FORMAT,
  ITAG_FORMAT_VERSION,
  SCHEMA_VERSION,
  APP_NAME,
  APP_VERSION,
  LIMITS,
  MIME_EXTENSIONS,
  SUPPORTED_IMAGE_MIME,
  generateId,
} from '@shared/schemas/index.js';
import { sanitizeProjectData } from '@shared/schemas/projectSchema.js';

export class ItagError extends Error {}

const EXT_MIME = Object.fromEntries(Object.entries(MIME_EXTENSIONS).map(([m, e]) => [e, m]));

/**
 * Build a .itag ZIP package.
 * @param {object} project project record (no blob)
 * @param {Blob} imageBlob original image
 * @param {Blob|null} thumbBlob optional thumbnail
 * @returns {Promise<Blob>}
 */
export async function buildItagPackage(project, imageBlob, thumbBlob) {
  const zip = new JSZip();
  const ext = MIME_EXTENSIONS[project.image.mimeType] || 'png';
  const imagePath = `image/original.${ext}`;
  const manifest = {
    format: ITAG_FORMAT,
    formatVersion: ITAG_FORMAT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    createdWith: `${APP_NAME} ${APP_VERSION}`,
    exportedAt: new Date().toISOString(),
    files: {
      project: 'project.json',
      image: imagePath,
      thumbnail: thumbBlob ? 'thumbnail.jpg' : null,
    },
  };
  const data = {
    id: project.id,
    name: project.name,
    schemaVersion: SCHEMA_VERSION,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    image: project.image,
    annotations: project.annotations,
    calibration: project.calibration,
    settings: project.settings,
  };
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('project.json', JSON.stringify(data));
  zip.file(imagePath, imageBlob, { binary: true, compression: 'STORE' });
  if (thumbBlob) zip.file('thumbnail.jpg', thumbBlob, { binary: true, compression: 'STORE' });
  return zip.generateAsync({ type: 'blob', mimeType: 'application/x-imagetag', compression: 'DEFLATE' });
}

function safePath(p) {
  return typeof p === 'string' && p.length < 200 && !p.includes('..') && !p.startsWith('/') ? p : null;
}

/**
 * Parse and validate a .itag package.
 * @param {Blob|ArrayBuffer|Uint8Array} input
 * @returns {Promise<{ project: object, imageBlob: Blob, thumbBlob: Blob|null }>}
 */
export async function parseItagPackage(input) {
  const size = input?.size ?? input?.byteLength ?? 0;
  if (!size) throw new ItagError('The file is empty.');
  if (size > LIMITS.maxItagBytes) throw new ItagError('The project file is too large.');

  let zip;
  try {
    zip = await JSZip.loadAsync(input);
  } catch {
    throw new ItagError('This is not a valid .itag file (not a ZIP archive).');
  }
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) throw new ItagError('The project file has no manifest.');
  let manifest;
  try {
    manifest = JSON.parse(await manifestFile.async('string'));
  } catch {
    throw new ItagError('The project manifest is corrupt.');
  }
  if (manifest?.format !== ITAG_FORMAT) throw new ItagError('This file is not an ImageTag Studio project.');
  if (!Number.isFinite(manifest.formatVersion) || manifest.formatVersion > ITAG_FORMAT_VERSION) {
    throw new ItagError('This project was created by a newer version of ImageTag Studio.');
  }

  const projectPath = safePath(manifest.files?.project) || 'project.json';
  const projectFile = zip.file(projectPath);
  if (!projectFile) throw new ItagError('The project data is missing.');
  let raw;
  try {
    raw = JSON.parse(await projectFile.async('string'));
  } catch {
    throw new ItagError('The project data is corrupt.');
  }

  let project;
  try {
    project = sanitizeProjectData(raw);
  } catch (err) {
    throw new ItagError(`Invalid project data: ${err.message}`);
  }

  const imagePath = safePath(manifest.files?.image);
  const imageEntry = imagePath ? zip.file(imagePath) : zip.file(/^image\/original\.\w+$/)[0];
  if (!imageEntry) throw new ItagError('The original image is missing from the project file.');
  const ext = imageEntry.name.split('.').pop().toLowerCase();
  const mime = SUPPORTED_IMAGE_MIME.includes(project.image.mimeType) ? project.image.mimeType : EXT_MIME[ext];
  if (!mime) throw new ItagError('The embedded image format is not supported.');
  const imageData = await imageEntry.async('uint8array');
  if (imageData.byteLength > LIMITS.maxImageBytes) throw new ItagError('The embedded image is too large.');
  const imageBlob = new Blob([imageData], { type: mime });

  let thumbBlob = null;
  const thumbPath = safePath(manifest.files?.thumbnail);
  const thumbEntry = thumbPath ? zip.file(thumbPath) : null;
  if (thumbEntry) {
    const t = await thumbEntry.async('uint8array');
    if (t.byteLength < 5 * 1024 * 1024) thumbBlob = new Blob([t], { type: 'image/jpeg' });
  }

  const now = Date.now();
  project.id = generateId('prj'); // never trust/collide with existing ids
  project.image.mimeType = mime;
  project.image.size = imageBlob.size;
  project.updatedAt = now;
  return { project, imageBlob, thumbBlob };
}
