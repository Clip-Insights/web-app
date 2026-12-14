import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router';
import CardActions from '../Cards/CardActions';
import ConfirmDeleteDialog from '../Cards/ConfirmDeleteDialog';
import FileTypeIcon from '../Cards/FileTypeIcon';
import MovePopup from '../Cards/MovePopup';
import RenamePopup from '../Cards/RenamePopup';
import { Skeleton } from '../Loading/Skeletons';
import { fileTitle, formatShortDate, sameId, withExtension } from '@/lib/library';

const newest = (a, b) => new Date(b.created_date) - new Date(a.created_date);

/** The newest PDFs, with the same rename, move and delete as the library. */
export default function RecentlySaved({ library, rows = 7 }) {
  const [dialog, setDialog] = useState(null);
  const [moveError, setMoveError] = useState('');
  const [busy, setBusy] = useState(false);
  const recent = [...library.files].sort(newest).slice(0, rows);
  const file = dialog && library.files.find(entry => sameId(entry.id, dialog.id));
  // Focus goes back to the "…" button of the file the dialog was about, or to
  // "View all files" once that file is gone.
  const close = () => {
    const id = dialog?.id;
    setDialog(null);
    setTimeout(() => {
      const row = [...document.querySelectorAll('[data-recent]')].find(item => item.dataset.recent === String(id));
      const button = row?.querySelector('button[aria-label^="Actions for"]');
      (button ?? document.querySelector('[data-recent-all]'))?.focus();
    }, 0);
  };

  return (
    <section aria-labelledby="recent-title" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="recent-title" className="text-sm font-semibold">Recently saved</h2>
        <Link to="/files" data-recent-all className="rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">View all files<span aria-hidden="true"> →</span></Link>
      </div>
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        {library.status === 'loading' ? (
          <div role="status" aria-label="Loading recent files">
            {Array.from({ length: 4 }, (_, row) => <div key={row} className="flex h-12 items-center gap-3 border-b px-4 last:border-0"><Skeleton className="size-6" /><Skeleton className="h-3 w-1/2" /></div>)}
          </div>
        ) : (
          <ul>
            {recent.map(entry => {
              const folder = library.folderById(entry.folder_id);
              return (
                <li key={entry.id} data-recent={entry.id} className="relative flex min-h-12 items-center gap-3 border-b py-2 pr-12 pl-4 last:border-0 hover:bg-muted/40">
                  <FileTypeIcon name={entry.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <a href={entry.path} target="_blank" rel="noopener noreferrer" title={entry.name} className="block truncate rounded-sm text-sm font-medium outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">{fileTitle(entry.name)}</a>
                    <span className="block truncate text-xs text-muted-foreground md:hidden">{folder?.name ?? 'Not in a folder'} · {formatShortDate(entry.created_date)}</span>
                  </div>
                  <span className="hidden w-44 min-w-0 items-center gap-1.5 text-xs text-muted-foreground md:flex">
                    {folder ? <><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: folder.tone }} /><span className="truncate">{folder.name}</span></> : 'Not in a folder'}
                  </span>
                  <span className="hidden w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground md:block">{formatShortDate(entry.created_date)}</span>
                  <div className="absolute inset-y-0 right-0 w-12 [&>div]:top-1/2 [&>div]:right-1 [&>div]:-translate-y-1/2">
                    <CardActions name={entry.name} actions={[
                      { label: 'Rename', onClick: () => setDialog({ type: 'rename', id: entry.id }) },
                      { label: 'Move to folder', onClick: () => { setMoveError(''); setDialog({ type: 'move', id: entry.id }); } },
                      { label: 'Delete', destructive: true, onClick: () => setDialog({ type: 'delete', id: entry.id }) },
                    ]} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {file && dialog.type === 'rename' && (
        <RenamePopup fileName={fileTitle(file.name)} onCancel={close} onRename={async (name) => { await library.rename(file.id, withExtension(name, file.name)); close(); }} />
      )}
      {file && dialog.type === 'move' && (
        <MovePopup
          folders={library.folders.filter(folder => !sameId(folder.id, file.folder_id))}
          foldersError={library.foldersError} onRetryFolders={library.retry} onCreateFolder={library.createFolder} error={moveError} isLoading={busy}
          onCancel={close}
          onSelect={async (folderId) => {
            setBusy(true); setMoveError('');
            try { await library.move([file.id], folderId); close(); }
            catch { setMoveError('The file couldn’t be moved. Please try again.'); }
            finally { setBusy(false); }
          }}
        />
      )}
      {file && dialog.type === 'delete' && (
        <ConfirmDeleteDialog
          title="Delete file?"
          description={<span className="wrap-break-word">This permanently deletes “{fileTitle(file.name)}” from your account.</span>}
          confirmLabel="Delete file"
          onConfirm={async () => { await library.remove([file.id]); close(); }}
          onCancel={close}
        />
      )}
    </section>
  );
}

RecentlySaved.propTypes = { library: PropTypes.object.isRequired, rows: PropTypes.number };
