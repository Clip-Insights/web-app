import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { ArrowDown, ArrowUp, ExternalLink, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import FileTypeIcon from '../Cards/FileTypeIcon';
import CardActions from '../Cards/CardActions';
import SelectionCheckbox from '../Cards/SelectionCheckbox';
import { DRAG_TYPE, SORTS, fileTitle, formatBytes, formatShortDate, sameId } from '@/lib/library';
import { cn } from '@/lib/utils';

const NAVIGATION_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'Tab', 'j', 'k', 'J', 'K']);

const SORT_LABELS = {
  latest: 'Saved, newest first',
  name: 'Name, A to Z',
  size: 'Size, largest first',
};

const COLUMNS = [
  { id: 'name', label: 'Name', sort: 'name' },
  { id: 'folder', label: 'Folder', className: 'hidden w-44 @2xl:table-cell' },
  { id: 'date', label: 'Saved', sort: 'latest', className: 'hidden w-24 @md:table-cell' },
  { id: 'size', label: 'Size', sort: 'size', className: 'hidden w-24 text-right @lg:table-cell' },
];

function RenameField({ file, onSubmit, onCancel }) {
  const [draft, setDraft] = useState(fileTitle(file.name));
  const [saving, setSaving] = useState(false);
  const done = useRef(false);
  const save = async () => {
    if (done.current || saving) return;
    const value = draft.trim();
    if (!value || value === fileTitle(file.name)) {
      done.current = true;
      onCancel();
      return;
    }
    setSaving(true);
    try {
      await onSubmit(value);
      done.current = true;
    } catch {
      setSaving(false);
    }
  };
  return (
    <input
      autoFocus
      aria-label={`New name for ${file.name}`}
      value={draft}
      disabled={saving}
      onChange={(event) => setDraft(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={save}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') {
          event.preventDefault();
          save();
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          done.current = true;
          onCancel();
        }
      }}
      className="h-9 w-full rounded-md border border-primary bg-card px-2 text-sm outline-none ring-3 ring-ring/30"
    />
  );
}
RenameField.propTypes = {
  file: PropTypes.object.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

export default function LibraryTable({
  label,
  showFolder = true,
  files,
  folderById,
  sort,
  onSort,
  selected,
  onToggle,
  onToggleAll,
  busy = false,
  cursor,
  onCursor,
  focusCursor,
  openId = null,
  editingId,
  onRenameSubmit,
  onRenameCancel,
  onOpen,
  actionsFor,
  onDragStart,
}) {
  const rows = useRef([]);
  const pointerDown = useRef(false);
  const [keyboardActive, setKeyboardActive] = useState(false);
  useEffect(() => {
    if (focusCursor) {
      setKeyboardActive(true);
      rows.current[cursor]?.focus();
    }
  }, [cursor, focusCursor]);
  useEffect(() => {
    if (!keyboardActive) return undefined;
    const clearKeyboard = () => setKeyboardActive(false);
    window.addEventListener('pointerdown', clearKeyboard, true);
    return () => window.removeEventListener('pointerdown', clearKeyboard, true);
  }, [keyboardActive]);
  const allChecked = files.length > 0 && selected.length === files.length;
  const openHere = (event, file, index) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onCursor(index);
    onOpen(file);
  };

  return (
    <div className="@container overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      <div className="flex items-center justify-end gap-2 px-3 py-1 @lg:hidden">
        <label htmlFor="library-sort" className="text-xs text-muted-foreground">
          Sort
        </label>
        <div className="relative">
          <select
            id="library-sort"
            value={sort}
            onChange={(event) => onSort(event.target.value)}
            className="min-h-8 appearance-none rounded-md border border-input bg-card py-1 pr-8 pl-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:min-h-11"
          >
            {Object.entries(SORT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-muted-foreground"
          />
        </div>
      </div>
      <table
        aria-label={label}
        className="w-full table-fixed text-sm"
        onPointerDown={() => {
          pointerDown.current = true;
          setKeyboardActive(false);
          setTimeout(() => {
            pointerDown.current = false;
          }, 0);
        }}
        onKeyDown={(event) => {
          if (NAVIGATION_KEYS.has(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey)
            setKeyboardActive(true);
        }}
      >
        <thead className="border-y @lg:border-t-0 text-xs text-muted-foreground">
          <tr className="h-10">
            <th scope="col" className="w-12 p-0 pl-0.5">
              <SelectionCheckbox
                label="Select all files shown"
                checked={allChecked}
                mixed={selected.length > 0 && !allChecked}
                disabled={busy}
                onChange={onToggleAll}
              />
            </th>
            {COLUMNS.filter((column) => showFolder || column.id !== 'folder').map((column) => {
              const active = column.sort && sort === column.sort;
              return (
                <th
                  key={column.id}
                  scope="col"
                  aria-label={column.label}
                  aria-sort={active ? SORTS[column.sort].direction : undefined}
                  className={cn('px-2 text-left font-medium', column.className)}
                >
                  {column.sort ? (
                    <>
                      <span className="@lg:hidden">{column.label}</span>
                      <button
                        type="button"
                        onClick={() => onSort(column.sort)}
                        className={cn(
                          'hidden min-h-8 items-center @lg:inline-flex [@media(pointer:coarse)]:min-h-11 gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
                          active && 'text-foreground'
                        )}
                      >
                        {column.label}
                        {active &&
                          (SORTS[column.sort].direction === 'ascending' ? (
                            <ArrowUp className="size-3" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="size-3" aria-hidden="true" />
                          ))}
                      </button>
                    </>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
            <th scope="col" className="hidden w-10 @lg:table-cell [@media(pointer:coarse)]:w-11">
              <span className="sr-only">Open in a new tab</span>
            </th>
            <th scope="col" className="w-12">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {files.map((file, index) => {
            const checked = selected.includes(file.id);
            const folder = folderById(file.folder_id);
            const current = index === cursor;
            const showCursor = current && (keyboardActive || Boolean(focusCursor));
            const open = sameId(file.id, openId);
            return (
              <tr
                key={file.id}
                ref={(element) => {
                  rows.current[index] = element;
                }}
                tabIndex={current ? 0 : -1}
                aria-selected={checked}
                aria-current={open || undefined}
                data-file-id={file.id}
                data-cursor={showCursor || undefined}
                draggable={editingId !== file.id}
                onDragStart={(event) => {
                  event.dataTransfer.setData(DRAG_TYPE, JSON.stringify(onDragStart(file)));
                  event.dataTransfer.effectAllowed = 'move';
                }}
                onFocus={(event) => {
                  const fromPointer = pointerDown.current;
                  pointerDown.current = false;
                  onCursor(index);
                  if (
                    event.target === event.currentTarget &&
                    !fromPointer &&
                    event.currentTarget.matches?.(':focus-visible') !== false
                  )
                    setKeyboardActive(true);
                }}
                onClick={(event) => {
                  if (!event.currentTarget.contains(event.target) || event.target.closest('a, button, input')) return;
                  onCursor(index);
                  onOpen(file);
                }}
                onDoubleClick={(event) => {
                  if (!event.target.closest('a, button, input')) actionsFor(file)[0].onClick();
                }}
                className={cn(
                  'library-row group h-14 border-b outline-none last:border-b-0 sm:h-12',
                  showCursor && 'outline-2 -outline-offset-2 outline-ring',
                  !open && (showCursor ? 'bg-muted/60' : 'hover:bg-muted/40'),
                  open && 'shadow-[inset_2px_0_0_var(--primary)]',
                  open &&
                    'bg-[color-mix(in_srgb,var(--primary)_9%,transparent)] hover:bg-[color-mix(in_srgb,var(--primary)_13%,transparent)]',
                  checked && !open && 'bg-secondary/60 hover:bg-secondary/70'
                )}
              >
                <td className="p-0 pl-0.5">
                  <SelectionCheckbox
                    label={`Select ${file.name}`}
                    checked={checked}
                    disabled={busy}
                    onClick={(event) => onToggle(file.id, event)}
                  />
                </td>
                <td className="min-w-0 px-2">
                  {editingId === file.id ? (
                    <RenameField
                      file={file}
                      onSubmit={(value) => onRenameSubmit(file, value)}
                      onCancel={onRenameCancel}
                    />
                  ) : (
                    <div className="flex min-w-0 items-center gap-3 py-1 sm:py-0">
                      <div className="hidden shrink-0 sm:block">
                        <FileTypeIcon name={file.name} size="sm" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <a
                          href={file.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={file.name}
                          onClick={(event) => openHere(event, file, index)}
                          className="flex items-center rounded-xs font-medium outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:min-h-11"
                        >
                          <span className="line-clamp-2 wrap-anywhere sm:block sm:truncate">
                            {fileTitle(file.name)}
                          </span>
                        </a>
                        <p className="flex min-w-0 items-baseline gap-1 text-xs tabular-nums text-muted-foreground @lg:hidden">
                          <span className="shrink-0 whitespace-nowrap @md:hidden">
                            {formatShortDate(file.created_date)} ·
                          </span>
                          <span className="shrink-0 whitespace-nowrap">{formatBytes(file.size)}</span>
                          {showFolder && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="min-w-0 truncate">{folder?.name ?? 'Not in a folder'}</span>
                            </>
                          )}
                        </p>
                        {showFolder && (
                          <p className="hidden truncate text-xs text-muted-foreground @lg:block @2xl:hidden">
                            {folder?.name ?? 'Not in a folder'}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </td>
                {showFolder && (
                  <td className="hidden truncate px-2 text-muted-foreground @2xl:table-cell">
                    {folder ? (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: folder.tone }}
                        />
                        <span className="truncate">{folder.name}</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                )}
                <td className="hidden px-2 tabular-nums text-muted-foreground @md:table-cell">
                  {formatShortDate(file.created_date)}
                </td>
                <td className="hidden px-2 text-right tabular-nums text-muted-foreground @lg:table-cell">
                  {formatBytes(file.size)}
                </td>
                <td className="hidden p-0 text-center @lg:table-cell">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        asChild
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground [@media(pointer:coarse)]:size-11 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-aria-[current=true]:opacity-100"
                      >
                        <a
                          href={file.path}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${file.name} in a new tab`}
                        >
                          <ExternalLink aria-hidden="true" />
                        </a>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Open in a new tab</TooltipContent>
                  </Tooltip>
                </td>
                <td className="relative h-14 p-0 sm:h-12 [&>div]:top-1/2 [&>div]:-translate-y-1/2">
                  <CardActions name={file.name} disabled={busy} actions={actionsFor(file)} />
                </td>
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
  showFolder: PropTypes.bool,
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
  openId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  editingId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onRenameSubmit: PropTypes.func.isRequired,
  onRenameCancel: PropTypes.func.isRequired,
  onOpen: PropTypes.func.isRequired,
  actionsFor: PropTypes.func.isRequired,
  onDragStart: PropTypes.func.isRequired,
};
