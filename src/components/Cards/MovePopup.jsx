import { useState } from 'react';
import PropTypes from 'prop-types';
import { Folder, ArrowRight, FolderPlus } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FolderOptionsSkeleton } from '../Loading/Skeletons';
import { FolderNameTakenError } from '@/lib/library';
import LibraryDialog from './LibraryDialog';

function NewFolderForm({ onCreate, onSelect, disabled, startOpen }) {
  const [open, setOpen] = useState(startOpen);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="h-11 w-full justify-start gap-3 px-3 font-normal text-primary"
      >
        <FolderPlus className="size-5" aria-hidden="true" />
        New folder
      </Button>
    );

  const submit = async (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a folder name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const folder = await onCreate(trimmed);
      await onSelect(folder.id);
    } catch (error) {
      setError(error instanceof FolderNameTakenError ? error.message : 'The folder couldn’t be created. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-2" noValidate>
      <div className="flex gap-2">
        <Input
          aria-label="New folder name"
          placeholder="New folder name"
          value={name}
          maxLength={200}
          autoFocus
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'new-folder-error' : undefined}
          onChange={(event) => {
            setName(event.target.value);
            setError('');
          }}
          disabled={busy || disabled}
        />
        <Button type="submit" disabled={busy || disabled} aria-busy={busy} className="shrink-0">
          {busy ? 'Creating…' : 'Create and move'}
        </Button>
      </div>
      {error && (
        <p id="new-folder-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
NewFolderForm.propTypes = {
  onCreate: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  startOpen: PropTypes.bool,
};

export default function MovePopup({
  folders,
  onSelect,
  onCancel,
  onCreateFolder,
  isLoading = false,
  foldersLoading = false,
  foldersError = false,
  onRetryFolders,
  error,
  description = 'Choose a home for this file.',
}) {
  let body;
  if (isLoading)
    body = (
      <p role="status" className="py-6 text-center text-sm text-muted-foreground">
        Moving your file…
      </p>
    );
  else if (foldersLoading) body = <FolderOptionsSkeleton />;
  else if (foldersError)
    body = (
      <div role="alert" className="grid justify-items-start gap-3 py-2 text-sm text-muted-foreground">
        <p>Folder destinations couldn’t be loaded.</p>
        {onRetryFolders && (
          <Button type="button" variant="outline" onClick={onRetryFolders}>
            Retry folders
          </Button>
        )}
      </div>
    );
  else if (!folders.length)
    body = (
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">
          {onCreateFolder
            ? 'No other folders yet. Name one and the move finishes there.'
            : 'No other folders yet. Create one in Folders, then move your file here.'}
        </p>
        {onCreateFolder && <NewFolderForm onCreate={onCreateFolder} onSelect={onSelect} startOpen />}
      </div>
    );
  else
    body = (
      <div className="grid gap-1">
        <div className="-mx-2 max-h-64 space-y-1 overflow-y-auto">
          {folders.map((folder) => (
            <Button
              key={folder.id}
              type="button"
              variant="ghost"
              onClick={() => onSelect(folder.id)}
              className="h-12 w-full justify-start gap-3 px-3 font-normal"
            >
              <Folder className="size-5 text-primary" aria-hidden="true" />
              <span className="truncate">{folder.name}</span>
              <ArrowRight className="ml-auto text-muted-foreground" aria-hidden="true" />
            </Button>
          ))}
        </div>
        {onCreateFolder && (
          <div className="-mx-2">
            <NewFolderForm onCreate={onCreateFolder} onSelect={onSelect} />
          </div>
        )}
      </div>
    );
  return (
    <LibraryDialog title="Move to folder" description={description} onClose={onCancel} busy={isLoading}>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {body}
      <Button type="button" variant="outline" disabled={isLoading} onClick={onCancel} className="w-full">
        Cancel
      </Button>
    </LibraryDialog>
  );
}
MovePopup.propTypes = {
  foldersLoading: PropTypes.bool,
  foldersError: PropTypes.bool,
  onRetryFolders: PropTypes.func,
  onCreateFolder: PropTypes.func,
  folders: PropTypes.arrayOf(
    PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), name: PropTypes.string })
  ).isRequired,
  onSelect: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  error: PropTypes.string,
  description: PropTypes.string,
};
