import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { desktop, payloadToFile } from '@/services/desktopBridge.js';
import { saveNow } from '@/services/saveController.js';
import { createProjectFromFile } from '@/features/projects/projectService.js';
import { importItagFile } from '@/features/projects/projectActions.js';
import { ImageImportError } from '@/features/image/imageLoader.js';
import { ItagError } from '@/features/projects/itagFormat.js';
import { toast } from '@/stores/uiStore.js';

/**
 * Desktop-only glue (renders nothing): opens files handed over by the OS or
 * the File menu, handles menu commands, and flushes autosave before the
 * window closes. Inert in a normal browser.
 */
export default function DesktopIntegration() {
  const navigate = useNavigate();
  const navRef = useRef(navigate);
  navRef.current = navigate;

  useEffect(() => {
    if (!desktop) return undefined;
    let queue = Promise.resolve();

    const openPayload = (payload) => {
      queue = queue.then(async () => {
        try {
          await saveNow();
          const file = payloadToFile(payload);
          const project = /\.itag$/i.test(file.name) ? await importItagFile(file) : await createProjectFromFile(file);
          if (/\.itag$/i.test(file.name)) toast(`Opened “${project.name}”`, { type: 'success' });
          navRef.current(`/editor/${project.id}`);
        } catch (err) {
          if (!(err instanceof ImageImportError || err instanceof ItagError)) console.error(err);
          toast(err.message || 'Could not open the file.', { type: 'error', duration: 6000 });
        }
      });
    };

    const offOpen = desktop.onOpenFile(openPayload);
    const offMenu = desktop.onMenuCommand(async (cmd) => {
      if (cmd === 'show-projects') {
        await saveNow();
        navRef.current('/');
      }
    });
    const offClose = desktop.onBeforeClose(async () => {
      try {
        await saveNow();
      } finally {
        desktop.readyToClose();
      }
    });
    // Files passed at launch (e.g. double-clicking an .itag) are queued until now.
    desktop.rendererReady().then((files) => files?.forEach(openPayload));

    return () => {
      offOpen();
      offMenu();
      offClose();
    };
  }, []);

  return null;
}
