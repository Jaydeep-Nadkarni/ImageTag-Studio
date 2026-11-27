import { useEffect } from 'react';
import { useEditorStore } from '@/stores/editorStore.js';
import { useUiStore, toast } from '@/stores/uiStore.js';
import { saveProjectDocument, saveThumbnail } from '@/features/projects/projectService.js';
import { renderThumbnail } from '@/features/export/renderProject.js';
import { getActiveStage } from '@/services/stageRegistry.js';
import { registerSaver } from '@/services/saveController.js';
import { debounce } from '@/utils/time.js';
import { isDesktop } from '@/services/desktopBridge.js';

const SAVE_DELAY = 600;
const THUMB_DELAY = 2500;

/** Debounced autosave of the open document to IndexedDB, plus thumbnail refresh. */
export function useAutosave(projectId, enabled) {
  useEffect(() => {
    if (!enabled || !projectId) return;
    const ui = useUiStore.getState();
    let lastSavedRevision = useEditorStore.getState().revision;
    let inFlight = null;
    let again = false;
    let thumbTimer = null;
    let disposed = false;

    ui.setSaveStatus('saved');

    const updateThumb = async () => {
      thumbTimer = null;
      const stage = getActiveStage();
      const st = useEditorStore.getState();
      if (!stage || !st.image || st.projectId !== projectId) return;
      try {
        const blob = await renderThumbnail(stage, st.image);
        await saveThumbnail(projectId, blob);
      } catch (err) {
        console.warn('Thumbnail update failed', err);
      }
    };
    const scheduleThumb = () => {
      if (!thumbTimer && !disposed) thumbTimer = setTimeout(updateThumb, THUMB_DELAY);
    };

    const save = async () => {
      const st = useEditorStore.getState();
      if (st.projectId !== projectId || !st.loaded) return;
      if (st.revision === lastSavedRevision) {
        if (!disposed) useUiStore.getState().setSaveStatus('saved');
        return;
      }
      if (inFlight) {
        again = true;
        return inFlight;
      }
      const rev = st.revision;
      if (!disposed) useUiStore.getState().setSaveStatus('saving');
      inFlight = (async () => {
        try {
          await saveProjectDocument(projectId, st.getDocument());
          lastSavedRevision = rev;
          if (!disposed) {
            const dirty = useEditorStore.getState().revision !== rev;
            useUiStore.getState().setSaveStatus(dirty ? 'unsaved' : 'saved', { lastSavedAt: Date.now() });
          }
          scheduleThumb();
        } catch (err) {
          console.error(err);
          useUiStore.getState().setSaveStatus('error');
          toast(`Saving failed: ${err.message}`, { type: 'error', duration: 6000 });
        } finally {
          inFlight = null;
          if (again) {
            again = false;
            save();
          }
        }
      })();
      return inFlight;
    };

    const debounced = debounce(save, SAVE_DELAY);
    const unsub = useEditorStore.subscribe((s, prev) => {
      if (s.revision !== prev.revision && s.projectId === projectId) {
        useUiStore.getState().setSaveStatus('unsaved');
        debounced();
      }
    });

    const flush = () => {
      debounced.cancel();
      return save();
    };
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    const onBeforeUnload = (e) => {
      if (useEditorStore.getState().revision !== lastSavedRevision) {
        flush();
        // The desktop app flushes through its own close handshake instead of a prompt.
        if (!isDesktop) {
          e.preventDefault();
          e.returnValue = '';
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', onBeforeUnload);
    const unregister = registerSaver(async () => {
      await flush();
      if (thumbTimer) {
        clearTimeout(thumbTimer);
        await updateThumb();
      }
    });

    return () => {
      unsub();
      unregister();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', onBeforeUnload);
      flush();
      if (thumbTimer) {
        clearTimeout(thumbTimer);
        updateThumb();
      }
      disposed = true;
    };
  }, [projectId, enabled]);
}
