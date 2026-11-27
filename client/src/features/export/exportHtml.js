// Standalone, read-only interactive HTML export.
// - original image embedded as a data URL (no external requests)
// - static annotations embedded as a transparent overlay PNG rendered with the
//   same Konva nodes as the editor (perfect visual fidelity)
// - magnifiers re-rendered live in the viewer from the original pixels so
//   they can be dragged, plus an optional hover loupe
// - labels and markers become accessible hotspots with click-to-read details
import { APP_NAME, APP_VERSION } from '@shared/schemas/constants.js';
import { blobToDataURL } from '@/utils/file.js';
import { escapeHtml, safeJsonForScript } from '@/utils/sanitize.js';
import { renderProjectCanvas } from './renderProject.js';
import { layoutLabel } from '@/features/annotations/labelLayout.js';
import { computeMagnifier } from '@/features/magnifier/magnifierGeometry.js';
import { normToImage } from '@/utils/coordinates.js';
import { VIEWER_SCRIPT } from './htmlViewerScript.js';

const OVERLAY_MAX_SIDE = 4096;

export function collectHotspots(annotations, imageSize) {
  const out = [];
  for (const a of annotations) {
    if (!a.visible) continue;
    if (a.type === 'label') {
      const L = layoutLabel(a, imageSize);
      out.push({
        id: a.id,
        kind: 'label',
        number: a.showNumber && a.number ? String(a.number) : '',
        title: a.title,
        description: a.description,
        point: L.anchor,
        radius: a.dotRadius,
        box: L.box,
      });
    } else if (a.type === 'marker') {
      out.push({
        id: a.id,
        kind: 'marker',
        number: String(a.number),
        title: a.title,
        description: a.description,
        point: normToImage(a.pos, imageSize),
        size: a.size,
        shape: a.shape,
      });
    }
  }
  return out;
}

export function collectMagnifiers(annotations, imageSize) {
  return annotations
    .filter((a) => a.visible && a.type === 'magnifier')
    .map((a) => {
      const g = computeMagnifier(a, imageSize);
      return {
        id: a.id,
        src: g.src,
        dst: g.dst,
        size: g.size,
        mag: g.mag,
        radius: g.radius,
        shape: a.shape,
        movable: true,
        borderColor: a.borderColor,
        borderWidth: a.borderWidth,
        outsideColor: a.outsideColor,
        shadow: a.shadow,
        showConnector: a.showConnector,
        connectorStyle: a.connectorStyle,
        connectorColor: a.connectorColor,
        connectorWidth: a.connectorWidth,
        showSourceIndicator: a.showSourceIndicator,
        opacity: a.opacity,
      };
    });
}

const STYLES = `
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{font-family:Inter,"Segoe UI",system-ui,-apple-system,Helvetica,Arial,sans-serif;color:#18181b;background:#f4f4f5;-webkit-font-smoothing:antialiased}
header{display:flex;align-items:center;gap:12px;height:52px;padding:0 20px;background:#fff;border-bottom:1px solid #e4e4e7}
header h1{font-size:15px;font-weight:600;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tools{margin-left:auto;display:flex;gap:6px;align-items:center}
.tools button,.tools select{height:30px;border:1px solid #e4e4e7;background:#fff;border-radius:6px;padding:0 10px;font:inherit;font-size:12px;color:#3f3f46;cursor:pointer}
.tools button[aria-pressed="true"]{background:#18181b;border-color:#18181b;color:#fff}
.layout{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:0;height:calc(100% - 52px)}
.view{display:flex;align-items:center;justify-content:center;padding:24px;min-height:0;overflow:auto}
#stage{position:relative;width:100%;max-width:100%;max-height:100%;margin:auto;box-shadow:0 1px 3px rgba(0,0,0,.08),0 8px 30px rgba(0,0,0,.08);background:#fff}
#canvas{display:block;width:100%;height:100%;touch-action:none}
#hotspots{position:absolute;inset:0;pointer-events:none}
.hot{position:absolute;pointer-events:auto;cursor:pointer;background:transparent;border:0;padding:0;outline:none}
.hot-box{border-radius:4px}
.hot-box:hover,.hot-box:focus-visible,.hot-box.is-active{box-shadow:0 0 0 2px #2563eb}
.hot-point{aspect-ratio:1;transform:translate(-50%,-50%);border-radius:var(--r,50%);min-width:14px}
.hot-point:hover,.hot-point:focus-visible,.hot-point.is-active{box-shadow:0 0 0 3px rgba(37,99,235,.55)}
aside{background:#fff;border-left:1px solid #e4e4e7;display:flex;flex-direction:column;min-height:0}
aside h3{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#a1a1aa;margin:16px 16px 8px}
#list{list-style:none;margin:0;padding:0 8px 16px;overflow:auto;flex:1}
.list-item{display:flex;gap:10px;width:100%;text-align:left;background:none;border:0;border-radius:6px;padding:8px;font:inherit;cursor:pointer;color:inherit}
.list-item:hover{background:#f4f4f5}.list-item.is-active{background:#eff6ff}
.list-text{display:flex;flex-direction:column;min-width:0}
.list-title{font-size:13px;font-weight:600}
.list-desc{font-size:12px;color:#71717a;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}
.list-empty{font-size:12px;color:#a1a1aa;padding:8px}
.badge{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#2563eb;color:#fff;font-size:12px;font-weight:700;flex-shrink:0}
.badge-sm{min-width:20px;height:20px;font-size:11px}
#detail{border-top:1px solid #e4e4e7;padding:16px;max-height:45%;overflow:auto}
.detail-head{display:flex;align-items:center;gap:8px}
.detail-title{font-size:15px;margin:0;flex:1}
.detail-close{border:0;background:none;font-size:20px;line-height:1;cursor:pointer;color:#71717a}
.detail-desc{font-size:13px;line-height:1.55;color:#3f3f46;white-space:pre-wrap;margin:10px 0 0}
footer{position:fixed;right:12px;bottom:8px;font-size:10px;color:#a1a1aa}
@media (max-width:860px){.layout{grid-template-columns:1fr;grid-template-rows:auto auto;height:auto}.view{padding:12px}aside{border-left:0;border-top:1px solid #e4e4e7}#list{max-height:320px}}
`;

export function buildHtmlDocument({ title, data }) {
  const safeTitle = escapeHtml(title || 'Annotated image');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="generator" content="${escapeHtml(`${APP_NAME} ${APP_VERSION}`)}">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
<title>${safeTitle}</title>
<style>${STYLES}</style>
</head>
<body>
<header>
  <h1>${safeTitle}</h1>
  <div class="tools" role="toolbar" aria-label="View options">
    <button type="button" id="t-hot">Hotspots</button>
    <button type="button" id="t-mags">Magnifiers</button>
    <button type="button" id="t-loupe">Loupe</button>
    <select id="loupe-mag" aria-label="Loupe magnification"><option value="2">2×</option><option value="3" selected>3×</option><option value="5">5×</option><option value="8">8×</option></select>
  </div>
</header>
<div class="layout">
  <div class="view">
    <div id="stage">
      <canvas id="canvas" role="img" aria-label="${safeTitle}"></canvas>
      <div id="hotspots"></div>
    </div>
  </div>
  <aside aria-label="Annotations">
    <h3>Annotations</h3>
    <ul id="list"></ul>
    <section id="detail" hidden aria-live="polite"></section>
  </aside>
</div>
<footer>Made with ${escapeHtml(APP_NAME)}</footer>
<script type="application/json" id="itag-data">${safeJsonForScript(data)}</script>
<script>${VIEWER_SCRIPT}</script>
</body>
</html>`;
}

/**
 * Build the interactive HTML export.
 * @returns {Promise<Blob>}
 */
export async function buildInteractiveHtml(stage, { title, imageBlob, imageSize, annotations, area, background }) {
  const overlayScale = Math.min(1, OVERLAY_MAX_SIDE / Math.max(area.width, area.height));
  const { canvas } = renderProjectCanvas(stage, {
    area,
    scale: overlayScale,
    includeImage: false,
    excludeTypes: ['magnifier'],
  });
  const overlaySrc = canvas.toDataURL('image/png');
  canvas.width = 0;
  canvas.height = 0;
  const imageSrc = await blobToDataURL(imageBlob);
  const data = {
    format: 'imagetag-interactive',
    version: 1,
    title,
    image: { width: imageSize.width, height: imageSize.height },
    area,
    background: background || '#ffffff',
    imageSrc,
    overlaySrc,
    hotspots: collectHotspots(annotations, imageSize),
    magnifiers: collectMagnifiers(annotations, imageSize),
  };
  const html = buildHtmlDocument({ title, data });
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}
