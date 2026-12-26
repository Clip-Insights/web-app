import { useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { FolderPlus } from 'lucide-react';
import { Bulb } from '../../components/Brand/Sketches';
import useLibrary from '../../hooks/useLibrary';
import CardActions from '../../components/Cards/CardActions';
import ConfirmDeleteDialog from '../../components/Cards/ConfirmDeleteDialog';
import RenamePopup from '../../components/Cards/RenamePopup';
import LibraryLoadError from '../../components/Cards/LibraryLoadError';
import { FileListSkeleton } from '../../components/Loading/Skeletons';
import { Button } from '@/components/ui/button';
import { UNFILED, formatBytes, sharePercent, storageBreakdown } from '@/lib/library';

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

function Share({ size, total, tone }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className="block h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className="measure block h-full rounded-full bg-primary/70"
          style={{ width: `${total > 0 ? (size / total) * 100 : 0}%`, backgroundColor: tone }}
        />
      </span>
      <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{sharePercent(size, total)}%</span>
    </span>
  );
}
Share.propTypes = { size: PropTypes.number.isRequired, total: PropTypes.number.isRequired, tone: PropTypes.string };

export default function Folders() {
  const library = useLibrary();
  const [dialog, setDialog] = useState(null);
  const table = useRef(null);
  const folders = useMemo(
    () => [...library.folders].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)),
    [library.folders]
  );
  const { unfiled, total } = storageBreakdown(folders, library.files);

  const close = () => {
    const id = dialog?.folder.id;
    setDialog(null);
    requestAnimationFrame(() => table.current?.querySelector(`[data-folder="${id}"] [aria-haspopup="menu"]`)?.focus());
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Folders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {library.status === 'ready'
              ? `${plural(folders.length, 'folder')} · Open one to see its files.`
              : 'Group your PDFs by course or topic.'}
          </p>
        </div>
        <Button className="[@media(pointer:coarse)]:min-h-11" onClick={() => setDialog({ type: 'new' })}>
          <FolderPlus aria-hidden="true" />
          New folder
        </Button>
      </div>

      {library.status === 'loading' ? (
        <FileListSkeleton />
      ) : library.status === 'error' || library.foldersError ? (
        <LibraryLoadError onRetry={library.retry} />
      ) : folders.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-14 text-center">
          <Bulb className="idea mb-4 w-16" />
          <h2 className="text-base font-semibold">No folders yet</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Make one for each course or topic, then move PDFs into it from your library.
          </p>
          <Button
            variant="outline"
            className="mt-4 [@media(pointer:coarse)]:min-h-11"
            onClick={() => setDialog({ type: 'new' })}
          >
            Create a folder
          </Button>
        </div>
      ) : (
        <div ref={table} className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <table className="w-full table-fixed text-sm">
            <caption className="sr-only">Your folders</caption>
            <thead className="border-b text-xs text-muted-foreground">
              <tr className="h-10 text-left">
                <th scope="col" className="pl-4 font-medium sm:pl-5">
                  Folder
                </th>
                <th scope="col" className="hidden w-20 px-2 text-right font-medium sm:table-cell">
                  Files
                </th>
                <th scope="col" className="hidden w-48 px-3 font-medium sm:table-cell">
                  Share of space
                </th>
                <th scope="col" className="hidden w-24 px-2 text-right font-medium sm:table-cell">
                  Size
                </th>
                <th scope="col" className="w-14">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {folders.map((folder) => {
                return (
                  <tr
                    key={folder.id}
                    data-folder={folder.id}
                    className="h-14 border-b last:border-b-0 hover:bg-muted/40"
                  >
                    <td className="pl-4 sm:pl-5">
                      <Link
                        to={`/files/${folder.id}`}
                        aria-label={folder.name}
                        className="flex min-w-0 flex-col justify-center [@media(pointer:coarse)]:min-h-11 rounded-sm font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ background: folder.tone }}
                          />
                          <span className="truncate" title={folder.name}>
                            {folder.name}
                          </span>
                        </span>
                        <span className="pl-5 text-xs font-normal tabular-nums text-muted-foreground sm:hidden">
                          {plural(folder.items, 'file')} · {formatBytes(folder.size)}
                        </span>
                      </Link>
                    </td>
                    <td className="hidden px-2 text-right tabular-nums sm:table-cell">{folder.items}</td>
                    <td className="hidden px-3 sm:table-cell">
                      <Share size={folder.size} total={total} tone={folder.tone} />
                    </td>
                    <td className="hidden px-2 text-right tabular-nums text-muted-foreground sm:table-cell">
                      {formatBytes(folder.size)}
                    </td>
                    <td className="relative h-14 p-0 [&>div]:top-1/2 [&>div]:-translate-y-1/2">
                      <CardActions
                        name={folder.name}
                        actions={[
                          { label: 'Rename', onClick: () => setDialog({ type: 'rename', folder }) },
                          { label: 'Delete', destructive: true, onClick: () => setDialog({ type: 'delete', folder }) },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })}
              {unfiled.items > 0 && (
                <tr className="h-14 border-t hover:bg-muted/40">
                  <td className="pl-4 sm:pl-5">
                    <Link
                      to={`/files/${UNFILED}`}
                      aria-label="Not in a folder"
                      className="flex min-w-0 flex-col justify-center [@media(pointer:coarse)]:min-h-11 rounded-sm font-medium outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-muted-foreground" />
                        <span className="truncate">Not in a folder</span>
                      </span>
                      <span className="pl-5 text-xs font-normal tabular-nums text-muted-foreground sm:hidden">
                        {plural(unfiled.items, 'file')} · {formatBytes(unfiled.size)}
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-2 text-right tabular-nums sm:table-cell">{unfiled.items}</td>
                  <td className="hidden px-3 sm:table-cell">
                    <Share size={unfiled.size} total={total} tone="var(--muted-foreground)" />
                  </td>
                  <td className="hidden px-2 text-right tabular-nums text-muted-foreground sm:table-cell">
                    {formatBytes(unfiled.size)}
                  </td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.type === 'new' && (
        <RenamePopup
          fileName=""
          title="New folder"
          label="Folder name"
          submitLabel="Create folder"
          busyLabel="Creating…"
          onCancel={() => setDialog(null)}
          onRename={async (name) => {
            await library.createFolder(name);
            setDialog(null);
          }}
        />
      )}
      {dialog?.type === 'rename' && (
        <RenamePopup
          fileName={dialog.folder.name}
          title="Rename folder"
          label="Folder name"
          onCancel={close}
          onRename={async (name) => {
            await library.renameFolder(dialog.folder.id, name);
            setDialog(null);
          }}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDeleteDialog
          title="Delete folder?"
          description={
            <span className="wrap-break-word">
              {dialog.folder.items > 0 ? (
                <>
                  This permanently deletes “{dialog.folder.name}” and the {plural(dialog.folder.items, 'file')} in it
                  from your account.
                </>
              ) : (
                <>This permanently deletes “{dialog.folder.name}” from your account.</>
              )}
            </span>
          }
          confirmLabel="Delete folder"
          onConfirm={async () => {
            await library.deleteFolder(dialog.folder.id);
            setDialog(null);
          }}
          onCancel={close}
        />
      )}
    </div>
  );
}
