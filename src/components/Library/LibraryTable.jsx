import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { ArrowDown, ArrowUp } from 'lucide-react';
import FileTypeIcon from '../Cards/FileTypeIcon';
import CardActions from '../Cards/CardActions';
import SelectionCheckbox from '../Cards/SelectionCheckbox';
import { DRAG_TYPE, SORTS, fileTitle, formatBytes, formatShortDate } from '@/lib/library';
import { cn } from '@/lib/utils';

const COLUMNS = [
  { id: 'name', label: 'Name', sort: 'name' },
  { id: 'folder', label: 'Folder', className: 'hidden w-44 md:table-cell' },
  { id: 'date', label: 'Saved', sort: 'latest', className: 'hidden w-24 sm:table-cell' },
  { id: 'size', label: 'Size', sort: 'size', className: 'hidden w-24 text-right sm:table-cell' },
];

// Typing a new title saves on Enter or when focus leaves; Escape keeps the old name.
function RenameField({ file, onSubmit, onCancel }) {
  const [draft, setDraft] = useState(fileTitle(file.name));
  const [saving, setSaving] = useState(false);
  const done = useRef(false);
  const save = async () => {
    if (done.current || saving) return;
    const value = draft.trim();
    if (!value || value === fileTitle(file.name)) { done.current = true; onCancel(); return; }
    setSaving(true);
    try { await onSubmit(value); done.current = true; }
    catch { setSaving(false); }
  };
  return (
    <input
      autoFocus aria-label={`New name for ${file.name}`} value={draft} disabled={saving}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={save}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') { event.preventDefault(); save(); }
        if (event.key === 'Escape') { event.preventDefault(); done.current = true; onCancel(); }
      }}
      className="h-9 w-full rounded-md border border-primary bg-card px-2 text-sm outline-none ring-3 ring-ring/30"
    />
  );
}
RenameField.propTypes = { file: PropTypes.object.isRequired, onSubmit: PropTypes.func.isRequired, onCancel: PropTypes.func.isRequired };

/**
 * The library's file table. One row at a time is the "cursor" (the only row in
 * the tab order); keyboard shortcuts act on it. Rows can be dragged onto a folder.
 */
export default function LibraryTable({
  label, files, folderById, sort, onSort, selected, onToggle, onToggleAll, busy = false,
  cursor, onCursor, focusCursor, editingId, onRenameSubmit, onRenameCancel, onOpenDetails, actionsFor, onDragStart,
}) {
  const rows = useRef([]);
  useEffect(() => {
    if (focusCursor) rows.current[cursor]?.focus();
  }, [cursor, focusCursor]);
  const allChecked = files.length > 0 && selected.length === files.length;

  return (
    <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      <table aria-label={label} className="w-full table-fixed text-sm">
        <thead className="border-b text-xs text-muted-foreground">
          <tr className="h-10">
            <th scope="col" className="w-12 p-0 pl-0.5"><SelectionCheckbox label="Select all files shown" checked={allChecked} mixed={selected.length > 0 && !allChecked} disabled={busy} onChange={onToggleAll} /></th>
            {COLUMNS.map(column => {
              const active = column.sort && sort === column.sort;
              return (
                <th key={column.id} scope="col" aria-sort={active ? SORTS[column.sort].direction : undefined} className={cn('px-2 text-left font-medium', column.className)}>
                  {column.sort ? (
                    <button type="button" onClick={() => onSort(column.sort)} className={cn('inline-flex min-h-8 items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50', active && 'text-foreground')}>
                      {column.label}
                      {active && (SORTS[column.sort].direction === 'ascending' ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />)}
                    </button>
                  ) : column.label}
                </th>
              );
            })}
            <th scope="col" className="w-12"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {files.map((file, index) => {
            const checked = selected.includes(file.id);
            const folder = folderById(file.folder_id);
            const current = index === cursor;
            return (
              <tr
                key={file.id}
                ref={(element) => { rows.current[index] = element; }}
                tabIndex={current ? 0 : -1}
                aria-selected={checked}
                data-cursor={current || undefined}
                draggable={editingId !== file.id}
                onDragStart={(event) => { event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(onDragStart(file))); event.dataTransfer.effectAllowed = 'move'; }}
                onFocus={(event) => { if (event.target === event.currentTarget) onCursor(index); }}
                onClick={(event) => {
                  // Clicks that only reach the row through portals (menus, dialogs) don't count.
                  if (!event.currentTarget.contains(event.target) || event.target.closest('a, button, input')) return;
                  onCursor(index);
                  onOpenDetails(file);
                }}
                onDoubleClick={(event) => { if (!event.target.closest('a, button, input')) actionsFor(file)[0].onClick(); }}
                className={cn('group h-14 border-b outline-none last:border-b-0 hover:bg-muted/40 focus-visible:bg-muted/60 sm:h-12', current && 'shadow-[inset_2px_0_0_var(--primary)]', checked && 'bg-secondary/60 hover:bg-secondary/70')}
              >
                <td className="p-0 pl-0.5"><SelectionCheckbox label={`Select ${file.name}`} checked={checked} disabled={busy} onClick={(event) => onToggle(file.id, event)} /></td>
                <td className="min-w-0 px-2">
                  {editingId === file.id ? <RenameField file={file} onSubmit={(value) => onRenameSubmit(file, value)} onCancel={onRenameCancel} /> : (
                    <div className="flex min-w-0 items-center gap-3">
                      <FileTypeIcon name={file.name} size="sm" />
                      <div className="min-w-0">
                        <a href={file.path} target="_blank" rel="noopener noreferrer" title={file.name} className="block truncate font-medium hover:text-primary hover:underline">{fileTitle(file.name)}</a>
                        <p className="truncate text-xs text-muted-foreground md:hidden">{folder?.name ?? 'Not in a folder'}<span className="sm:hidden"> · {formatShortDate(file.created_date)} · {formatBytes(file.size)}</span></p>
                      </div>
                    </div>
                  )}
                </td>
                <td className="hidden truncate px-2 text-muted-foreground md:table-cell">
                  {folder ? <span className="flex min-w-0 items-center gap-1.5"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: folder.tone }} /><span className="truncate">{folder.name}</span></span> : '—'}
                </td>
                <td className="hidden px-2 tabular-nums text-muted-foreground sm:table-cell">{formatShortDate(file.created_date)}</td>
                <td className="hidden px-2 text-right tabular-nums text-muted-foreground sm:table-cell">{formatBytes(file.size)}</td>
                <td className="relative h-14 p-0 sm:h-12"><CardActions name={file.name} disabled={busy} actions={actionsFor(file)} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

LibraryTable.propTypes = {
  label: PropTypes.string.isRequired,
  files: PropTypes.array.isRequired,
  folderById: PropTypes.func.isRequired,
  sort: PropTypes.oneOf(Object.keys(SORTS)).isRequired,
  onSort: PropTypes.func.isRequired,
  selected: PropTypes.array.isRequired,
  onToggle: PropTypes.func.isRequired,
  onToggleAll: PropTypes.func.isRequired,
  busy: PropTypes.bool,
  cursor: PropTypes.number.isRequired,
  onCursor: PropTypes.func.isRequired,
  focusCursor: PropTypes.bool,
  editingId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onRenameSubmit: PropTypes.func.isRequired,
  onRenameCancel: PropTypes.func.isRequired,
  onOpenDetails: PropTypes.func.isRequired,
  actionsFor: PropTypes.func.isRequired,
  onDragStart: PropTypes.func.isRequired,
};
