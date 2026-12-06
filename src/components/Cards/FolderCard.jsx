import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Folder } from 'lucide-react';
import RenamePopup from './RenamePopup';
import CardActions from './CardActions';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';

// Callbacks receive the folder id, not its name: folder names aren't unique, so a
// name lookup can rename or delete a different folder.
export default function FolderCard({ folderId, folderName, itemCount = 0, size = 0, onRename, onDelete, onClick }) {
  const [deleting, setDeleting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const cardRef = useRef(null);
  // The dialog is opened from a menu item that is gone by the time it closes, so Radix
  // has nothing to return focus to; send keyboard users back to this card's "…" button.
  const cancelDelete = () => {
    setConfirmingDelete(false);
    requestAnimationFrame(() => cardRef.current?.querySelector('[aria-haspopup="menu"]')?.focus());
  };
  const deleteFolder = async () => {
    setDeleting(true);
    try { await onDelete(folderId); setConfirmingDelete(false); }
    finally { setDeleting(false); }
  };
  return (
    <article ref={cardRef} data-slot="card" className="group relative min-w-0 rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 transition-shadow hover:ring-foreground/20">
      <CardActions disabled={deleting} name={folderName} actions={[
        { label: 'Rename', onClick: () => setRenaming(true) },
        { label: 'Delete', destructive: true, onClick: () => setConfirmingDelete(true) },
      ]} />
      <button type="button" disabled={deleting} aria-busy={deleting} onClick={onClick} className="flex min-h-20 w-full items-center gap-3 rounded-xl py-4 pl-4 pr-14 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><Folder className="size-5" strokeWidth={1.75} aria-hidden="true" /></span>
        <span className="min-w-0">
          <h2 className="line-clamp-2 wrap-break-word text-sm font-medium leading-5" title={folderName}>{folderName}</h2>
          <span className="mt-1 block text-xs tabular-nums text-muted-foreground">{deleting ? <span role="status">Deleting…</span> : <>{itemCount} {itemCount === 1 ? 'file' : 'files'}<span className="mx-2">·</span>{(size / 1024 / 1024).toFixed(1)} MB</>}</span>
        </span>
      </button>
      {renaming && <RenamePopup fileName={folderName} title="Rename folder" label="Folder name" onCancel={() => setRenaming(false)} onRename={async (name) => { if (name && name !== folderName) await onRename(folderId, name); setRenaming(false); }} />}
      {confirmingDelete && <ConfirmDeleteDialog
        title="Delete folder?"
        description={<span className="wrap-break-word">{itemCount > 0
          ? <>This permanently deletes “{folderName}” and the {itemCount} {itemCount === 1 ? 'file' : 'files'} in it from your account.</>
          : <>This permanently deletes “{folderName}” and any files in it from your account.</>}</span>}
        confirmLabel="Delete folder"
        onConfirm={deleteFolder}
        onCancel={cancelDelete}
      />}
    </article>
  );
}
FolderCard.propTypes = { folderId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired, folderName: PropTypes.string.isRequired, itemCount: PropTypes.number, size: PropTypes.number, onRename: PropTypes.func.isRequired, onDelete: PropTypes.func.isRequired, onClick: PropTypes.func.isRequired };
