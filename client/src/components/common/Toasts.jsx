import { X, CircleAlert, CircleCheck, Info } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore.js';

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info };
const COLORS = { error: 'text-red-500', success: 'text-emerald-500', info: 'text-zinc-400' };

export default function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed bottom-12 left-1/2 z-[900] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.type] || Info;
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex max-w-md items-start gap-2.5 rounded-lg bg-zinc-900 px-3.5 py-2.5 text-sm text-white shadow-pop"
          >
            <Icon size={16} className={`mt-0.5 shrink-0 ${COLORS[t.type]}`} />
            <span className="leading-snug">{t.message}</span>
            <button className="ml-1 shrink-0 text-zinc-400 hover:text-white" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
