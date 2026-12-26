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

const isMac = () =>
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform || navigator.platform || '');
export const searchKeys = () => (isMac() ? ['⌘', 'K'] : ['Ctrl', 'K']);
export const sidebarKeys = () => (isMac() ? ['⌘', 'B'] : ['Ctrl', 'B']);
export const ariaKeys = (keys) => keys.join('+').replace('⌘', 'Meta').replace('Ctrl', 'Control');
