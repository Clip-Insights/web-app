import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useNavigate } from 'react-router';
import { ExternalLink, PanelRight, Pin } from 'lucide-react';
import CardActions from '../Cards/CardActions';
import ConfirmDeleteDialog from '../Cards/ConfirmDeleteDialog';
import PdfCover from './PdfCover';
import useFilePins from '@/hooks/useFilePins';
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
  return folder ? (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: folder.tone }} />
      <span className="truncate">{folder.name}</span>
    </span>
  ) : (
    <span>Not in a folder</span>
  );
}
FolderName.propTypes = { folder: PropTypes.object };

function FileTitleLink({ file, className, children }) {
  const navigate = useNavigate();
  const openHere = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(`/files?file=${encodeURIComponent(file.id)}`);
  };
  return (
    <a
      href={file.path}
      target="_blank"
      rel="noopener noreferrer"
      title={file.name}
      aria-label={fileTitle(file.name)}
      onClick={openHere}
      className={className}
    >
      {children}
    </a>
  );
}
FileTitleLink.propTypes = { file: PropTypes.object.isRequired, className: PropTypes.string, children: PropTypes.node };

function Paper() {
  return (
    <span className="flex size-full items-center justify-center">
      <span
        data-slot="pdf-cover-illustration"
        className="relative w-3/5 -rotate-3 rounded-md bg-card p-1.5 sm:p-2 shadow-md ring-1 ring-foreground/5 motion-safe:transition-transform motion-safe:duration-300 group-hover/featured:rotate-0"
      >
        <span className="block aspect-video rounded-sm bg-secondary" />
        <span className="mt-2 block h-1 w-full rounded-full bg-muted" />
        <span className="mt-1.5 block h-1 w-4/5 rounded-full bg-muted" />
        <span className="mt-1.5 block h-1 w-11/12 rounded-full bg-muted" />
        <span className="mt-1.5 block h-1 w-3/5 rounded-full bg-[var(--highlight)]" />
      </span>
    </span>
  );
}

function RecentSkeleton() {
  return (
    <div role="status" aria-label="Loading recent files" aria-busy="true">
      <div aria-hidden="true" className={cn(card, 'flex gap-3 p-4 sm:gap-5 sm:p-5')}>
        <Skeleton className="aspect-[3/4] w-16 shrink-0 sm:w-28" />
        <div className="flex min-h-36 min-w-0 flex-1 flex-col">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-3 h-5 w-3/4" />
          <Skeleton className="mt-3 h-3 w-1/2" />
          <div className="mt-auto flex gap-2 pt-4">
            <Skeleton className="h-11 w-28" />
            <Skeleton className="h-11 w-36" />
          </div>
        </div>
      </div>
      <div aria-hidden="true" className={cn(card, 'mt-3')}>
        {Array.from({ length: NEXT }, (_, row) => (
          <div
            key={row}
            className={cn(
              'flex h-12 items-center gap-3 border-b px-4 last:border-0',
              row >= NEXT_ON_PHONES && 'max-sm:hidden'
            )}
          >
            <Skeleton className="size-8" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

function SavedRows({ entries, library, accountId, actions, pinned = false }) {
  return (
    <ul aria-label={pinned ? 'More pinned files' : 'More recent files'} className={cn(card, 'overflow-hidden')}>
      {entries.map((entry, index) => {
        const folder = library.folderById(entry.folder_id);
        return (
          <li
            key={entry.id}
            data-recent={entry.id}
            className={cn(
              'relative flex min-h-12 items-center gap-3 border-b py-2 pr-12 pl-4 last:border-0 hover:bg-muted/40',
              !pinned && index >= NEXT_ON_PHONES && 'max-sm:hidden',
              !pinned && index === NEXT_ON_PHONES - 1 && 'max-sm:border-b-0'
            )}
          >
            <PdfCover accountId={accountId} file={entry} className="aspect-[3/4] w-8 bg-muted">
              <FileTypeIcon name={entry.name} size="sm" />
            </PdfCover>
            <FileTitleLink
              file={entry}
              className="flex min-w-0 flex-1 flex-col justify-center rounded-sm outline-none after:absolute after:inset-0 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 [@media(pointer:coarse)]:min-h-11"
            >
              <span className="truncate text-sm font-medium">{fileTitle(entry.name)}</span>
              <span className="truncate text-xs text-muted-foreground">{folder?.name ?? 'Not in a folder'}</span>
            </FileTitleLink>
            {pinned && (
              <span className="text-primary" title="Pinned">
                <Pin aria-hidden="true" className="size-3.5 fill-current" />
                <span className="sr-only">Pinned</span>
              </span>
            )}
            <span className="w-14 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              {formatShortDate(entry.created_date)}
            </span>
            <div className="absolute inset-y-0 right-0 z-10 w-12 [&>div]:top-1/2 [&>div]:right-1 [&>div]:-translate-y-1/2 [@media(pointer:coarse)]:[&>div]:top-1/2">
              <CardActions name={entry.name} actions={actions(entry)} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
SavedRows.propTypes = {
  entries: PropTypes.array.isRequired,
  library: PropTypes.object.isRequired,
  actions: PropTypes.func.isRequired,
  accountId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  pinned: PropTypes.bool,
};

export default function RecentlySaved({ library }) {
  const [dialog, setDialog] = useState(null);
  const [moveError, setMoveError] = useState('');
  const [busy, setBusy] = useState(false);
  const pins = useFilePins(library.files);
  const pinned = pins.ids.map((id) => library.files.find((entry) => sameId(entry.id, id)));
  const recent = library.files.filter((entry) => !pins.isPinned(entry.id)).sort(newest);
  const featured = pinned[0] ?? recent[0];
  const next = (pinned.length ? recent : recent.slice(1)).slice(0, NEXT);
  const file = dialog && library.files.find((entry) => sameId(entry.id, dialog.id));
  const focusAction = (id) => {
    setTimeout(() => {
      const row = [...document.querySelectorAll('[data-recent]')].find((item) => item.dataset.recent === String(id));
      const button = row?.querySelector('button[aria-label^="Actions for"]');
      button?.focus();
      if (document.activeElement !== button) document.querySelector('[data-recent-all]')?.focus();
    }, 0);
  };
  const close = () => {
    setDialog(null);
    focusAction(dialog?.id);
  };
  const togglePin = (id) => {
    pins.toggle(id);
    focusAction(id);
  };
  const actions = (entry) => [
    { label: 'Rename', onClick: () => setDialog({ type: 'rename', id: entry.id }) },
    {
      label: 'Move to folder',
      onClick: () => {
        setMoveError('');
        setDialog({ type: 'move', id: entry.id });
      },
    },
    ...(pins.canPin ? [{ label: pins.isPinned(entry.id) ? 'Unpin' : 'Pin', onClick: () => togglePin(entry.id) }] : []),
    { label: 'Delete', destructive: true, onClick: () => setDialog({ type: 'delete', id: entry.id }) },
  ];

  return (
    <section aria-labelledby="recent-title" className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="recent-title" className="text-sm font-semibold">
          Continue studying
        </h2>
        <Link
          to="/files"
          data-recent-all
          className="inline-flex min-h-11 items-center rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8 [@media(pointer:coarse)]:min-h-11"
        >
          See all files<span aria-hidden="true">&nbsp;→</span>
        </Link>
      </div>
      {library.status !== 'ready' || !featured ? (
        <RecentSkeleton />
      ) : (
        <>
          <article
            data-recent={featured.id}
            aria-labelledby="featured-title"
            className={cn(card, 'group/featured relative flex items-start gap-3 p-4 sm:gap-5 sm:p-5')}
          >
            <PdfCover
              accountId={pins.accountId}
              file={featured}
              className="lesson-backdrop aspect-[3/4] w-16 rounded-lg sm:w-28"
            >
              <Paper />
            </PdfCover>
            <div className="flex min-w-0 flex-1 flex-col sm:min-h-36">
              {pins.isPinned(featured.id) ? (
                <p className="flex items-center gap-1 text-xs font-medium text-primary">
                  <Pin aria-hidden="true" className="size-3 fill-current" />
                  Pinned
                </p>
              ) : (
                <p className="text-xs font-medium text-muted-foreground">Last saved</p>
              )}
              <h3
                id="featured-title"
                title={featured.name}
                className="mt-1 line-clamp-2 pr-10 text-lg font-semibold leading-snug tracking-tight wrap-anywhere"
              >
                <FileTitleLink
                  file={featured}
                  className="rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {fileTitle(featured.name)}
                </FileTitleLink>
              </h3>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <FolderName folder={library.folderById(featured.folder_id)} />
                <span>Saved {formatLongDate(featured.created_date)}</span>
                <span className="tabular-nums">{formatBytes(featured.size)}</span>
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <Button asChild className="[@media(pointer:coarse)]:min-h-11">
                  <Link to={`/files?file=${encodeURIComponent(featured.id)}`}>
                    <PanelRight aria-hidden="true" />
                    Open
                  </Link>
                </Button>
                <Button asChild variant="outline" size="icon" className="[@media(pointer:coarse)]:size-11">
                  <a
                    href={featured.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in new tab"
                    aria-label="Open in new tab"
                  >
                    <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              </div>
            </div>
            <CardActions name={featured.name} actions={actions(featured)} />
          </article>
          {pinned.length > 1 && (
            <div className="mt-3">
              <SavedRows
                entries={pinned.slice(1)}
                library={library}
                accountId={pins.accountId}
                actions={actions}
                pinned
              />
            </div>
          )}
          {next.length > 0 && (
            <div className="mt-5">
              <h3 className="mb-2 text-sm font-semibold">Recently saved</h3>
              <SavedRows entries={next} library={library} accountId={pins.accountId} actions={actions} />
            </div>
          )}
        </>
      )}

      {file && dialog.type === 'rename' && (
        <RenamePopup
          fileName={fileTitle(file.name)}
          onCancel={close}
          onRename={async (name) => {
            await library.rename(file.id, withExtension(name, file.name));
            close();
          }}
        />
      )}
      {file && dialog.type === 'move' && (
        <MovePopup
          folders={library.folders.filter((folder) => !sameId(folder.id, file.folder_id))}
          foldersLoading={library.status === 'loading'}
          foldersError={library.foldersError}
          onRetryFolders={library.retry}
          onCreateFolder={library.createFolder}
          error={moveError}
          isLoading={busy}
          onCancel={close}
          onSelect={async (folderId) => {
            setBusy(true);
            setMoveError('');
            try {
              await library.move([file.id], folderId);
              close();
            } catch {
              setMoveError('The file couldn’t be moved. Please try again.');
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
      {file && dialog.type === 'delete' && (
        <ConfirmDeleteDialog
          title="Delete file?"
          description={
            <span className="wrap-break-word">
              This permanently deletes “{fileTitle(file.name)}” from your account.
            </span>
          }
          confirmLabel="Delete file"
          onConfirm={async () => {
            await library.remove([file.id]);
            close();
          }}
          onCancel={close}
        />
      )}
    </section>
  );
}

RecentlySaved.propTypes = { library: PropTypes.object.isRequired };
