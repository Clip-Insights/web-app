/**
 * The file list's keyboard shortcuts: keys, then what they do. The shortcuts
 * dialog and the settings page both list them from here.
 */
export const LIBRARY_SHORTCUTS = [
  [['J', '↓'], 'Next file'],
  [['K', '↑'], 'Previous file'],
  [['X'], 'Select or unselect the file'],
  [['Enter'], 'Show details'],
  [['E'], 'Rename'],
  [['M'], 'Move to a folder'],
  [['Delete'], 'Delete'],
  [['/'], 'Filter by name'],
  [['U'], 'Upload a PDF'],
  [['N'], 'New folder'],
  [['Esc'], 'Clear the selection'],
  [['?'], 'Show these shortcuts'],
];

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform || navigator.platform || '');
/** The keys that open search from anywhere in the workspace: ⌘K on a Mac, Ctrl K elsewhere. */
export const searchKeys = () => (isMac() ? ['⌘', 'K'] : ['Ctrl', 'K']);
