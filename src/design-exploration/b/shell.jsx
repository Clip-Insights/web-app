/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useEffect, useMemo, useState } from 'react';
import { CreditCard, FileText, Folder, FolderPlus, Gauge, Keyboard, Library, LogOut, Menu, Search, Settings, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Kbd, ProtoLink, title, useProto } from '../shared';
import { AllowanceLine } from './usage';
import { files as fixtureFiles, folders as fixtureFolders, storageFor, toneVar, usageFor, user } from '../fixtures';

// Direction B: a persistent sidebar that *is* the library's folder tree, a
// command palette for everything, and live allowances always in view.
export function BShell({ children, library, crumbs = [], actions, onDropToFolder, onCommand, usageState = 'populated', showUsage = true }) {
  const { page, go } = useProto();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [dropTarget, setDropTarget] = useState(null);
  const folders = library?.folders ?? fixtureFolders;
  const activeFolder = library?.folder ?? null;
  const usage = usageFor(usageState);
  const storage = storageFor(usageState);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen(open => !open); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItem = (to, label, Icon, active, extra) => (
    <ProtoLink to={to} aria-current={active ? 'page' : undefined} onClick={() => setNavOpen(false)}
      className="flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] text-sidebar-foreground/80 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground">
      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span className="truncate">{label}</span>{extra}
    </ProtoLink>
  );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-12 items-center justify-between px-3">
        <img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-5 w-auto" />
        <button type="button" onClick={() => setNavOpen(false)} className="lg:hidden" aria-label="Close navigation"><X className="size-4" /></button>
      </div>
      <div className="px-2">
        <button type="button" onClick={() => setPaletteOpen(true)} className="flex h-8 w-full items-center gap-2 rounded-md border bg-background px-2 text-[13px] text-muted-foreground hover:text-foreground">
          <Search className="size-3.5" aria-hidden="true" /><span className="flex-1 text-left">Search or jump to…</span><Kbd>Ctrl K</Kbd>
        </button>
      </div>
      <nav aria-label="Workspace" className="mt-3 flex-1 overflow-y-auto px-2">
        <div className="space-y-0.5">
          {navItem('dashboard', 'Overview', Gauge, page === 'dashboard')}
          {navItem('files', 'All files', Library, page === 'files' && activeFolder == null, <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">{library?.files.length ?? fixtureFiles.length}</span>)}
        </div>
        <div className="mt-5 flex items-center justify-between px-2">
          <ProtoLink to="folders" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">Folders</ProtoLink>
          <button type="button" aria-label="New folder" onClick={() => onCommand?.('newFolder')} className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"><FolderPlus className="size-3.5" /></button>
        </div>
        <ul className="mt-1 space-y-0.5">
          {folders.map(folder => (
            <li key={folder.id}
              onDragOver={(event) => { if (onDropToFolder) { event.preventDefault(); setDropTarget(folder.id); } }}
              onDragLeave={() => setDropTarget(null)}
              onDrop={(event) => { event.preventDefault(); setDropTarget(null); onDropToFolder?.(folder.id, event); }}>
              <button type="button" aria-current={page === 'files' && activeFolder === folder.id ? 'page' : undefined}
                onClick={() => { if (library && page === 'files') library.setFolder(folder.id); else go('files'); setNavOpen(false); }}
                className={`flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-sidebar-foreground/80 hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground ${dropTarget === folder.id ? 'bg-secondary ring-2 ring-primary' : ''}`}>
                <Folder className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" style={{ color: toneVar[folder.tone] }} /><span className="min-w-0 flex-1 truncate">{folder.name}</span><span className="text-[11px] tabular-nums text-muted-foreground">{folder.items}</span>
              </button>
            </li>
          ))}
          {library && <li><button type="button" aria-current={page === 'files' && activeFolder === 'none' ? 'page' : undefined} onClick={() => library.setFolder('none')} className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground"><FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />Not in a folder</button></li>}
        </ul>
      </nav>
      <div className="border-t px-3 py-3">
        {showUsage && <div className="space-y-3 text-[12px]">
          <AllowanceLine label="Summaries" row={{ used: usage.summary.used, limit: usage.summary.limit, left: usage.summary.remaining, resets: usage.summary.resets_at }} />
          <AllowanceLine label="Chat" row={{ used: usage.chat.used, limit: usage.chat.limit, left: usage.chat.remaining, resets: usage.chat.resets_at }} />
          <AllowanceLine label="Storage" row={{ used: storage.usedMb, limit: storage.totalMb, left: Math.round((storage.totalMb - storage.usedMb) * 10) / 10, unit: 'MB' }} />
        </div>}
        <ProtoLink to="pricing" className={`flex items-center justify-between rounded-md bg-secondary px-2.5 py-1.5 text-[12px] font-medium text-secondary-foreground hover:bg-secondary/70 ${showUsage ? 'mt-3' : ''}`}>Free plan<span>Upgrade →</span></ProtoLink>
        <div className="mt-2 space-y-0.5">
          {navItem('settings', user.name, Settings, page === 'settings')}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-[13px] text-foreground">
      <aside className="hidden w-60 shrink-0 border-r bg-sidebar lg:block">{sidebar}</aside>
      {navOpen && <div className="fixed inset-0 z-40 lg:hidden"><button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/20" onClick={() => setNavOpen(false)} /><aside className="relative h-full w-72 border-r bg-sidebar shadow-xl">{sidebar}</aside></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-card px-3 sm:px-4">
          <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label="Open navigation" onClick={() => setNavOpen(true)}><Menu /></Button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
            {crumbs.map((crumb, index) => <span key={crumb} className="flex min-w-0 items-center gap-1.5">{index > 0 && <span className="text-muted-foreground/60">/</span>}<span className={`truncate ${index === crumbs.length - 1 ? 'font-medium' : 'text-muted-foreground'}`}>{crumb}</span></span>)}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">{actions}<Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label="Search" onClick={() => setPaletteOpen(true)}><Search /></Button></div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} folders={folders} files={library?.files ?? fixtureFiles} onCommand={onCommand} />}
    </div>
  );
}

function CommandPalette({ onClose, folders, files, onCommand }) {
  const { go } = useProto();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [
      ...[['Upload a PDF', Upload, () => onCommand ? onCommand('upload') : go('files'), 'U'], ['New folder', FolderPlus, () => onCommand ? onCommand('newFolder') : go('folders'), 'N'], ['Plans & billing', CreditCard, () => go('pricing')], ['Account settings', Settings, () => go('settings')], ['Keyboard shortcuts', Keyboard, () => onCommand?.('shortcuts'), '?'], ['Sign out', LogOut, () => go('login')]].map(([label, icon, run, key]) => ({ group: 'Actions', label, icon, run, key })),
      ...folders.map(folder => ({ group: 'Folders', label: folder.name, icon: Folder, run: () => go('files'), meta: `${folder.items} files` })),
      ...files.map(file => ({ group: 'Files', label: title(file.name), icon: FileText, run: () => {}, meta: folders.find(folder => folder.id === file.folder_id)?.name })),
    ];
    return (q ? all.filter(item => item.label.toLowerCase().includes(q)) : all.filter(item => item.group !== 'Files' || files.indexOf(files.find(file => title(file.name) === item.label)) < 5)).slice(0, 12);
  }, [query, folders, files, go, onCommand]);
  const run = (item) => { onClose(); item.run(); };
  let lastGroup = null;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false} aria-describedby={undefined} className="top-[20%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Search and commands</DialogTitle>
        <div className="flex items-center gap-2 border-b px-4"><Search className="size-4 text-muted-foreground" aria-hidden="true" />
          <input autoFocus role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={`palette-${active}`} value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setActive((active + 1) % items.length); } if (event.key === 'ArrowUp') { event.preventDefault(); setActive((active - 1 + items.length) % items.length); } if (event.key === 'Enter' && items[active]) run(items[active]); }}
            placeholder="Search files, folders and actions" className="h-12 flex-1 bg-transparent text-sm outline-none" /><Kbd>Esc</Kbd></div>
        <ul id="palette-list" role="listbox" className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">No matches for “{query}”</li>}
          {items.map((item, index) => {
            const header = item.group !== lastGroup ? item.group : null; lastGroup = item.group;
            return (
              <li key={`${item.group}-${item.label}`} role="presentation">
                {header && <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">{header}</p>}
                <div id={`palette-${index}`} role="option" aria-selected={index === active} onMouseMove={() => setActive(index)} onClick={() => run(item)}
                  className="flex h-9 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm aria-selected:bg-muted">
                  <item.icon className="size-4 text-muted-foreground" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.meta && <span className="truncate text-xs text-muted-foreground">{item.meta}</span>}{item.key && <Kbd>{item.key}</Kbd>}
                </div>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

export function ShortcutSheet({ onClose }) {
  const rows = [['Ctrl K', 'Search and commands'], ['/', 'Filter this list'], ['U', 'Upload a PDF'], ['N', 'New folder'], ['J / K', 'Next / previous file'], ['X', 'Select file'], ['Enter', 'Open file'], ['E', 'Rename'], ['M', 'Move to folder'], ['Delete', 'Delete (with undo)'], ['Esc', 'Clear selection']];
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="p-5 sm:max-w-sm">
        <DialogTitle className="text-base font-semibold">Keyboard shortcuts</DialogTitle>
        <dl className="mt-2 divide-y text-sm">{rows.map(([key, label]) => <div key={key} className="flex items-center justify-between py-2"><dt className="text-muted-foreground">{label}</dt><dd><Kbd>{key}</Kbd></dd></div>)}</dl>
      </DialogContent>
    </Dialog>
  );
}

export function BError({ children }) {
  return <div role="alert" className="m-4 flex items-center justify-between gap-3 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-[13px]"><span>{children}</span><Button size="sm" variant="outline">Retry</Button></div>;
}
