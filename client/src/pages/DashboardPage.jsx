import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderInput, Plus, Search, Images, HardDrive } from 'lucide-react';
import { Button } from '@/components/common/Button.jsx';
import EmptyState from '@/components/common/EmptyState.jsx';
import Spinner from '@/components/common/Spinner.jsx';
import UploadDropzone from '@/components/dashboard/UploadDropzone.jsx';
import ProjectCard from '@/components/dashboard/ProjectCard.jsx';
import {
  listProjects,
  createProjectFromFile,
  renameProject,
  duplicateProject,
  deleteProject,
} from '@/features/projects/projectService.js';
import { exportProjectItag, importItagFile } from '@/features/projects/projectActions.js';
import { ACCEPT_ATTR, ImageImportError } from '@/features/image/imageLoader.js';
import { ItagError } from '@/features/projects/itagFormat.js';
import { toast, confirmDialog, promptDialog } from '@/stores/uiStore.js';
import { pickFile, formatBytes } from '@/utils/file.js';
import { estimateStorage, requestPersistentStorage } from '@/services/db.js';
import { useEditorStore } from '@/stores/editorStore.js';

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#18181b" />
        <circle cx="13" cy="13" r="6.5" fill="none" stroke="#fff" strokeWidth="2.5" />
        <path d="M18 18l6 6" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="13" cy="13" r="2" fill="#3b82f6" />
      </svg>
      <span className="text-[15px] font-semibold tracking-tight text-zinc-900">ImageTag Studio</span>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [storage, setStorage] = useState(null);

  const refresh = useCallback(async () => {
    try {
      setProjects(await listProjects());
      setStorage(await estimateStorage());
    } catch (err) {
      console.error(err);
      setProjects([]);
      toast('Could not read local projects. Is browser storage disabled?', { type: 'error' });
    }
  }, []);

  useEffect(() => {
    // Drop any in-memory editor document so reopening always reads fresh data.
    useEditorStore.getState().resetDocument();
    refresh();
    requestPersistentStorage();
  }, [refresh]);

  const handleFile = useCallback(
    async (file) => {
      if (busy) return;
      setBusy(true);
      try {
        if (/\.itag$/i.test(file.name)) {
          const p = await importItagFile(file);
          toast(`Imported “${p.name}”`, { type: 'success' });
          await refresh();
        } else {
          const p = await createProjectFromFile(file);
          navigate(`/editor/${p.id}`);
        }
      } catch (err) {
        // Expected validation problems are shown to the user, not logged as crashes.
        if (!(err instanceof ImageImportError || err instanceof ItagError)) console.error(err);
        toast(err.message || 'Something went wrong.', { type: 'error', duration: 6000 });
      } finally {
        setBusy(false);
      }
    },
    [busy, navigate, refresh]
  );

  // Allow dropping anywhere on the page
  useEffect(() => {
    const prevent = (e) => e.preventDefault();
    const onDrop = (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFile(file);
    };
    window.addEventListener('dragover', prevent);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', prevent);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFile]);

  const onRename = useCallback(
    async (project) => {
      const name = await promptDialog({
        title: 'Rename project',
        label: 'Name',
        defaultValue: project.name,
        confirmLabel: 'Rename',
        validate: (v) => (!v.value.trim() ? 'Name cannot be empty.' : null),
      });
      if (name == null) return;
      await renameProject(project.id, name);
      refresh();
    },
    [refresh]
  );

  const onDuplicate = useCallback(
    async (project) => {
      try {
        await duplicateProject(project.id);
        toast('Project duplicated', { type: 'success' });
        refresh();
      } catch (err) {
        toast(err.message, { type: 'error' });
      }
    },
    [refresh]
  );

  const onDelete = useCallback(
    async (project) => {
      const ok = await confirmDialog({
        title: `Delete “${project.name}”?`,
        message: 'The project, its original image and all annotations will be permanently removed from this browser. This cannot be undone.',
        confirmLabel: 'Delete project',
        danger: true,
      });
      if (!ok) return;
      await deleteProject(project.id);
      toast('Project deleted');
      refresh();
    },
    [refresh]
  );

  const onExport = useCallback(async (project) => {
    try {
      await exportProjectItag(project.id);
    } catch (err) {
      toast(err.message, { type: 'error' });
    }
  }, []);

  const onImport = async () => {
    const file = await pickFile('.itag,application/zip');
    if (file) handleFile(file);
  };

  const onNew = async () => {
    const file = await pickFile(ACCEPT_ATTR);
    if (file) handleFile(file);
  };

  const filtered = useMemo(() => {
    if (!projects) return null;
    const q = query.trim().toLowerCase();
    return q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects;
  }, [projects, query]);

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <Button icon={FolderInput} onClick={onImport} disabled={busy}>
              Import .itag
            </Button>
            <Button variant="primary" icon={Plus} onClick={onNew} disabled={busy}>
              New project
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        {projects === null ? (
          <div className="flex justify-center py-24">
            <Spinner size={22} />
          </div>
        ) : projects.length === 0 ? (
          <div className="mx-auto max-w-2xl pt-10">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Annotate your first photograph</h1>
            <p className="mt-1.5 text-sm text-zinc-500">
              Add information tags, magnified callouts, shapes and calibrated measurements. Everything is stored locally in this browser.
            </p>
            <div className="mt-6">
              <UploadDropzone onFile={handleFile} busy={busy} />
            </div>
          </div>
        ) : (
          <>
            <UploadDropzone onFile={handleFile} busy={busy} compact />
            <div className="mb-4 mt-8 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Recent projects</h2>
                <p className="text-xs text-zinc-500">
                  {projects.length} {projects.length === 1 ? 'project' : 'projects'}
                  {storage?.usage ? ` · ${formatBytes(storage.usage)} used locally` : ''}
                </p>
              </div>
              <label className="relative">
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search projects"
                  className="h-8 w-56 rounded-md border border-zinc-200 bg-white pl-8 pr-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
                />
              </label>
            </div>
            {filtered.length === 0 ? (
              <EmptyState icon={Images} title="No matching projects" description={`Nothing matches “${query}”.`} compact />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filtered.map((p) => (
                  <ProjectCard
                    key={p.id}
                    project={p}
                    onRename={onRename}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                    onExport={onExport}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
      <footer className="border-t border-zinc-200 py-4">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-6 text-xs text-zinc-400">
          <HardDrive size={13} />
          Projects are saved in this browser&apos;s IndexedDB. Export .itag files to back them up or move them.
        </div>
      </footer>
    </div>
  );
}
