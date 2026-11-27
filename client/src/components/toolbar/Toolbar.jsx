import { Fragment } from 'react';
import { TOOLS, TOOL_GROUPS } from '@/constants/tools.js';
import { useEditorStore } from '@/stores/editorStore.js';
import { useDraftStore } from '@/stores/draftStore.js';
import { IconButton } from '@/components/common/Button.jsx';

export default function Toolbar() {
  const tool = useEditorStore((s) => s.tool);
  const setTool = useEditorStore((s) => s.setTool);
  return (
    <nav aria-label="Tools" className="panel-scroll flex h-full w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto overflow-x-hidden border-r border-zinc-200 bg-white py-2">
      {TOOL_GROUPS.map((group, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <div className="my-1 h-px w-6 bg-zinc-200" />}
          {group.map((id) => {
            const t = TOOLS[id];
            return (
              <IconButton
                key={id}
                icon={t.icon}
                label={t.label}
                shortcut={t.shortcut}
                active={tool === id}
                tooltipSide="right"
                onClick={() => {
                  useDraftStore.getState().reset();
                  setTool(id);
                }}
              />
            );
          })}
        </Fragment>
      ))}
    </nav>
  );
}
