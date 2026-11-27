import { Circle, Square, Move, Pin, MoveHorizontal, MoveVertical, Ruler } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore.js';
import { useDraftStore } from '@/stores/draftStore.js';
import { Segmented } from '@/components/common/Fields.jsx';
import { TOOL_HINTS, TOOLS } from '@/constants/tools.js';
import { isCalibrated } from '@/features/measurements/measure.js';

/** Floating strip above the canvas with options + a hint for the active tool. */
export default function ToolOptionsBar() {
  const tool = useEditorStore((s) => s.tool);
  const opts = useEditorStore((s) => s.toolOptions);
  const setOpt = useEditorStore((s) => s.setToolOption);
  const calibration = useEditorStore((s) => s.calibration);
  const pending = useDraftStore((s) => s.pendingSource);

  let options = null;
  if (tool === 'magnifier') {
    options = (
      <>
        <div className="w-36">
          <Segmented
            value={opts.magnifierShape}
            onChange={(v) => setOpt('magnifierShape', v)}
            options={[
              { value: 'circle', label: 'Circle', icon: Circle },
              { value: 'square', label: 'Square', icon: Square },
            ]}
          />
        </div>
        <div className="w-44">
          <Segmented
            value={opts.magnifierMode}
            onChange={(v) => {
              useDraftStore.getState().setPendingSource(null);
              setOpt('magnifierMode', v);
            }}
            options={[
              { value: 'movable', label: 'Movable', icon: Move, title: 'Click a source; drag the lens anywhere afterwards' },
              { value: 'fixed', label: 'Fixed', icon: Pin, title: 'Click a source, then click where the callout goes' },
            ]}
          />
        </div>
      </>
    );
  } else if (tool === 'measure') {
    options = (
      <>
        <div className="w-60">
          <Segmented
            value={opts.measureKind}
            onChange={(v) => setOpt('measureKind', v)}
            options={[
              { value: 'distance', label: 'Distance', icon: Ruler },
              { value: 'horizontal', label: 'Horizontal', icon: MoveHorizontal },
              { value: 'vertical', label: 'Vertical', icon: MoveVertical },
            ]}
          />
        </div>
        <span className="text-2xs text-zinc-500">
          {isCalibrated(calibration)
            ? `Scale: ${calibration.pxPerUnit.toFixed(3)} px/${calibration.unit}`
            : 'Uncalibrated — values in px'}
        </span>
      </>
    );
  }

  if (tool === 'select' && !options) return null;
  const hint = tool === 'magnifier' && opts.magnifierMode === 'fixed' && pending ? TOOL_HINTS.magnifierFixedDest : TOOL_HINTS[tool];

  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-10 flex -translate-x-1/2 justify-center">
      <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-zinc-200 bg-white/95 px-3 py-1.5 shadow-panel backdrop-blur">
        <span className="text-xs font-medium text-zinc-800">{TOOLS[tool]?.label}</span>
        {options}
        <span className="max-w-md truncate text-2xs text-zinc-500">{hint}</span>
      </div>
    </div>
  );
}
