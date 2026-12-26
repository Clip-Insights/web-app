import PropTypes from 'prop-types';
import LibraryDialog from '../Cards/LibraryDialog';
import { Kbd } from '@/components/ui/kbd';
import { LIBRARY_SHORTCUTS, searchKeys, sidebarKeys } from '@/lib/shortcuts';

export default function ShortcutsDialog({ onClose }) {
  return (
    <LibraryDialog
      title="Keyboard shortcuts"
      description="These work while you’re in the file list, unless they say otherwise."
      onClose={onClose}
    >
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2.5 text-sm">
        {[
          ...LIBRARY_SHORTCUTS,
          [searchKeys(), 'Search, from anywhere'],
          [sidebarKeys(), 'Show or hide the sidebar, from anywhere'],
        ].map(([keys, label]) => (
          <div key={label} className="contents">
            <dt className="flex gap-1">
              {keys.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </dt>
            <dd className="text-muted-foreground">{label}</dd>
          </div>
        ))}
      </dl>
    </LibraryDialog>
  );
}

ShortcutsDialog.propTypes = { onClose: PropTypes.func.isRequired };
