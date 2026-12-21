import PropTypes from 'prop-types';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Shared modal for library actions. The parent mounts it to open it and unmounts it
// to close it; while `busy`, Escape and outside clicks are ignored so an in-flight
// request can't be abandoned halfway. Radix handles focus trapping and returns focus
// to the element that opened the dialog.
export default function LibraryDialog({ title, description, onClose, busy = false, children }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent
        aria-busy={busy}
        showCloseButton={!busy}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className="gap-5 p-6 sm:max-w-md [@media(pointer:coarse)]:[&>[data-slot=dialog-close]]:size-11"
      >
        <DialogHeader className={!busy ? "[@media(pointer:coarse)]:pr-8" : undefined}>
          <DialogTitle className="text-xl font-semibold tracking-tight">{title}</DialogTitle>
          {description && <DialogDescription className="leading-6">{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
LibraryDialog.propTypes = { title: PropTypes.string.isRequired, description: PropTypes.node, onClose: PropTypes.func.isRequired, busy: PropTypes.bool, children: PropTypes.node };
