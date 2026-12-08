/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, FolderInput, FolderPlus, MoreHorizontal, Pencil, Search, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AShell, APageTitle, AInlineError } from './shell';
import { ConfirmDialog, MoveDialog, NameDialog } from '../dialogs';
import { PdfGlyph, ProtoLink, SORTS, Shimmer, formatSize, groupBy, recencyGroup, relativeDay, title, useLibrary } from '../shared';

function FolderPills({ library, onNew }) {
  const pills = [{ id: null, name: 'All' }, ...library.folders, { id: 'none', name: 'No folder' }];
  return (
    <div className="no-scrollbar -mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Folders">
      {pills.map(pill => (
        <button key={pill.id ?? 'all'} type="button" role="tab" aria-selected={library.folder === pill.id} onClick={() => library.setFolder(pill.id)}
          className="shrink-0 rounded-full border bg-card px-3.5 py-1.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-selected:border-foreground aria-selected:bg-foreground aria-selected:text-background">
          {pill.name}{pill.items != null && <span className="ml-1.5 opacity-60">{pill.items}</span>}
        </button>
      ))}
      <button type="button" onClick={onNew} className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm text-primary hover:bg-secondary"><FolderPlus className="size-4" aria-hidden="true" />New folder</button>
      <ProtoLink to="folders" className="shrink-0 px-2 py-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline">Manage</ProtoLink>
    </div>
  );
}

function FileRow({ file, library, selecting, onAsk }) {
  const checked = library.selected.includes(file.id);
  return (
    <li className="group relative flex items-center gap-3 py-3 sm:gap-4">
      {/* Phones: no checkbox column until "Select" is chosen, so titles get the full width. */}
      <label className={`size-6 shrink-0 cursor-pointer items-center justify-center ${selecting || checked ? 'flex' : 'hidden sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'}`}>
        <input type="checkbox" checked={checked} onChange={() => library.toggle(file.id)} className="size-4 accent-primary" aria-label={`Select ${title(file.name)}`} />
      </label>
      <PdfGlyph className="hidden size-9 sm:inline-flex" />
      <a href={file.path} className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="line-clamp-2 text-[15px] font-medium leading-6 hover:text-primary" title={file.name}>{title(file.name)}</span>
        <span className="block text-[13px] text-muted-foreground">{library.folderName(file.folder_id) || 'No folder'} · {formatSize(file.size)} · {relativeDay(file.created_date)}</span>
      </a>
      {/* Quick actions appear on hover/focus; the menu is always there for touch and keyboard. */}
      <div className="hidden items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 md:flex">
        <Button variant="ghost" size="icon-sm" aria-label={`Rename ${title(file.name)}`} onClick={() => onAsk('rename', file)}><Pencil aria-hidden="true" /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Move ${title(file.name)}`} onClick={() => onAsk('move', file)}><FolderInput aria-hidden="true" /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${title(file.name)}`} onClick={() => library.remove([file.id])} className="hover:text-destructive"><Trash2 aria-hidden="true" /></Button>
      </div>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="text-muted-foreground md:hidden" aria-label={`Actions for ${title(file.name)}`}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="min-h-11" onSelect={() => onAsk('rename', file)}>Rename</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11" onSelect={() => onAsk('move', file)}>Move to folder</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11" onSelect={() => library.toggle(file.id)}>Select</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="min-h-11" variant="destructive" onSelect={() => library.remove([file.id])}>Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

export function Files({ state }) {
  const library = useLibrary(state);
  const [dialog, setDialog] = useState(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  useEffect(() => { if (state === 'selection') library.setSelected([101, 103, 104]); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = groupBy(library.visible, file => library.sort === 'latest' ? recencyGroup(file.created_date) : SORTS[library.sort].label);
  const pick = () => input.current?.click();

  return (
    <AShell>
      <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); const file = event.dataTransfer.files[0]; if (file) library.upload(file.name, file.size / 1024 / 1024); }}
        className="relative">
        {dragging && <div className="pointer-events-none absolute -inset-4 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-secondary/90 text-lg font-medium text-secondary-foreground">Drop your PDF to upload</div>}
        <APageTitle title="Library" description="Every PDF you’ve kept, in one place." action={<Button onClick={pick}><Upload aria-hidden="true" />Upload PDF</Button>} />
        <input ref={input} type="file" accept="application/pdf" className="hidden" onChange={(event) => { const file = event.target.files[0]; if (file) library.upload(file.name, file.size / 1024 / 1024); event.target.value = ''; }} />

        {!library.loading && !library.error && library.files.length > 0 && <FolderPills library={library} onNew={() => setDialog({ type: 'newFolder' })} />}

        {library.uploadError && <div role="alert" className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm"><p className="leading-6">{library.uploadError}</p><div className="flex shrink-0 gap-1"><Button variant="ghost" size="sm" asChild><ProtoLink to="pricing">See plans</ProtoLink></Button><Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={() => library.setUploadError('')}><X aria-hidden="true" /></Button></div></div>}

        {library.files.length > 0 && !library.loading && (
          <div className="mb-2 flex items-center gap-3">
            <div className="relative flex-1"><Search className="pointer-events-none absolute left-0 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input type="search" aria-label="Search library" placeholder="Search by name" value={library.query} onChange={(event) => library.setQuery(event.target.value)} className="h-10 rounded-none border-0 border-b bg-transparent pl-6 shadow-none focus-visible:ring-0 focus-visible:border-primary" /></div>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="text-muted-foreground">{SORTS[library.sort].label}<ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end"><DropdownMenuRadioGroup value={library.sort} onValueChange={library.setSort}>{Object.entries(SORTS).map(([id, sort]) => <DropdownMenuRadioItem key={id} value={id} className="min-h-10">{sort.label}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {library.loading ? <div role="status" aria-label="Loading library" className="space-y-1 pt-4">{Array.from({ length: 6 }, (_, row) => <div key={row} className="flex items-center gap-4 py-3"><Shimmer className="size-9" /><div className="flex-1 space-y-2"><Shimmer className="h-3.5 w-2/3" /><Shimmer className="h-3 w-1/3" /></div></div>)}</div>
          : library.error ? <AInlineError onRetry={() => {}}>Your library couldn’t load. Your files are safe; this is a connection problem.</AInlineError>
          : library.files.length === 0 ? (
            <button type="button" onClick={pick} className="flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-6 py-16 text-center outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50">
              <Upload className="size-7 text-primary" aria-hidden="true" />
              <span className="mt-4 text-lg font-semibold">Drop your first study PDF here</span>
              <span className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">Export a PDF from the Clip Insights panel on YouTube, then drop it here or click to choose it. PDFs up to 10 MB on the Free plan.</span>
            </button>
          ) : library.visible.length === 0 ? (
            <div className="py-16 text-center"><p className="text-[15px] font-medium">Nothing matches “{library.query}”</p><p className="mt-1 text-sm text-muted-foreground">Search looks at file names{library.folder ? ' in this folder' : ''}.</p><Button variant="outline" className="mt-5" onClick={() => { library.setQuery(''); library.setFolder(null); }}>Clear search</Button></div>
          ) : groups.map(group => (
            <section key={group.group} aria-label={group.group} className="mt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.group}</h2>
              <ul className="mt-1 divide-y">{group.items.map(file => <FileRow key={file.id} file={file} library={library} selecting={library.selected.length > 0} onAsk={(type, target) => setDialog({ type, file: target })} />)}</ul>
            </section>
          ))}
        <p className="mt-10 text-xs text-muted-foreground">PDFs up to 10 MB each on the Free plan · {library.files.length} files</p>
      </div>

      {library.selected.length > 0 && (
        <div role="region" aria-label="Selection" className="fixed inset-x-0 bottom-20 z-30 mx-auto flex w-fit items-center gap-1 rounded-full bg-foreground py-1.5 pl-5 pr-1.5 text-sm text-background shadow-lg sm:bottom-6">
          <span className="mr-2">{library.selected.length} selected</span>
          <Button size="sm" variant="ghost" className="rounded-full text-background hover:bg-white/10 hover:text-background" onClick={() => setDialog({ type: 'bulkMove' })}><FolderInput aria-hidden="true" />Move</Button>
          <Button size="sm" variant="ghost" className="rounded-full text-background hover:bg-white/10 hover:text-background" onClick={() => setDialog({ type: 'bulkDelete' })}><Trash2 aria-hidden="true" />Delete</Button>
          <Button size="icon-sm" variant="ghost" className="rounded-full text-background hover:bg-white/10 hover:text-background" aria-label="Clear selection" onClick={() => library.setSelected([])}><X aria-hidden="true" /></Button>
        </div>
      )}

      {dialog?.type === 'rename' && <NameDialog title="Rename file" label="File name" initial={title(dialog.file.name)} submitLabel="Save" onSubmit={(name) => library.rename(dialog.file.id, name)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'newFolder' && <NameDialog title="New folder" label="Folder name" submitLabel="Create" onSubmit={(name) => library.setFolder(library.createFolder(name).id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'move' && <MoveDialog count={1} folders={library.folders} current={dialog.file.folder_id} onCreate={library.createFolder} onMove={(id) => library.move([dialog.file.id], id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'bulkMove' && <MoveDialog count={library.selected.length} folders={library.folders} onCreate={library.createFolder} onMove={(id) => library.move(library.selected, id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'bulkDelete' && <ConfirmDialog title={`Delete ${library.selected.length} files?`} description="They’ll be removed from your account. You can undo for a few seconds." confirmLabel="Delete files" onConfirm={() => library.remove(library.selected)} onClose={() => setDialog(null)} />}
    </AShell>
  );
}

export function Folders({ state }) {
  const library = useLibrary(state);
  const [dialog, setDialog] = useState(null);
  return (
    <AShell width="max-w-2xl">
      <ProtoLink to="files" className="text-sm text-muted-foreground hover:text-foreground">← Library</ProtoLink>
      <div className="mt-4"><APageTitle title="Folders" description="Name them after courses, projects or exams." action={<Button onClick={() => setDialog({ type: 'new' })}><FolderPlus aria-hidden="true" />New folder</Button>} /></div>
      {library.loading ? <div role="status" aria-label="Loading folders" className="divide-y border-y">{[0, 1, 2, 3].map(row => <div key={row} className="flex justify-between py-4"><Shimmer className="h-4 w-1/2" /><Shimmer className="h-4 w-16" /></div>)}</div>
        : library.error ? <AInlineError onRetry={() => {}}>Your folders couldn’t load.</AInlineError>
        : library.folders.length === 0 ? <div className="border-y py-14 text-center"><p className="text-[15px] font-medium">No folders yet</p><p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-muted-foreground">A folder per course keeps revision quick. You can also create one while moving a file.</p><Button className="mt-5" onClick={() => setDialog({ type: 'new' })}>Create a folder</Button></div>
        : <ul className="divide-y border-y">
          {library.folders.map(folder => (
            <li key={folder.id} className="group flex items-center gap-4 py-3.5">
              <ProtoLink to="files" className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium hover:text-primary">{folder.name}</span><span className="text-[13px] text-muted-foreground">{folder.items} {folder.items === 1 ? 'file' : 'files'} · {formatSize(folder.size)}</span></ProtoLink>
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setDialog({ type: 'rename', folder })}>Rename</Button>
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={() => setDialog({ type: 'delete', folder })}>Delete</Button>
            </li>
          ))}
        </ul>}
      {dialog?.type === 'new' && <NameDialog title="New folder" label="Folder name" submitLabel="Create" onSubmit={library.createFolder} onClose={() => setDialog(null)} />}
      {dialog?.type === 'rename' && <NameDialog title="Rename folder" label="Folder name" initial={dialog.folder.name} submitLabel="Save" onSubmit={(name) => library.renameFolder(dialog.folder.id, name)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'delete' && <ConfirmDialog title={`Delete “${dialog.folder.name}”?`} description={`This also deletes the ${dialog.folder.items} ${dialog.folder.items === 1 ? 'file' : 'files'} inside it. This can’t be undone.`} confirmLabel="Delete folder and files" onConfirm={() => library.deleteFolder(dialog.folder.id)} onClose={() => setDialog(null)} />}
    </AShell>
  );
}
