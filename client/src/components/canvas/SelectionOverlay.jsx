import { useLayoutEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Group, Rect, Circle, Line, Transformer } from 'react-konva';
import { useEditorStore } from '@/stores/editorStore.js';
import { useViewportStore } from '@/stores/viewportStore.js';
import { usesTransformer } from '@/features/annotations/geometry.js';
import { imageToNorm, normToImage, imageXToNorm, imageYToNorm, normDeltaToImage } from '@/utils/coordinates.js';
import { computeMagnifier } from '@/features/magnifier/magnifierGeometry.js';
import { measureGeometry } from '@/features/measurements/measure.js';

const ACCENT = '#2563eb';
const editor = () => useEditorStore.getState();

/** Draggable control point in image px, constant size on screen. */
function Handle({ x, y, zoom, onMove, kind = "point" }) {
  const r = (kind === 'source' ? 6 : 5) / zoom;
  return (
    <Group
      x={x}
      y={y}
      draggable
      name="ui-handle"
      onMouseEnter={(e) => (e.target.getStage().container().style.cursor = 'crosshair')}
      onMouseLeave={(e) => (e.target.getStage().container().style.cursor = '')}
      onMouseDown={(e) => {
        e.cancelBubble = true;
      }}
      onDragStart={(e) => {
        e.cancelBubble = true;
        editor().beginTransaction();
      }}
      onDragMove={(e) => {
        e.cancelBubble = true;
        onMove(e.target.position());
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        onMove(e.target.position());
        editor().endTransaction();
      }}
    >
      <Circle radius={r * 2.2} fill="transparent" />
      {kind === 'source' ? (
        <>
          <Circle radius={r} fill="#fff" stroke={ACCENT} strokeWidth={1.5 / zoom} shadowColor="#000" shadowOpacity={0.25} shadowBlur={3 / zoom} />
          <Line points={[-r * 0.55, 0, r * 0.55, 0]} stroke={ACCENT} strokeWidth={1.5 / zoom} />
          <Line points={[0, -r * 0.55, 0, r * 0.55]} stroke={ACCENT} strokeWidth={1.5 / zoom} />
        </>
      ) : (
        <Circle radius={r} fill="#fff" stroke={ACCENT} strokeWidth={1.5 / zoom} shadowColor="#000" shadowOpacity={0.25} shadowBlur={3 / zoom} />
      )}
    </Group>
  );
}

function patchPoint(id, apply) {
  editor().updateTransient((list) => list.map((a) => (a.id === id ? apply(a) : a)));
}

function HandlesFor({ a, imageSize, zoom }) {
  const toN = (p) => imageToNorm(p, imageSize);
  switch (a.type) {
    case 'label': {
      const p = normToImage(a.anchor, imageSize);
      return <Handle x={p.x} y={p.y} zoom={zoom} onMove={(pos) => patchPoint(a.id, (x) => ({ ...x, anchor: toN(pos) }))} />;
    }
    case 'magnifier': {
      const g = computeMagnifier(a, imageSize);
      return (
        <>
          <Handle kind="source" x={g.src.x} y={g.src.y} zoom={zoom} onMove={(pos) => patchPoint(a.id, (x) => ({ ...x, source: toN(pos) }))} />
          {a.mode === 'fixed' && (
            <Handle x={g.dst.x} y={g.dst.y} zoom={zoom} onMove={(pos) => patchPoint(a.id, (x) => ({ ...x, dest: toN(pos) }))} />
          )}
        </>
      );
    }
    case 'measure': {
      const g = measureGeometry(a, imageSize);
      return (
        <>
          <Handle x={g.p1.x} y={g.p1.y} zoom={zoom} onMove={(pos) => patchPoint(a.id, (x) => ({ ...x, p1: toN(pos) }))} />
          <Handle x={g.p2raw.x} y={g.p2raw.y} zoom={zoom} onMove={(pos) => patchPoint(a.id, (x) => ({ ...x, p2: toN(pos) }))} />
        </>
      );
    }
    case 'shape': {
      if ((a.kind !== 'line' && a.kind !== 'arrow') || a.points.length < 2) return null;
      const last = a.points.length - 1;
      const p0 = normToImage(a.points[0], imageSize);
      const p1 = normToImage(a.points[last], imageSize);
      const setIdx = (idx) => (pos) =>
        patchPoint(a.id, (x) => {
          const pts = x.points.slice();
          pts[idx] = toN(pos);
          return { ...x, points: pts };
        });
      return (
        <>
          <Handle x={p0.x} y={p0.y} zoom={zoom} onMove={setIdx(0)} />
          <Handle x={p1.x} y={p1.y} zoom={zoom} onMove={setIdx(last)} />
        </>
      );
    }
    default:
      return null;
  }
}

export default function SelectionOverlay() {
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const annotations = useEditorStore((s) => s.annotations);
  const imageSize = useEditorStore((s) => s.image);
  const tool = useEditorStore((s) => s.tool);
  const editingTextId = useEditorStore((s) => s.editingTextId);
  const zoom = useViewportStore((s) => s.zoom);
  const trRef = useRef(null);
  const groupRef = useRef(null);
  const [outlines, setOutlines] = useState([]);

  const selected = useMemo(() => {
    if (!selectedIds.length) return [];
    const set = new Set(selectedIds);
    return annotations.filter((a) => set.has(a.id) && a.visible);
  }, [annotations, selectedIds]);

  const tfTargets = useMemo(
    () => (tool === 'select' ? selected.filter((a) => usesTransformer(a) && !a.locked && a.id !== editingTextId) : []),
    [selected, tool, editingTextId]
  );
  const onlyText = tfTargets.length > 0 && tfTargets.every((a) => a.type === 'text');
  const keepRatio = tfTargets.some((a) => a.kind === 'circle');

  // Attach the transformer to the rendered nodes after every commit.
  useLayoutEffect(() => {
    const tr = trRef.current;
    const stage = groupRef.current?.getStage();
    if (!tr || !stage) return;
    const nodes = tfTargets.map((a) => stage.findOne(`#${a.id}__tf`)).filter(Boolean);
    tr.nodes(nodes);
    tr.forceUpdate();
    tr.getLayer()?.batchDraw();
  }, [tfTargets, annotations]);

  // Outline boxes for everything selected that has no transformer.
  useLayoutEffect(() => {
    const stage = groupRef.current?.getStage();
    const layer = stage?.findOne('.annotation-layer');
    if (!layer) return;
    const tfIds = new Set(tfTargets.map((a) => a.id));
    const next = [];
    for (const a of selected) {
      if (tfIds.has(a.id)) continue;
      const node = stage.findOne(`#${a.id}`);
      if (!node) continue;
      const r = node.getClientRect({ relativeTo: layer, skipShadow: true });
      next.push({ id: a.id, ...r, locked: a.locked });
    }
    setOutlines((prev) =>
      prev.length === next.length &&
      prev.every((p, i) => p.id === next[i].id && p.x === next[i].x && p.y === next[i].y && p.width === next[i].width && p.height === next[i].height && p.locked === next[i].locked)
        ? prev
        : next
    );
  }, [selected, tfTargets, annotations]);

  const onTransformStart = useCallback(() => editor().beginTransaction(), []);

  const onTransform = useCallback(() => {
    const tr = trRef.current;
    if (!tr) return;
    const st = editor();
    const img = st.image;
    const anchor = tr.getActiveAnchor();
    const byId = new Map(st.annotations.map((a) => [a.id, a]));
    const patches = new Map();
    for (const node of tr.nodes()) {
      const id = node.getAttr('annId');
      const a = byId.get(id);
      if (!a) continue;
      const sx = node.scaleX();
      const sy = node.scaleY();
      const pos = node.position();
      node.scale({ x: 1, y: 1 });
      const base = { x: imageXToNorm(pos.x, img), y: imageYToNorm(pos.y, img), rotation: Math.round(node.rotation() * 100) / 100 };
      if (a.type === 'text') {
        if (anchor === 'middle-left' || anchor === 'middle-right') {
          patches.set(id, { ...base, width: Math.max(8, a.width * sx) });
        } else if (anchor === 'rotater') {
          patches.set(id, base);
        } else {
          const s = sy;
          patches.set(id, {
            ...base,
            width: Math.max(8, a.width * sx),
            fontSize: Math.max(2, Math.round(a.fontSize * s * 100) / 100),
            padding: a.padding * s,
          });
        }
      } else {
        const wh = normDeltaToImage({ x: a.w, y: a.h }, img);
        patches.set(id, {
          ...base,
          w: imageXToNorm(Math.max(1, wh.x * sx), img),
          h: imageYToNorm(Math.max(1, wh.y * sy), img),
        });
      }
    }
    st.updateTransient((list) => list.map((a) => (patches.has(a.id) ? { ...a, ...patches.get(a.id) } : a)));
  }, []);

  const onTransformEnd = useCallback(() => {
    onTransform();
    editor().endTransaction();
  }, [onTransform]);

  const single = selected.length === 1 && !selected[0].locked && tool === 'select' ? selected[0] : null;

  return (
    <Group ref={groupRef}>
      {outlines.map((o) => (
        <Rect
          key={o.id}
          x={o.x - 3 / zoom}
          y={o.y - 3 / zoom}
          width={o.width + 6 / zoom}
          height={o.height + 6 / zoom}
          stroke={o.locked ? '#a1a1aa' : ACCENT}
          strokeWidth={1 / zoom}
          dash={[4 / zoom, 3 / zoom]}
          listening={false}
        />
      ))}
      {single && imageSize && <HandlesFor a={single} imageSize={imageSize} zoom={zoom} />}
      <Transformer
        ref={trRef}
        rotateEnabled
        flipEnabled={false}
        keepRatio={keepRatio}
        ignoreStroke
        enabledAnchors={
          onlyText
            ? ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'middle-left', 'middle-right']
            : undefined
        }
        anchorSize={8}
        anchorCornerRadius={2}
        anchorStroke={ACCENT}
        borderStroke={ACCENT}
        rotateAnchorOffset={24}
        boundBoxFunc={(oldBox, newBox) => (Math.abs(newBox.width) < 4 || Math.abs(newBox.height) < 4 ? oldBox : newBox)}
        onTransformStart={onTransformStart}
        onTransform={onTransform}
        onTransformEnd={onTransformEnd}
      />
    </Group>
  );
}

