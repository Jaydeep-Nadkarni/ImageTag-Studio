import { useState, useRef, useCallback, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Lightweight tooltip rendered in a portal so it never gets clipped by panels.
 * side: top | bottom | left | right
 */
export default function Tooltip({ label, shortcut, side = 'bottom', children, delay = 350, disabled }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const tipRef = useRef(null);
  const timer = useRef(null);

  const show = useCallback(() => {
    if (disabled || !label) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), delay);
  }, [delay, disabled, label]);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setOpen(false);
  }, []);

  useLayoutEffect(() => {
    if (!open || !ref.current || !tipRef.current) return;
    const r = ref.current.getBoundingClientRect();
    const t = tipRef.current.getBoundingClientRect();
    const gap = 6;
    let x = r.left + r.width / 2 - t.width / 2;
    let y = r.bottom + gap;
    if (side === 'top') y = r.top - t.height - gap;
    if (side === 'right') {
      x = r.right + gap;
      y = r.top + r.height / 2 - t.height / 2;
    }
    if (side === 'left') {
      x = r.left - t.width - gap;
      y = r.top + r.height / 2 - t.height / 2;
    }
    x = Math.max(4, Math.min(window.innerWidth - t.width - 4, x));
    y = Math.max(4, Math.min(window.innerHeight - t.height - 4, y));
    setPos({ x, y });
  }, [open, side]);

  return (
    <span
      ref={ref}
      className="inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onMouseDown={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {open &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            className="pointer-events-none fixed z-[1000] flex items-center gap-2 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs text-white shadow-pop"
            style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999 }}
          >
            <span>{label}</span>
            {shortcut && <kbd className="rounded bg-white/15 px-1 font-sans text-2xs text-zinc-200">{shortcut}</kbd>}
          </div>,
          document.body
        )}
    </span>
  );
}
