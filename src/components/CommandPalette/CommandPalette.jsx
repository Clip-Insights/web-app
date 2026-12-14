import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router';
import { BookOpen, CreditCard, FileText, Folder, FolderPlus, LayoutDashboard, Library, Settings } from 'lucide-react';
import { defaultFilter } from 'cmdk';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import useLibrary from '../../hooks/useLibrary';
import RenamePopup from '../Cards/RenamePopup';
import { fileTitle, UNFILED } from '@/lib/library';

const PAGES = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/files', label: 'All files', icon: Library },
  { to: '/folders', label: 'Folders', icon: Folder },
  { to: '/pricing', label: 'Plans & billing', icon: CreditCard },
  { to: '/settings', label: 'Account settings', icon: Settings },
  { to: '/get-started', label: 'Get started', icon: BookOpen },
];
// With nothing typed, show only the newest files; typing searches all of them.
const RECENT = 5;
// Each item's value starts with a unique key ("file-12", "page"), so two files
// with the same name stay distinct. Search only the words after it.
const filter = (value, search, keywords) => defaultFilter(value.replace(/^\S+\s/, ''), search, keywords);

/**
 * Jump to any page, folder or file by name. Files open their PDF in a new tab,
 * as they do from the file list.
 */
export default function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const library = useLibrary();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);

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
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <DialogDescription className="sr-only">Find a page, folder or file. Use the arrow keys to choose and Enter to open.</DialogDescription>
          <Command loop filter={filter}>
            <CommandInput placeholder="Search files, folders and pages…" value={search} onValueChange={setSearch} aria-label="Search files, folders and pages" />
            <CommandList>
              <CommandEmpty>Nothing matches “{search.trim()}”.</CommandEmpty>

              {files.length > 0 && (
                <CommandGroup heading={search.trim() ? 'Files' : 'Recent files'}>
                  {files.map(file => (
                    <CommandItem key={file.id} value={`file-${file.id} ${file.name}`} keywords={[folderName(file) ?? '']} onSelect={() => run(() => window.open(file.path, '_blank', 'noopener'))}>
                      <FileText aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{fileTitle(file.name)}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{folderName(file) ?? 'Not in a folder'}</span>
                      <span className="sr-only">(opens in a new tab)</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {loading && <CommandGroup heading="Files"><CommandItem disabled value="loading-files">Loading your files…</CommandItem></CommandGroup>}

              {(library?.folders?.length ?? 0) > 0 && (
                <CommandGroup heading="Folders">
                  {library.folders.map(folder => (
                    <CommandItem key={folder.id} value={`folder-${folder.id} ${folder.name}`} onSelect={() => run(() => navigate(`/files/${folder.id}`))}>
                      <Folder className="text-primary" aria-hidden="true" />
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

              {library && (
                <CommandGroup heading="Actions">
                  <CommandItem value="action New folder create" onSelect={() => run(() => setCreating(true))}>
                    <FolderPlus aria-hidden="true" /><span>New folder</span>
                  </CommandItem>
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      {creating && (
        <RenamePopup fileName="" title="New folder" label="Folder name" submitLabel="Create folder" busyLabel="Creating…"
          onCancel={() => setCreating(false)}
          onRename={async (name) => {
            const folder = await library.createFolder(name);
            setCreating(false);
            if (folder) navigate(`/files/${folder.id}`);
          }} />
      )}
    </>
  );
}

CommandPalette.propTypes = { open: PropTypes.bool.isRequired, onOpenChange: PropTypes.func.isRequired };
