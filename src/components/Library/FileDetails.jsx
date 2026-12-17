import PropTypes from 'prop-types';
import { ExternalLink, FolderInput, Pencil, Trash2, X } from 'lucide-react';
import FileTypeIcon from '../Cards/FileTypeIcon';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { fileTitle, formatBytes, formatLongDate } from '@/lib/library';

/**
 * The selected file as a bottom sheet, on screens too narrow for the preview pane
 * (phone browsers don't show PDFs well in a frame). The page decides where focus
 * goes on close, since the sheet has no trigger button.
 */
export default function FileDetails({ file, folder, onClose, onRename, onMove, onDelete }) {
  const rows = [
    ['Folder', folder ? <span key="folder" className="inline-flex min-w-0 items-center gap-1.5"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: folder.tone }} /><span className="truncate">{folder.name}</span></span> : 'Not in a folder'],
    ['Saved', formatLongDate(file.created_date)],
    ['Size', formatBytes(file.size)],
  ];
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="bottom" showCloseButton={false} aria-describedby={undefined} onCloseAutoFocus={(event) => event.preventDefault()} className="max-h-[85svh] gap-0 overflow-y-auto rounded-t-xl pb-[max(1rem,env(safe-area-inset-bottom))] sm:mx-auto sm:max-w-lg">
        <SheetHeader className="flex-row items-start gap-3 pr-2">
          <FileTypeIcon name={file.name} />
          <SheetTitle className="min-w-0 flex-1 pt-2 text-base font-semibold leading-snug wrap-anywhere">{fileTitle(file.name)}</SheetTitle>
          <SheetClose asChild><Button variant="ghost" size="icon" aria-label="Close details" className="text-muted-foreground [@media(pointer:coarse)]:size-11"><X aria-hidden="true" /></Button></SheetClose>
        </SheetHeader>
        <div className="px-4 pb-2">
          <dl className="space-y-2 text-sm">
            {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 truncate text-right">{value}</dd></div>)}
          </dl>
          <Button asChild size="lg" className="mt-5 w-full [@media(pointer:coarse)]:min-h-11"><a href={file.path} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />Open PDF<span className="sr-only"> (opens in a new tab)</span></a></Button>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Button variant="outline" onClick={onRename} className="min-w-0 px-2 [@media(pointer:coarse)]:min-h-11"><Pencil aria-hidden="true" />Rename</Button>
            <Button variant="outline" onClick={onMove} className="min-w-0 px-2 [@media(pointer:coarse)]:min-h-11"><FolderInput aria-hidden="true" />Move</Button>
            <Button variant="outline" onClick={onDelete} className="min-w-0 px-2 [@media(pointer:coarse)]:min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 aria-hidden="true" />Delete</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

FileDetails.propTypes = {
  file: PropTypes.shape({ name: PropTypes.string.isRequired, path: PropTypes.string, size: PropTypes.number, created_date: PropTypes.string }).isRequired,
  folder: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), name: PropTypes.string, tone: PropTypes.string }),
  onClose: PropTypes.func.isRequired, onRename: PropTypes.func.isRequired, onMove: PropTypes.func.isRequired, onDelete: PropTypes.func.isRequired,
};
