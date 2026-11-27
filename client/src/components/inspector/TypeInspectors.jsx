import { useEffect, useRef } from 'react';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  Circle,
  Square,
  Move,
  Pin,
  ListOrdered,
  Wand2,
} from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore.js';
import { useUiStore } from '@/stores/uiStore.js';
import { FieldRow, TextField, TextAreaField, Toggle, Slider, NumberField, Segmented } from '@/components/common/Fields.jsx';
import { Button } from '@/components/common/Button.jsx';
import {
  Section,
  useSetter,
  NumRow,
  ColorRow,
  SelectRow,
  SegRow,
  PointRow,
  FONT_OPTIONS,
  DASH_OPTIONS,
  CONNECTOR_OPTIONS,
} from './InspectorParts.jsx';
import { freezeLabelPosition } from '@/features/annotations/canvasInteractions.js';
import { layoutLabel } from '@/features/annotations/labelLayout.js';
import { measureGeometry, formatLength, isCalibrated } from '@/features/measurements/measure.js';
import { normDistancePx, normBoxToImage, imageBoxToNorm } from '@/utils/coordinates.js';
import { textBoxLayout } from '@/components/canvas/nodes/TextNode.jsx';

function useFocusTitle(ref) {
  const req = useUiStore((s) => s.focusRequest);
  useEffect(() => {
    if (req?.field === 'title' && ref.current) {
      ref.current.focus();
      ref.current.select?.();
    }
  }, [req, ref]);
}

// ---- Point label -------------------------------------------------------------------

export function LabelInspector({ a, image }) {
  const set = useSetter(a);
  const titleRef = useRef(null);
  useFocusTitle(titleRef);
  const L = layoutLabel(a, image);
  return (
    <>
      <Section title="Content">
        <FieldRow label="Title">
          <TextField value={a.title} onChange={(v) => set('title', v)} inputRef={titleRef} ariaLabel="Title" />
        </FieldRow>
        <div>
          <span className="mb-1 block text-xs text-zinc-500">Description</span>
          <TextAreaField value={a.description} onChange={(v) => set('description', v)} ariaLabel="Description" placeholder="Details shown in the label and the interactive export" />
        </div>
        <FieldRow label="Number">
          <TextField value={a.number ?? ''} onChange={(v) => set({ number: v || null, showNumber: !!v })} maxLength={12} placeholder="Optional" ariaLabel="Number" />
          <Toggle checked={a.showNumber} onChange={(v) => set('showNumber', v)} />
        </FieldRow>
      </Section>
      <Section title="Position">
        <PointRow label="Anchor" point={a.anchor} image={image} onChange={(p) => set('anchor', p)} />
        <FieldRow label="Label box">
          <Segmented
            value={a.autoPlace ? 'auto' : 'manual'}
            onChange={(v) => (v === 'auto' ? set('autoPlace', true) : set(freezeLabelPosition(a, image)))}
            options={[
              { value: 'auto', label: 'Automatic', icon: Wand2 },
              { value: 'manual', label: 'Manual', icon: Move },
            ]}
          />
        </FieldRow>
        {!a.autoPlace && (
          <PointRow label="Box position" point={a.labelPos} image={image} onChange={(p) => set('labelPos', p)} />
        )}
        <p className="text-2xs leading-relaxed text-zinc-400">Drag the label box to place it manually. The anchor stays fixed to the image.</p>
      </Section>
      <Section title="Dimensions">
        <NumRow label="Box width" value={a.boxWidth} onChange={(v) => set('boxWidth', v)} min={10} />
        <FieldRow label="Box height">
          <span className="text-xs tabular-nums text-zinc-500">{Math.round(L.box.height)} px (auto)</span>
        </FieldRow>
        <NumRow label="Padding" value={a.padding} onChange={(v) => set('padding', v)} />
      </Section>
      <Section title="Appearance">
        <SelectRow label="Font" value={a.fontFamily} onChange={(v) => set('fontFamily', v)} options={FONT_OPTIONS} />
        <NumRow label="Font size" value={a.fontSize} onChange={(v) => set('fontSize', v)} min={2} />
        <ColorRow label="Text" value={a.textColor} onChange={(v) => set('textColor', v)} />
        <ColorRow label="Background" value={a.bgColor} onChange={(v) => set('bgColor', v)} allowNone />
        <ColorRow label="Border" value={a.borderColor} onChange={(v) => set('borderColor', v)} allowNone />
        <NumRow label="Border width" value={a.borderWidth} onChange={(v) => set('borderWidth', v)} />
        <NumRow label="Corner radius" value={a.cornerRadius} onChange={(v) => set('cornerRadius', v)} />
        <SegRow
          label="Anchor dot"
          value={a.dotShape}
          onChange={(v) => set('dotShape', v)}
          options={[
            { value: 'circle', label: 'Dot' },
            { value: 'ring', label: 'Ring' },
            { value: 'none', label: 'None' },
          ]}
        />
        <NumRow label="Dot radius" value={a.dotRadius} onChange={(v) => set('dotRadius', v)} min={0.5} />
        <ColorRow label="Dot colour" value={a.dotColor} onChange={(v) => set('dotColor', v)} />
        <ColorRow label="Dot outline" value={a.dotStrokeColor} onChange={(v) => set('dotStrokeColor', v)} allowNone />
      </Section>
      <Section title="Connector">
        <SelectRow label="Style" value={a.connectorStyle} onChange={(v) => set('connectorStyle', v)} options={CONNECTOR_OPTIONS} />
        <SegRow
          label="Path"
          value={a.connectorShape}
          onChange={(v) => set('connectorShape', v)}
          options={[
            { value: 'straight', label: 'Straight' },
            { value: 'elbow', label: 'Elbow' },
          ]}
        />
        <ColorRow label="Colour" value={a.connectorColor} onChange={(v) => set('connectorColor', v)} />
        <NumRow label="Width" value={a.connectorWidth} onChange={(v) => set('connectorWidth', v)} min={0.1} step={0.5} />
      </Section>
    </>
  );
}

// ---- Magnifier ---------------------------------------------------------------------------

export function MagnifierInspector({ a, image }) {
  const set = useSetter(a);
  return (
    <>
      <Section title="Magnification">
        <FieldRow label="Zoom">
          <Slider value={a.magnification} min={1} max={10} step={0.1} onChange={(v) => set('magnification', v)} ariaLabel="Magnification" />
          <div className="w-16">
            <NumberField value={a.magnification} min={1} max={10} step={0.5} precision={1} suffix="×" onChange={(v) => set('magnification', v)} ariaLabel="Magnification value" />
          </div>
        </FieldRow>
        <SegRow
          label="Shape"
          value={a.shape}
          onChange={(v) => set('shape', v)}
          options={[
            { value: 'circle', label: 'Circle', icon: Circle },
            { value: 'square', label: 'Square', icon: Square },
          ]}
        />
        <SegRow
          label="Mode"
          value={a.mode}
          onChange={(v) => set('mode', v)}
          options={[
            { value: 'movable', label: 'Movable', icon: Move },
            { value: 'fixed', label: 'Fixed', icon: Pin },
          ]}
        />
      </Section>
      <Section title="Position">
        <PointRow label="Source" point={a.source} image={image} onChange={(p) => set('source', p)} />
        <PointRow label="Lens centre" point={a.dest} image={image} onChange={(p) => set('dest', p)} />
        <p className="text-2xs leading-relaxed text-zinc-400">
          {a.mode === 'movable' ? 'Drag the lens to move it; drag the crosshair to change what is magnified.' : 'Fixed callout: move it with the centre handle or the fields above.'}
        </p>
      </Section>
      <Section title="Dimensions">
        <NumRow label="Lens size" value={a.size} onChange={(v) => set('size', v)} min={8} />
        {a.shape === 'square' && <NumRow label="Corner radius" value={a.cornerRadius} onChange={(v) => set('cornerRadius', v)} />}
        <FieldRow label="Source area">
          <span className="text-xs tabular-nums text-zinc-500">{Math.round(a.size / a.magnification)} px</span>
        </FieldRow>
      </Section>
      <Section title="Appearance">
        <ColorRow label="Border" value={a.borderColor} onChange={(v) => set('borderColor', v)} allowNone />
        <NumRow label="Border width" value={a.borderWidth} onChange={(v) => set('borderWidth', v)} />
        <ColorRow label="Outside image" value={a.outsideColor} onChange={(v) => set('outsideColor', v)} />
        <FieldRow label="Shadow">
          <Toggle checked={a.shadow} onChange={(v) => set('shadow', v)} />
        </FieldRow>
        <FieldRow label="Source ring">
          <Toggle checked={a.showSourceIndicator} onChange={(v) => set('showSourceIndicator', v)} />
        </FieldRow>
      </Section>
      <Section title="Connector">
        <FieldRow label="Show">
          <Toggle checked={a.showConnector} onChange={(v) => set('showConnector', v)} />
        </FieldRow>
        <SelectRow label="Style" value={a.connectorStyle} onChange={(v) => set('connectorStyle', v)} options={CONNECTOR_OPTIONS} />
        <ColorRow label="Colour" value={a.connectorColor} onChange={(v) => set('connectorColor', v)} />
        <NumRow label="Width" value={a.connectorWidth} onChange={(v) => set('connectorWidth', v)} min={0.1} step={0.5} />
      </Section>
    </>
  );
}

// ---- Text -------------------------------------------------------------------------------------

export function TextInspector({ a, image }) {
  const set = useSetter(a);
  const L = textBoxLayout(a, image);
  return (
    <>
      <Section title="Content">
        <TextAreaField value={a.text} onChange={(v) => set('text', v)} rows={4} maxLength={10000} ariaLabel="Text" />
        <Button size="sm" variant="secondary" className="w-full" onClick={() => useEditorStore.getState().setEditingText(a.id)} disabled={a.locked}>
          Edit on canvas
        </Button>
      </Section>
      <Section title="Position">
        <PointRow label="Position" point={{ x: a.x, y: a.y }} image={image} onChange={(p) => set({ x: p.x, y: p.y })} />
        <NumRow label="Rotation" value={a.rotation} onChange={(v) => set('rotation', v)} min={-360} max={360} suffix="°" />
      </Section>
      <Section title="Dimensions">
        <NumRow label="Width" value={a.width} onChange={(v) => set('width', v)} min={4} />
        <FieldRow label="Height">
          <span className="text-xs tabular-nums text-zinc-500">{Math.round(L.height)} px (auto)</span>
        </FieldRow>
        <NumRow label="Padding" value={a.padding} onChange={(v) => set('padding', v)} />
      </Section>
      <Section title="Appearance">
        <SelectRow label="Font" value={a.fontFamily} onChange={(v) => set('fontFamily', v)} options={FONT_OPTIONS} />
        <NumRow label="Font size" value={a.fontSize} onChange={(v) => set('fontSize', v)} min={2} />
        <NumRow label="Line height" value={a.lineHeight} onChange={(v) => set('lineHeight', v)} min={0.6} max={4} step={0.05} suffix="" precision={2} />
        <FieldRow label="Style">
          <div className="flex gap-1">
            {[
              ['bold', Bold],
              ['italic', Italic],
              ['underline', Underline],
            ].map(([k, Icon]) => (
              <button
                key={k}
                type="button"
                aria-pressed={a[k]}
                title={k}
                onClick={() => set(k, !a[k])}
                className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                  a[k] ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                <Icon size={13} />
              </button>
            ))}
          </div>
        </FieldRow>
        <SegRow
          label="Align"
          value={a.align}
          onChange={(v) => set('align', v)}
          options={[
            { value: 'left', icon: AlignLeft, title: 'Left' },
            { value: 'center', icon: AlignCenter, title: 'Center' },
            { value: 'right', icon: AlignRight, title: 'Right' },
          ]}
        />
        <ColorRow label="Text" value={a.color} onChange={(v) => set('color', v)} />
        <ColorRow label="Background" value={a.bgColor} onChange={(v) => set('bgColor', v)} allowNone />
        <ColorRow label="Border" value={a.borderColor} onChange={(v) => set('borderColor', v)} allowNone />
        <NumRow label="Border width" value={a.borderWidth} onChange={(v) => set('borderWidth', v)} />
        <NumRow label="Corner radius" value={a.cornerRadius} onChange={(v) => set('cornerRadius', v)} />
      </Section>
    </>
  );
}

// ---- Shapes --------------------------------------------------------------------------------------

export function ShapeInspector({ a, image }) {
  const set = useSetter(a);
  const isPoint = ['line', 'arrow', 'freehand'].includes(a.kind);
  const box = normBoxToImage(a, image);
  const setBox = (patch) => {
    const next = imageBoxToNorm({ ...box, ...patch }, image);
    set({ x: next.x, y: next.y, w: next.w, h: next.h });
  };
  const lenPx = isPoint && a.points.length >= 2 ? normDistancePx(a.points[0], a.points[a.points.length - 1], image) : 0;
  return (
    <>
      {isPoint ? (
        <Section title="Position">
          {a.kind !== 'freehand' && (
            <>
              <PointRow
                label="Start"
                point={a.points[0]}
                image={image}
                onChange={(p) => set('points', [p, ...a.points.slice(1)])}
              />
              <PointRow
                label="End"
                point={a.points[a.points.length - 1]}
                image={image}
                onChange={(p) => set('points', [...a.points.slice(0, -1), p])}
              />
              <FieldRow label="Length">
                <span className="text-xs tabular-nums text-zinc-500">{Math.round(lenPx)} px</span>
              </FieldRow>
            </>
          )}
          {a.kind === 'freehand' && (
            <>
              <FieldRow label="Points">
                <span className="text-xs tabular-nums text-zinc-500">{a.points.length}</span>
              </FieldRow>
              <FieldRow label="Smoothing">
                <Slider value={a.smoothing} min={0} max={1} step={0.05} onChange={(v) => set('smoothing', v)} ariaLabel="Smoothing" />
              </FieldRow>
            </>
          )}
        </Section>
      ) : (
        <>
          <Section title="Position">
            <FieldRow label="Position">
              <NumberField value={box.x} precision={0} suffix="X" onChange={(x) => setBox({ x })} ariaLabel="X" />
              <NumberField value={box.y} precision={0} suffix="Y" onChange={(y) => setBox({ y })} ariaLabel="Y" />
            </FieldRow>
            <NumRow label="Rotation" value={a.rotation} onChange={(v) => set('rotation', v)} min={-360} max={360} suffix="°" />
          </Section>
          <Section title="Dimensions">
            <FieldRow label="Size">
              <NumberField
                value={box.width}
                precision={0}
                suffix="W"
                min={1}
                onChange={(width) => setBox(a.kind === 'circle' ? { width, height: width } : { width })}
                ariaLabel="Width"
              />
              <NumberField
                value={box.height}
                precision={0}
                suffix="H"
                min={1}
                onChange={(height) => setBox(a.kind === 'circle' ? { width: height, height } : { height })}
                ariaLabel="Height"
              />
            </FieldRow>
            {a.kind === 'roundRect' && <NumRow label="Corner radius" value={a.cornerRadius} onChange={(v) => set('cornerRadius', v)} />}
          </Section>
        </>
      )}
      <Section title="Appearance">
        <ColorRow label="Stroke" value={a.stroke} onChange={(v) => set('stroke', v)} allowNone={!isPoint} />
        <NumRow label="Stroke width" value={a.strokeWidth} onChange={(v) => set('strokeWidth', v)} step={0.5} />
        <SelectRow label="Dash" value={a.dash} onChange={(v) => set('dash', v)} options={DASH_OPTIONS} />
        {!isPoint && <ColorRow label="Fill" value={a.fill} onChange={(v) => set('fill', v)} allowNone />}
        {(a.kind === 'line' || a.kind === 'arrow') && (
          <>
            <FieldRow label="Arrowheads">
              <Toggle checked={a.arrowStart} onChange={(v) => set('arrowStart', v)} label="Start" />
              <Toggle checked={a.arrowEnd} onChange={(v) => set('arrowEnd', v)} label="End" />
            </FieldRow>
            <NumRow label="Head size" value={a.pointerSize} onChange={(v) => set('pointerSize', v)} min={1} />
          </>
        )}
      </Section>
    </>
  );
}

// ---- Markers ----------------------------------------------------------------------------------------

export function MarkerInspector({ a, image }) {
  const set = useSetter(a);
  const titleRef = useRef(null);
  useFocusTitle(titleRef);
  const renumber = useEditorStore((s) => s.renumberMarkers);
  return (
    <>
      <Section title="Content">
        <FieldRow label="Number">
          <TextField value={a.number} onChange={(v) => set({ number: v.slice(0, 12), autoNumber: false })} maxLength={12} ariaLabel="Marker number" />
        </FieldRow>
        <FieldRow label="Auto number">
          <Toggle checked={a.autoNumber} onChange={(v) => set('autoNumber', v)} />
        </FieldRow>
        <FieldRow label="Title">
          <TextField value={a.title} onChange={(v) => set('title', v)} inputRef={titleRef} placeholder="Linked title" ariaLabel="Title" />
        </FieldRow>
        <div>
          <span className="mb-1 block text-xs text-zinc-500">Description</span>
          <TextAreaField value={a.description} onChange={(v) => set('description', v)} placeholder="Shown when the marker is clicked in the interactive export" ariaLabel="Description" />
        </div>
        <FieldRow label="Show title">
          <Toggle checked={a.showTitle} onChange={(v) => set('showTitle', v)} />
        </FieldRow>
        <div className="flex gap-2 pt-1">
          <Button size="sm" icon={ListOrdered} className="flex-1" onClick={() => renumber(false)}>
            Renumber auto
          </Button>
          <Button size="sm" className="flex-1" onClick={() => renumber(true)}>
            Renumber all
          </Button>
        </div>
      </Section>
      <Section title="Position">
        <PointRow label="Position" point={a.pos} image={image} onChange={(p) => set('pos', p)} />
      </Section>
      <Section title="Appearance">
        <SegRow
          label="Shape"
          value={a.shape}
          onChange={(v) => set('shape', v)}
          options={[
            { value: 'circle', label: 'Circle', icon: Circle },
            { value: 'square', label: 'Square', icon: Square },
          ]}
        />
        <NumRow label="Size" value={a.size} onChange={(v) => set('size', v)} min={4} />
        <SelectRow label="Font" value={a.fontFamily} onChange={(v) => set('fontFamily', v)} options={FONT_OPTIONS} />
        <ColorRow label="Background" value={a.bgColor} onChange={(v) => set('bgColor', v)} />
        <ColorRow label="Number" value={a.textColor} onChange={(v) => set('textColor', v)} />
        <ColorRow label="Border" value={a.borderColor} onChange={(v) => set('borderColor', v)} allowNone />
        <NumRow label="Border width" value={a.borderWidth} onChange={(v) => set('borderWidth', v)} />
        {a.showTitle && (
          <>
            <ColorRow label="Title text" value={a.titleColor} onChange={(v) => set('titleColor', v)} />
            <ColorRow label="Title bg" value={a.titleBg} onChange={(v) => set('titleBg', v)} allowNone />
          </>
        )}
      </Section>
    </>
  );
}

// ---- Measurements ---------------------------------------------------------------------------------

export function MeasureInspector({ a, image }) {
  const set = useSetter(a);
  const calibration = useEditorStore((s) => s.calibration);
  const g = measureGeometry(a, image);
  return (
    <>
      <Section title="Measurement">
        <div className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2">
          <p className="text-lg font-semibold tabular-nums text-zinc-900">{formatLength(g.lengthPx, calibration, a.precision)}</p>
          <p className="text-2xs text-zinc-500">
            {Math.round(g.lengthPx * 10) / 10} px{isCalibrated(calibration) ? ` · ${calibration.pxPerUnit.toFixed(3)} px/${calibration.unit}` : ' · uncalibrated'}
          </p>
        </div>
        <SegRow
          label="Type"
          value={a.kind}
          onChange={(v) => set('kind', v)}
          options={[
            { value: 'distance', label: 'Distance' },
            { value: 'horizontal', label: 'Horiz.' },
            { value: 'vertical', label: 'Vert.' },
          ]}
        />
        <FieldRow label="Prefix">
          <TextField value={a.labelPrefix} onChange={(v) => set('labelPrefix', v)} maxLength={60} placeholder="e.g. Width" ariaLabel="Label prefix" />
        </FieldRow>
        <FieldRow label="Decimals">
          <NumberField
            value={a.precision}
            min={-1}
            max={8}
            precision={0}
            onChange={(v) => set('precision', Math.round(v))}
            ariaLabel="Decimals"
          />
          <span className="whitespace-nowrap text-2xs text-zinc-400">−1 = project</span>
        </FieldRow>
      </Section>
      <Section title="Position">
        <PointRow label="Start" point={a.p1} image={image} onChange={(p) => set('p1', p)} />
        <PointRow label="End" point={a.p2} image={image} onChange={(p) => set('p2', p)} />
      </Section>
      <Section title="Appearance">
        <ColorRow label="Line" value={a.color} onChange={(v) => set('color', v)} />
        <NumRow label="Line width" value={a.strokeWidth} onChange={(v) => set('strokeWidth', v)} min={0.1} step={0.5} />
        <SegRow
          label="Ends"
          value={a.endCap}
          onChange={(v) => set('endCap', v)}
          options={[
            { value: 'arrow', label: 'Arrows' },
            { value: 'tick', label: 'Ticks' },
            { value: 'none', label: 'None' },
          ]}
        />
        <NumRow label="End size" value={a.capSize} onChange={(v) => set('capSize', v)} min={1} />
        <FieldRow label="Label">
          <Toggle checked={a.showLabel} onChange={(v) => set('showLabel', v)} />
        </FieldRow>
        <NumRow label="Font size" value={a.fontSize} onChange={(v) => set('fontSize', v)} min={2} />
        <ColorRow label="Label text" value={a.labelColor} onChange={(v) => set('labelColor', v)} />
        <ColorRow label="Label bg" value={a.labelBg} onChange={(v) => set('labelBg', v)} allowNone />
      </Section>
    </>
  );
}

