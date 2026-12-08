/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, FolderInput, FolderPlus, Keyboard, Pencil, Search, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toneVar } from '../fixtures';
import { BShell, BError, ShortcutSheet } from './shell';
import { ConfirmDialog, MoveDialog, NameDialog } from '../dialogs';
import { Kbd, PdfGlyph, Shimmer, formatDate, formatSize, shortDate, title, useLibrary } from '../shared';

const COLUMNS = [
  { id: 'name', label: 'Name', sort: 'name' },
  { id: 'folder', label: 'Folder', className: 'hidden md:table-cell w-48' },
  { id: 'date', label: 'Saved', sort: 'latest', className: 'hidden sm:table-cell w-28' },
  { id: 'size', label: 'Size', sort: 'size', className: 'hidden sm:table-cell w-20 text-right' },
];

function DetailPane({ file, library, onClose, onAsk }) {
  return (
    <aside aria-label="File details" className="hidden w-80 shrink-0 flex-col border-l bg-card xl:flex">
      <div className="flex h-10 items-center justify-between border-b px-4"><span className="text-xs font-medium text-muted-foreground">Details</span><Button variant="ghost" size="icon-xs" aria-label="Close details" onClick={onClose}><X /></Button></div>
      <div className="overflow-y-auto p-4">
        {/* Stand-in for an inline first-page preview (browser PDF viewer in an iframe). */}
        <div className="aspect-[3/4] rounded-md border bg-white p-5 shadow-xs">
          <p className="text-[11px] font-medium text-primary">Study notes</p>
          <p className="mt-1 text-sm font-semibold leading-snug text-[#202331]">{title(file.name)}</p>
          <div className="mt-4 aspect-video rounded bg-[#202331]" />
          <div className="mt-4 space-y-1.5">{[90, 100, 75, 95, 60].map((width, index) => <span key={index} className="block h-1.5 rounded-full bg-muted" style={{ width: `${width}%` }} />)}</div>
        </div>
        <h2 className="mt-4 text-sm font-semibold leading-snug">{title(file.name)}</h2>
        <dl className="mt-3 space-y-2 text-[13px]">
          {[['Folder', library.folderName(file.folder_id) || 'Not in a folder'], ['Saved', formatDate(file.created_date)], ['Size', formatSize(file.size)], ['Type', 'PDF']].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="truncate text-right">{value}</dd></div>)}
        </dl>
        <Button asChild size="sm" className="mt-4 w-full"><a href={file.path}><ExternalLink aria-hidden="true" />Open PDF</a></Button>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onAsk('rename')}><Pencil aria-hidden="true" />Rename</Button>
          <Button size="sm" variant="outline" onClick={() => onAsk('move')}><FolderInput aria-hidden="true" />Move</Button>
          <Button size="sm" variant="outline" className="text-destructive" onClick={() => library.remove([file.id])}><Trash2 aria-hidden="true" />Delete</Button>
        </div>
      </div>
    </aside>
  );
}

export function Files({ state }) {
  const library = useLibrary(state);
  const [cursor, setCursor] = useState(0);
  const [detail, setDetail] = useState(state === 'populated' ? 101 : null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const [dialog, setDialog] = useState(null);
  const search = useRef(null);
  const upload = useRef(null);
  const dragIds = useRef([]);
  useEffect(() => { if (state === 'selection') library.setSelected([101, 102, 107]); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = library.visible;
  const current = rows[cursor];
  const detailFile = library.files.find(file => file.id === detail);
  const startRename = (file) => { setEditing(file.id); setDraft(title(file.name)); };

  // Single-key shortcuts, ignored while typing or when a dialog is open.
  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest('input, textarea, [role=dialog]') || event.metaKey || event.ctrlKey || dialog) return;
      const key = event.key.toLowerCase();
      if (key === 'j' || event.key === 'ArrowDown') { event.preventDefault(); setCursor(Math.min(rows.length - 1, cursor + 1)); }
      else if (key === 'k' || event.key === 'ArrowUp') { event.preventDefault(); setCursor(Math.max(0, cursor - 1)); }
      else if (key === 'x' && current) library.toggle(current.id);
      else if (key === 'e' && current) { event.preventDefault(); startRename(current); }
      else if (key === 'm' && current) setDialog({ type: 'move', ids: library.selected.length ? library.selected : [current.id] });
      else if ((event.key === 'Delete' || event.key === 'Backspace') && current) library.remove(library.selected.length ? library.selected : [current.id]);
      else if (event.key === 'Enter' && current) setDetail(current.id);
      else if (event.key === '/') { event.preventDefault(); search.current?.focus(); }
      else if (key === 'u') upload.current?.click();
      else if (key === 'n') setDialog({ type: 'newFolder' });
      else if (event.key === '?') setDialog({ type: 'shortcuts' });
      else if (event.key === 'Escape') library.setSelected([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const folderLabel = library.folder == null ? 'All files' : library.folder === 'none' ? 'Not in a folder' : library.folderName(library.folder);
  const allChecked = rows.length > 0 && rows.every(file => library.selected.includes(file.id));
  const command = (name) => name === 'upload' ? upload.current?.click() : setDialog({ type: name });

  return (
    <BShell library={library} crumbs={['Library', folderLabel]} onCommand={command}
      onDropToFolder={(folderId) => { if (dragIds.current.length) library.move(dragIds.current, folderId); dragIds.current = []; }}
      actions={<>
        <Button variant="ghost" size="sm" className="hidden text-muted-foreground sm:inline-flex" onClick={() => setDialog({ type: 'shortcuts' })}><Keyboard aria-hidden="true" />Shortcuts</Button>
        <Button size="sm" onClick={() => upload.current?.click()}><Upload aria-hidden="true" />Upload<span className="ml-1 hidden rounded bg-white/20 px-1 text-[10px] sm:inline">U</span></Button>
      </>}>
      <input ref={upload} type="file" accept="application/pdf" className="hidden" onChange={(event) => { const file = event.target.files[0]; if (file) library.upload(file.name, file.size / 1048576); event.target.value = ''; }} />
      <div className="flex h-full min-h-0">
        <div className="flex min-w-0 flex-1 flex-col"
          onDragOver={(event) => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
          onDrop={(event) => { const file = event.dataTransfer.files[0]; if (file) { event.preventDefault(); library.upload(file.name, file.size / 1048576); } }}>
          {/* Toolbar becomes the bulk bar while anything is selected. */}
          <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3 sm:px-4">
            {library.selected.length > 0 ? (<>
              <span className="text-[13px] font-medium">{library.selected.length} selected</span>
              <Button size="xs" variant="outline" onClick={() => setDialog({ type: 'move', ids: library.selected })}><FolderInput aria-hidden="true" />Move<Kbd>M</Kbd></Button>
              <Button size="xs" variant="outline" className="text-destructive" onClick={() => setDialog({ type: 'bulkDelete' })}><Trash2 aria-hidden="true" />Delete</Button>
              <Button size="xs" variant="ghost" onClick={() => library.setSelected([])}>Clear<Kbd>Esc</Kbd></Button>
            </>) : (<>
              <div className="relative w-full max-w-xs"><Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input ref={search} type="search" aria-label="Filter files" placeholder="Filter by name" value={library.query} onChange={(event) => library.setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') { library.setQuery(''); event.currentTarget.blur(); } }} className="h-7 w-full rounded-md border bg-card pl-7 pr-8 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50" />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2"><Kbd>/</Kbd></span></div>
              <span className="ml-auto hidden whitespace-nowrap text-[12px] tabular-nums text-muted-foreground sm:inline">{rows.length} of {library.files.length}</span>
            </>)}
          </div>

          {library.uploadError && <div role="alert" className="flex items-center justify-between gap-3 border-b border-destructive/20 bg-destructive/5 px-4 py-2 text-[13px]"><span>{library.uploadError}</span><Button size="xs" variant="ghost" onClick={() => library.setUploadError('')}>Dismiss</Button></div>}

          <div className="min-h-0 flex-1 overflow-y-auto">
            {library.loading ? <div role="status" aria-label="Loading files">{Array.from({ length: 12 }, (_, row) => <div key={row} className="flex h-10 items-center gap-3 border-b px-4"><Shimmer className="size-4" /><Shimmer className="h-3 w-1/3" /><Shimmer className="ml-auto h-3 w-16" /></div>)}</div>
              : library.error ? <BError>Files couldn’t load. Nothing was changed.</BError>
              : library.files.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                  <div className="rounded-xl border-2 border-dashed p-10"><Upload className="mx-auto size-6 text-muted-foreground" aria-hidden="true" /><p className="mt-3 text-sm font-medium">Drop PDFs anywhere on this page</p><p className="mt-1 text-[13px] text-muted-foreground">or press <Kbd>U</Kbd> to choose a file · 10 MB max on Free</p></div>
                </div>
              ) : rows.length === 0 ? <div className="p-10 text-center text-[13px] text-muted-foreground">No file names contain “{library.query}”. <button type="button" className="text-primary underline" onClick={() => library.setQuery('')}>Clear filter</button></div>
              : (
                <table className="w-full table-fixed text-[13px]" aria-label={folderLabel}>
                  <thead className="sticky top-0 z-10 bg-background text-[12px] text-muted-foreground">
                    <tr className="h-8 border-b">
                      <th scope="col" className="w-10 pl-3 sm:pl-4"><input type="checkbox" aria-label="Select all" checked={allChecked} onChange={() => library.setSelected(allChecked ? [] : rows.map(file => file.id))} className="size-3.5 accent-primary" /></th>
                      {COLUMNS.map(column => (
                        <th key={column.id} scope="col" aria-sort={column.sort && library.sort === column.sort ? (column.sort === 'name' ? 'ascending' : 'descending') : undefined} className={`px-2 text-left font-medium ${column.className || ''}`}>
                          {column.sort ? <button type="button" onClick={() => library.setSort(column.sort)} className={`inline-flex items-center gap-1 hover:text-foreground ${library.sort === column.sort ? 'text-foreground' : ''}`}>{column.label}{library.sort === column.sort && (column.sort === 'name' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}</button> : column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((file, index) => {
                      const checked = library.selected.includes(file.id);
                      return (
                        <tr key={file.id} draggable onDragStart={(event) => { dragIds.current = checked ? library.selected : [file.id]; event.dataTransfer.effectAllowed = 'move'; }}
                          onClick={() => { setCursor(index); setDetail(file.id); }} onDoubleClick={() => startRename(file)}
                          aria-selected={checked} className={`h-12 sm:h-10 cursor-default border-b ${index === cursor ? 'bg-muted/70 shadow-[inset_2px_0_0_var(--primary)]' : 'hover:bg-muted/40'} ${checked ? 'bg-secondary/60' : ''}`}>
                          <td className="pl-3 sm:pl-4" onClick={(event) => event.stopPropagation()}><input type="checkbox" checked={checked} onChange={() => library.toggle(file.id)} aria-label={`Select ${title(file.name)}`} className="size-3.5 accent-primary" /></td>
                          <td className="px-2">
                            {editing === file.id ? (
                              <form onSubmit={(event) => { event.preventDefault(); if (draft.trim()) library.rename(file.id, draft.trim()); setEditing(null); }}>
                                <input autoFocus aria-label="File name" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => setEditing(null)} onKeyDown={(event) => { if (event.key === 'Escape') setEditing(null); }} onFocus={(event) => event.target.select()} className="h-7 w-full rounded border border-primary bg-card px-1.5 outline-none ring-2 ring-ring/30" />
                              </form>
                            ) : (
                              <span className="flex min-w-0 items-center gap-2"><PdfGlyph className="size-5 text-[6px]" /><span className="min-w-0"><span className="block truncate" title={file.name}>{title(file.name)}</span><span className="block truncate text-[11px] text-muted-foreground sm:hidden">{library.folderName(file.folder_id) || 'No folder'} · {shortDate(file.created_date)}</span></span></span>
                            )}
                          </td>
                          <td className="hidden truncate px-2 text-muted-foreground md:table-cell">{file.folder_id && library.folderName(file.folder_id) ? <span className="flex min-w-0 items-center gap-1.5"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: toneVar[library.folders.find(entry => entry.id === file.folder_id)?.tone] }} /><span className="truncate">{library.folderName(file.folder_id)}</span></span> : '—'}</td>
                          <td className="hidden px-2 tabular-nums text-muted-foreground sm:table-cell">{shortDate(file.created_date)}</td>
                          <td className="hidden px-2 pr-4 text-right tabular-nums text-muted-foreground sm:table-cell">{formatSize(file.size)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
          </div>
          {!library.loading && !library.error && library.files.length > 0 && <p className="hidden shrink-0 border-t px-4 py-1.5 text-[11px] text-muted-foreground sm:block"><Kbd>J</Kbd> <Kbd>K</Kbd> move · <Kbd>X</Kbd> select · <Kbd>E</Kbd> rename · <Kbd>M</Kbd> move to folder · drag rows onto a folder in the sidebar · drop PDFs to upload</p>}
        </div>
        {detailFile && <DetailPane file={detailFile} library={library} onClose={() => setDetail(null)} onAsk={(type) => type === 'rename' ? startRename(detailFile) : setDialog({ type: 'move', ids: [detailFile.id] })} />}
      </div>

      {dialog?.type === 'shortcuts' && <ShortcutSheet onClose={() => setDialog(null)} />}
      {dialog?.type === 'newFolder' && <NameDialog title="New folder" label="Folder name" submitLabel="Create" onSubmit={library.createFolder} onClose={() => setDialog(null)} />}
      {dialog?.type === 'move' && <MoveDialog count={dialog.ids.length} folders={library.folders} onCreate={library.createFolder} onMove={(id) => library.move(dialog.ids, id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'bulkDelete' && <ConfirmDialog title={`Delete ${library.selected.length} files?`} description="Removed from your account. Undo is available for a few seconds." confirmLabel="Delete" onConfirm={() => library.remove(library.selected)} onClose={() => setDialog(null)} />}
    </BShell>
  );
}

export function Folders({ state }) {
  const library = useLibrary(state);
  const [dialog, setDialog] = useState(null);
  const [editing, setEditing] = useState(null);
  const total = library.folders.reduce((sum, folder) => sum + folder.size, 0) || 1;
  return (
    <BShell library={library} crumbs={['Library', 'Folders']} onCommand={(name) => setDialog({ type: name })} actions={<Button size="sm" onClick={() => setDialog({ type: 'newFolder' })}><FolderPlus aria-hidden="true" />New folder</Button>}>
      {library.loading ? <div role="status" aria-label="Loading folders">{Array.from({ length: 6 }, (_, row) => <div key={row} className="flex h-11 items-center gap-3 border-b px-4"><Shimmer className="h-3 w-1/3" /><Shimmer className="ml-auto h-3 w-24" /></div>)}</div>
        : library.error ? <BError>Folders couldn’t load.</BError>
        : library.folders.length === 0 ? <div className="p-12 text-center"><p className="text-sm font-medium">No folders yet</p><p className="mt-1 text-[13px] text-muted-foreground">Press <Kbd>N</Kbd> or drag files onto “New folder” in the sidebar.</p></div>
        : (
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-background text-[12px] text-muted-foreground"><tr className="h-8 border-b text-left"><th scope="col" className="pl-4 font-medium">Folder</th><th scope="col" className="w-20 px-2 text-right font-medium">Files</th><th scope="col" className="hidden w-56 px-2 font-medium sm:table-cell">Share of storage</th><th scope="col" className="w-24 px-2 pr-4 text-right font-medium">Size</th><th className="w-24"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {library.folders.map(folder => (
                <tr key={folder.id} className="group h-11 border-b hover:bg-muted/40">
                  <td className="pl-4">{editing === folder.id
                    ? <input autoFocus aria-label="Folder name" defaultValue={folder.name} onBlur={() => setEditing(null)} onKeyDown={(event) => { if (event.key === 'Enter') { library.renameFolder(folder.id, event.currentTarget.value); setEditing(null); } if (event.key === 'Escape') setEditing(null); }} className="h-7 w-full max-w-sm rounded border border-primary bg-card px-1.5 outline-none" />
                    : <button type="button" onDoubleClick={() => setEditing(folder.id)} className="font-medium hover:text-primary">{folder.name}</button>}</td>
                  <td className="px-2 text-right tabular-nums">{folder.items}</td>
                  <td className="hidden px-2 sm:table-cell"><span className="block h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary/70" style={{ width: `${(folder.size / total) * 100}%` }} /></span></td>
                  <td className="px-2 pr-4 text-right tabular-nums text-muted-foreground">{formatSize(folder.size)}</td>
                  <td className="pr-2 text-right opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"><Button variant="ghost" size="icon-xs" aria-label={`Rename ${folder.name}`} onClick={() => setEditing(folder.id)}><Pencil /></Button><Button variant="ghost" size="icon-xs" aria-label={`Delete ${folder.name}`} onClick={() => setDialog({ type: 'delete', folder })}><Trash2 /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      {dialog?.type === 'newFolder' && <NameDialog title="New folder" label="Folder name" submitLabel="Create" onSubmit={library.createFolder} onClose={() => setDialog(null)} />}
      {dialog?.type === 'shortcuts' && <ShortcutSheet onClose={() => setDialog(null)} />}
      {dialog?.type === 'delete' && <ConfirmDialog title={`Delete “${dialog.folder.name}”?`} description={`Its ${dialog.folder.items} files are deleted too. This can’t be undone.`} confirmLabel="Delete folder and files" onConfirm={() => library.deleteFolder(dialog.folder.id)} onClose={() => setDialog(null)} />}
    </BShell>
  );
}
