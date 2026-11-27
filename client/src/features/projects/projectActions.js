// High-level project operations shared by the dashboard and the editor.
import { db } from '@/services/db.js';
import { downloadBlob, safeFileName } from '@/utils/file.js';
import { decodeBlob, createThumbnailBlob } from '@/features/image/imageLoader.js';
import { buildItagPackage, parseItagPackage, ItagError } from './itagFormat.js';
import { storeImportedProject } from './projectService.js';

export async function exportProjectItag(projectId) {
  const project = await db.projects.get(projectId);
  if (!project) throw new Error('Project not found.');
  const image = await db.images.get(projectId);
  if (!image?.blob) throw new Error('The original image is missing.');
  const thumb = await db.thumbnails.get(projectId);
  const blob = await buildItagPackage(project, image.blob, thumb?.blob || null);
  downloadBlob(blob, `${safeFileName(project.name)}.itag`);
  return blob;
}

export async function importItagFile(file) {
  if (!file) throw new ItagError('No file selected.');
  if (!/\.itag$/i.test(file.name) && !/zip|itag|octet-stream/.test(file.type || 'zip')) {
    throw new ItagError('Please choose an .itag project file.');
  }
  const { project, imageBlob, thumbBlob } = await parseItagPackage(file);

  // Verify the image really decodes and its dimensions match the metadata.
  const decoded = await decodeBlob(imageBlob).catch(() => {
    throw new ItagError('The embedded image could not be decoded.');
  });
  try {
    if (decoded.width !== project.image.width || decoded.height !== project.image.height) {
      // Normalised coordinates stay valid; just fix the metadata.
      project.image.width = decoded.width;
      project.image.height = decoded.height;
    }
    const thumb = thumbBlob || (await createThumbnailBlob(decoded.img, decoded.width, decoded.height).catch(() => null));
    await storeImportedProject(project, imageBlob, thumb);
  } finally {
    URL.revokeObjectURL(decoded.url);
  }
  return project;
}
