import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { toast } from 'sonner';

// Shows `message` as a toast while mounted. Unmounting (or a new message) dismisses
// it; `onClose` only fires for the toast that is still current, so an older toast
// finishing its exit can't clear a newer one.
const show = { success: toast.success, error: toast.error, info: toast.info, warning: toast.warning };

export default function Alert({ message, type = 'success', onClose, autoClose = true, duration = 5000 }) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    let active = true;
    const done = () => { if (active) close.current?.(); };
    const id = (show[type] ?? toast)(message, { duration: autoClose ? duration : Infinity, onDismiss: done, onAutoClose: done });
    return () => { active = false; toast.dismiss(id); };
  }, [message, type, autoClose, duration]);
  return null;
}
Alert.propTypes = { message: PropTypes.string.isRequired, type: PropTypes.string, onClose: PropTypes.func, autoClose: PropTypes.bool, duration: PropTypes.number };
