import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useEditorStore } from '@/stores/editorStore.js';
import { useViewportStore } from '@/stores/viewportStore.js';
import { imageToScreen, normToImage } from '@/utils/coordinates.js';
import { fontStack } from '@/utils/style.js';

/**
 * HTML textarea positioned over a text annotation for reliable multiline
 * editing (IME, selection, clipboard). Position/scale come from the shared
 * coordinate utilities so it lines up exactly with the Konva text.
 */
export default function TextEditorOverlay() {
  const editingId = useEditorStore((s) => s.editingTextId);
  const a = useEditorStore((s) => (s.editingTextId ? s.annotations.find((x) => x.id === s.editingTextId) : null));
  const image = useEditorStore((s) => s.image);
  const vp = useViewportStore(useShallow((s) => ({ zoom: s.zoom, x: s.x, y: s.y })));
  const ref = useRef(null);
  const [value, setValue] = useState('');
  const original = useRef('');

  useEffect(() => {
    if (!editingId) return;
    const cur = useEditorStore.getState().annotations.find((x) => x.id === editingId);
    if (!cur) return;
    setValue(cur.text);
    original.current = cur.text;
    const focus = () => {
      if (!ref.current || document.activeElement === ref.current) return;
      ref.current.focus();
      ref.current.select();
    };
    focus();
    // The textarea may mount in the same commit; retry once it exists.
    const t = setTimeout(focus, 0);
    return () => clearTimeout(t);
  }, [editingId]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, vp.zoom, a?.width, a?.fontSize]);

  if (!editingId || !a || a.type !== 'text' || !image) return null;

  const tl = imageToScreen(normToImage({ x: a.x, y: a.y }, image), vp);
  const z = vp.zoom;

  const commit = () => {
    const st = useEditorStore.getState();
    if (st.editingTextId !== editingId) return;
    if (value !== original.current) st.updateAnnotation(editingId, { text: value.slice(0, 10000) });
    st.setEditingText(null);
  };
  const cancel = () => useEditorStore.getState().setEditingText(null);

  return (
    <textarea
      ref={ref}
      value={value}
      spellCheck
      aria-label="Edit text"
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          cancel();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          commit();
        }
      }}
      className="absolute z-20 resize-none overflow-hidden border-0 outline outline-2 outline-accent/70"
      style={{
        left: tl.x,
        top: tl.y,
        width: a.width * z,
        padding: a.padding * z,
        fontSize: a.fontSize * z,
        lineHeight: a.lineHeight,
        fontFamily: fontStack(a.fontFamily),
        fontWeight: a.bold ? 700 : 400,
        fontStyle: a.italic ? 'italic' : 'normal',
        textDecoration: a.underline ? 'underline' : 'none',
        textAlign: a.align,
        color: a.color,
        background: a.bgColor === 'transparent' ? 'rgba(255,255,255,0.85)' : a.bgColor,
        borderRadius: a.cornerRadius * z,
        transform: `rotate(${a.rotation}deg)`,
        transformOrigin: 'top left',
        minHeight: a.fontSize * a.lineHeight * z + a.padding * 2 * z,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        overflowWrap: 'break-word',
      }}
    />
  );
}
