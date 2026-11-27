import { useState } from 'react';
import { ZoomIn, ZoomOut, Maximize, Scan } from 'lucide-react';
import { useViewportStore, useCursorStore, ZOOM_PRESETS } from '@/stores/viewportStore.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { IconButton } from '@/components/common/Button.jsx';
import { formatLength, isCalibrated } from '@/features/measurements/measure.js';

function CursorReadout() {
  const cursor = useCursorStore((s) => s.cursor);
  const image = useEditorStore((s) => s.image);
  if (!cursor || !image) return <span className="text-zinc-400">—</span>;
  const inside = cursor.x >= 0 && cursor.y >= 0 && cursor.x <= image.width && cursor.y <= image.height;
  return (
    <span className={`tabular-nums ${inside ? 'text-zinc-700' : 'text-zinc-400'}`}>
      X {Math.round(cursor.x)} · Y {Math.round(cursor.y)}
      <span className="ml-2 text-zinc-400">
        ({(cursor.x / image.width).toFixed(3)}, {(cursor.y / image.height).toFixed(3)})
      </span>
    </span>
  );
}

function ZoomControl() {
  const zoom = useViewportStore((s) => s.zoom);
  const zoomTo = useViewportStore((s) => s.zoomTo);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        className="h-6 w-14 rounded px-1.5 text-center text-xs tabular-nums text-zinc-700 hover:bg-zinc-100"
        onClick={() => setOpen((o) => !o)}
        aria-label="Zoom level"
      >
        {Math.round(zoom * 100)}%
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-30 mb-1 w-28 rounded-lg border border-zinc-200 bg-white py-1 shadow-pop" onMouseLeave={() => setOpen(false)}>
          {ZOOM_PRESETS.map((z) => (
            <button
              key={z}
              type="button"
              className="block w-full px-3 py-1 text-left text-xs text-zinc-700 hover:bg-zinc-50"
              onClick={() => {
                zoomTo(z);
                setOpen(false);
              }}
            >
              {z * 100}%
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BottomBar() {
  const image = useEditorStore((s) => s.image);
  const count = useEditorStore((s) => s.annotations.length);
  const selected = useEditorStore((s) => s.selectedIds.length);
  const calibration = useEditorStore((s) => s.calibration);
  const vp = useViewportStore.getState;
  return (
    <footer className="flex h-8 shrink-0 items-center gap-3 border-t border-zinc-200 bg-white px-2 text-xs text-zinc-500">
      <div className="flex items-center gap-0.5">
        <IconButton icon={ZoomOut} size="sm" label="Zoom out" shortcut="Ctrl −" tooltipSide="top" onClick={() => vp().zoomBy(0.8)} />
        <ZoomControl />
        <IconButton icon={ZoomIn} size="sm" label="Zoom in" shortcut="Ctrl +" tooltipSide="top" onClick={() => vp().zoomBy(1.25)} />
        <IconButton icon={Maximize} size="sm" label="Fit to screen" shortcut="Ctrl 0" tooltipSide="top" onClick={() => vp().fit()} />
        <IconButton icon={Scan} size="sm" label="Actual size (100%)" shortcut="Ctrl 1" tooltipSide="top" onClick={() => vp().actualSize()} />
      </div>
      <div className="h-4 w-px bg-zinc-200" />
      {image && (
        <span className="tabular-nums">
          {image.width} × {image.height} px
        </span>
      )}
      <div className="h-4 w-px bg-zinc-200" />
      <CursorReadout />
      <div className="ml-auto flex items-center gap-3">
        <span>
          {isCalibrated(calibration) ? `1 ${calibration.unit} = ${formatLength(calibration.pxPerUnit, null, 2)}` : 'Uncalibrated'}
        </span>
        <div className="h-4 w-px bg-zinc-200" />
        <span className="tabular-nums">
          {count} {count === 1 ? 'annotation' : 'annotations'}
          {selected ? ` · ${selected} selected` : ''}
        </span>
      </div>
    </footer>
  );
}
