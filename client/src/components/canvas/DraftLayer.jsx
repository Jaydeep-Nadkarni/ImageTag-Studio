import { Group, Rect, Line, Arrow, Ellipse, Circle } from 'react-konva';
import { useDraftStore } from '@/stores/draftStore.js';
import { useViewportStore } from '@/stores/viewportStore.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { normalizeRect } from '@/utils/coordinates.js';
import { imageUnit } from '@shared/schemas/index.js';

const ACCENT = '#2563eb';

/** Live previews for drawing tools, marquee selection and pending magnifier source. */
export default function DraftLayer() {
  const draft = useDraftStore((s) => s.draft);
  const marquee = useDraftStore((s) => s.marquee);
  const pending = useDraftStore((s) => s.pendingSource);
  const zoom = useViewportStore((s) => s.zoom);
  const image = useEditorStore((s) => s.image);
  const magnifierShape = useEditorStore((s) => s.toolOptions.magnifierShape);
  const px = 1 / zoom;

  let preview = null;
  if (draft) {
    const { tool, start, current, points } = draft;
    const sw = 2 * px;
    const flat = [start.x, start.y, current.x, current.y];
    if (tool === 'line' || tool === 'measure' || tool === 'calibrate') {
      preview = <Line points={flat} stroke={tool === 'calibrate' ? '#16a34a' : ACCENT} strokeWidth={sw} dash={[6 * px, 4 * px]} />;
    } else if (tool === 'arrow') {
      preview = <Arrow points={flat} stroke={ACCENT} fill={ACCENT} strokeWidth={sw} pointerLength={12 * px} pointerWidth={10 * px} />;
    } else if (tool === 'freehand') {
      preview = (
        <Line
          points={points.flatMap((p) => [p.x, p.y])}
          stroke={ACCENT}
          strokeWidth={sw}
          lineCap="round"
          lineJoin="round"
          tension={0.3}
        />
      );
    } else {
      let r = normalizeRect(start, current);
      if (tool === 'circle') {
        const side = Math.max(r.width, r.height);
        r = {
          x: current.x < start.x ? start.x - side : start.x,
          y: current.y < start.y ? start.y - side : start.y,
          width: side,
          height: side,
        };
      }
      const common = { stroke: ACCENT, strokeWidth: sw, dash: [6 * px, 4 * px] };
      preview =
        tool === 'circle' || tool === 'ellipse' ? (
          <Ellipse x={r.x + r.width / 2} y={r.y + r.height / 2} radiusX={r.width / 2} radiusY={r.height / 2} {...common} />
        ) : (
          <Rect
            {...r}
            {...common}
            cornerRadius={tool === 'roundRect' ? Math.min(16 * imageUnit(image), r.width / 2, r.height / 2) : 0}
            fill={tool === 'highlight' ? 'rgba(250, 204, 21, 0.35)' : undefined}
          />
        );
    }
    if (tool === 'measure' || tool === 'calibrate') {
      preview = (
        <Group>
          {preview}
          <Circle x={start.x} y={start.y} radius={3.5 * px} fill={tool === 'calibrate' ? '#16a34a' : ACCENT} />
          <Circle x={current.x} y={current.y} radius={3.5 * px} fill={tool === 'calibrate' ? '#16a34a' : ACCENT} />
        </Group>
      );
    }
  }

  let marqueeRect = null;
  if (marquee) {
    const r = normalizeRect(marquee.start, marquee.current);
    marqueeRect = <Rect {...r} fill="rgba(37, 99, 235, 0.08)" stroke={ACCENT} strokeWidth={px} />;
  }

  let pendingMark = null;
  if (pending && image) {
    const size = 200 * imageUnit(image);
    const r = size / 2 / 2.5;
    pendingMark = (
      <Group>
        {magnifierShape === 'circle' ? (
          <Circle x={pending.x} y={pending.y} radius={r} stroke={ACCENT} strokeWidth={2 * px} dash={[5 * px, 4 * px]} />
        ) : (
          <Rect x={pending.x - r} y={pending.y - r} width={r * 2} height={r * 2} stroke={ACCENT} strokeWidth={2 * px} dash={[5 * px, 4 * px]} />
        )}
        <Circle x={pending.x} y={pending.y} radius={3 * px} fill={ACCENT} />
      </Group>
    );
  }

  return (
    <Group listening={false}>
      {preview}
      {marqueeRect}
      {pendingMark}
    </Group>
  );
}
