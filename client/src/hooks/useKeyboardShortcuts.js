import { useEffect } from 'react';
import { useEditorStore } from '@/stores/editorStore.js';
import { useViewportStore } from '@/stores/viewportStore.js';
import { useDraftStore } from '@/stores/draftStore.js';
import { saveNow } from '@/services/saveController.js';
import { SHORTCUT_TO_TOOL } from '@/constants/tools.js';
import { imageDeltaToNorm } from '@/utils/coordinates.js';
import { toast } from '@/stores/uiStore.js';

function isEditable(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/** Global editor shortcuts. Ignored while typing in form fields (except Ctrl+S). */
export function useKeyboardShortcuts(enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = async (e) => {
      const st = useEditorStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 's') {
        e.preventDefault();
        await saveNow();
        toast('Project saved', { type: 'success', duration: 1500 });
        return;
      }
      if (isEditable(e.target) || document.querySelector('[role="dialog"]')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) useDraftStore.getState().setSpaceDown(true);
        return;
      }

      if (mod) {
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          st.undo();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          st.redo();
        } else if (key === 'd') {
          e.preventDefault();
          st.duplicateSelected();
        } else if (key === 'a') {
          e.preventDefault();
          st.selectAll();
        } else if (key === '0') {
          e.preventDefault();
          useViewportStore.getState().fit();
        } else if (key === '1') {
          e.preventDefault();
          useViewportStore.getState().actualSize();
        } else if (key === '=' || key === '+') {
          e.preventDefault();
          useViewportStore.getState().zoomBy(1.25);
        } else if (key === '-') {
          e.preventDefault();
          useViewportStore.getState().zoomBy(0.8);
        } else if (key === ']') {
          e.preventDefault();
          st.reorderSelected('front');
        } else if (key === '[') {
          e.preventDefault();
          st.reorderSelected('back');
        }
        return;
      }

      switch (e.key) {
        case 'Delete':
        case 'Backspace':
          if (st.selectedIds.length) {
            e.preventDefault();
            st.deleteSelected();
          }
          return;
        case 'Escape': {
          const d = useDraftStore.getState();
          if (d.draft || d.pendingSource || d.marquee) {
            d.reset();
          } else if (st.tx) {
            st.cancelTransaction();
          } else if (st.selectedIds.length) {
            st.clearSelection();
          } else if (st.tool !== 'select') {
            st.setTool('select');
          }
          return;
        }
        case 'ArrowUp':
        case 'ArrowDown':
        case 'ArrowLeft':
        case 'ArrowRight': {
          if (!st.selectedIds.length || !st.image) return;
          e.preventDefault();
          const step = (e.shiftKey ? 10 : 1) / Math.max(useViewportStore.getState().zoom, 0.01);
          const d = {
            x: e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
            y: e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0,
          };
          st.nudgeSelected(imageDeltaToNorm(d, st.image));
          return;
        }
        case ']':
          st.reorderSelected('forward');
          return;
        case '[':
          st.reorderSelected('backward');
          return;
        default:
          break;
      }

      if (e.shiftKey && e.key === '!') {
        useViewportStore.getState().fit();
        return;
      }
      if (e.altKey || e.shiftKey) return;
      const tool = SHORTCUT_TO_TOOL[key];
      if (tool) {
        useDraftStore.getState().reset();
        st.setTool(tool);
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'Space') useDraftStore.getState().setSpaceDown(false);
    };
    const onBlur = () => useDraftStore.getState().setSpaceDown(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [enabled]);
}
