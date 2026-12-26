const NO_FOLDER = new Set(['', '-1', '0', 'null', 'undefined', '00000000-0000-0000-0000-000000000000']);

export const UNFILED = 'unfiled';

export const isUnfiled = (file) => file.folder_id == null || NO_FOLDER.has(String(file.folder_id));

export const sameId = (a, b) => a != null && b != null && String(a) === String(b);

export function filesInView(files, view) {
  if (view == null) return files;
  if (view === UNFILED) return files.filter(isUnfiled);
  return files.filter((file) => sameId(file.folder_id, view));
}

export const SORTS = {
  name: {
    label: 'Name',
    direction: 'ascending',
    compare: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  },
  latest: {
    label: 'Saved',
    direction: 'descending',
    compare: (a, b) => new Date(b.created_date) - new Date(a.created_date),
  },
  size: { label: 'Size', direction: 'descending', compare: (a, b) => (b.size || 0) - (a.size || 0) },
};

export function visibleFiles(files, { view = null, query = '', sort = 'latest' } = {}) {
  const needle = query.trim().toLowerCase();
  const shown = filesInView(files, view).filter((file) => !needle || file.name.toLowerCase().includes(needle));
  return [...shown].sort(SORTS[sort]?.compare ?? SORTS.latest.compare);
}

export const fileTitle = (name = '') => name.replace(/\.pdf$/i, '');

export function namedFiles(files, shown = 2) {
  const titles = files.map((file) => `“${fileTitle(file.name)}”`);
  if (titles.length <= shown)
    return titles.length > 1 ? `${titles.slice(0, -1).join(', ')} and ${titles.at(-1)}` : (titles[0] ?? '');
  return `${titles.slice(0, shown).join(', ')} and ${titles.length - shown} more`;
}

export function withExtension(newTitle, originalName) {
  const match = /\.[a-z0-9]+$/i.exec(originalName);
  return match && !newTitle.toLowerCase().endsWith(match[0].toLowerCase()) ? `${newTitle}${match[0]}` : newTitle;
}

export function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value)) return '—';
  if (value >= 1024 ** 3) return `${(value / 1024 ** 3).toFixed(1)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(value / 1024))} KB`;
}

export function formatShortDate(iso) {
  const date = new Date(iso ?? NaN);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatLongDate(iso) {
  const date = new Date(iso ?? NaN);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const TONES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];
export function withTones(folders) {
  const made = (folder) => new Date(folder.created_date ?? 0).getTime() || 0;
  const order = [...folders].sort(
    (a, b) => made(a) - made(b) || String(a.id).localeCompare(String(b.id), undefined, { numeric: true })
  );
  return folders.map((folder) => ({ ...folder, tone: TONES[order.indexOf(folder) % TONES.length] }));
}

export class FolderNameTakenError extends Error {
  constructor(name) {
    super(`You already have a folder called “${name}”. Choose another name.`);
    this.name = 'FolderNameTakenError';
  }
}

export function assertFolderNameFree(folders, name, renamedId = null) {
  const key = (value) => value.trim().toLowerCase();
  const taken = folders.find((folder) => !sameId(folder.id, renamedId) && key(folder.name) === key(name));
  if (taken) throw new FolderNameTakenError(taken.name.trim());
}

export const DRAG_TYPE = 'application/x-clip-files';
export const isFileDrag = (event) => Array.from(event.dataTransfer?.types ?? []).includes(DRAG_TYPE);
export function draggedIds(event) {
  try {
    const ids = JSON.parse(event.dataTransfer.getData(DRAG_TYPE) || '[]');
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export function storageBreakdown(folders, files) {
  const unfiledFiles = files.filter(isUnfiled);
  const unfiled = {
    items: unfiledFiles.length,
    size: unfiledFiles.reduce((sum, file) => sum + (Number(file.size) || 0), 0),
  };
  const total = folders.reduce((sum, folder) => sum + (folder.size || 0), unfiled.size);
  return { unfiled, total };
}

export function sharePercent(size, total) {
  if (!(size > 0) || !(total > 0)) return 0;
  return Math.max(1, Math.round((size / total) * 100));
}
