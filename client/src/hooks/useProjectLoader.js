import { useEffect, useState } from 'react';
import { useEditorStore } from '@/stores/editorStore.js';
import { useDraftStore } from '@/stores/draftStore.js';
import { getProject } from '@/features/projects/projectService.js';
import { getProjectImage, releaseProjectImage } from '@/features/image/imageCache.js';

/**
 * Loads a project document into the editor store and decodes its original
 * image. Reuses the in-memory document when it is already loaded (editor ->
 * export navigation) so unsaved state is never lost.
 */
export function useProjectLoader(projectId) {
  const [state, setState] = useState({ status: 'loading', error: null, image: null });

  useEffect(() => {
    let cancelled = false;
    let acquired = false;
    setState({ status: 'loading', error: null, image: null });
    useDraftStore.getState().reset();
    (async () => {
      try {
        const st = useEditorStore.getState();
        if (!(st.loaded && st.projectId === projectId)) {
          const project = await getProject(projectId);
          if (cancelled) return;
          if (!project) {
            setState({ status: 'missing', error: 'This project does not exist or was deleted.', image: null });
            return;
          }
          useEditorStore.getState().loadDocument(project);
        }
        acquired = true;
        const img = await getProjectImage(projectId);
        if (cancelled) return;
        setState({ status: 'ready', error: null, image: img });
      } catch (err) {
        console.error(err);
        if (!cancelled) setState({ status: 'error', error: err.message || 'Failed to open project.', image: null });
      }
    })();
    return () => {
      cancelled = true;
      if (acquired) releaseProjectImage(projectId);
    };
  }, [projectId]);

  return state;
}
