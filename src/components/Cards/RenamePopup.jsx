import { useState } from 'react';
import PropTypes from 'prop-types';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { FolderNameTakenError } from '@/lib/library';
import LibraryDialog from './LibraryDialog';

export default function RenamePopup({
  fileName,
  onRename,
  onCancel,
  title = 'Rename file',
  label = 'File name',
  submitLabel = 'Save name',
  busyLabel = 'Saving…',
}) {
  const [name, setName] = useState(fileName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const unchanged = !name.trim() || name.trim() === fileName;
  const submit = async (event) => {
    event.preventDefault();
    if (busy || unchanged) return;
    setBusy(true);
    setError('');
    try {
      await onRename(name.trim());
    } catch (error) {
      setError(error instanceof FolderNameTakenError ? error.message : 'The name couldn’t be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <LibraryDialog title={title} onClose={onCancel} busy={busy}>
      <form onSubmit={submit} className="grid gap-6">
        <Field data-invalid={Boolean(error) || undefined}>
          <FieldLabel htmlFor="itemName">{label}</FieldLabel>
          <Input
            disabled={busy}
            id="itemName"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            autoFocus
            aria-invalid={Boolean(error) || undefined}
          />
          <FieldError>{error}</FieldError>
        </Field>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || unchanged}>
            {busy ? busyLabel : submitLabel}
          </Button>
        </div>
      </form>
    </LibraryDialog>
  );
}
RenamePopup.propTypes = {
  fileName: PropTypes.string.isRequired,
  onRename: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  title: PropTypes.string,
  label: PropTypes.string,
  submitLabel: PropTypes.string,
  busyLabel: PropTypes.string,
};
