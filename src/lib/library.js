// Pure helpers for the library (files and folders): which files a view shows,
// how they sort, and how they are labelled.

// The backend has used several values for "no folder" over time.
const NO_FOLDER = new Set(['', '-1', '0', 'null', 'undefined', '00000000-0000-0000-0000-000000000000']);

/** The route segment for files that aren't in any folder: /files/unfiled. */
export const UNFILED = 'unfiled';

export const isUnfiled = (file) => file.folder_id == null || NO_FOLDER.has(String(file.folder_id));

export const sameId = (a, b) => a != null && b != null && String(a) === String(b);

/** Files in a view: every file (view null), the unfiled ones, or one folder's. */
export function filesInView(files, view) {
  if (view == null) return files;
  if (view === UNFILED) return files.filter(isUnfiled);
  return files.filter(file => sameId(file.folder_id, view));
}

/** Column sorts. Name reads A to Z; saved date and size read largest first. */
export const SORTS = {
  name: { label: 'Name', direction: 'ascending', compare: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) },
  latest: { label: 'Saved', direction: 'descending', compare: (a, b) => new Date(b.created_date) - new Date(a.created_date) },
  size: { label: 'Size', direction: 'descending', compare: (a, b) => (b.size || 0) - (a.size || 0) },
};

export function visibleFiles(files, { view = null, query = '', sort = 'latest' } = {}) {
  const needle = query.trim().toLowerCase();
  const shown = filesInView(files, view).filter(file => !needle || file.name.toLowerCase().includes(needle));
  return [...shown].sort(SORTS[sort]?.compare ?? SORTS.latest.compare);
}

/** A file's name without its .pdf extension, as people think of it. */
export const fileTitle = (name = '') => name.replace(/\.pdf$/i, '');

/** “A”, “B” and 3 more: what a bulk action will touch, named so nobody has to guess. */
export function namedFiles(files, shown = 2) {
  const titles = files.map(file => `“${fileTitle(file.name)}”`);
  if (titles.length <= shown) return titles.length > 1 ? `${titles.slice(0, -1).join(', ')} and ${titles.at(-1)}` : titles[0] ?? '';
  return `${titles.slice(0, shown).join(', ')} and ${titles.length - shown} more`;
}

/** Keeps the original extension when a file is renamed by its title. */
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
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// Folders have no colour on the server, so each gets one from the chart palette
// in the order it was made: the first five folders never share a colour. The dot
// is a marker only; the folder's name is always shown with it.
const TONES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)'];
export function withTones(folders) {
  const made = (folder) => new Date(folder.created_date ?? 0).getTime() || 0;
  const order = [...folders].sort((a, b) => made(a) - made(b) || String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
  return folders.map(folder => ({ ...folder, tone: TONES[order.indexOf(folder) % TONES.length] }));
}

// Rows dragged from the file table carry their ids, so any folder target (the
// folder bar or the sidebar) can take them.
export const DRAG_TYPE = 'application/x-clip-files';
export const isFileDrag = (event) => Array.from(event.dataTransfer?.types ?? []).includes(DRAG_TYPE);
export function draggedIds(event) {
  try {
    const ids = JSON.parse(event.dataTransfer.getData(DRAG_TYPE) || '[]');
    return Array.isArray(ids) ? ids : [];
  } catch { return []; }
}

/**
 * How the library's space is split: one entry per folder, plus the files that aren't
 * in one, and the total they are all shares of. The dashboard and the Folders page
 * both use it, so their percentages match.
 */
export function storageBreakdown(folders, files) {
  const unfiledFiles = files.filter(isUnfiled);
  const unfiled = { items: unfiledFiles.length, size: unfiledFiles.reduce((sum, file) => sum + (Number(file.size) || 0), 0) };
  const total = folders.reduce((sum, folder) => sum + (folder.size || 0), unfiled.size);
  return { unfiled, total };
}

/** A whole percent of the total. Anything that takes space shows at least 1%. */
export function sharePercent(size, total) {
  if (!(size > 0) || !(total > 0)) return 0;
  return Math.max(1, Math.round((size / total) * 100));
}
