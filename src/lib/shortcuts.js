/**
 * The file list's keyboard shortcuts: keys, then what they do. The shortcuts
 * dialog and the settings page both list them from here.
 */
export const LIBRARY_SHORTCUTS = [
  [['J', '↓'], 'Next file'],
  [['K', '↑'], 'Previous file'],
  [['X'], 'Select or unselect the file'],
  [['Enter', 'Space'], 'Open the file here'],
  [['O'], 'Open the file in a new tab'],
  [['E'], 'Rename'],
  [['M'], 'Move to a folder'],
  [['Delete'], 'Delete'],
  [['/'], 'Filter by name'],
  [['U'], 'Upload a PDF'],
  [['N'], 'New folder'],
  [['Esc'], 'Close the preview or clear the selection'],
  [['?'], 'Show these shortcuts'],
];

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform || navigator.platform || '');
/** The keys that open search from anywhere in the workspace: ⌘K on a Mac, Ctrl K elsewhere. */
export const searchKeys = () => (isMac() ? ['⌘', 'K'] : ['Ctrl', 'K']);
/** The keys that show or hide the desktop sidebar (shadcn's built-in shortcut). */
export const sidebarKeys = () => (isMac() ? ['⌘', 'B'] : ['Ctrl', 'B']);
/** Key labels in the form `aria-keyshortcuts` expects. */
export const ariaKeys = (keys) => keys.join('+').replace('⌘', 'Meta').replace('Ctrl', 'Control');
