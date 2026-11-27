import { useEffect, useRef, useState, memo } from 'react';

const inputBase =
  'h-7 w-full min-w-0 rounded-md border border-zinc-200 bg-white px-2 text-xs text-zinc-800 outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:bg-zinc-50 disabled:text-zinc-400';

export function FieldRow({ label, children, hint }) {
  return (
    <div className="grid grid-cols-[84px_1fr] items-center gap-2">
      <span className="truncate text-xs text-zinc-500" title={hint || label}>
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

/** Number input that tolerates partial typing and supports arrow-key stepping. */
export const NumberField = memo(function NumberField({
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  precision = 2,
  suffix,
  disabled,
  ariaLabel,
}) {
  const fmt = (v) => (Number.isFinite(v) ? String(Math.round(v * 10 ** precision) / 10 ** precision) : '');
  const [text, setText] = useState(fmt(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(fmt(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commit = (raw) => {
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return;
    onChange(Math.min(max, Math.max(min, n)));
  };
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        disabled={disabled}
        className={`${inputBase} tabular-nums ${suffix ? 'pr-7' : ''}`}
        value={text}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          setText(fmt(value));
        }}
        onChange={(e) => {
          setText(e.target.value);
          commit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const mult = e.shiftKey ? 10 : 1;
            const delta = (e.key === 'ArrowUp' ? step : -step) * mult;
            const next = Math.min(max, Math.max(min, (Number(value) || 0) + delta));
            setText(fmt(next));
            onChange(next);
          } else if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
      />
      {suffix && <span className="pointer-events-none absolute right-2 text-2xs text-zinc-400">{suffix}</span>}
    </div>
  );
});

export function TextField({ value, onChange, placeholder, inputRef, maxLength = 300, ariaLabel }) {
  return (
    <input
      ref={inputRef}
      type="text"
      aria-label={ariaLabel}
      className={inputBase}
      value={value ?? ''}
      placeholder={placeholder}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function TextAreaField({ value, onChange, placeholder, rows = 4, inputRef, maxLength = 5000, ariaLabel }) {
  return (
    <textarea
      ref={inputRef}
      aria-label={ariaLabel}
      rows={rows}
      className="w-full resize-y rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-xs leading-relaxed text-zinc-800 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
      value={value ?? ''}
      placeholder={placeholder}
      maxLength={maxLength}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function SelectField({ value, onChange, options, ariaLabel }) {
  return (
    <select aria-label={ariaLabel} className={`${inputBase} pr-6`} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function toHex6(c) {
  if (typeof c !== 'string') return '#000000';
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  if (/^#[0-9a-f]{8}$/i.test(c)) return c.slice(0, 7);
  return '#000000';
}

/** Colour swatch + hex input. allowNone adds a "None" toggle (transparent). */
export function ColorField({ value, onChange, allowNone }) {
  const none = value === 'transparent';
  const [text, setText] = useState(none ? '' : value);
  useEffect(() => setText(value === 'transparent' ? '' : value), [value]);
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
      <label
        className="relative h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-md border border-zinc-200"
        style={
          none
            ? { backgroundImage: 'linear-gradient(45deg, transparent 45%, #ef4444 45%, #ef4444 55%, transparent 55%)' }
            : { background: value }
        }
      >
        <input
          type="color"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          value={toHex6(value)}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
      <input
        className={`${inputBase} font-mono uppercase`}
        value={text}
        placeholder={none ? 'None' : ''}
        onChange={(e) => {
          setText(e.target.value);
          if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(e.target.value)) onChange(e.target.value);
        }}
        onBlur={() => setText(value === 'transparent' ? '' : value)}
        maxLength={9}
      />
      {allowNone && (
        <button
          type="button"
          className={`h-7 shrink-0 rounded-md border px-1.5 text-2xs ${
            none ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 text-zinc-500 hover:bg-zinc-50'
          }`}
          onClick={() => onChange(none ? '#ffffff' : 'transparent')}
          title={none ? 'Enable colour' : 'No colour'}
        >
          None
        </button>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 text-xs text-zinc-700">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-zinc-300'}`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-3.5' : 'translate-x-0.5'
          }`}
        />
      </button>
      {label}
    </label>
  );
}

export function Slider({ value, onChange, min, max, step = 1, ariaLabel }) {
  return (
    <input
      type="range"
      aria-label={ariaLabel}
      className="h-1 min-w-0 flex-1 cursor-pointer accent-zinc-900"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  );
}

/** Segmented control. options: [{ value, label, icon, title }] */
export function Segmented({ value, onChange, options, size = 'sm' }) {
  return (
    <div className="flex min-w-0 flex-1 rounded-md border border-zinc-200 bg-zinc-50 p-0.5">
      {options.map((o) => {
        const Icon = o.icon;
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            title={o.title || o.label}
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded px-1.5 ${
              size === 'sm' ? 'h-6 text-2xs' : 'h-7 text-xs'
            } font-medium transition-colors ${active ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}
          >
            {Icon && <Icon size={13} strokeWidth={1.75} />}
            {o.label && <span className="truncate">{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
