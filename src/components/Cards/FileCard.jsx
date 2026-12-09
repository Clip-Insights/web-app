import { Skeleton } from '../Loading/Skeletons';
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Folder } from 'lucide-react';
import SelectionCheckbox from './SelectionCheckbox';
import FileTypeIcon from './FileTypeIcon';
import RenamePopup from './RenamePopup';
import MovePopup from './MovePopup';
import CardActions from './CardActions';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import { TableCell, TableRow } from '@/components/ui/table';

export default function FileCard({ file, onRename, onDelete, onMove, folders = [], compact = false, selection, foldersLoading = false, foldersError = false, onRetryFolders }) {
  const [dialog, setDialog] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const actionsRef = useRef(null);
  const lastDot = file.name.lastIndexOf('.');
  const name = lastDot > 0 ? file.name.slice(0, lastDot) : file.name;
  const extension = lastDot > 0 ? file.name.slice(lastDot + 1) : 'File';
  const hasFolder = file.folder_id != null && !['-1', '0', '', '00000000-0000-0000-0000-000000000000'].includes(String(file.folder_id));
  const folderName = folders.find(folder => String(folder.id) === String(file.folder_id))?.name;
  const size = Number.isFinite(file.size) ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : null;
  const date = file.created_date ? new Date(file.created_date) : null;
  const dateLabel = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : null;
  const move = async (folderId) => {
    setLoading(true); setError(null);
    try { await onMove?.(file.id, folderId); setDialog(null); }
    catch (failure) { setError(failure.message || 'Could not move this file. Please try again.'); }
    finally { setLoading(false); }
  };
  // The confirm dialog rejects on failure so it stays open with a retry message.
  const remove = async () => {
    setLoading(true);
    try { await onDelete(file.id); setDialog(null); }
    finally { setLoading(false); }
  };
  // The menu item that opened the dialog is gone, so return focus to the row's "…" button.
  const cancelDelete = () => {
    setDialog(null);
    requestAnimationFrame(() => actionsRef.current?.querySelector('[aria-haspopup="menu"]')?.focus());
  };
  return (
    <TableRow aria-selected={selection?.checked} data-state={selection?.checked ? 'selected' : undefined} onClick={(event) => {
      // Ignore clicks that only reach this row through React portals (menus, dialogs).
      if (!event.currentTarget.contains(event.target)) return;
      if (!selection || selection.disabled || event.target.closest('button, input')) return;
      if (event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.shiftKey) return;
      event.preventDefault();
      selection.onSelect(file.id, event);
    }} className="group last:border-b-0 data-[state=selected]:bg-secondary/60">
      {selection && <TableCell className="p-0 pl-1.5"><SelectionCheckbox label={`Select ${file.name}`} checked={selection.checked} disabled={selection.disabled} onClick={(event) => selection.onSelect(file.id, event)} /></TableCell>}
      <TableCell className="whitespace-normal px-4 py-3 sm:px-5">
        <a href={file.path} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <FileTypeIcon name={file.name} />
          <span className="min-w-0">
            <h2 className="line-clamp-2 wrap-break-word text-sm font-medium leading-5 group-hover:text-primary" title={file.name}>{name}</h2>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
              {hasFolder ? (foldersLoading && !folderName ? <span role="status" aria-label="Loading folder name"><Skeleton className="h-3 w-24" /></span> : <span className="inline-flex min-w-0 items-center gap-1.5" title={folderName ? `Folder: ${folderName}` : 'Folder name unavailable'}><Folder size={12} className="shrink-0" aria-hidden="true" /><span className="max-w-48 truncate">{folderName || (foldersError ? 'Folder unavailable' : 'In a folder')}</span></span>) : <span>No folder</span>}
              {compact && size && <span>{size}</span>}
              {!compact && size && <span className="sm:hidden">{size}</span>}
              <span className="md:hidden">{dateLabel || ''}</span>
              {loading && <span role="status">Updating…</span>}
            </span>
          </span>
        </a>
      </TableCell>
      <TableCell className="hidden px-3 py-3 text-xs tabular-nums text-muted-foreground md:table-cell">{dateLabel || '—'}</TableCell>
      {!compact && <TableCell className="hidden px-3 py-3 text-right text-xs tabular-nums text-muted-foreground sm:table-cell">{size || '—'}</TableCell>}
      <TableCell ref={actionsRef} className="relative p-0">
        <CardActions name={file.name} disabled={loading || selection?.disabled} actions={[
          { label: 'Rename', onClick: () => setDialog('rename') },
          { label: 'Move to folder', onClick: () => { setError(null); setDialog('move'); } },
          { label: 'Delete', destructive: true, onClick: () => setDialog('delete') },
        ]} />
      {dialog === 'rename' && <RenamePopup fileName={name} onCancel={() => setDialog(null)} onRename={async (value) => { if (value && value !== name) await onRename(file.id, lastDot > 0 ? `${value}.${extension}` : value); setDialog(null); }} />}
      {dialog === 'move' && <MovePopup foldersLoading={foldersLoading} foldersError={foldersError} onRetryFolders={onRetryFolders} error={error} folders={folders} onSelect={move} onCancel={() => setDialog(null)} isLoading={loading} />}
      {dialog === 'delete' && <ConfirmDeleteDialog
        title="Delete file?"
        description={<span className="wrap-break-word">This permanently deletes “{file.name}” from your account.</span>}
        confirmLabel="Delete file"
        onConfirm={remove}
        onCancel={cancelDelete}
      />}
      </TableCell>
    </TableRow>
  );
}
FileCard.propTypes = { foldersLoading: PropTypes.bool, foldersError: PropTypes.bool, onRetryFolders: PropTypes.func, file: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), name: PropTypes.string.isRequired, path: PropTypes.string, size: PropTypes.number, created_date: PropTypes.string, folder_id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) }).isRequired, onRename: PropTypes.func.isRequired, onDelete: PropTypes.func.isRequired, onMove: PropTypes.func, folders: PropTypes.array, compact: PropTypes.bool, selection: PropTypes.shape({ checked: PropTypes.bool, disabled: PropTypes.bool, onSelect: PropTypes.func.isRequired }) };
