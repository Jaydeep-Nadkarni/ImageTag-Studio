import { useEffect, useRef, useState } from 'react';

/** Small dropdown menu. items: [{ label, icon, onSelect, danger, divider, shortcut, disabled }] */
export default function Menu({ trigger, items, align = 'right', width = 'w-48' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          role="menu"
          className={`absolute top-full z-50 mt-1 ${width} ${
            align === 'right' ? 'right-0' : 'left-0'
          } overflow-hidden rounded-lg border border-zinc-200 bg-white py-1 shadow-pop`}
        >
          {items.map((item, i) =>
            item.divider ? (
              <div key={`d${i}`} className="my-1 border-t border-zinc-100" />
            ) : (
              <button
                key={item.label}
                role="menuitem"
                type="button"
                disabled={item.disabled}
                className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-sm disabled:opacity-40 ${
                  item.danger ? 'text-red-600 hover:bg-red-50' : 'text-zinc-700 hover:bg-zinc-50'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.icon && <item.icon size={15} strokeWidth={1.75} className="shrink-0" />}
                <span className="flex-1">{item.label}</span>
                {item.shortcut && <span className="text-2xs text-zinc-400">{item.shortcut}</span>}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
