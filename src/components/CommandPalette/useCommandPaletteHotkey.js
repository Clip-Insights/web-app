import { useEffect } from 'react';

/** Ctrl+K (⌘K on a Mac) opens or closes the palette from anywhere in the workspace. */
export default function useCommandPaletteHotkey(setOpen, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setOpen, enabled]);
}
