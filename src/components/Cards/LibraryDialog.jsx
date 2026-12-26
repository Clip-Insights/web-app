import { useState } from 'react';
import PropTypes from 'prop-types';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

function resolveOpener() {
  if (typeof document === 'undefined') return null;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return null;
  const menu = active.closest('[role="menu"]');
  const triggerId = menu?.getAttribute('aria-labelledby');
  const trigger = triggerId ? document.getElementById(triggerId) : null;
  if (trigger instanceof HTMLElement) return trigger;
  return active;
}

export default function LibraryDialog({ title, description, onClose, busy = false, children }) {
  const [opener] = useState(resolveOpener);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        aria-busy={busy}
        showCloseButton={!busy}
        onCloseAutoFocus={(event) => {
          if (document.activeElement && document.activeElement !== document.body) {
            event.preventDefault();
            return;
          }
          if (opener instanceof HTMLElement && opener.isConnected && opener !== document.body) {
            event.preventDefault();
            opener.focus();
          }
        }}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className="gap-5 p-6 sm:max-w-md [@media(pointer:coarse)]:[&>[data-slot=dialog-close]]:size-11"
      >
        <DialogHeader className={!busy ? '[@media(pointer:coarse)]:pr-8' : undefined}>
          <DialogTitle className="text-xl font-semibold tracking-tight">{title}</DialogTitle>
          {description && <DialogDescription className="leading-6">{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
LibraryDialog.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.node,
  onClose: PropTypes.func.isRequired,
  busy: PropTypes.bool,
  children: PropTypes.node,
};
