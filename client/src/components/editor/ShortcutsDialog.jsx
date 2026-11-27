import { TOOLS } from '@/constants/tools.js';
import { Button } from '@/components/common/Button.jsx';

const GENERAL = [
  ['Undo', 'Ctrl/⌘ Z'],
  ['Redo', 'Ctrl/⌘ ⇧ Z'],
  ['Duplicate', 'Ctrl/⌘ D'],
  ['Save', 'Ctrl/⌘ S'],
  ['Select all', 'Ctrl/⌘ A'],
  ['Delete selection', 'Delete'],
  ['Cancel / deselect', 'Esc'],
  ['Pan', 'Space + drag · middle mouse'],
  ['Zoom', 'Mouse wheel'],
  ['Fit / 100%', 'Ctrl 0 / Ctrl 1'],
  ['Nudge', 'Arrows (⇧ ×10)'],
  ['Forward / backward', '] / ['],
  ['To front / back', 'Ctrl ] / Ctrl ['],
  ['Edit text', 'Double-click'],
  ['Finish text edit', 'Ctrl Enter or click away'],
];

export default function ShortcutsDialog({ close }) {
  return (
    <div>
      <div className="max-h-[70vh] overflow-y-auto p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">Keyboard shortcuts</h2>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
          {GENERAL.map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-600">{label}</span>
              <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-sans text-2xs text-zinc-700">{keys}</kbd>
            </div>
          ))}
        </div>
        <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-zinc-400">Tools</h3>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
          {Object.values(TOOLS).map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2 text-zinc-600">
                <t.icon size={13} strokeWidth={1.75} />
                {t.label}
              </span>
              <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-sans text-2xs text-zinc-700">{t.shortcut}</kbd>
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-end border-t border-zinc-100 px-5 py-3">
        <Button variant="primary" onClick={() => close(null)}>
          Done
        </Button>
      </div>
    </div>
  );
}
