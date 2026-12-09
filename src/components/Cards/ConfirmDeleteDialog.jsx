import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Button } from '@/components/ui/button';
import LibraryDialog from './LibraryDialog';

// Confirmation step for destructive actions (deletes, cancelling a subscription).
// `onConfirm` should reject on failure so the dialog can stay open and offer a retry
// instead of silently closing. `errorMessage` may be a function of the thrown error.
export default function ConfirmDeleteDialog({
  title, description, confirmLabel, onConfirm, onCancel,
  cancelLabel = 'Cancel', busyLabel = 'Deleting…', errorMessage = 'This couldn’t be deleted. Please try again.',
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A ref, not just `busy`, because two fast clicks can land before React re-renders
  // the disabled button, which would send a second DELETE.
  const inFlight = useRef(false);
  const confirm = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError('');
    try { await onConfirm(); }
    catch (failure) { setError((typeof errorMessage === 'function' ? errorMessage(failure) : errorMessage) || 'Something went wrong. Please try again.'); }
    finally { inFlight.current = false; setBusy(false); }
  };
  return <LibraryDialog title={title} description={description} onClose={onCancel} busy={busy}>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex justify-end gap-3">
      <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
      <Button type="button" variant="destructive-solid" disabled={busy} onClick={confirm}>{busy ? busyLabel : confirmLabel}</Button>
    </div>
  </LibraryDialog>;
}
ConfirmDeleteDialog.propTypes = { title: PropTypes.string.isRequired, description: PropTypes.node, confirmLabel: PropTypes.string.isRequired, onConfirm: PropTypes.func.isRequired, onCancel: PropTypes.func.isRequired, cancelLabel: PropTypes.string, busyLabel: PropTypes.string, errorMessage: PropTypes.oneOfType([PropTypes.string, PropTypes.func]) };
