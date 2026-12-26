import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router';
import {
  BookOpen,
  Check,
  CreditCard,
  FileText,
  Folder,
  FolderPlus,
  LayoutDashboard,
  Library,
  PanelLeft,
  Settings,
  Upload,
} from 'lucide-react';
import { defaultFilter } from 'cmdk';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import useLibrary from '../../hooks/useLibrary';
import { useSidebar } from '@/components/ui/sidebar';
import { useThemePreference } from '@/hooks/useTheme';
import { setTheme } from '@/lib/theme';
import { THEME_OPTIONS } from '@/lib/themeOptions';
import { fileTitle, UNFILED } from '@/lib/library';

const PAGES = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/files', label: 'All files', icon: Library },
  { to: '/folders', label: 'Folders', icon: Folder },
  { to: '/get-started', label: 'Get started', icon: BookOpen },
];
const RECENT = 5;
function matchScore({ label, keywords }, query) {
  const name = label.toLowerCase();
  if (name === query) return 3;
  if (name.startsWith(query)) return 2;
  return defaultFilter(name, query, keywords);
}

export default function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const library = useLibrary();
  const [search, setSearch] = useState('');
  const [selection, setSelection] = useState('');
  const { toggleSidebar } = useSidebar();
  const theme = useThemePreference();
  const folders = useMemo(
    () =>
      [...(library?.folders ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
      ),
    [library?.folders]
  );

  const changeSearch = (value) => {
    setSearch(value);
    setSelection('');
  };
  useEffect(() => {
    if (!open) changeSearch('');
  }, [open]);

  const folderName = useMemo(() => {
    const names = new Map((library?.folders ?? []).map((folder) => [String(folder.id), folder.name]));
    return (file) => names.get(String(file.folder_id)) ?? null;
  }, [library?.folders]);

  const files = useMemo(() => {
    const all = [...(library?.files ?? [])].sort((a, b) =>
      String(b.created_date ?? '').localeCompare(String(a.created_date ?? ''))
    );
    return search.trim() ? all : all.slice(0, RECENT);
  }, [library?.files, search]);

  const run = (action) => {
    onOpenChange(false);
    action();
  };
  const query = search.trim().toLowerCase();
  const go = (to) => () => navigate(to);

  const recentItems = files.map((file) => {
    const folder = folderName(file);
    return {
      id: `file-${file.id}`,
      label: fileTitle(file.name),
      icon: FileText,
      keywords: [file.name, folder ?? ''],
      detail: folder ?? 'Not in a folder',
      select: go(`/files?file=${encodeURIComponent(file.id)}`),
    };
  });
  const folderItems = folders.map((folder) => ({
    id: `folder-${folder.id}`,
    label: folder.name,
    tone: folder.tone ?? 'var(--primary)',
    select: go(`/files/${folder.id}`),
  }));
  if (library?.unfiledCount > 0) {
    folderItems.push({ id: 'unfiled', label: 'Not in a folder', icon: FileText, select: go(`/files/${UNFILED}`) });
  }

  const groups = [
    { heading: 'Recent files', items: recentItems },
    ...(library?.status === 'loading'
      ? [{ heading: 'Files', items: [{ id: 'loading', label: 'Loading your files…', disabled: true }] }]
      : []),
    { heading: 'Folders', items: folderItems },
    {
      heading: 'Actions',
      items: [
        {
          id: 'upload',
          label: 'Upload PDF',
          icon: Upload,
          disabled: library?.status !== 'ready',
          select: go('/files?action=upload'),
        },
        {
          id: 'new-folder',
          label: 'New folder',
          icon: FolderPlus,
          keywords: ['create'],
          disabled: !library,
          select: go('/files?action=new-folder'),
        },
        ...THEME_OPTIONS.map(({ value, label, Icon }) => ({
          id: `theme-${value}`,
          label: `Theme: ${label}`,
          icon: Icon,
          currentTheme: theme === value,
          select: () => setTheme(value),
        })),
        { id: 'sidebar', label: 'Toggle sidebar', icon: PanelLeft, select: toggleSidebar },
        { id: 'settings', label: 'Settings', icon: Settings, keywords: ['account'], select: go('/settings') },
        { id: 'pricing', label: 'Pricing', icon: CreditCard, keywords: ['plans', 'billing'], select: go('/pricing') },
      ],
    },
    {
      heading: 'Pages',
      items: PAGES.map(({ to, label, icon }) => ({ id: `page-${to}`, label, icon, select: go(to) })),
    },
  ];
  const items = groups.flatMap((group) => group.items);
  const results = query
    ? items
        .map((item) => ({ item, score: matchScore(item, query) }))
        .filter((result) => result.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((result) => result.item)
    : items;
  const selectable = results.filter((item) => !item.disabled);
  const selected = selectable.find((item) => item.id === selection) ?? selectable[0];

  const renderItem = ({ id, label, icon: Icon, tone, detail, currentTheme, disabled, select }) => (
    <CommandItem key={id} value={id} disabled={disabled} onSelect={select && (() => run(select))}>
      {Icon ? (
        <Icon aria-hidden="true" />
      ) : (
        tone && (
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full bg-primary"
            style={{ backgroundColor: tone }}
          />
        )
      )}
      <span className={detail ? 'min-w-0 flex-1 truncate' : 'truncate'}>{label}</span>
      {detail && <span className="shrink-0 text-xs text-muted-foreground">{detail}</span>}
      {currentTheme && (
        <>
          <Check className="ml-auto text-primary" aria-hidden="true" />
          <span className="sr-only">Current theme</span>
        </>
      )}
    </CommandItem>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">
          Find a page, folder, file or action. Use the arrow keys to choose and Enter to open.
        </DialogDescription>
        <Command loop shouldFilter={false} value={selected?.id ?? ''} onValueChange={setSelection}>
          <CommandInput
            placeholder="Search files, folders and actions…"
            value={search}
            onValueChange={changeSearch}
            aria-label="Search files, folders and actions"
          />
          <CommandList className="max-h-[min(65vh,480px)]">
            {query ? (
              results.length ? (
                results.map(renderItem)
              ) : (
                <div role="status" className="py-8 text-center text-sm text-muted-foreground">
                  Nothing matches “{search.trim()}”.
                </div>
              )
            ) : (
              groups
                .filter((group) => group.items.length)
                .map(({ heading, items }) => (
                  <CommandGroup key={heading} heading={heading}>
                    {items.map(renderItem)}
                  </CommandGroup>
                ))
            )}
          </CommandList>
          <div
            aria-hidden="true"
            className="hidden flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:flex"
          >
            <span>↑↓ to move</span>
            <span>↵ to open</span>
            <span>Esc to close</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

CommandPalette.propTypes = { open: PropTypes.bool.isRequired, onOpenChange: PropTypes.func.isRequired };
