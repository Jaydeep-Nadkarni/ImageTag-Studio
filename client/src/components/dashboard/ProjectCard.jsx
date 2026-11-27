import { memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoreHorizontal, Pencil, Copy, Trash2, Download, ExternalLink } from 'lucide-react';
import Menu from '@/components/common/Menu.jsx';
import ProjectThumbnail from './ProjectThumbnail.jsx';
import { formatRelativeTime } from '@/utils/time.js';

function ProjectCard({ project, onRename, onDuplicate, onDelete, onExport }) {
  const navigate = useNavigate();
  const open = () => navigate(`/editor/${project.id}`);
  const count = project.annotations?.length || 0;

  return (
    <div className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-white transition-shadow hover:shadow-panel">
      <button type="button" className="block w-full text-left" onClick={open} aria-label={`Open ${project.name}`}>
        <ProjectThumbnail projectId={project.id} version={project.updatedAt} alt={project.name} />
      </button>
      <div className="flex items-start gap-2 border-t border-zinc-100 px-3 py-2.5">
        <button type="button" className="min-w-0 flex-1 text-left" onClick={open}>
          <p className="truncate text-sm font-medium text-zinc-900">{project.name}</p>
          <p className="mt-0.5 truncate text-xs text-zinc-500">
            {project.image.width}×{project.image.height} · {count} {count === 1 ? 'annotation' : 'annotations'} ·{' '}
            {formatRelativeTime(project.updatedAt)}
          </p>
        </button>
        <Menu
          trigger={({ toggle, open: isOpen }) => (
            <button
              type="button"
              aria-label="Project actions"
              onClick={toggle}
              className={`-mr-1 flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 ${
                isOpen ? 'bg-zinc-100' : ''
              }`}
            >
              <MoreHorizontal size={16} />
            </button>
          )}
          items={[
            { label: 'Open', icon: ExternalLink, onSelect: open },
            { label: 'Rename', icon: Pencil, onSelect: () => onRename(project) },
            { label: 'Duplicate', icon: Copy, onSelect: () => onDuplicate(project) },
            { label: 'Export .itag', icon: Download, onSelect: () => onExport(project) },
            { divider: true },
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(project) },
          ]}
        />
      </div>
    </div>
  );
}

export default memo(ProjectCard);
