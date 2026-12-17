import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { ExternalLink, PanelRight } from 'lucide-react';
import CardActions from '../Cards/CardActions';
import ConfirmDeleteDialog from '../Cards/ConfirmDeleteDialog';
import FileTypeIcon from '../Cards/FileTypeIcon';
import MovePopup from '../Cards/MovePopup';
import RenamePopup from '../Cards/RenamePopup';
import { Skeleton } from '../Loading/Skeletons';
import { Button } from '@/components/ui/button';
import { fileTitle, formatBytes, formatLongDate, formatShortDate, sameId, withExtension } from '@/lib/library';
import { cn } from '@/lib/utils';

const newest = (a, b) => new Date(b.created_date) - new Date(a.created_date);
const NEXT = 4;
const NEXT_ON_PHONES = 3;
const card = 'rounded-xl bg-card ring-1 ring-foreground/10';

function FolderName({ folder }) {
  return folder
    ? <span className="inline-flex min-w-0 items-center gap-1.5"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: folder.tone }} /><span className="truncate">{folder.name}</span></span>
    : <span>Not in a folder</span>;
}
FolderName.propTypes = { folder: PropTypes.object };

/** A sheet of paper with a captured frame and a few lines of notes. Decorative. */
function Paper() {
  return (
    <div aria-hidden="true" className="lesson-backdrop relative hidden w-32 shrink-0 items-center justify-center self-stretch overflow-hidden rounded-lg sm:flex">
      <div className="relative w-[4.75rem] -rotate-3 rounded-md bg-card p-2 shadow-md ring-1 ring-foreground/5 motion-safe:transition-transform motion-safe:duration-300 group-hover/featured:rotate-0">
        <span className="block aspect-video rounded-sm bg-secondary" />
        <span className="mt-2 block h-1 w-full rounded-full bg-muted" />
        <span className="mt-1.5 block h-1 w-4/5 rounded-full bg-muted" />
        <span className="mt-1.5 block h-1 w-11/12 rounded-full bg-muted" />
        <span className="mt-1.5 block h-1 w-3/5 rounded-full bg-[var(--highlight)]" />
      </div>
    </div>
  );
}

function RecentSkeleton() {
  return (
    <div role="status" aria-label="Loading recent files" aria-busy="true">
      <div aria-hidden="true" className={cn(card, 'flex gap-5 p-4 sm:p-5')}>
        <Skeleton className="hidden h-36 w-32 shrink-0 sm:block" />
        <div className="flex min-h-36 min-w-0 flex-1 flex-col">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-3 h-5 w-3/4" />
          <Skeleton className="mt-3 h-3 w-1/2" />
          <div className="mt-auto flex gap-2 pt-4"><Skeleton className="h-11 w-28" /><Skeleton className="h-11 w-36" /></div>
        </div>
      </div>
      <div aria-hidden="true" className={cn(card, 'mt-3')}>
        {Array.from({ length: NEXT }, (_, row) => (
          <div key={row} className={cn('flex h-12 items-center gap-3 border-b px-4 last:border-0', row >= NEXT_ON_PHONES && 'max-sm:hidden')}><Skeleton className="size-8" /><Skeleton className="h-3 w-1/2" /></div>
        ))}
      </div>
    </div>
  );
}

/**
 * "Continue studying": the newest PDF as a featured card, then the next few as
 * rows. Every file keeps the same rename, move and delete as in the library.
 */
export default function RecentlySaved({ library }) {
  const [dialog, setDialog] = useState(null);
  const [moveError, setMoveError] = useState('');
  const [busy, setBusy] = useState(false);
  const [featured, ...rest] = [...library.files].sort(newest);
  const next = rest.slice(0, NEXT);
  const file = dialog && library.files.find(entry => sameId(entry.id, dialog.id));
  // Focus goes back to the "…" button of the file the dialog was about, or to
  // "See all files" once that file is gone.
  const close = () => {
    const id = dialog?.id;
    setDialog(null);
    setTimeout(() => {
      const row = [...document.querySelectorAll('[data-recent]')].find(item => item.dataset.recent === String(id));
      const button = row?.querySelector('button[aria-label^="Actions for"]');
      (button ?? document.querySelector('[data-recent-all]'))?.focus();
    }, 0);
  };
  const actions = (entry) => [
    { label: 'Rename', onClick: () => setDialog({ type: 'rename', id: entry.id }) },
    { label: 'Move to folder', onClick: () => { setMoveError(''); setDialog({ type: 'move', id: entry.id }); } },
    { label: 'Delete', destructive: true, onClick: () => setDialog({ type: 'delete', id: entry.id }) },
  ];

  return (
    <section aria-labelledby="recent-title" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="recent-title" className="text-sm font-semibold">Continue studying</h2>
        <Link to="/files" data-recent-all className="inline-flex min-h-11 items-center rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8 [@media(pointer:coarse)]:min-h-11">See all files<span aria-hidden="true">&nbsp;→</span></Link>
      </div>
      {library.status !== 'ready' || !featured ? <RecentSkeleton /> : (
        <>
          <article data-recent={featured.id} aria-labelledby="featured-title" className={cn(card, 'group/featured relative flex gap-5 p-4 sm:p-5')}>
            <Paper />
            <div className="flex min-w-0 flex-1 flex-col sm:min-h-36">
              <p className="text-xs font-medium text-muted-foreground">Last saved</p>
              <h3 id="featured-title" title={featured.name} className="mt-1 line-clamp-2 pr-10 text-lg font-semibold leading-snug tracking-tight wrap-anywhere">{fileTitle(featured.name)}</h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <FolderName folder={library.folderById(featured.folder_id)} />
                <span>Saved {formatLongDate(featured.created_date)}</span>
                <span className="tabular-nums">{formatBytes(featured.size)}</span>
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Button asChild className="[@media(pointer:coarse)]:min-h-11"><a href={featured.path} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />Open PDF<span className="sr-only"> (opens in a new tab)</span></a></Button>
                <Button asChild variant="outline" className="[@media(pointer:coarse)]:min-h-11"><Link to={`/files?file=${encodeURIComponent(featured.id)}`}><PanelRight aria-hidden="true" />Show in library</Link></Button>
              </div>
            </div>
            <CardActions name={featured.name} actions={actions(featured)} />
          </article>
          {next.length > 0 && (
            <ul aria-label="More recent files" className={cn(card, 'mt-3 overflow-hidden')}>
              {next.map((entry, index) => {
                const folder = library.folderById(entry.folder_id);
                return (
                  <li key={entry.id} data-recent={entry.id} className={cn('relative flex min-h-12 items-center gap-3 border-b py-2 pr-12 pl-4 last:border-0 hover:bg-muted/40', index >= NEXT_ON_PHONES && 'max-sm:hidden', index === NEXT_ON_PHONES - 1 && 'max-sm:border-b-0')}>
                    <FileTypeIcon name={entry.name} size="sm" />
                    <a href={entry.path} target="_blank" rel="noopener noreferrer" title={entry.name} aria-label={fileTitle(entry.name)} className="flex min-w-0 flex-1 flex-col justify-center rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 [@media(pointer:coarse)]:min-h-11">
                      <span className="truncate text-sm font-medium">{fileTitle(entry.name)}</span>
                      <span className="truncate text-xs text-muted-foreground">{folder?.name ?? 'Not in a folder'}</span>
                    </a>
                    <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{formatShortDate(entry.created_date)}</span>
                    <div className="absolute inset-y-0 right-0 w-12 [&>div]:top-1/2 [&>div]:right-1 [&>div]:-translate-y-1/2 [@media(pointer:coarse)]:[&>div]:top-1/2">
                      <CardActions name={entry.name} actions={actions(entry)} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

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

RecentlySaved.propTypes = { library: PropTypes.object.isRequired };
