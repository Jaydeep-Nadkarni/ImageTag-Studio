import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Download, FileImage, FileCode, Package, Play, ImageOff, Maximize, X } from 'lucide-react';
import { useProjectLoader } from '@/hooks/useProjectLoader.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { useViewportStore } from '@/stores/viewportStore.js';
import { toast } from '@/stores/uiStore.js';
import CanvasStage from '@/components/canvas/CanvasStage.jsx';
import { Button, IconButton } from '@/components/common/Button.jsx';
import { FieldRow, Segmented, Slider, NumberField, ColorField } from '@/components/common/Fields.jsx';
import EmptyState from '@/components/common/EmptyState.jsx';
import Spinner from '@/components/common/Spinner.jsx';
import { getActiveStage } from '@/services/stageRegistry.js';
import { computeExportArea, clampScale, renderProjectBlob } from '@/features/export/renderProject.js';
import { buildInteractiveHtml } from '@/features/export/exportHtml.js';
import { exportProjectItag } from '@/features/projects/projectActions.js';
import { getImageBlob, saveProjectDocument } from '@/features/projects/projectService.js';
import { downloadBlob, safeFileName, formatBytes } from '@/utils/file.js';

const FORMATS = [
  { value: 'png', label: 'PNG', icon: FileImage },
  { value: 'jpg', label: 'JPG', icon: FileImage },
  { value: 'html', label: 'HTML', icon: FileCode },
  { value: 'itag', label: 'Project', icon: Package },
];

const DESCRIPTIONS = {
  png: 'Lossless image at the original resolution with every visible annotation, including live magnifiers.',
  jpg: 'Compressed image for sharing. Transparent areas are filled with the background colour.',
  html: 'A single self-contained web page: click hotspots to read descriptions, drag magnifiers, use a loupe. Works offline, read-only.',
  itag: 'Portable project package (.itag) with the original image and all editable annotations. Re-import it on any machine.',
};

function HtmlPreviewModal({ html, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[700] flex flex-col bg-zinc-950/40 p-6">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-pop">
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-zinc-200 px-3">
          <span className="text-xs font-medium text-zinc-700">Interactive HTML preview (sandboxed)</span>
          <IconButton icon={X} label="Close preview" onClick={onClose} />
        </div>
        <iframe title="Interactive HTML preview" className="min-h-0 flex-1" sandbox="allow-scripts" srcDoc={html} />
      </div>
    </div>
  );
}

export default function ExportPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { status, error, image } = useProjectLoader(projectId);
  const imageSize = useEditorStore((s) => s.image);
  const name = useEditorStore((s) => s.name);
  const annotations = useEditorStore((s) => s.annotations);
  const settings = useEditorStore((s) => s.settings);
  const [format, setFormat] = useState('png');
  const [areaMode, setAreaMode] = useState('image');
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(0.92);
  const [background, setBackground] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [area, setArea] = useState(null);
  const [lastSize, setLastSize] = useState(null);

  const ready = status === 'ready';
  const bg = background ?? settings.background ?? '#ffffff';

  // Export area depends on rendered nodes, so compute after the stage draws.
  useEffect(() => {
    if (!ready || !imageSize) return;
    const id = requestAnimationFrame(() => setArea(computeExportArea(getActiveStage(), imageSize, areaMode)));
    return () => cancelAnimationFrame(id);
  }, [ready, imageSize, areaMode, annotations]);

  const effectiveScale = area ? clampScale(area, scale) : scale;
  const outW = area ? Math.round(area.width * effectiveScale) : 0;
  const outH = area ? Math.round(area.height * effectiveScale) : 0;
  const clamped = area && effectiveScale < scale - 1e-6;
  const visibleCount = useMemo(() => annotations.filter((a) => a.visible).length, [annotations]);

  const fileBase = safeFileName(name, 'image');

  const run = async (action) => {
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 30)); // let the spinner paint
      await action();
    } catch (err) {
      console.error(err);
      toast(err.message || 'Export failed.', { type: 'error', duration: 6000 });
    } finally {
      setBusy(false);
    }
  };

  const doExport = () =>
    run(async () => {
      const stage = getActiveStage();
      if (format === 'itag') {
        const st = useEditorStore.getState();
        await saveProjectDocument(projectId, st.getDocument());
        const blob = await exportProjectItag(projectId);
        setLastSize(blob.size);
        return;
      }
      if (format === 'html') {
        const blob = await buildHtml();
        downloadBlob(blob, `${fileBase}.html`);
        setLastSize(blob.size);
        return;
      }
      const isJpg = format === 'jpg';
      const { blob, scale: used } = await renderProjectBlob(
        stage,
        {
          area,
          scale,
          background: isJpg ? (bg === 'transparent' ? '#ffffff' : bg) : bg,
        },
        isJpg ? 'image/jpeg' : 'image/png',
        isJpg ? quality : undefined
      );
      downloadBlob(blob, `${fileBase}${used !== 1 ? `@${Math.round(used * 100) / 100}x` : ''}.${isJpg ? 'jpg' : 'png'}`);
      setLastSize(blob.size);
      toast(`Exported ${outW} × ${outH} ${format.toUpperCase()}`, { type: 'success' });
    });

  const buildHtml = async () => {
    const stage = getActiveStage();
    const imageBlob = await getImageBlob(projectId);
    if (!imageBlob) throw new Error('The original image is missing.');
    return buildInteractiveHtml(stage, {
      title: name,
      imageBlob,
      imageSize,
      annotations,
      area,
      background: bg === 'transparent' ? '#ffffff' : bg,
    });
  };

  const doPreviewHtml = () =>
    run(async () => {
      const blob = await buildHtml();
      setPreview(await blob.text());
    });

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center gap-3 text-sm text-zinc-500">
        <Spinner size={22} /> Preparing export…
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={ImageOff}
          title="Can’t export this project"
          description={error}
          action={
            <Link className="text-sm font-medium text-accent hover:underline" to="/">
              Back to projects
            </Link>
          }
        />
      </div>
    );
  }

  const showRasterOptions = format === 'png' || format === 'jpg';

  return (
    <div className="flex h-full flex-col bg-zinc-50">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-2">
        <IconButton icon={ArrowLeft} label="Back to editor" onClick={() => navigate(`/editor/${projectId}`)} />
        <div className="h-5 w-px bg-zinc-200" />
        <span className="truncate px-2 text-sm font-medium text-zinc-900">{name}</span>
        <span className="text-xs text-zinc-400">Export &amp; presentation</span>
        <div className="ml-auto" />
        <IconButton icon={Maximize} label="Fit preview" onClick={() => useViewportStore.getState().fit()} />
      </header>
      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1" aria-label="Export preview">
          <CanvasStage image={image} readOnly exportArea={area} backdrop="checker" />
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-white/90 px-2 py-1 text-2xs text-zinc-500 shadow-panel">
            Preview · drag to pan, scroll to zoom · dashed outline = export area
          </div>
        </main>
        <aside className="panel-scroll w-80 shrink-0 overflow-y-auto border-l border-zinc-200 bg-white" aria-label="Export options">
          <div className="space-y-4 p-4">
            <div>
              <p className="mb-2 text-xs font-semibold text-zinc-900">Format</p>
              <Segmented value={format} onChange={setFormat} options={FORMATS} size="md" />
              <p className="mt-2 text-xs leading-relaxed text-zinc-500">{DESCRIPTIONS[format]}</p>
            </div>

            {format !== 'itag' && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-900">Area</p>
                <Segmented
                  value={areaMode}
                  onChange={setAreaMode}
                  options={[
                    { value: 'image', label: 'Image bounds' },
                    { value: 'content', label: 'Include overflow' },
                  ]}
                />
                <p className="text-2xs text-zinc-400">“Include overflow” expands the canvas to fit labels placed outside the photo.</p>
              </div>
            )}

            {showRasterOptions && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-900">Resolution</p>
                <Segmented
                  value={[1, 2, 3].includes(scale) ? String(scale) : 'custom'}
                  onChange={(v) => setScale(v === 'custom' ? 1.5 : Number(v))}
                  options={[
                    { value: '1', label: '1× original' },
                    { value: '2', label: '2×' },
                    { value: '3', label: '3×' },
                    { value: 'custom', label: 'Custom' },
                  ]}
                />
                <FieldRow label="Scale">
                  <NumberField value={scale} min={0.1} max={4} step={0.25} precision={2} suffix="×" onChange={setScale} ariaLabel="Scale" />
                </FieldRow>
              </div>
            )}

            {format !== 'itag' && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-900">Background</p>
                <FieldRow label="Colour">
                  <ColorField value={bg} onChange={setBackground} allowNone={format === 'png'} />
                </FieldRow>
              </div>
            )}

            {format === 'jpg' && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-900">Quality</p>
                <FieldRow label={`${Math.round(quality * 100)}%`}>
                  <Slider value={quality} min={0.4} max={1} step={0.01} onChange={setQuality} ariaLabel="JPG quality" />
                </FieldRow>
              </div>
            )}

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
              {format === 'itag' ? (
                <p>
                  {imageSize.width} × {imageSize.height} original · {annotations.length} annotations
                </p>
              ) : (
                <>
                  <p className="font-medium text-zinc-800">
                    {format === 'html' ? `${Math.round(area?.width || 0)} × ${Math.round(area?.height || 0)} px canvas` : `${outW} × ${outH} px`}
                  </p>
                  <p className="mt-0.5">{visibleCount} visible annotations · hidden layers are not exported</p>
                  {clamped && showRasterOptions && (
                    <p className="mt-1 text-amber-700">Scale reduced to {effectiveScale.toFixed(2)}× to stay within browser canvas limits.</p>
                  )}
                </>
              )}
              {lastSize != null && <p className="mt-1 text-zinc-400">Last export: {formatBytes(lastSize)}</p>}
            </div>

            <div className="space-y-2">
              <Button variant="primary" size="lg" icon={busy ? undefined : Download} className="w-full" onClick={doExport} disabled={busy || (!area && format !== 'itag')}>
                {busy ? <Spinner size={16} className="text-white" /> : null}
                {busy ? 'Working…' : `Download ${format === 'itag' ? '.itag' : format.toUpperCase()}`}
              </Button>
              {format === 'html' && (
                <Button size="lg" icon={Play} className="w-full" onClick={doPreviewHtml} disabled={busy || !area}>
                  Preview interactive page
                </Button>
              )}
            </div>
          </div>
        </aside>
      </div>
      {preview && <HtmlPreviewModal html={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}
