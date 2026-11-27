import { useEffect, useRef, useState } from 'react';
import { useUiStore } from '@/stores/uiStore.js';
import { Button } from './Button.jsx';

function DialogFrame({ title, children, onClose, width = 'max-w-md' }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center bg-zinc-950/30 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${width} rounded-xl border border-zinc-200 bg-white shadow-pop`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function ConfirmDialog({ dialog, close }) {
  const okRef = useRef(null);
  useEffect(() => okRef.current?.focus(), []);
  return (
    <DialogFrame title={dialog.title} onClose={() => close(false)}>
      <div className="p-5">
        <h2 className="text-sm font-semibold text-zinc-900">{dialog.title}</h2>
        {dialog.message && <p className="mt-2 text-sm leading-relaxed text-zinc-600">{dialog.message}</p>}
      </div>
      <div className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3">
        <Button variant="ghost" onClick={() => close(false)}>
          {dialog.cancelLabel || 'Cancel'}
        </Button>
        <Button ref={okRef} variant={dialog.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
          {dialog.confirmLabel || 'Confirm'}
        </Button>
      </div>
    </DialogFrame>
  );
}

/** Prompt with one or more fields. fields: [{ key, label, type, defaultValue, options, min, step, placeholder }] */
function PromptDialog({ dialog, close }) {
  const fields = dialog.fields || [{ key: 'value', label: dialog.label, defaultValue: dialog.defaultValue ?? '' }];
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.defaultValue ?? ''])));
  const [error, setError] = useState(null);
  const firstRef = useRef(null);
  useEffect(() => {
    firstRef.current?.focus();
    firstRef.current?.select?.();
  }, []);
  const submit = (e) => {
    e.preventDefault();
    const err = dialog.validate?.(values);
    if (err) {
      setError(err);
      return;
    }
    close(dialog.fields ? values : values.value);
  };
  const inputCls =
    'h-9 w-full rounded-md border border-zinc-200 bg-white px-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';
  return (
    <DialogFrame title={dialog.title} onClose={() => close(null)}>
      <form onSubmit={submit}>
        <div className="space-y-3 p-5">
          <h2 className="text-sm font-semibold text-zinc-900">{dialog.title}</h2>
          {dialog.message && <p className="text-sm leading-relaxed text-zinc-600">{dialog.message}</p>}
          {fields.map((f, i) => (
            <label key={f.key} className="block">
              {f.label && <span className="mb-1 block text-xs font-medium text-zinc-600">{f.label}</span>}
              {f.options ? (
                <select
                  ref={i === 0 ? firstRef : undefined}
                  className={inputCls}
                  value={values[f.key]}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                >
                  {f.options.map((o) => (
                    <option key={o.value ?? o} value={o.value ?? o}>
                      {o.label ?? o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  ref={i === 0 ? firstRef : undefined}
                  type={f.type || 'text'}
                  min={f.min}
                  step={f.step}
                  placeholder={f.placeholder}
                  maxLength={f.maxLength || 200}
                  className={inputCls}
                  value={values[f.key]}
                  onChange={(e) => {
                    setError(null);
                    setValues({ ...values, [f.key]: e.target.value });
                  }}
                />
              )}
            </label>
          ))}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-3">
          <Button variant="ghost" onClick={() => close(null)}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {dialog.confirmLabel || 'OK'}
          </Button>
        </div>
      </form>
    </DialogFrame>
  );
}

function CustomDialog({ dialog, close }) {
  const Comp = dialog.component;
  return (
    <DialogFrame title={dialog.title} onClose={() => close(null)} width={dialog.width}>
      <Comp {...dialog.props} close={close} />
    </DialogFrame>
  );
}

export default function DialogHost() {
  const dialogs = useUiStore((s) => s.dialogs);
  const closeDialog = useUiStore((s) => s.closeDialog);
  return dialogs.map((d) => {
    const close = (result) => closeDialog(d.id, result);
    if (d.kind === 'confirm') return <ConfirmDialog key={d.id} dialog={d} close={close} />;
    if (d.kind === 'prompt') return <PromptDialog key={d.id} dialog={d} close={close} />;
    return <CustomDialog key={d.id} dialog={d} close={close} />;
  });
}
