import { memo, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, LockOpen, Layers, GripVertical } from 'lucide-react';
import { useEditorStore } from '@/stores/editorStore.js';
import { TOOLS } from '@/constants/tools.js';
import EmptyState from '@/components/common/EmptyState.jsx';

export function annotationIcon(a) {
  if (a.type === 'shape') return TOOLS[a.kind]?.icon || TOOLS.rect.icon;
  if (a.type === 'measure') return TOOLS.measure.icon;
  return TOOLS[a.type]?.icon || TOOLS.select.icon;
}

const LayerRow = memo(function LayerRow({ a, selected, dropHint, onDragStart, onDragOver, onDrop, onDragEnd }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(a.name);
  const inputRef = useRef(null);
  const rowRef = useRef(null);
  const Icon = annotationIcon(a);
  useEffect(() => setName(a.name), [a.name]);
  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);
  useEffect(() => {
    if (selected) rowRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const st = useEditorStore.getState;
  const commit = () => {
    setEditing(false);
    const v = name.trim();
    if (v && v !== a.name) st().updateAnnotation(a.id, { name: v.slice(0, 120) });
    else setName(a.name);
  };

  return (
    <div
      ref={rowRef}
      role="option"
      aria-selected={selected}
      draggable={!editing}
      onDragStart={(e) => onDragStart(e, a.id)}
      onDragOver={(e) => onDragOver(e, a.id)}
      onDrop={(e) => onDrop(e, a.id)}
      onDragEnd={onDragEnd}
      onClick={(e) => {
        const s = st();
        if (e.shiftKey || e.metaKey || e.ctrlKey) s.toggleSelection(a.id);
        else s.setSelection([a.id]);
        if (s.tool !== 'select') s.setTool('select');
      }}
      onDoubleClick={() => setEditing(true)}
      className={`group relative flex h-8 cursor-default items-center gap-1.5 pl-1 pr-1.5 text-xs ${
        selected ? 'bg-accent-soft text-zinc-900' : 'text-zinc-700 hover:bg-zinc-50'
      } ${!a.visible ? 'opacity-50' : ''}`}
    >
      {dropHint && (
        <div className={`pointer-events-none absolute left-2 right-2 h-0.5 bg-accent ${dropHint === 'above' ? 'top-0' : 'bottom-0'}`} />
      )}
      <GripVertical size={12} className="shrink-0 cursor-grab text-zinc-300 opacity-0 group-hover:opacity-100" />
      <Icon size={14} strokeWidth={1.75} className={`shrink-0 ${selected ? 'text-accent' : 'text-zinc-500'}`} />
      {editing ? (
        <input
          ref={inputRef}
          value={name}
          maxLength={120}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              setName(a.name);
              setEditing(false);
            }
          }}
          className="h-6 min-w-0 flex-1 rounded border border-accent bg-white px-1 text-xs outline-none"
          aria-label="Layer name"
        />
      ) : (
        <span className="min-w-0 flex-1 truncate" title={a.name}>
          {a.name}
        </span>
      )}
      <button
        type="button"
        aria-label={a.locked ? 'Unlock' : 'Lock'}
        title={a.locked ? 'Unlock' : 'Lock'}
        onClick={(e) => {
          e.stopPropagation();
          st().toggleLocked(a.id);
        }}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 ${
          a.locked ? 'text-zinc-700' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        {a.locked ? <Lock size={13} /> : <LockOpen size={13} />}
      </button>
      <button
        type="button"
        aria-label={a.visible ? 'Hide' : 'Show'}
        title={a.visible ? 'Hide' : 'Show'}
        onClick={(e) => {
          e.stopPropagation();
          st().toggleVisible(a.id);
        }}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 ${
          a.visible ? 'opacity-0 group-hover:opacity-100' : 'text-zinc-700'
        }`}
      >
        {a.visible ? <Eye size={13} /> : <EyeOff size={13} />}
      </button>
    </div>
  );
});

export default function LayersPanel() {
  const annotations = useEditorStore((s) => s.annotations);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const [dragId, setDragId] = useState(null);
  const [hint, setHint] = useState(null); // { id, pos: 'above'|'below' }
  const selected = new Set(selectedIds);
  const display = annotations.slice().reverse(); // top-most first

  const onDragStart = (e, id) => {
    setDragId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };
  const onDragOver = (e, id) => {
    if (!dragId) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const pos = e.clientY < r.top + r.height / 2 ? 'above' : 'below';
    if (hint?.id !== id || hint?.pos !== pos) setHint({ id, pos });
  };
  const onDrop = (e, targetId) => {
    e.preventDefault();
    if (!dragId || !hint || dragId === targetId) {
      setDragId(null);
      setHint(null);
      return;
    }
    // Work in display order (top first), then convert back to array order.
    const order = display.map((a) => a.id).filter((id) => id !== dragId);
    let gap = order.indexOf(targetId) + (hint.pos === 'below' ? 1 : 0);
    order.splice(gap, 0, dragId);
    const finalArray = order.slice().reverse();
    useEditorStore.getState().moveAnnotationToIndex(dragId, finalArray.indexOf(dragId));
    setDragId(null);
    setHint(null);
  };
  const onDragEnd = () => {
    setDragId(null);
    setHint(null);
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Layers">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-zinc-100 px-3">
        <h2 className="text-xs font-semibold text-zinc-900">Layers</h2>
        <span className="text-2xs tabular-nums text-zinc-400">{annotations.length}</span>
      </div>
      <div className="panel-scroll min-h-0 flex-1 overflow-y-auto py-1" role="listbox" aria-multiselectable="true">
        {display.length === 0 ? (
          <EmptyState compact icon={Layers} title="No annotations yet" description="Pick a tool on the left and click the image to add one." />
        ) : (
          display.map((a) => (
            <LayerRow
              key={a.id}
              a={a}
              selected={selected.has(a.id)}
              dropHint={hint?.id === a.id && dragId !== a.id ? hint.pos : null}
              onDragStart={onDragStart}
              onDragOver={onDragOver}
              onDrop={onDrop}
              onDragEnd={onDragEnd}
            />
          ))
        )}
      </div>
    </section>
  );
}
