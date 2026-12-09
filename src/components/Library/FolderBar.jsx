import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { FileText, Library, Settings2 } from 'lucide-react';
import { UNFILED, draggedIds, isFileDrag, sameId } from '@/lib/library';
import { cn } from '@/lib/utils';

const chip = 'inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:border-primary aria-[current=page]:bg-secondary aria-[current=page]:font-medium aria-[current=page]:text-foreground';

/**
 * Switches the library between all files, one folder, and files not in a folder.
 * Files dragged from the table can be dropped on a folder to move them there.
 */
export default function FolderBar({ view, total, folders, unfiledCount, onDropToFolder }) {
  const [target, setTarget] = useState(null);
  const drop = (folderId) => ({
    onDragOver: (event) => { if (onDropToFolder && isFileDrag(event)) { event.preventDefault(); setTarget(folderId); } },
    onDragLeave: () => setTarget(null),
    onDrop: (event) => { event.preventDefault(); setTarget(null); const ids = draggedIds(event); if (ids.length) onDropToFolder?.(folderId, ids); },
  });
  const count = (value) => <span className="text-xs tabular-nums text-muted-foreground">{value}</span>;
  return (
    <nav aria-label="Folders" className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0">
      <ul className="flex w-max gap-2 pb-1 sm:w-auto sm:flex-wrap">
        <li><Link to="/files" aria-current={view == null ? 'page' : undefined} className={chip}><Library className="size-4" aria-hidden="true" />All files{count(total)}</Link></li>
        {folders.map(folder => (
          <li key={folder.id} {...drop(folder.id)}>
            <Link to={`/files/${folder.id}`} aria-current={sameId(view, folder.id) ? 'page' : undefined} className={cn(chip, sameId(target, folder.id) && 'ring-3 ring-primary/40')}>
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: folder.tone }} />
              <span className="max-w-48 truncate">{folder.name}</span>{count(folder.items)}
            </Link>
          </li>
        ))}
        {unfiledCount > 0 && <li><Link to={`/files/${UNFILED}`} aria-current={view === UNFILED ? 'page' : undefined} className={chip}><FileText className="size-4" aria-hidden="true" />Not in a folder{count(unfiledCount)}</Link></li>}
        <li><Link to="/folders" className={cn(chip, 'border-dashed')}><Settings2 className="size-4" aria-hidden="true" />Manage folders</Link></li>
      </ul>
    </nav>
  );
}

FolderBar.propTypes = {
  view: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  total: PropTypes.number.isRequired,
  folders: PropTypes.array.isRequired,
  unfiledCount: PropTypes.number.isRequired,
  onDropToFolder: PropTypes.func,
};
