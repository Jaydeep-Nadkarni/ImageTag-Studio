import { useCallback, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FONT_KEYS, FONT_LABELS } from '@shared/schemas/constants.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { FieldRow, NumberField, ColorField, SelectField, Segmented } from '@/components/common/Fields.jsx';
import { imageToNorm, normToImage } from '@/utils/coordinates.js';

export function Section({ title, children, defaultOpen = true, actions }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-zinc-100">
      <div className="flex h-9 items-center justify-between px-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1 text-xs font-semibold text-zinc-900"
          aria-expanded={open}
        >
          <ChevronDown size={13} className={`text-zinc-400 transition-transform ${open ? '' : '-rotate-90'}`} />
          {title}
        </button>
        {actions}
      </div>
      {open && <div className="space-y-2 px-3 pb-3">{children}</div>}
    </section>
  );
}

/** Returns a setter that writes a field as one (coalesced) undo step. */
export function useSetter(a) {
  const update = useEditorStore((s) => s.updateAnnotation);
  return useCallback(
    (key, value) => update(a.id, typeof key === 'object' ? key : { [key]: value }, { mergeKey: `${a.id}:${typeof key === 'object' ? Object.keys(key).join(',') : key}` }),
    [a.id, update]
  );
}

export const FONT_OPTIONS = FONT_KEYS.map((k) => ({ value: k, label: FONT_LABELS[k] }));

export const DASH_OPTIONS = [
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
  { value: 'dotted', label: 'Dotted' },
];

export const CONNECTOR_OPTIONS = [...DASH_OPTIONS, { value: 'none', label: 'None' }];

export function NumRow({ label, value, onChange, min = 0, max = 100000, step = 1, suffix = 'px', precision = 1 }) {
  return (
    <FieldRow label={label}>
      <NumberField value={value} onChange={onChange} min={min} max={max} step={step} suffix={suffix} precision={precision} ariaLabel={label} />
    </FieldRow>
  );
}

export function ColorRow({ label, value, onChange, allowNone }) {
  return (
    <FieldRow label={label}>
      <ColorField value={value} onChange={onChange} allowNone={allowNone} />
    </FieldRow>
  );
}

export function SelectRow({ label, value, onChange, options }) {
  return (
    <FieldRow label={label}>
      <SelectField value={value} onChange={onChange} options={options} ariaLabel={label} />
    </FieldRow>
  );
}

export function SegRow({ label, value, onChange, options }) {
  return (
    <FieldRow label={label}>
      <Segmented value={value} onChange={onChange} options={options} />
    </FieldRow>
  );
}

/** X/Y editor for a normalised point, displayed in image pixels. */
export function PointRow({ label, point, onChange, image }) {
  const px = normToImage(point, image);
  return (
    <FieldRow label={label}>
      <NumberField
        value={px.x}
        precision={0}
        suffix="X"
        ariaLabel={`${label} X`}
        onChange={(x) => onChange(imageToNorm({ x, y: px.y }, image))}
      />
      <NumberField
        value={px.y}
        precision={0}
        suffix="Y"
        ariaLabel={`${label} Y`}
        onChange={(y) => onChange(imageToNorm({ x: px.x, y }, image))}
      />
    </FieldRow>
  );
}
