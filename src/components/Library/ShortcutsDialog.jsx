import PropTypes from 'prop-types';
import LibraryDialog from '../Cards/LibraryDialog';
import { Kbd } from '@/components/ui/kbd';

const SHORTCUTS = [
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

/** Shortcuts work while focus is inside the library, so typing elsewhere never triggers them. */
export default function ShortcutsDialog({ onClose }) {
  return (
    <LibraryDialog title="Keyboard shortcuts" description="These work while you’re in the file list." onClose={onClose}>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2.5 text-sm">
        {SHORTCUTS.map(([keys, label]) => (
          <div key={label} className="contents">
            <dt className="flex gap-1">{keys.map(key => <Kbd key={key}>{key}</Kbd>)}</dt>
            <dd className="text-muted-foreground">{label}</dd>
          </div>
        ))}
      </dl>
    </LibraryDialog>
  );
}

ShortcutsDialog.propTypes = { onClose: PropTypes.func.isRequired };
