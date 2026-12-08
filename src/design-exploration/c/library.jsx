/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useEffect, useRef, useState } from 'react';
import { FolderInput, LayoutGrid, List, MoreHorizontal, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CShell, CHeading, CError, Cover, Notebook } from './shell';
import { ConfirmDialog, MoveDialog, NameDialog } from '../dialogs';
import { PdfGlyph, SORTS, Shimmer, formatSize, relativeDay, title, useLibrary, useProto } from '../shared';
import { toneVar } from '../fixtures';

function CoverMenu({ file, onAsk, onDelete }) {
  return (
    <div className="absolute bottom-9 right-2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild><Button variant="secondary" size="icon-sm" className="rounded-full bg-card shadow-sm" aria-label={`Actions for ${title(file.name)}`}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="min-h-10" onSelect={() => onAsk('rename', file)}>Rename</DropdownMenuItem>
          <DropdownMenuItem className="min-h-10" onSelect={() => onAsk('move', file)}>Move to notebook</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="min-h-10" variant="destructive" onSelect={() => onDelete(file)}>Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function Files({ state }) {
  const library = useLibrary(state);
  // Covers need room; phones and very large libraries start in the list view.
  const [view, setView] = useState(() => state === 'large' || window.matchMedia('(max-width: 639px)').matches ? 'list' : 'grid');
  const [dialog, setDialog] = useState(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  useEffect(() => { if (state === 'selection') library.setSelected([101, 102, 107]); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const folderOf = (file) => library.folders.find(folder => folder.id === file.folder_id);
  const tabs = [{ id: null, name: 'Everything' }, ...library.folders];
  const ask = (type, file) => setDialog({ type, file });

  return (
    <CShell>
      <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={(event) => { event.preventDefault(); setDragging(false); const file = event.dataTransfer.files[0]; if (file) library.upload(file.name, file.size / 1048576); }}>
        <CHeading eyebrow={`${library.files.length} PDFs · ${library.folders.length} notebooks`} title="Your shelf" action={<Button size="lg" onClick={() => input.current?.click()}><Upload aria-hidden="true" />Upload PDF</Button>} />
        <input ref={input} type="file" accept="application/pdf" className="hidden" onChange={(event) => { const file = event.target.files[0]; if (file) library.upload(file.name, file.size / 1048576); event.target.value = ''; }} />

        {/* The tray is the drop target; it grows while a file is dragged over the page. */}
        {(dragging || library.files.length === 0) && !library.loading && !library.error && (
          <button type="button" onClick={() => input.current?.click()} className={`mb-10 flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-all ${dragging ? 'border-primary bg-secondary py-16' : 'border-foreground/15 bg-card/60 py-14 hover:border-primary'}`}>
            <Upload className="size-7 text-primary" aria-hidden="true" />
            <span className="mt-4 font-display text-2xl">{dragging ? 'Let go to add it to your shelf' : 'Your shelf is waiting for its first PDF'}</span>
            <span className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">Export study notes from the Clip Insights panel on YouTube, then drop the PDF here. Up to 10 MB on the Free plan.</span>
          </button>
        )}
        {library.uploadError && <div role="alert" className="mb-8 flex items-start justify-between gap-4 rounded-xl bg-destructive/5 p-4 text-sm ring-1 ring-destructive/20"><p className="leading-6">{library.uploadError}</p><Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={() => library.setUploadError('')}><X /></Button></div>}

        {library.files.length > 0 && !library.loading && !library.error && (<>
          <div role="tablist" aria-label="Notebooks" className="no-scrollbar -mx-5 mb-6 flex gap-6 overflow-x-auto border-b px-5 sm:mx-0 sm:px-0">
            {tabs.map(tab => (
              <button key={tab.id ?? 'all'} type="button" role="tab" aria-selected={library.folder === tab.id} onClick={() => library.setFolder(tab.id)} className="-mb-px flex shrink-0 items-center gap-2 border-b-2 border-transparent pb-3 text-sm text-muted-foreground hover:text-foreground aria-selected:border-foreground aria-selected:font-medium aria-selected:text-foreground">
                {tab.tone && <span aria-hidden="true" className="size-2 rounded-full" style={{ background: toneVar[tab.tone] }} />}{tab.name}
              </button>
            ))}
          </div>
          <div className="mb-8 flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><input type="search" aria-label="Search your shelf" placeholder="Search your shelf" value={library.query} onChange={(event) => library.setQuery(event.target.value)} className="h-11 w-full rounded-full border bg-card pl-10 pr-4 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50" /></div>
            <select aria-label="Sort" value={library.sort} onChange={(event) => library.setSort(event.target.value)} className="h-11 rounded-full border bg-card px-4 text-sm outline-none">{Object.entries(SORTS).map(([id, sort]) => <option key={id} value={id}>{sort.label}</option>)}</select>
            <div role="radiogroup" aria-label="View" className="ml-auto flex rounded-full border bg-card p-1">
              {[['grid', LayoutGrid, 'Covers'], ['list', List, 'List']].map(([id, Icon, label]) => <button key={id} type="button" role="radio" aria-checked={view === id} aria-label={label} onClick={() => setView(id)} className="flex size-9 items-center justify-center rounded-full text-muted-foreground aria-checked:bg-foreground aria-checked:text-background"><Icon className="size-4" /></button>)}
            </div>
          </div>
        </>)}

        {library.loading ? <div role="status" aria-label="Loading your shelf" className="grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 10 }, (_, index) => <Shimmer key={index} className="aspect-[3/4] rounded-md" />)}</div>
          : library.error ? <CError>Your shelf couldn’t load. Your PDFs are safe; try again in a moment.</CError>
          : library.files.length > 0 && library.visible.length === 0 ? <div className="py-16 text-center"><p className="font-display text-2xl">Nothing called “{library.query}” here</p><p className="mt-2 text-sm text-muted-foreground">Search matches file names.</p><Button variant="outline" className="mt-6" onClick={() => { library.setQuery(''); library.setFolder(null); }}>Show everything</Button></div>
          : view === 'grid' ? (
            <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 xl:grid-cols-4">
              {library.visible.map(file => <Cover key={file.id} file={file} folder={folderOf(file)} selected={library.selected.includes(file.id)} onSelect={() => library.toggle(file.id)} actions={<CoverMenu file={file} onAsk={ask} onDelete={(target) => library.remove([target.id])} />} />)}
            </div>
          ) : (
            <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
              {library.visible.map(file => { const folder = folderOf(file); return (
                <li key={file.id} className="group flex items-center gap-4 px-4 py-3">
                  <input type="checkbox" checked={library.selected.includes(file.id)} onChange={() => library.toggle(file.id)} aria-label={`Select ${title(file.name)}`} className="size-4 accent-primary" />
                  <span aria-hidden="true" className="h-9 w-1 rounded-full" style={{ background: folder ? toneVar[folder.tone] : 'var(--border)' }} />
                  <PdfGlyph className="hidden size-8 sm:inline-flex" />
                  <a href={file.path} className="min-w-0 flex-1"><span className="block truncate font-display text-[17px]">{title(file.name)}</span><span className="block truncate text-xs text-muted-foreground">{folder?.name || 'Loose notes'} · {formatSize(file.size)} · {relativeDay(file.created_date)}</span></a>
                  <Button variant="ghost" size="icon-sm" aria-label={`Move ${title(file.name)}`} onClick={() => ask('move', file)}><FolderInput /></Button>
                </li>
              ); })}
            </ul>
          )}
      </div>

      {library.selected.length > 0 && (
        <div className="ink-surface fixed inset-x-4 bottom-6 z-30 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-[var(--ink)] p-2 pl-5 text-sm text-[var(--ink-text)] shadow-2xl lg:left-64">
          <span className="flex-1 font-display text-base">{library.selected.length} selected</span>
          <Button size="sm" variant="ghost" className="text-[var(--ink-text)] hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)]" onClick={() => setDialog({ type: 'bulkMove' })}><FolderInput aria-hidden="true" />Move</Button>
          <Button size="sm" variant="ghost" className="text-[var(--ink-text)] hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)]" onClick={() => setDialog({ type: 'bulkDelete' })}><Trash2 aria-hidden="true" />Delete</Button>
          <Button size="icon-sm" variant="ghost" className="text-[var(--ink-muted)] hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)]" aria-label="Clear selection" onClick={() => library.setSelected([])}><X /></Button>
        </div>
      )}
      {dialog?.type === 'rename' && <NameDialog title="Rename" label="Title" initial={title(dialog.file.name)} submitLabel="Save" onSubmit={(name) => library.rename(dialog.file.id, name)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'move' && <MoveDialog count={1} folders={library.folders} current={dialog.file.folder_id} onCreate={library.createFolder} onMove={(id) => library.move([dialog.file.id], id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'bulkMove' && <MoveDialog count={library.selected.length} folders={library.folders} onCreate={library.createFolder} onMove={(id) => library.move(library.selected, id)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'bulkDelete' && <ConfirmDialog title={`Delete ${library.selected.length} PDFs?`} description="They’ll be removed from your shelf. Undo is available for a few seconds." confirmLabel="Delete" onConfirm={() => library.remove(library.selected)} onClose={() => setDialog(null)} />}
    </CShell>
  );
}

export function Folders({ state }) {
  const { go } = useProto();
  const library = useLibrary(state);
  const [dialog, setDialog] = useState(null);
  return (
    <CShell>
      <CHeading eyebrow="Notebooks" title="One notebook per course" action={<Button size="lg" onClick={() => setDialog({ type: 'new' })}><Plus aria-hidden="true" />New notebook</Button>}>Group the PDFs from a course, a project or an exam. Each notebook gets its own colour on your shelf.</CHeading>
      {library.loading ? <div role="status" aria-label="Loading notebooks" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(index => <Shimmer key={index} className="h-40 rounded-lg" />)}</div>
        : library.error ? <CError>Your notebooks couldn’t load.</CError>
        : library.folders.length === 0 ? (
          <button type="button" onClick={() => setDialog({ type: 'new' })} className="flex min-h-48 w-full max-w-sm flex-col items-start justify-end rounded-lg border-2 border-dashed border-foreground/15 p-6 text-left hover:border-primary">
            <Plus className="size-6 text-primary" aria-hidden="true" /><span className="mt-4 font-display text-xl">Start your first notebook</span><span className="mt-1 text-sm text-muted-foreground">Try the course you’re studying this week.</span>
          </button>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {library.folders.map(folder => (
              <Notebook key={folder.id} folder={folder} onOpen={() => go('files')}>
                <div className="absolute right-2 top-2">
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${folder.name}`} className="text-muted-foreground"><MoreHorizontal /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end"><DropdownMenuItem className="min-h-10" onSelect={() => setDialog({ type: 'rename', folder })}>Rename</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="min-h-10" variant="destructive" onSelect={() => setDialog({ type: 'delete', folder })}>Delete</DropdownMenuItem></DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </Notebook>
            ))}
            <button type="button" onClick={() => setDialog({ type: 'new' })} className="flex min-h-40 flex-col items-center justify-center rounded-lg border-2 border-dashed border-foreground/15 text-sm text-muted-foreground hover:border-primary hover:text-primary"><Plus className="mb-2 size-5" aria-hidden="true" />New notebook</button>
          </div>
        )}
      {dialog?.type === 'new' && <NameDialog title="New notebook" label="Name" submitLabel="Create" onSubmit={library.createFolder} onClose={() => setDialog(null)} />}
      {dialog?.type === 'rename' && <NameDialog title="Rename notebook" label="Name" initial={dialog.folder.name} submitLabel="Save" onSubmit={(name) => library.renameFolder(dialog.folder.id, name)} onClose={() => setDialog(null)} />}
      {dialog?.type === 'delete' && <ConfirmDialog title={`Delete “${dialog.folder.name}”?`} description={`The ${dialog.folder.items} PDFs inside are deleted too. This can’t be undone.`} confirmLabel="Delete notebook and PDFs" onConfirm={() => library.deleteFolder(dialog.folder.id)} onClose={() => setDialog(null)} />}
    </CShell>
  );
}
