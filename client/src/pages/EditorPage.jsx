import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ImageOff } from 'lucide-react';
import { useProjectLoader } from '@/hooks/useProjectLoader.js';
import { useAutosave } from '@/hooks/useAutosave.js';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { useUiStore } from '@/stores/uiStore.js';
import { useDraftStore } from '@/stores/draftStore.js';
import CanvasStage from '@/components/canvas/CanvasStage.jsx';
import TopBar from '@/components/editor/TopBar.jsx';
import BottomBar from '@/components/editor/BottomBar.jsx';
import ToolOptionsBar from '@/components/editor/ToolOptionsBar.jsx';
import Toolbar from '@/components/toolbar/Toolbar.jsx';
import Inspector from '@/components/inspector/Inspector.jsx';
import LayersPanel from '@/components/layers/LayersPanel.jsx';
import EmptyState from '@/components/common/EmptyState.jsx';
import Spinner from '@/components/common/Spinner.jsx';

export default function EditorPage() {
  const { projectId } = useParams();
  const { status, error, image } = useProjectLoader(projectId);
  const ready = status === 'ready';
  const leftOpen = useUiStore((s) => s.leftPanelOpen);
  const rightOpen = useUiStore((s) => s.rightPanelOpen);
  const backdrop = useEditorStore((s) => s.settings.canvasBackdrop);
  const name = useEditorStore((s) => s.name);

  useAutosave(projectId, ready);
  useKeyboardShortcuts(ready);

  useEffect(() => {
    if (ready) document.title = `${name} — ImageTag Studio`;
    return () => {
      document.title = 'ImageTag Studio';
    };
  }, [ready, name]);

  useEffect(
    () => () => {
      useDraftStore.getState().reset();
      useEditorStore.getState().setTool('select');
    },
    []
  );

  if (status === 'loading') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-zinc-500">
        <Spinner size={22} />
        Opening project…
      </div>
    );
  }
  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={ImageOff}
          title="Can’t open this project"
          description={error}
          action={
            <Link className="text-sm font-medium text-accent hover:underline" to="/">
              Back to projects
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-zinc-50">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <Toolbar />
        {leftOpen && (
          <aside className="hidden w-56 shrink-0 flex-col border-r border-zinc-200 bg-white md:flex" aria-label="Layers panel">
            <LayersPanel />
          </aside>
        )}
        <main className="relative min-w-0 flex-1" aria-label="Canvas">
          <CanvasStage image={image} backdrop={backdrop} />
          <ToolOptionsBar />
        </main>
        {rightOpen && (
          <aside className="panel-scroll w-72 shrink-0 overflow-y-auto border-l border-zinc-200 bg-white" aria-label="Properties inspector">
            <Inspector />
          </aside>
        )}
      </div>
      <BottomBar />
    </div>
  );
}
