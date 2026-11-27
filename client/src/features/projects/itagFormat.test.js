import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { buildItagPackage, parseItagPackage } from './itagFormat.js';
import { createAnnotation } from '@shared/schemas/index.js';
import { defaultCalibration, defaultSettings } from '@shared/schemas/projectSchema.js';
import { escapeHtml, safeJsonForScript } from '@/utils/sanitize.js';

const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);

function project() {
  const image = { width: 800, height: 600, mimeType: 'image/png', fileName: 'x.png', size: PNG_BYTES.length };
  return {
    id: 'prj_test',
    name: 'Test project',
    schemaVersion: 1,
    createdAt: 1,
    updatedAt: 2,
    image,
    annotations: [
      createAnnotation('label', { title: 'Hello', anchor: { x: 0.2, y: 0.3 } }, image),
      createAnnotation('magnifier', { source: { x: 0.5, y: 0.5 }, dest: { x: 0.1, y: 0.1 }, magnification: 6 }, image),
    ],
    calibration: { ...defaultCalibration(), pxPerUnit: 4, unit: 'mm' },
    settings: defaultSettings(),
  };
}

async function toBytes(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

describe('.itag format', () => {
  it('round-trips a project', async () => {
    const p = project();
    const blob = await buildItagPackage(p, PNG_BYTES, null);
    const parsed = await parseItagPackage(await toBytes(blob));
    expect(parsed.project.name).toBe('Test project');
    expect(parsed.project.id).not.toBe('prj_test');
    expect(parsed.project.annotations).toEqual(p.annotations);
    expect(parsed.project.calibration.pxPerUnit).toBe(4);
    expect(new Uint8Array(await parsed.imageBlob.arrayBuffer())).toEqual(PNG_BYTES);
  });

  it('rejects non-zip, foreign and future files', async () => {
    await expect(parseItagPackage(new Uint8Array([1, 2, 3]))).rejects.toThrow(/not a valid/);
    const z = new JSZip();
    z.file('manifest.json', JSON.stringify({ format: 'something-else' }));
    await expect(parseItagPackage(await z.generateAsync({ type: 'uint8array' }))).rejects.toThrow(/not an ImageTag/);
    const f = new JSZip();
    f.file('manifest.json', JSON.stringify({ format: 'imagetag-studio-project', formatVersion: 99 }));
    await expect(parseItagPackage(await f.generateAsync({ type: 'uint8array' }))).rejects.toThrow(/newer version/);
  });

  it('rejects path traversal and missing images', async () => {
    const z = new JSZip();
    z.file('manifest.json', JSON.stringify({ format: 'imagetag-studio-project', formatVersion: 1, files: { project: '../evil.json', image: '../../x.png' } }));
    z.file('project.json', JSON.stringify(project()));
    await expect(parseItagPackage(await z.generateAsync({ type: 'uint8array' }))).rejects.toThrow(/image is missing/);
  });
});

describe('html escaping', () => {
  it('escapes markup and script break-outs', () => {
    expect(escapeHtml('<img src=x onerror="a">')).toBe('&lt;img src=x onerror=&quot;a&quot;&gt;');
    const json = safeJsonForScript({ t: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('</script>');
    expect(JSON.parse(json).t).toBe('</script><script>alert(1)</script>');
  });
});
