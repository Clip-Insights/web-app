import { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  FolderInput,
  MoreHorizontal,
  Pencil,
  Pin,
  Trash2,
  X,
} from 'lucide-react';
import PdfReader from './PdfReader';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '../Loading/Skeletons';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { fileTitle, formatBytes, formatLongDate } from '@/lib/library';
import { cn } from '@/lib/utils';

const PREVIEW_TIMEOUT_MS = 8000;

function OpenInNewTab({ file }) {
  return (
    <Button asChild variant="outline" size="sm" className="[@media(pointer:coarse)]:min-h-11">
      <a href={file.path} target="_blank" rel="noopener noreferrer">
        <ExternalLink aria-hidden="true" />
        Open in new tab
      </a>
    </Button>
  );
}
OpenInNewTab.propTypes = { file: PropTypes.object.isRequired };

function Frame({ file }) {
  const [state, setState] = useState(file.path ? 'loading' : 'unavailable');
  useEffect(() => {
    const timer = setTimeout(
      () => setState((current) => (current === 'loading' ? 'unavailable' : current)),
      PREVIEW_TIMEOUT_MS
    );
    return () => clearTimeout(timer);
  }, []);
  const ready = state === 'ready';
  return (
    <div className="relative min-h-0 flex-1 border-t bg-muted/40">
      {state === 'loading' && (
        <div role="status" aria-label="Loading preview" className="absolute inset-0 flex justify-center p-5">
          <div
            aria-hidden="true"
            className="h-full max-h-[34rem] w-full max-w-md rounded-md bg-card p-6 ring-1 ring-foreground/5"
          >
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="mt-6 aspect-video w-full" />
            {['w-full', 'w-11/12', 'w-4/5', 'w-full', 'w-2/3'].map((width, line) => (
              <Skeleton key={line} className={cn('mt-4 h-2.5', width)} />
            ))}
          </div>
        </div>
      )}
      {state === 'unavailable' && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <FileText aria-hidden="true" className="size-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium">Preview isn’t available here.</p>
          <OpenInNewTab file={file} />
        </div>
      )}
      {file.path && (
        <iframe
          title={`Preview of ${file.name}`}
          src={`${file.path}#view=FitH&navpanes=0`}
          onLoad={() => setState('ready')}
          tabIndex={ready ? 0 : -1}
          className={cn('absolute inset-0 size-full', !ready && 'pointer-events-none opacity-0')}
        />
      )}
    </div>
  );
}
Frame.propTypes = { file: PropTypes.object.isRequired };

const UNAVAILABLE_PDF_STATUSES = new Set([401, 403, 404, 410]);

function FilePreview({ file, renderMore, onRefreshFile }) {
  const [viewer, setViewer] = useState('reader');
  const [retrying, setRetrying] = useState(false);
  const handleReaderError = useCallback((error) => {
    setViewer((current) =>
      current === 'unavailable' || UNAVAILABLE_PDF_STATUSES.has(error?.status) ? 'unavailable' : 'basic'
    );
  }, []);

  const retryReader = async () => {
    setRetrying(true);
    try {
      await onRefreshFile?.();
      setViewer('reader');
    } finally {
      setRetrying(false);
    }
  };

  if (viewer === 'reader') return <PdfReader url={file.path} onError={handleReaderError} renderMore={renderMore} />;

  if (viewer === 'unavailable')
    return (
      <>
        {renderMore && <div className="flex justify-end border-y bg-card px-1">{renderMore({})}</div>}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 border-t bg-muted/40 p-6 text-center">
          <FileText aria-hidden="true" className="size-8 text-muted-foreground" strokeWidth={1.5} />
          <p role="status" className="max-w-xs text-sm">
            This file couldn’t be opened. It may have been removed, or the link has expired.
          </p>
          <Button
            variant="outline"
            onClick={retryReader}
            disabled={retrying}
            className="[@media(pointer:coarse)]:min-h-11"
          >
            {retrying ? 'Checking file…' : 'Try again'}
          </Button>
        </div>
      </>
    );

  return (
    <>
      <div className="flex items-center justify-between border-t px-4">
        <p role="status" className="py-1.5 text-xs text-muted-foreground">
          Showing the basic viewer
        </p>
        {renderMore?.({})}
      </div>
      <Frame file={file} />
    </>
  );
}
FilePreview.propTypes = {
  file: PropTypes.object.isRequired,
  renderMore: PropTypes.func,
  onRefreshFile: PropTypes.func,
};

export default function PreviewPane({
  file,
  folder,
  mobile = false,
  downloading = false,
  onClose,
  onDownload,
  onRename,
  onMove,
  onDelete,
  onPreviousFile,
  onNextFile,
  onRefreshFile,
  pinned = false,
  onTogglePin,
}) {
  const renderMore = ({ originalColors = false, toggleColors, colorsAvailable = false }) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="More" title="More" className="size-11 shrink-0">
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem asChild className="min-h-11">
          <a href={file.path} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" />
            Open in new tab
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={downloading} onSelect={onDownload} className="min-h-11">
          {downloading ? <Spinner aria-hidden="true" /> : <Download aria-hidden="true" />}Download
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onRename} className="min-h-11">
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onMove} className="min-h-11">
          <FolderInput aria-hidden="true" />
          Move to folder
        </DropdownMenuItem>
        {onTogglePin && (
          <DropdownMenuItem onSelect={onTogglePin} className="min-h-11">
            <Pin aria-hidden="true" />
            {pinned ? 'Unpin' : 'Pin'}
          </DropdownMenuItem>
        )}
        <DropdownMenuCheckboxItem
          checked={originalColors}
          disabled={!colorsAvailable}
          onCheckedChange={toggleColors}
          className="min-h-11"
        >
          Original colours
        </DropdownMenuCheckboxItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete} className="min-h-11">
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const contents = (
    <>
      <div
        data-preview-actions
        className={cn('flex pl-4', mobile ? 'items-center pr-1' : 'items-start gap-2 py-2 pr-1.5')}
      >
        {mobile ? (
          <SheetTitle title={file.name} className="min-w-0 flex-1 truncate text-sm font-semibold tracking-tight">
            {fileTitle(file.name)}
          </SheetTitle>
        ) : (
          <div className="min-w-0 flex-1 pt-1.5">
            <h2
              id="preview-title"
              title={file.name}
              className="line-clamp-2 text-sm font-semibold leading-snug tracking-tight wrap-anywhere"
            >
              {fileTitle(file.name)}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {folder ? (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: folder.tone }}
                  />
                  <span className="truncate">{folder.name}</span>
                </span>
              ) : (
                <span>Not in a folder</span>
              )}
              <span>Saved {formatLongDate(file.created_date)}</span>
              <span className="tabular-nums">{formatBytes(file.size)}</span>
            </p>
          </div>
        )}
        <div role="group" aria-label="File navigation" className="flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Previous file"
            title="Previous file"
            disabled={!onPreviousFile}
            onClick={onPreviousFile}
            className={mobile ? 'size-11' : '[@media(pointer:coarse)]:size-11'}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Next file"
            title="Next file"
            disabled={!onNextFile}
            onClick={onNextFile}
            className={mobile ? 'size-11' : '[@media(pointer:coarse)]:size-11'}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={mobile ? 'Close details' : 'Close preview'}
          title="Close preview (Esc)"
          onClick={onClose}
          className={cn('text-muted-foreground', mobile ? 'size-11' : '[@media(pointer:coarse)]:size-11')}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      {!mobile && (
        <div data-preview-actions className="flex flex-wrap items-center gap-2 px-4 pb-3">
          <OpenInNewTab file={file} />
          <Button
            variant="outline"
            size="sm"
            className="[@media(pointer:coarse)]:min-h-11"
            disabled={downloading}
            aria-busy={downloading}
            onClick={onDownload}
          >
            {downloading ? <Spinner aria-hidden="true" /> : <Download aria-hidden="true" />}Download
          </Button>
          <div className="ml-auto flex gap-1">
            {onTogglePin && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={pinned ? 'Unpin file' : 'Pin file'}
                title={pinned ? 'Unpin file' : 'Pin file'}
                onClick={onTogglePin}
                className={cn(
                  'text-muted-foreground [@media(pointer:coarse)]:size-11',
                  pinned && 'bg-muted text-primary'
                )}
              >
                <Pin aria-hidden="true" className={cn(pinned && 'fill-current')} />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Rename"
              title="Rename"
              onClick={onRename}
              className="text-muted-foreground [@media(pointer:coarse)]:size-11"
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Move to folder"
              title="Move to folder"
              onClick={onMove}
              className="text-muted-foreground [@media(pointer:coarse)]:size-11"
            >
              <FolderInput aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Delete"
              title="Delete"
              onClick={onDelete}
              className="text-muted-foreground [@media(pointer:coarse)]:size-11 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
      <FilePreview
        key={`${file.id}:${file.path}`}
        file={file}
        renderMore={mobile ? renderMore : undefined}
        onRefreshFile={onRefreshFile}
      />
    </>
  );

  if (mobile) {
    return (
      <Sheet
        open
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="h-[85svh]! gap-0 overflow-hidden rounded-t-xl pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:mx-auto sm:max-w-lg"
        >
          {contents}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside
      aria-labelledby="preview-title"
      className="enter sticky top-20 flex h-[max(28rem,calc(100svh-15.5rem))] w-1/2 shrink-0 flex-col self-start overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 xl:w-[30rem] 2xl:w-[38rem]"
    >
      {contents}
    </aside>
  );
}

PreviewPane.propTypes = {
  file: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    name: PropTypes.string.isRequired,
    path: PropTypes.string,
    size: PropTypes.number,
    created_date: PropTypes.string,
  }).isRequired,
  folder: PropTypes.shape({ name: PropTypes.string, tone: PropTypes.string }),
  mobile: PropTypes.bool,
  downloading: PropTypes.bool,
  onPreviousFile: PropTypes.func,
  onNextFile: PropTypes.func,
  onRefreshFile: PropTypes.func,
  pinned: PropTypes.bool,
  onTogglePin: PropTypes.func,
  onClose: PropTypes.func.isRequired,
  onDownload: PropTypes.func.isRequired,
  onRename: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};
