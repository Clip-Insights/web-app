import { useState } from 'react';
import { FolderInput, Trash2, X } from 'lucide-react';
import useFileSelection from '../../hooks/useFileSelection';
import LibraryDialog from './LibraryDialog';
import MovePopup from './MovePopup';
import PropTypes from 'prop-types';
import FileCard from './FileCard';
import SelectionCheckbox from './SelectionCheckbox';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function FileList({ files, compact = false, label = 'Saved files', onBulkAction, ...actions }) {
  const { selected, select, setIds, clear } = useFileSelection(files);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const selectable = Boolean(onBulkAction);
  const run = async (action, destination) => {
    if (busy) return;
    setBusy(true); setFeedback('');
    try {
      const result = await onBulkAction(selected, action, destination);
      setIds(result.failedIds);
      setFeedback(`${result.successfulIds.length} ${action === 'delete' ? 'deleted' : 'moved'}${result.failedIds.length ? `; ${result.failedIds.length} could not be changed. They remain selected. Try again.` : '.'}`);
      setDialog(null);
    } catch { setFeedback('The operation could not finish. Please try again.'); }
    finally { setBusy(false); }
  };
  return (
    <section aria-label={label} onKeyDown={(event) => {
      // Shortcuts apply to the list itself, not to fields or to menus/dialogs rendered in portals.
      if (!selectable || busy || !event.currentTarget.contains(event.target) || event.target.closest('input, select, textarea')) return;
      if (event.key === 'Escape') clear();
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') { event.preventDefault(); setIds(files.map(file => file.id)); }
    }}>
      {selectable && selected.length > 0 && <div className="mb-3 flex min-h-11 flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="mr-2">{selected.length} selected</span>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog('move')}><FolderInput aria-hidden="true" />Move</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog('delete')} className="text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 aria-hidden="true" />Delete</Button>
        <Button type="button" variant="ghost" size="icon" disabled={busy} onClick={clear} aria-label="Clear selection"><X aria-hidden="true" /></Button>
        {busy && <span role="status">Updating files…</span>}
      </div>}
      {feedback && <p role="status" className="mb-3 text-sm text-muted-foreground">{feedback}</p>}
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <Table aria-label={label} className="table-fixed">
          <colgroup>
            {selectable && <col className="w-14" />}
            <col />
            <col className="hidden w-36 md:table-column" />
            {!compact && <col className="hidden w-24 sm:table-column" />}
            <col className="w-14" />
          </colgroup>
          <TableHeader className="text-xs text-muted-foreground">
            <TableRow className="hover:bg-transparent">
              {selectable && <TableHead scope="col" className="h-11 p-0 pl-1.5"><SelectionCheckbox label="Select all visible files" checked={files.length > 0 && selected.length === files.length} mixed={selected.length > 0 && selected.length < files.length} disabled={busy} onChange={() => selected.length === files.length ? clear() : setIds(files.map(file => file.id))} /></TableHead>}
              <TableHead scope="col" className="h-11 px-4 text-muted-foreground sm:px-5">Name</TableHead>
              <TableHead scope="col" className="hidden h-11 w-36 px-3 text-muted-foreground md:table-cell">Date saved</TableHead>
              {!compact && <TableHead scope="col" className="hidden h-11 w-24 px-3 text-right text-muted-foreground sm:table-cell">Size</TableHead>}
              <TableHead scope="col" className="h-11 w-14"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {files.map(file => <FileCard key={file.id} file={file} compact={compact} selection={selectable ? { checked: selected.includes(file.id), onSelect: select, disabled: busy } : undefined} {...actions} />)}
          </TableBody>
        </Table>
      </div>
      {dialog === 'move' && <MovePopup foldersLoading={actions.foldersLoading} foldersError={actions.foldersError} onRetryFolders={actions.onRetryFolders} folders={actions.folders || []} onSelect={(id) => run('move', id)} onCancel={() => setDialog(null)} isLoading={busy} />}
      {dialog === 'delete' && <LibraryDialog title={`Delete ${selected.length} ${selected.length === 1 ? 'file' : 'files'}?`} description="This permanently deletes the selected files from your account." onClose={() => setDialog(null)} busy={busy}>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
          <Button type="button" variant="destructive-solid" disabled={busy} onClick={() => run('delete')}>{busy ? 'Deleting…' : 'Delete files'}</Button>
        </div>
      </LibraryDialog>}
    </section>
  );
}

FileList.propTypes = {
  files: PropTypes.array.isRequired,
  compact: PropTypes.bool,
  label: PropTypes.string,
  onBulkAction: PropTypes.func,
  folders: PropTypes.array,
  foldersLoading: PropTypes.bool, foldersError: PropTypes.bool, onRetryFolders: PropTypes.func,
};
