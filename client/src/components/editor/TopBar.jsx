import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Download,
  Check,
  CloudOff,
  Save,
  MoreHorizontal,
  Package,
  Keyboard,
} from 'lucide-react';
import { useEditorStore, canUndo, canRedo } from '@/stores/editorStore.js';
import { useUiStore, toast, openDialog } from '@/stores/uiStore.js';
import { IconButton, Button } from '@/components/common/Button.jsx';
import Spinner from '@/components/common/Spinner.jsx';
import Menu from '@/components/common/Menu.jsx';
import { saveNow } from '@/services/saveController.js';
import { exportProjectItag } from '@/features/projects/projectActions.js';
import ShortcutsDialog from './ShortcutsDialog.jsx';

function SaveStatus() {
  const status = useUiStore((s) => s.saveStatus);
  const map = {
    saved: { icon: <Check size={13} className="text-emerald-600" />, text: 'Saved' },
    unsaved: { icon: <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />, text: 'Unsaved changes' },
    saving: { icon: <Spinner size={12} />, text: 'Saving…' },
    error: { icon: <CloudOff size={13} className="text-red-500" />, text: 'Save failed' },
  };
  const s = map[status] || map.saved;
  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-500" aria-live="polite">
      {s.icon}
      {s.text}
    </span>
  );
}

function ProjectName() {
  const name = useEditorStore((s) => s.name);
  const setName = useEditorStore((s) => s.setName);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const ref = useRef(null);
  useEffect(() => setValue(name), [name]);
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const commit = () => {
    const v = value.trim();
    setName(v || 'Untitled project');
    setEditing(false);
  };
  if (editing) {
    return (
      <input
        ref={ref}
        value={value}
        maxLength={120}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setValue(name);
            setEditing(false);
          }
        }}
        className="h-7 w-64 rounded-md border border-accent px-2 text-sm font-medium outline-none ring-2 ring-accent/15"
        aria-label="Project name"
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="max-w-xs truncate rounded-md px-2 py-1 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
      title="Rename project"
    >
      {name}
    </button>
  );
}

export default function TopBar() {
  const navigate = useNavigate();
  const projectId = useEditorStore((s) => s.projectId);
  const undoable = useEditorStore(canUndo);
  const redoable = useEditorStore(canRedo);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const leftOpen = useUiStore((s) => s.leftPanelOpen);
  const rightOpen = useUiStore((s) => s.rightPanelOpen);
  const togglePanel = useUiStore((s) => s.togglePanel);

  const goExport = async () => {
    await saveNow();
    navigate(`/export/${projectId}`);
  };

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-zinc-200 bg-white px-2">
      <IconButton icon={ArrowLeft} label="All projects" onClick={() => navigate('/')} />
      <div className="h-5 w-px bg-zinc-200" />
      <ProjectName />
      <SaveStatus />
      <div className="mx-auto" />
      <div className="flex items-center gap-0.5">
        <IconButton icon={Undo2} label="Undo" shortcut="Ctrl Z" disabled={!undoable} onClick={undo} />
        <IconButton icon={Redo2} label="Redo" shortcut="Ctrl ⇧ Z" disabled={!redoable} onClick={redo} />
      </div>
      <div className="h-5 w-px bg-zinc-200" />
      <IconButton
        icon={leftOpen ? PanelLeftClose : PanelLeftOpen}
        label={leftOpen ? 'Hide layers' : 'Show layers'}
        onClick={() => togglePanel('leftPanelOpen')}
      />
      <IconButton
        icon={rightOpen ? PanelRightClose : PanelRightOpen}
        label={rightOpen ? 'Hide inspector' : 'Show inspector'}
        onClick={() => togglePanel('rightPanelOpen')}
      />
      <Menu
        trigger={({ toggle }) => <IconButton icon={MoreHorizontal} label="More" onClick={toggle} />}
        width="w-56"
        items={[
          {
            label: 'Save now',
            icon: Save,
            shortcut: 'Ctrl S',
            onSelect: async () => {
              await saveNow();
              toast('Project saved', { type: 'success', duration: 1500 });
            },
          },
          {
            label: 'Export project (.itag)',
            icon: Package,
            onSelect: async () => {
              try {
                await saveNow();
                await exportProjectItag(projectId);
              } catch (err) {
                toast(err.message, { type: 'error' });
              }
            },
          },
          { divider: true },
          {
            label: 'Keyboard shortcuts',
            icon: Keyboard,
            onSelect: () => openDialog({ kind: 'custom', title: 'Keyboard shortcuts', component: ShortcutsDialog, width: 'max-w-lg' }),
          },
        ]}
      />
      <Button variant="primary" icon={Download} onClick={goExport} className="ml-1">
        Export
      </Button>
    </header>
  );
}
