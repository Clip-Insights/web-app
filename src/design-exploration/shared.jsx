/* eslint-disable react/prop-types, react-refresh/only-export-components -- throwaway prototype code, removed once a direction is chosen */
import { createContext, useContext, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { files as baseFiles, heavyFiles, manyFiles, folders as baseFolders, manyFolders, NOW } from './fixtures';

// --- Prototype navigation -------------------------------------------------
// Variants render inside an iframe. Clicking a nav item in a prototype asks the
// exploration shell to switch page, keeping the same direction and viewport.
export const ProtoContext = createContext({ go: () => {}, page: '', state: '' });
export const useProto = () => useContext(ProtoContext);

export function ProtoLink({ to, className, children, ...rest }) {
  const { go } = useProto();
  return <a href={`#${to}`} onClick={(event) => { event.preventDefault(); go(to); }} className={className} {...rest}>{children}</a>;
}

// --- Formatting -----------------------------------------------------------
export const title = (name) => name.replace(/\.pdf$/i, '');
export const formatSize = (bytes) => bytes >= 1024 * 1024 * 1024 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
export const formatStorage = (mb) => mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
export const formatDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
export const shortDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
// Calendar days, so something saved yesterday evening reads "Yesterday", not "Today".
const midnight = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const daysSince = (iso) => Math.round((midnight(NOW) - midnight(new Date(iso))) / 86_400_000);
export const relativeDay = (iso) => {
  const days = daysSince(iso);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return shortDate(iso);
};
export const recencyGroup = (iso) => {
  const days = daysSince(iso);
  if (days < 7) return 'This week';
  if (days < 30) return 'Earlier this month';
  return 'Older';
};
export const groupBy = (items, key) => items.reduce((groups, item) => {
  const group = key(item);
  const existing = groups.find(entry => entry.group === group);
  if (existing) existing.items.push(item); else groups.push({ group, items: [item] });
  return groups;
}, []);
export const greeting = () => {
  const hour = NOW.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
};

// --- Library state --------------------------------------------------------
// Local stand-in for the real Files/Folders handlers (rename, move, delete,
// upload) so each direction's interactions can be tried end to end.
export const SORTS = {
  latest: { label: 'Newest first', fn: (a, b) => new Date(b.created_date) - new Date(a.created_date) },
  oldest: { label: 'Oldest first', fn: (a, b) => new Date(a.created_date) - new Date(b.created_date) },
  name: { label: 'Name A–Z', fn: (a, b) => a.name.localeCompare(b.name) },
  size: { label: 'Largest first', fn: (a, b) => b.size - a.size },
};

export function useLibrary(state, { folderId = null } = {}) {
  const [files, setFiles] = useState(() => state === 'empty' || state === 'new' ? [] : state === 'large' ? manyFiles : state === 'limit' ? [...baseFiles, ...heavyFiles] : baseFiles);
  const [folders, setFolders] = useState(() => state === 'empty' || state === 'new' ? [] : state === 'many' || state === 'large' ? manyFolders : baseFolders);
  const [query, setQuery] = useState(state === 'noresults' ? 'thermodynamics' : '');
  const [sort, setSort] = useState('latest');
  const [folder, setFolder] = useState(folderId);
  const [selected, setSelected] = useState([]);
  const [uploadError, setUploadError] = useState(state === 'uploadError' ? 'This file exceeds your plan’s 10 MB per-file limit. Choose a smaller PDF, or upgrade for 25 MB files.' : '');

  const visible = useMemo(() => files
    .filter(file => folder == null || (folder === 'none' ? !file.folder_id : file.folder_id === folder))
    .filter(file => file.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort(SORTS[sort].fn), [files, folder, query, sort]);

  const folderName = (id) => folders.find(entry => entry.id === id)?.name;
  const toggle = (id) => setSelected(list => list.includes(id) ? list.filter(item => item !== id) : [...list, id]);
  const rename = (id, name) => {
    setFiles(list => list.map(file => file.id === id ? { ...file, name: /\.pdf$/i.test(name) ? name : `${name}.pdf` } : file));
    toast.success('File renamed');
  };
  const remove = (ids) => {
    const removed = files.filter(file => ids.includes(file.id));
    setFiles(list => list.filter(file => !ids.includes(file.id)));
    setSelected([]);
    toast(`${ids.length} ${ids.length === 1 ? 'file' : 'files'} deleted`, {
      action: { label: 'Undo', onClick: () => setFiles(list => [...list, ...removed]) },
    });
  };
  const move = (ids, folderTarget) => {
    setFiles(list => list.map(file => ids.includes(file.id) ? { ...file, folder_id: folderTarget } : file));
    setSelected([]);
    toast.success(`Moved to ${folderTarget ? folderName(folderTarget) : 'No folder'}`);
  };
  const upload = (name = 'New study notes.pdf', sizeMb = 2.1) => {
    if (sizeMb > 10) { setUploadError('This file exceeds your plan’s 10 MB per-file limit. Choose a smaller PDF, or upgrade for 25 MB files.'); return; }
    setUploadError('');
    setFiles(list => [{ id: Date.now(), name, folder_id: folder && folder !== 'none' ? folder : null, size: sizeMb * 1024 * 1024, created_date: NOW.toISOString(), path: '#' }, ...list]);
    toast.success('PDF uploaded');
  };
  const createFolder = (name) => {
    const created = { id: `new-${Date.now()}`, name, items: 0, size: 0, created_date: NOW.toISOString(), tone: 'blue' };
    setFolders(list => [...list, created]);
    toast.success(`Folder “${name}” created`);
    return created;
  };
  const renameFolder = (id, name) => { setFolders(list => list.map(entry => entry.id === id ? { ...entry, name } : entry)); toast.success('Folder renamed'); };
  const deleteFolder = (id) => {
    setFolders(list => list.filter(entry => entry.id !== id));
    setFiles(list => list.filter(file => file.folder_id !== id));
    if (folder === id) setFolder(null);
    toast('Folder deleted');
  };
  // Folder counts derived from the files, so they stay right after moves.
  const foldersWithCounts = folders.map(entry => {
    const inside = files.filter(file => file.folder_id === entry.id);
    return inside.length || !entry.items ? { ...entry, items: inside.length, size: inside.reduce((sum, file) => sum + file.size, 0) || entry.size } : entry;
  });

  return {
    files, visible, folders: foldersWithCounts, query, setQuery, sort, setSort, folder, setFolder, folderName,
    selected, setSelected, toggle, rename, remove, move, upload, uploadError, setUploadError, createFolder, renameFolder, deleteFolder,
    loading: state === 'loading', error: state === 'error',
  };
}

// --- Small shared marks ---------------------------------------------------
export function PdfGlyph({ className = 'size-9' }) {
  return <span aria-hidden="true" className={`relative inline-flex shrink-0 items-end justify-center rounded-md bg-destructive/10 pb-1 text-[9px] font-bold tracking-wide text-destructive ${className}`}>
    <span className="absolute right-0 top-0 size-2.5 rounded-bl-sm bg-destructive/20" />PDF
  </span>;
}

export function Kbd({ children }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border bg-card px-1 font-sans text-[11px] font-medium text-muted-foreground">{children}</kbd>;
}

export function Meter({ value, max, className = '', tone }) {
  const fraction = max > 0 ? Math.min(1, value / max) : 0;
  const color = tone || (fraction >= 1 ? 'bg-destructive' : fraction >= 0.8 ? 'bg-warning' : 'bg-primary');
  return <span aria-hidden="true" className={`block h-1.5 overflow-hidden rounded-full bg-muted ${className}`}><span className={`block h-full rounded-full ${color}`} style={{ width: `${fraction * 100}%` }} /></span>;
}

export function Shimmer({ className = '' }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-md bg-muted motion-reduce:animate-none ${className}`} />;
}

export function GoogleMark({ className = 'size-[18px]' }) {
  return <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>;
}
