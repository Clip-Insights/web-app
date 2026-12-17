import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router';
import { BookOpen, Check, CreditCard, FileText, Folder, FolderPlus, LayoutDashboard, Library, PanelLeft, Settings, Upload } from 'lucide-react';
import { defaultFilter } from 'cmdk';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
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
// With nothing typed, show only the newest files; typing searches all of them.
const RECENT = 5;
// Each item's value starts with a unique key ("file-12", "page"), so two files
// with the same name stay distinct. Search only the words after it.
const filter = (value, search, keywords) => defaultFilter(value.replace(/^\S+\s/, ''), search, keywords);

/**
 * Jump to any page, folder or file by name. A file opens in the library, as a
 * click on its name does.
 */
export default function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const library = useLibrary();
  const [search, setSearch] = useState('');
  const { toggleSidebar } = useSidebar();
  const theme = useThemePreference();
  const folders = useMemo(() => [...(library?.folders ?? [])].sort(
    (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  ), [library?.folders]);

  useEffect(() => { if (!open) setSearch(''); }, [open]);

  const folderName = useMemo(() => {
    const names = new Map((library?.folders ?? []).map(folder => [String(folder.id), folder.name]));
    return (file) => names.get(String(file.folder_id)) ?? null;
  }, [library?.folders]);

  const files = useMemo(() => {
    const all = [...(library?.files ?? [])].sort((a, b) => String(b.created_date ?? '').localeCompare(String(a.created_date ?? '')));
    return search.trim() ? all : all.slice(0, RECENT);
  }, [library?.files, search]);

  const run = (action) => { onOpenChange(false); action(); };
  const loading = library?.status === 'loading';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Find a page, folder, file or action. Use the arrow keys to choose and Enter to open.</DialogDescription>
        <Command loop filter={filter}>
          <CommandInput placeholder="Search files, folders and actions…" value={search} onValueChange={setSearch} aria-label="Search files, folders and actions" />
          <CommandList>
            <CommandEmpty>Nothing matches “{search.trim()}”.</CommandEmpty>

            <CommandGroup heading="Actions">
              <CommandItem value="action Upload PDF" disabled={library?.status !== 'ready'} onSelect={() => run(() => navigate('/files?action=upload'))}>
                <Upload aria-hidden="true" /><span>Upload PDF</span>
              </CommandItem>
              <CommandItem value="action New folder create" disabled={!library} onSelect={() => run(() => navigate('/files?action=new-folder'))}>
                <FolderPlus aria-hidden="true" /><span>New folder</span>
              </CommandItem>
              {THEME_OPTIONS.map(({ value, label, Icon }) => (
                <CommandItem key={value} value={`action Theme: ${label}`} onSelect={() => run(() => setTheme(value))}>
                  <Icon aria-hidden="true" /><span>Theme: {label}</span>
                  {theme === value && <><Check className="ml-auto text-primary" aria-hidden="true" /><span className="sr-only">Current theme</span></>}
                </CommandItem>
              ))}
              <CommandItem value="action Toggle sidebar" onSelect={() => run(toggleSidebar)}>
                <PanelLeft aria-hidden="true" /><span>Toggle sidebar</span>
              </CommandItem>
              <CommandItem value="action Settings" keywords={['account']} onSelect={() => run(() => navigate('/settings'))}>
                <Settings aria-hidden="true" /><span>Settings</span>
              </CommandItem>
              <CommandItem value="action Pricing" keywords={['plans', 'billing']} onSelect={() => run(() => navigate('/pricing'))}>
                <CreditCard aria-hidden="true" /><span>Pricing</span>
              </CommandItem>
            </CommandGroup>

            {files.length > 0 && (
              <CommandGroup heading={search.trim() ? 'Files' : 'Recent files'}>
                {files.map(file => (
                  <CommandItem key={file.id} value={`file-${file.id} ${file.name}`} keywords={[folderName(file) ?? '']} onSelect={() => run(() => navigate(`/files?file=${encodeURIComponent(file.id)}`))}>
                    <FileText aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{fileTitle(file.name)}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{folderName(file) ?? 'Not in a folder'}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {loading && <CommandGroup heading="Files"><CommandItem disabled value="loading-files">Loading your files…</CommandItem></CommandGroup>}

            {(folders.length > 0 || library?.unfiledCount > 0) && (
              <CommandGroup heading="Folders">
                {folders.map(folder => (
                  <CommandItem key={folder.id} value={`folder-${folder.id} ${folder.name}`} onSelect={() => run(() => navigate(`/files/${folder.id}`))}>
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-primary" style={{ backgroundColor: folder.tone }} />
                    <span className="truncate">{folder.name}</span>
                  </CommandItem>
                ))}
                {library.unfiledCount > 0 && (
                  <CommandItem value="folder-unfiled Not in a folder" onSelect={() => run(() => navigate(`/files/${UNFILED}`))}>
                    <FileText aria-hidden="true" /><span>Not in a folder</span>
                  </CommandItem>
                )}
              </CommandGroup>
            )}

            <CommandGroup heading="Pages">
              {PAGES.map(({ to, label, icon: Icon }) => (
                <CommandItem key={to} value={`page ${label}`} onSelect={() => run(() => navigate(to))}>
                  <Icon aria-hidden="true" /><span>{label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          <div aria-hidden="true" className="hidden flex-wrap gap-x-4 gap-y-1 border-t px-4 py-2 text-xs text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:flex">
            <span>↑↓ to move</span><span>↵ to open</span><span>Esc to close</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

CommandPalette.propTypes = { open: PropTypes.bool.isRequired, onOpenChange: PropTypes.func.isRequired };
