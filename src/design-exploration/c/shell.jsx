/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { BookMarked, CircleHelp, CreditCard, LayoutGrid, Menu, NotebookTabs, Settings, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProtoLink, formatSize, relativeDay, title, useProto } from '../shared';
import { toneVar, user } from '../fixtures';

// Direction C: a dark "ink" rail, a paper canvas and editorial serif type.
// PDFs are shown as covers and folders as coloured notebooks, so the library
// reads like a shelf of study material rather than a file system.
const NAV = [
  { to: 'dashboard', label: 'Desk', icon: LayoutGrid },
  { to: 'files', label: 'Shelf', icon: BookMarked },
  { to: 'folders', label: 'Notebooks', icon: NotebookTabs },
  { to: 'pricing', label: 'Plans', icon: CreditCard },
];

export function CShell({ children }) {
  const { page } = useProto();
  const [open, setOpen] = useState(false);
  const rail = (
    <div className="ink-surface flex h-full flex-col bg-[var(--ink)] text-[var(--ink-text)]">
      <div className="flex h-16 items-center justify-between px-5">
        <span className="flex items-center gap-2.5"><img src="/Logo/logo-dark.svg" alt="" className="size-7" /><span className="font-display text-lg">Clip Insights</span></span>
        <button type="button" className="lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X className="size-5" /></button>
      </div>
      <nav aria-label="Main" className="mt-4 flex-1 space-y-1 px-3">
        {NAV.map(item => (
          <ProtoLink key={item.to} to={item.to} aria-current={page === item.to ? 'page' : undefined} onClick={() => setOpen(false)}
            className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm text-[var(--ink-muted)] outline-none hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)] focus-visible:ring-2 focus-visible:ring-primary aria-[current=page]:bg-[var(--ink-raised)] aria-[current=page]:text-[var(--ink-text)]">
            <item.icon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />{item.label}
            {page === item.to && <span className="ml-auto size-1.5 rounded-full bg-primary" aria-hidden="true" />}
          </ProtoLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-[var(--ink-line)] p-3">
        <ProtoLink to="get-started" className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-[var(--ink-muted)] hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)]"><CircleHelp className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />How it works</ProtoLink>
        <ProtoLink to="settings" aria-current={page === 'settings' ? 'page' : undefined} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-[var(--ink-raised)] aria-[current=page]:bg-[var(--ink-raised)]">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary font-display text-sm">M</span>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm">{user.name}</span><span className="block text-xs text-[var(--ink-muted)]">Free plan</span></span>
          <Settings className="size-4 text-[var(--ink-muted)]" aria-hidden="true" />
        </ProtoLink>
      </div>
    </div>
  );
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{rail}</aside>
      {open && <div className="fixed inset-0 z-40 lg:hidden"><button type="button" className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} /><aside className="relative h-full w-72">{rail}</aside></div>}
      <div className="paper-grain min-w-0 flex-1">
        <header className="ink-surface flex h-14 items-center gap-3 bg-[var(--ink)] px-4 text-[var(--ink-text)] lg:hidden">
          <Button variant="ghost" size="icon" className="text-[var(--ink-text)] hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)]" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></Button>
          <span className="font-display text-lg">Clip Insights</span>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10 sm:py-12">{children}</main>
      </div>
    </div>
  );
}

export function CHeading({ eyebrow, title: heading, children, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-4xl font-medium leading-[1.1] tracking-tight sm:text-[44px]">{heading}</h1>
        {children && <p className="mt-3 max-w-xl text-[15px] leading-7 text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  );
}

// A PDF as a paper cover. Colour comes from its folder so a course is
// recognisable at a glance; no thumbnail generation is needed.
export function Cover({ file, folder, selected, onSelect, actions, compact = false }) {
  const tone = folder ? toneVar[folder.tone] || toneVar.blue : 'var(--muted-foreground)';
  return (
    <article className={`group relative flex aspect-[3/4] flex-col overflow-hidden rounded-md bg-card shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_24px_-12px_rgb(0_0_0/0.18)] ring-1 transition-transform hover:-translate-y-1 motion-reduce:transition-none ${selected ? 'ring-2 ring-primary' : 'ring-foreground/10'}`}>
      <span aria-hidden="true" className="h-2 shrink-0" style={{ background: tone }} />
      <a href={file.path} className="flex flex-1 flex-col p-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="truncate text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ color: folder ? tone : undefined }}>{folder?.name || 'Loose notes'}</span>
        <span className={`mt-2 line-clamp-3 font-display leading-snug hyphens-auto ${compact ? 'text-base' : 'text-[17px]'}`} lang="en" title={file.name}>{title(file.name)}</span>
        {/* Suggests the captured frame + notes inside, without claiming a real thumbnail. */}
        <span aria-hidden="true" className="mt-3 flex min-h-4 flex-1 flex-col pb-3"><span className="mb-2 block min-h-0 flex-1 rounded-sm" style={{ background: `color-mix(in oklch, ${tone} 14%, var(--muted))` }} /><span className="block space-y-1.5 opacity-70">{[85, 100].map(width => <span key={width} className="block h-1 rounded-full bg-muted" style={{ width: `${width}%` }} />)}</span></span>
        <span className="flex justify-between text-[11px] text-muted-foreground"><span>{relativeDay(file.created_date)}</span><span>{formatSize(file.size)}</span></span>
      </a>
      {onSelect && <label className={`absolute right-2 top-4 flex size-7 items-center justify-center rounded-full bg-card/90 shadow-sm ${selected ? '' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'}`}><input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select ${title(file.name)}`} className="size-4 accent-primary" /></label>}
      {actions}
    </article>
  );
}

export function Notebook({ folder, onOpen, children }) {
  const tone = toneVar[folder.tone] || toneVar.blue;
  return (
    <article className="group relative flex min-h-40 overflow-hidden rounded-lg bg-card shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_30px_-16px_rgb(0_0_0/0.25)] ring-1 ring-foreground/10">
      <span aria-hidden="true" className="w-3 shrink-0" style={{ background: tone }} />
      <button type="button" onClick={onOpen} className="flex flex-1 flex-col p-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className="font-display text-xl leading-snug">{folder.name}</span>
        <span className="mt-auto pt-6 text-sm text-muted-foreground">{folder.items} {folder.items === 1 ? 'PDF' : 'PDFs'} · {formatSize(folder.size)}</span>
      </button>
      {children}
    </article>
  );
}

export function CError({ children }) {
  return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-5 ring-1 ring-foreground/10"><p className="text-sm text-muted-foreground">{children}</p><Button variant="outline">Try again</Button></div>;
}
