import { useMemo } from 'react';
import {
  Copy,
  Trash2,
  RotateCcw,
  ArrowUpToLine,
  ArrowDownToLine,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  Crosshair,
  MousePointerClick,
} from 'lucide-react';
import { UNITS } from '@shared/schemas/constants.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { FieldRow, TextField, Slider, NumberField, SelectField } from '@/components/common/Fields.jsx';
import { Button, IconButton } from '@/components/common/Button.jsx';
import { Section, ColorRow, SelectRow } from './InspectorParts.jsx';
import {
  LabelInspector,
  MagnifierInspector,
  TextInspector,
  ShapeInspector,
  MarkerInspector,
  MeasureInspector,
} from './TypeInspectors.jsx';
import { annotationIcon } from '@/components/layers/LayersPanel.jsx';
import { isCalibrated } from '@/features/measurements/measure.js';
import { clearCalibration } from '@/features/measurements/calibrationActions.js';
import { formatBytes } from '@/utils/file.js';

const TYPE_LABEL = {
  label: 'Point label',
  magnifier: 'Magnifier',
  text: 'Text',
  shape: 'Shape',
  marker: 'Numbered marker',
  measure: 'Measurement',
};

function ZOrderButtons() {
  const reorder = useEditorStore((s) => s.reorderSelected);
  return (
    <div className="flex gap-0.5">
      <IconButton icon={ArrowUpToLine} size="sm" label="Bring to front" shortcut="Ctrl ]" onClick={() => reorder('front')} />
      <IconButton icon={ChevronUp} size="sm" label="Bring forward" shortcut="]" onClick={() => reorder('forward')} />
      <IconButton icon={ChevronDown} size="sm" label="Send backward" shortcut="[" onClick={() => reorder('backward')} />
      <IconButton icon={ArrowDownToLine} size="sm" label="Send to back" shortcut="Ctrl [" onClick={() => reorder('back')} />
    </div>
  );
}

function AdvancedSection({ items }) {
  const st = useEditorStore.getState;
  const single = items.length === 1 ? items[0] : null;
  const opacity = single ? single.opacity : items.reduce((s, a) => s + a.opacity, 0) / items.length;
  const allVisible = items.every((a) => a.visible);
  const allLocked = items.every((a) => a.locked);
  const ids = items.map((a) => a.id);
  return (
    <Section title="Advanced">
      {single && (
        <FieldRow label="Layer name">
          <TextField value={single.name} onChange={(v) => st().updateAnnotation(single.id, { name: v.slice(0, 120) }, { mergeKey: `${single.id}:name` })} maxLength={120} ariaLabel="Layer name" />
        </FieldRow>
      )}
      <FieldRow label="Opacity">
        <Slider
          value={opacity}
          min={0}
          max={1}
          step={0.01}
          onChange={(v) => st().updateAnnotations(ids, { opacity: v }, { mergeKey: `${ids.join(',')}:opacity` })}
          ariaLabel="Opacity"
        />
        <span className="w-9 text-right text-2xs tabular-nums text-zinc-500">{Math.round(opacity * 100)}%</span>
      </FieldRow>
      <FieldRow label="Layer order">
        <ZOrderButtons />
      </FieldRow>
      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <Button size="sm" icon={allVisible ? EyeOff : Eye} onClick={() => st().updateAnnotations(ids, { visible: !allVisible })}>
          {allVisible ? 'Hide' : 'Show'}
        </Button>
        <Button size="sm" icon={allLocked ? LockOpen : Lock} onClick={() => st().updateAnnotations(ids, { locked: !allLocked })}>
          {allLocked ? 'Unlock' : 'Lock'}
        </Button>
        <Button size="sm" icon={Copy} onClick={() => st().duplicateSelected()}>
          Duplicate
        </Button>
        <Button size="sm" icon={RotateCcw} onClick={() => st().resetStyle(ids)}>
          Reset style
        </Button>
        <Button size="sm" variant="secondary" icon={Trash2} className="col-span-2 text-red-600 hover:!bg-red-50" onClick={() => st().removeAnnotations(ids)}>
          Delete {items.length > 1 ? `${items.length} items` : ''}
        </Button>
      </div>
    </Section>
  );
}

function DocumentInspector() {
  const image = useEditorStore((s) => s.image);
  const calibration = useEditorStore((s) => s.calibration);
  const settings = useEditorStore((s) => s.settings);
  const count = useEditorStore((s) => s.annotations.length);
  const setCalibration = useEditorStore((s) => s.setCalibration);
  const setSettings = useEditorStore((s) => s.setSettings);
  const setTool = useEditorStore((s) => s.setTool);
  const calibrated = isCalibrated(calibration);
  return (
    <>
      <div className="flex flex-col items-center px-4 py-6 text-center">
        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500">
          <MousePointerClick size={16} strokeWidth={1.75} />
        </div>
        <p className="text-xs font-medium text-zinc-800">Nothing selected</p>
        <p className="mt-1 text-2xs leading-relaxed text-zinc-500">Select an annotation to edit it, or use the tools to add one.</p>
      </div>
      <Section title="Image">
        <FieldRow label="Dimensions">
          <span className="text-xs tabular-nums text-zinc-700">
            {image.width} × {image.height} px
          </span>
        </FieldRow>
        <FieldRow label="File">
          <span className="truncate text-xs text-zinc-700" title={image.fileName}>
            {image.fileName}
          </span>
        </FieldRow>
        <FieldRow label="Size">
          <span className="text-xs text-zinc-700">
            {formatBytes(image.size)} · {image.mimeType.replace('image/', '').toUpperCase()}
          </span>
        </FieldRow>
        <FieldRow label="Annotations">
          <span className="text-xs tabular-nums text-zinc-700">{count}</span>
        </FieldRow>
      </Section>
      <Section title="Measurement scale">
        <div className={`rounded-md border px-3 py-2 text-xs ${calibrated ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>
          {calibrated
            ? `Calibrated: ${calibration.pxPerUnit.toFixed(4)} px per ${calibration.unit}${calibration.refDistance ? ` (reference ${calibration.refDistance} ${calibration.unit})` : ''}`
            : 'Not calibrated. Measurements are shown in pixels.'}
        </div>
        <FieldRow label="Unit">
          <SelectField
            value={calibrated ? calibration.unit : 'px'}
            onChange={(unit) => {
              if (unit === 'px') clearCalibration();
              else if (calibrated) setCalibration({ unit });
              else setTool('calibrate');
            }}
            options={UNITS.map((u) => ({ value: u, label: u }))}
            ariaLabel="Unit"
          />
        </FieldRow>
        {calibrated && (
          <FieldRow label="px per unit">
            <NumberField
              value={calibration.pxPerUnit}
              min={0.000001}
              precision={4}
              step={0.1}
              onChange={(v) => setCalibration({ pxPerUnit: v }, { mergeKey: 'cal:ppu' })}
              ariaLabel="Pixels per unit"
            />
          </FieldRow>
        )}
        <FieldRow label="Decimals">
          <NumberField
            value={calibration.precision}
            min={0}
            max={8}
            precision={0}
            onChange={(v) => setCalibration({ precision: Math.round(v) }, { mergeKey: 'cal:precision' })}
            ariaLabel="Decimal places"
          />
        </FieldRow>
        <div className="flex gap-2 pt-1">
          <Button size="sm" icon={Crosshair} className="flex-1" onClick={() => setTool('calibrate')}>
            {calibrated ? 'Recalibrate' : 'Calibrate'}
          </Button>
          {calibrated && (
            <Button size="sm" variant="ghost" onClick={clearCalibration}>
              Clear
            </Button>
          )}
        </div>
      </Section>
      <Section title="Canvas">
        <ColorRow label="Export bg" value={settings.background} onChange={(v) => setSettings({ background: v }, { mergeKey: 'settings:bg' })} />
        <SelectRow
          label="Backdrop"
          value={settings.canvasBackdrop}
          onChange={(v) => setSettings({ canvasBackdrop: v })}
          options={[
            { value: 'dots', label: 'Dot grid' },
            { value: 'plain', label: 'Plain' },
            { value: 'checker', label: 'Checkerboard' },
          ]}
        />
      </Section>
    </>
  );
}

export default function Inspector() {
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const annotations = useEditorStore((s) => s.annotations);
  const image = useEditorStore((s) => s.image);
  const items = useMemo(() => {
    const set = new Set(selectedIds);
    return annotations.filter((a) => set.has(a.id));
  }, [annotations, selectedIds]);

  if (!image) return null;
  if (!items.length) return <DocumentInspector />;

  if (items.length > 1) {
    return (
      <>
        <div className="border-b border-zinc-100 px-3 py-3">
          <p className="text-xs font-semibold text-zinc-900">{items.length} items selected</p>
          <p className="mt-0.5 text-2xs text-zinc-500">Shared properties apply to every selected annotation.</p>
        </div>
        <AdvancedSection items={items} />
      </>
    );
  }

  const a = items[0];
  const Icon = annotationIcon(a);
  const Body = {
    label: LabelInspector,
    magnifier: MagnifierInspector,
    text: TextInspector,
    shape: ShapeInspector,
    marker: MarkerInspector,
    measure: MeasureInspector,
  }[a.type];

  return (
    <>
      <div className="flex items-center gap-2 border-b border-zinc-100 px-3 py-2.5">
        <Icon size={15} className="text-accent" strokeWidth={1.75} />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-zinc-900">{a.name}</p>
          <p className="text-2xs text-zinc-500">
            {a.type === 'shape' ? a.kind.replace(/([A-Z])/g, ' $1').toLowerCase() : TYPE_LABEL[a.type]}
            {a.locked ? ' · locked' : ''}
          </p>
        </div>
      </div>
      <Body key={a.id} a={a} image={image} />
      <AdvancedSection items={items} />
    </>
  );
}
