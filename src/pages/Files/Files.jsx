import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { FolderInput, FolderPlus, Keyboard, MoreHorizontal, Search, Trash2, Upload, X } from 'lucide-react';
import { Plane, Stars } from '../../components/Brand/Sketches';
import ExtensionCta from '../../components/Auth/ExtensionCta';
import { GUIDE_URL } from '@/lib/onboarding';
import { Spinner } from '@/components/ui/spinner';
import useLibrary from '../../hooks/useLibrary';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import useFilePins from '../../hooks/useFilePins';
import useFileSelection from '../../hooks/useFileSelection';
import useMediaQuery from '../../hooks/useMediaQuery';
import { downloadFile } from '../../services/fileService';
import PreviewPane from '../../components/Library/PreviewPane';
import { useAccountUsage } from '../../context/useAccountUsage';
import FolderBar from '../../components/Library/FolderBar';
import LibraryTable from '../../components/Library/LibraryTable';
import ShortcutsDialog from '../../components/Library/ShortcutsDialog';
import ConfirmDeleteDialog from '../../components/Cards/ConfirmDeleteDialog';
import MovePopup from '../../components/Cards/MovePopup';
import RenamePopup from '../../components/Cards/RenamePopup';
import LibraryLoadError from '../../components/Cards/LibraryLoadError';
import Notice from '../../components/Feedback/Notice';
import { FileListSkeleton } from '../../components/Loading/Skeletons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Kbd } from '@/components/ui/kbd';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UNFILED, fileTitle, isUnfiled, namedFiles, sameId, visibleFiles, withExtension } from '@/lib/library';
import { cn } from '@/lib/utils';

const SPLIT = '(min-width: 1024px)';
const withoutFile = (params) => {
  const next = new URLSearchParams(params);
  next.delete('file');
  return next;
};
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`;

export default function Files() {
  const { folder_id: param } = useParams();
  const view = param ?? null;
  const library = useLibrary();
  const pins = useFilePins(library.files);
  const plan = useAccountUsage()?.plan?.data;
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('latest');
  const rows = useMemo(() => visibleFiles(library.files, { view, query, sort }), [library.files, view, query, sort]);
  const selection = useFileSelection(rows);
  const [cursor, setCursor] = useState(0);
  const [focusCursor, setFocusCursor] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const openId = searchParams.get('file');
  const split = useMediaQuery(SPLIT);
  const closing = useRef(false);
  const lastOpenId = useRef(openId);
  const [downloading, setDownloading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [moveError, setMoveError] = useState('');
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [dropping, setDropping] = useState(false);
  const filterInput = useRef(null);
  const uploadInput = useRef(null);
  const section = useRef(null);
  const hadDialog = useRef(false);

  const launcherAction = searchParams.get('action');
  const handledLaunch = useRef(null);
  useEffect(() => {
    if (view || !['upload', 'new-folder'].includes(launcherAction) || handledLaunch.current === location.key) return;
    handledLaunch.current = location.key;
    if (launcherAction === 'upload') uploadInput.current?.click();
    else setDialog({ type: 'newFolder', openCreated: true });
    const next = new URLSearchParams(searchParams);
    next.delete('action');
    setSearchParams(next, { replace: true });
  }, [launcherAction, location.key, searchParams, setSearchParams, view]);

  useEffect(() => {
    if (dialog) {
      hadDialog.current = true;
      return undefined;
    }
    if (!hadDialog.current) return undefined;
    hadDialog.current = false;
    const timer = setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body && active.isConnected) return;
      section.current?.querySelector('tbody tr[tabindex="0"]')?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [dialog]);

  const folder = view && view !== UNFILED ? library.folderById(view) : null;
  useDocumentTitle(view === UNFILED ? 'Not in a folder' : folder?.name);
  const missingFolder = library.status === 'ready' && view && view !== UNFILED && !folder && !library.foldersError;
  const heading = view == null ? 'All files' : view === UNFILED ? 'Not in a folder' : (folder?.name ?? 'Folder');
  const inView = view == null ? library.files.length : view === UNFILED ? library.unfiledCount : (folder?.items ?? 0);
  const emptyLibrary =
    library.status === 'ready' &&
    view == null &&
    library.files.length === 0 &&
    library.folders.length === 0 &&
    !library.foldersError;
  const current = rows[Math.min(cursor, rows.length - 1)];
  const openedFile = openId == null ? null : library.files.find((file) => sameId(file.id, openId));
  const openedIndex = rows.findIndex((file) => sameId(file.id, openId));
  const previousFile = openedIndex > 0 ? rows[openedIndex - 1] : null;
  const nextFile = openedIndex >= 0 ? rows[openedIndex + 1] : null;
  const paneOpen = split && Boolean(openedFile) && rows.length > 0;
  const { clear: clearSelection, setIds: setSelectedIds } = selection;
  useEffect(() => {
    if (library.lastMoved)
      setSelectedIds((ids) => ids.filter((id) => !library.lastMoved.some((moved) => sameId(moved, id))));
  }, [library.lastMoved, setSelectedIds]);

  useEffect(() => {
    clearSelection();
    setQuery('');
    setCursor(0);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (cursor > 0 && cursor >= rows.length) setCursor(Math.max(0, rows.length - 1));
  }, [rows.length, cursor]);

  useEffect(() => {
    if (openId == null) return;
    const index = rows.findIndex((file) => sameId(file.id, openId));
    if (index < 0) return;
    setCursor(index);
    section.current?.querySelectorAll('tbody tr')[index]?.scrollIntoView?.({ block: 'nearest' });
  }, [openId, rows]);

  useEffect(() => {
    if (library.status === 'ready' && openId != null && !openedFile) setSearchParams(withoutFile, { replace: true });
  }, [library.status, openId, openedFile, setSearchParams]);

  const openFile = (file) => {
    if (sameId(file.id, openId)) return;
    const params = new URLSearchParams(searchParams);
    params.set('file', file.id);
    setSearchParams(params, openId == null ? { state: { preview: true } } : { replace: true, state: location.state });
  };
  const closeFile = useCallback(() => {
    if (openId == null || closing.current) return;
    closing.current = true;
    if (location.state?.preview) navigate(-1);
    else setSearchParams(withoutFile, { replace: true });
  }, [openId, location.state, navigate, setSearchParams]);

  useEffect(() => {
    const was = lastOpenId.current;
    lastOpenId.current = openId;
    if (was == null || openId != null) return undefined;
    const asked = closing.current;
    closing.current = false;
    const timer = setTimeout(() => {
      const active = document.activeElement;
      if (!asked && active && active !== document.body && active.isConnected) return;
      const all = [...(section.current?.querySelectorAll('tbody tr') ?? [])];
      (all.find((row) => row.dataset.fileId === String(was)) ?? all.find((row) => row.tabIndex === 0))?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, [openId]);

  useEffect(() => {
    if (!paneOpen || dialog || editingId != null) return undefined;
    const onEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target.closest?.('input:not([type=checkbox]), textarea, select, [role=menu], [role=dialog]')) return;
      event.preventDefault();
      closeFile();
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [paneOpen, dialog, editingId, closeFile]);

  const download = async (file) => {
    setDownloading(true);
    try {
      await downloadFile(file);
    } catch {
      toast.error('The file couldn’t be downloaded. You can open it and save it from there.', {
        action: { label: 'Open in new tab', onClick: () => window.open(file.path, '_blank', 'noopener') },
      });
    } finally {
      setDownloading(false);
    }
  };

  const targets = (file) => (selection.selected.length ? selection.selected : file ? [file.id] : []);
  const actionsFor = (file) => [
    { label: 'Rename', onClick: () => setEditingId(file.id) },
    { label: split ? 'Preview' : 'Details', onClick: () => openFile(file) },
    {
      label: 'Move to folder',
      onClick: () => {
        setMoveError('');
        setDialog({ type: 'move', ids: [file.id] });
      },
    },
    ...(pins.canPin ? [{ label: pins.isPinned(file.id) ? 'Unpin' : 'Pin', onClick: () => pins.toggle(file.id) }] : []),
    { label: 'Delete', destructive: true, onClick: () => setDialog({ type: 'delete', ids: [file.id] }) },
  ];

  const uploadFiles = async (list) => {
    const pdfs = [...list];
    if (!pdfs.length) return;
    setUploadError('');
    const destination = folder ? folder.id : null;
    for (const [index, file] of pdfs.entries()) {
      setUploading(pdfs.length - index);
      const problem = await library.upload(file, destination);
      if (problem) {
        setUploadError(pdfs.length > 1 ? `${file.name}: ${problem}` : problem);
        break;
      }
    }
    setUploading(0);
  };

  const moveFiles = async (ids, folderId) => {
    setBusy(true);
    setMoveError('');
    try {
      const result = await library.move(ids, folderId);
      selection.setIds(result.failedIds);
      setDialog(null);
    } catch {
      setMoveError('The files couldn’t be moved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event) => {
    if (dialog || editingId != null || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest('[data-preview-actions]')) return;
    if (
      !event.currentTarget.contains(event.target) ||
      event.target.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=menu], [role=dialog]'
      )
    )
      return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const step = (delta) => {
      event.preventDefault();
      setFocusCursor(true);
      const next = Math.min(rows.length - 1, Math.max(0, cursor + delta));
      setCursor(next);
      if (openId != null && rows[next]) openFile(rows[next]);
    };
    if (key === 'j' || key === 'ArrowDown') step(1);
    else if (key === 'k' || key === 'ArrowUp') step(-1);
    else if (key === '/') {
      event.preventDefault();
      filterInput.current?.focus();
    } else if (key === 'u') {
      event.preventDefault();
      uploadInput.current?.click();
    } else if (key === 'n') {
      event.preventDefault();
      setDialog({ type: 'newFolder' });
    } else if (key === '?') {
      event.preventDefault();
      setDialog({ type: 'shortcuts' });
    } else if (key === 'Escape' && paneOpen) {
      event.preventDefault();
      closeFile();
    } else if (key === 'Escape' && selection.selected.length) {
      event.preventDefault();
      selection.clear();
    } else if (!current) return;
    else if (key === 'x') {
      event.preventDefault();
      selection.select(current.id, { shiftKey: false });
    } else if ((key === 'Enter' || key === ' ') && event.target.tagName === 'TR') {
      event.preventDefault();
      openFile(current);
    } else if (key === 'o') {
      event.preventDefault();
      window.open(current.path, '_blank', 'noopener');
    } else if (key === 'e') {
      event.preventDefault();
      setEditingId(current.id);
    } else if (key === 'm') {
      event.preventDefault();
      setMoveError('');
      setDialog({ type: 'move', ids: targets(current) });
    } else if (key === 'Delete' || key === 'Backspace') {
      event.preventDefault();
      setDialog({ type: 'delete', ids: targets(current) });
    }
  };

  const uploadButton = (label) => (
    <Button
      disabled={uploading > 0}
      aria-busy={uploading > 0}
      onClick={() => uploadInput.current?.click()}
      className="font-semibold [@media(pointer:coarse)]:min-h-11"
    >
      {uploading ? <Spinner aria-hidden="true" /> : <Upload aria-hidden="true" />}
      {uploading > 1 ? `Uploading · ${uploading} left` : uploading ? 'Uploading…' : label}
    </Button>
  );

  const deleteIds = dialog?.type === 'delete' ? dialog.ids : [];
  const deleteOne = deleteIds.length === 1 ? library.files.find((file) => sameId(file.id, deleteIds[0])) : null;
  const deleteFiles = deleteIds.map((id) => library.files.find((file) => sameId(file.id, id))).filter(Boolean);

  return (
    <div
      className={cn('mx-auto flex flex-col', paneOpen ? 'max-w-[100rem]' : 'max-w-7xl')}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
          setDropping(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDropping(false);
      }}
      onDrop={(event) => {
        setDropping(false);
        if (event.dataTransfer.files.length) {
          event.preventDefault();
          uploadFiles(event.dataTransfer.files);
        }
      }}
    >
      {dropping && (
        <div
          role="status"
          className="enter pointer-events-none fixed inset-x-0 top-20 z-50 mx-auto flex w-fit max-w-[90vw] items-center gap-3 rounded-xl bg-card px-5 py-3 text-sm font-medium shadow-lg ring-1 ring-primary/30"
        >
          <Plane className="w-14 shrink-0" />
          <span className="truncate">{folder ? `Drop PDFs into ${folder.name}` : 'Drop PDFs to upload'}</span>
        </div>
      )}
      {view != null && (
        <nav aria-label="Breadcrumb" className="mb-2 flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <Link
            to="/files"
            className="inline-flex shrink-0 items-center rounded-sm hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [@media(pointer:coarse)]:min-h-11"
          >
            Library
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="truncate">
            {heading}
          </span>
        </nav>
      )}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex min-w-0 items-baseline gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            <span className="truncate">{heading}</span>
            {library.status === 'ready' && !missingFolder && (
              <span className="shrink-0 text-base font-normal tracking-normal text-muted-foreground">
                · {inView}
                <span className="sr-only">{inView === 1 ? ' file' : ' files'}</span>
              </span>
            )}
            {view == null && <Stars className="twinkle w-[.9em] shrink-0 self-start" />}
          </h1>
          {plan?.max_file_size_mb && (
            <p className="mt-1 text-sm text-muted-foreground">
              Up to {plan.max_file_size_mb} MB per file on {plan.name ?? 'your plan'}
            </p>
          )}
        </div>
        {!emptyLibrary && (
          <div className="flex flex-wrap gap-2">
            {folder ? (
              <>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="[@media(pointer:coarse)]:min-h-11">
                      <MoreHorizontal aria-hidden="true" />
                      More<span className="sr-only"> folder actions</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onSelect={() => setDialog({ type: 'renameFolder', folder })}
                      className="[@media(pointer:coarse)]:min-h-11"
                    >
                      Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setDialog({ type: 'deleteFolder', folder })}
                      className="[@media(pointer:coarse)]:min-h-11"
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                {uploadButton('Upload here')}
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => setDialog({ type: 'newFolder' })}
                  className="[@media(pointer:coarse)]:min-h-11"
                >
                  <FolderPlus aria-hidden="true" />
                  New folder
                </Button>
                {uploadButton('Upload PDF')}
              </>
            )}
          </div>
        )}
      </div>
      <input
        ref={uploadInput}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(event) => {
          uploadFiles(event.target.files);
          event.target.value = '';
        }}
      />

      {library.status === 'ready' && !emptyLibrary && (
        <FolderBar
          view={view}
          total={library.files.length}
          folders={library.folders}
          unfiledCount={library.unfiledCount}
        />
      )}
      {library.foldersError && (
        <div className="mb-4">
          <Notice
            tone="error"
            action={
              <Button variant="link" onClick={library.retry} className="h-11 px-0">
                Try again
              </Button>
            }
          >
            Your folders couldn’t load. Files are shown without them.
          </Notice>
        </div>
      )}
      {uploadError && (
        <div className="mb-4">
          <Notice
            tone="error"
            action={
              <Button variant="link" onClick={() => uploadInput.current?.click()} className="h-11 px-0">
                Choose a file
              </Button>
            }
          >
            {uploadError}
          </Notice>
        </div>
      )}

      {library.status === 'loading' ? (
        <FileListSkeleton />
      ) : library.status === 'error' ? (
        <LibraryLoadError onRetry={library.retry} />
      ) : missingFolder ? (
        <LibraryLoadError onRetry={library.retry} unavailable />
      ) : emptyLibrary ? (
        <section
          aria-labelledby="empty-library-title"
          className={cn(
            'flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-12 text-center sm:py-16',
            dropping && 'ring-3 ring-primary/40'
          )}
        >
          <Plane className="w-24" />
          <h2 id="empty-library-title" className="mt-4 text-lg font-semibold tracking-tight">
            Your study PDFs will live here
          </h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Export a PDF from the extension’s study panel, then upload it here: notes in the extension stay in your
            browser for only five days.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 [@media(hover:hover),(pointer:fine)]:sm:flex-row [@media(hover:hover),(pointer:fine)]:sm:items-start">
            {uploadButton('Upload a PDF')}
            <ExtensionCta
              campaign="empty-library"
              label="Get the extension"
              className="flex max-w-sm flex-col items-center"
            />
          </div>
          <p className="mt-3 text-xs text-muted-foreground [@media(hover:none)_and_(pointer:coarse)]:hidden">
            You can also drop a PDF anywhere on this page.
          </p>
          <a
            href={GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            How to export a PDF<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </section>
      ) : (
        <section
          ref={section}
          aria-label={heading}
          onKeyDown={onKeyDown}
          className={cn('relative rounded-xl', dropping && 'ring-3 ring-primary/40')}
        >
          <div
            data-selecting={selection.selected.length > 0}
            className="mb-3 flex min-h-11 flex-wrap items-center gap-2"
          >
            {selection.selected.length > 0 ? (
              <>
                <span role="status" className="mr-1 text-sm font-medium">
                  {selection.selected.length} selected
                </span>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setMoveError('');
                    setDialog({ type: 'move', ids: selection.selected });
                  }}
                  className="[@media(pointer:coarse)]:min-h-11"
                >
                  <FolderInput aria-hidden="true" />
                  Move<Kbd className="hidden sm:inline-flex">M</Kbd>
                </Button>
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setDialog({ type: 'delete', ids: selection.selected })}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive [@media(pointer:coarse)]:min-h-11"
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={selection.clear}
                  className="[@media(pointer:coarse)]:min-h-11"
                >
                  <X aria-hidden="true" />
                  Clear<Kbd className="hidden sm:inline-flex">Esc</Kbd>
                </Button>
              </>
            ) : (
              <>
                <div className="relative w-full sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    ref={filterInput}
                    type="search"
                    aria-label="Filter files by name"
                    placeholder="Filter by name"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setCursor(0);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape' && query) {
                        event.stopPropagation();
                        setQuery('');
                      }
                    }}
                    className="h-11 w-full rounded-lg border border-input bg-card pl-9 pr-10 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                  <Kbd className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:inline-flex">/</Kbd>
                </div>
                {query && inView > 0 && (
                  <span
                    className="ml-auto text-xs tabular-nums text-muted-foreground"
                    aria-live="polite"
                  >{`${rows.length} of ${inView}`}</span>
                )}
              </>
            )}
          </div>

          {inView === 0 ? (
            <div className="flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-14 text-center">
              <Plane className="w-24" />
              <h2 className="mt-3 text-base font-semibold">
                {view == null
                  ? 'Your library is empty'
                  : view === UNFILED
                    ? 'Every file is in a folder'
                    : 'No files in this folder yet'}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {view === UNFILED ? (
                  'Files you upload without choosing a folder appear here.'
                ) : (
                  <>
                    Choose a PDF to upload.
                    <span className="[@media(hover:none)_and_(pointer:coarse)]:hidden">
                      {' '}
                      You can also drop one anywhere on this page.
                    </span>
                  </>
                )}
              </p>
              {view !== UNFILED && (
                <Button
                  variant="outline"
                  className="mt-4 [@media(pointer:coarse)]:min-h-11"
                  onClick={() => uploadInput.current?.click()}
                >
                  Choose a PDF
                </Button>
              )}
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-xl bg-card px-6 py-12 text-center text-sm text-muted-foreground ring-1 ring-foreground/10">
              No file names contain “{query}”.{' '}
              <Button
                variant="link"
                className="h-auto p-0 [@media(pointer:coarse)]:min-h-11"
                onClick={() => setQuery('')}
              >
                Clear filter
              </Button>
            </div>
          ) : (
            <div className="flex items-start gap-5">
              <div className="min-w-0 flex-1">
                <TooltipProvider delayDuration={300}>
                  <LibraryTable
                    label={heading}
                    showFolder={view == null}
                    files={rows}
                    folderById={library.folderById}
                    sort={sort}
                    onSort={setSort}
                    selected={selection.selected}
                    onToggle={selection.select}
                    busy={busy}
                    onToggleAll={() =>
                      selection.selected.length === rows.length
                        ? selection.clear()
                        : selection.setIds(rows.map((file) => file.id))
                    }
                    cursor={Math.min(cursor, rows.length - 1)}
                    onCursor={(index) => {
                      setFocusCursor(false);
                      setCursor(index);
                    }}
                    focusCursor={focusCursor}
                    openId={openedFile?.id}
                    editingId={editingId}
                    onRenameCancel={() => setEditingId(null)}
                    onRenameSubmit={async (file, value) => {
                      await library.rename(file.id, withExtension(value, file.name));
                      setEditingId(null);
                    }}
                    onOpen={openFile}
                    actionsFor={actionsFor}
                    onDragStart={(file) => (selection.selected.includes(file.id) ? selection.selected : [file.id])}
                  />
                </TooltipProvider>
                <p className="mt-3 hidden text-xs text-muted-foreground sm:block">
                  <Kbd>J</Kbd> <Kbd>K</Kbd> move · <Kbd>Space</Kbd> preview · <Kbd>X</Kbd> select · <Kbd>E</Kbd> rename
                  · <Kbd>O</Kbd> new tab · <Kbd>M</Kbd> move to folder{' '}
                  <span className="hidden md:inline">· drag files onto a folder in the sidebar </span>·{' '}
                  <Button
                    variant="link"
                    className="h-auto p-0 [@media(pointer:coarse)]:min-h-11 text-xs"
                    onClick={() => setDialog({ type: 'shortcuts' })}
                  >
                    <Keyboard aria-hidden="true" />
                    All shortcuts
                  </Button>
                </p>
              </div>
              {openedFile && (
                <PreviewPane
                  mobile={!split}
                  pinned={pins.isPinned(openedFile.id)}
                  onTogglePin={pins.canPin ? () => pins.toggle(openedFile.id) : undefined}
                  onPreviousFile={previousFile ? () => openFile(previousFile) : undefined}
                  onNextFile={nextFile ? () => openFile(nextFile) : undefined}
                  file={openedFile}
                  folder={isUnfiled(openedFile) ? null : library.folderById(openedFile.folder_id)}
                  onRefreshFile={library.refresh}
                  downloading={downloading}
                  onDownload={() => download(openedFile)}
                  onClose={closeFile}
                  onRename={() => setDialog({ type: 'rename', id: openedFile.id })}
                  onMove={() => {
                    setMoveError('');
                    setDialog({ type: 'move', ids: [openedFile.id] });
                  }}
                  onDelete={() => setDialog({ type: 'delete', ids: [openedFile.id] })}
                />
              )}
            </div>
          )}
        </section>
      )}

      {dialog?.type === 'shortcuts' && <ShortcutsDialog onClose={() => setDialog(null)} />}
      {dialog?.type === 'rename' && openedFile && (
        <RenamePopup
          fileName={fileTitle(openedFile.name)}
          onCancel={() => setDialog(null)}
          onRename={async (name) => {
            await library.rename(openedFile.id, withExtension(name, openedFile.name));
            setDialog(null);
          }}
        />
      )}
      {dialog?.type === 'newFolder' && (
        <RenamePopup
          fileName=""
          title="New folder"
          label="Folder name"
          submitLabel="Create folder"
          busyLabel="Creating…"
          onCancel={() => setDialog(null)}
          onRename={async (name) => {
            const folder = await library.createFolder(name);
            setDialog(null);
            if (folder && dialog.openCreated) navigate(`/files/${folder.id}`);
          }}
        />
      )}
      {dialog?.type === 'renameFolder' && (
        <RenamePopup
          fileName={dialog.folder.name}
          title="Rename folder"
          label="Folder name"
          onCancel={() => setDialog(null)}
          onRename={async (name) => {
            await library.renameFolder(dialog.folder.id, name);
            setDialog(null);
          }}
        />
      )}
      {dialog?.type === 'deleteFolder' && (
        <ConfirmDeleteDialog
          title="Delete folder?"
          description={
            <span className="wrap-break-word">
              {dialog.folder.items > 0 ? (
                <>
                  This permanently deletes “{dialog.folder.name}” and the {plural(dialog.folder.items, 'file')} in it
                  from your account.
                </>
              ) : (
                <>This permanently deletes “{dialog.folder.name}” from your account.</>
              )}
            </span>
          }
          confirmLabel="Delete folder"
          onConfirm={async () => {
            await library.deleteFolder(dialog.folder.id);
            setDialog(null);
            navigate('/files', { replace: true });
          }}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'move' && (
        <MovePopup
          folders={library.folders.filter(
            (entry) =>
              !dialog.ids.every((id) => sameId(library.files.find((file) => sameId(file.id, id))?.folder_id, entry.id))
          )}
          description={
            dialog.ids.length === 1
              ? 'Choose a home for this file.'
              : `Choose a home for these ${dialog.ids.length} files.`
          }
          foldersLoading={library.status === 'loading'}
          foldersError={library.foldersError}
          onRetryFolders={library.retry}
          onCreateFolder={library.createFolder}
          error={moveError}
          isLoading={busy}
          onSelect={(folderId) => moveFiles(dialog.ids, folderId)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDeleteDialog
          title={deleteOne ? 'Delete file?' : `Delete ${plural(deleteIds.length, 'file')}?`}
          description={
            <span className="wrap-break-word">
              {deleteOne ? (
                <>This permanently deletes “{fileTitle(deleteOne.name)}” from your account.</>
              ) : (
                <>This permanently deletes {namedFiles(deleteFiles) || 'the selected files'} from your account.</>
              )}
            </span>
          }
          confirmLabel={deleteOne ? 'Delete file' : 'Delete files'}
          onConfirm={async () => {
            const result = await library.remove(deleteIds);
            selection.setIds(result.failedIds);
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
