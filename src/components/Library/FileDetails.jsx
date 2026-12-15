import PropTypes from 'prop-types';
import { ExternalLink, FolderInput, Pencil, Trash2, X } from 'lucide-react';
import FileTypeIcon from '../Cards/FileTypeIcon';
import { Button } from '@/components/ui/button';
import { fileTitle, formatBytes, formatLongDate } from '@/lib/library';

/** Side panel for the focused file, on wide screens. */
export default function FileDetails({ file, folder, onClose, onRename, onMove, onDelete }) {
  const rows = [
    ['Folder', folder ? <span key="folder" className="inline-flex min-w-0 items-center gap-1.5"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: folder.tone }} /><span className="truncate">{folder.name}</span></span> : 'Not in a folder'],
    ['Saved', formatLongDate(file.created_date)],
    ['Size', formatBytes(file.size)],
  ];
  return (
    <aside aria-label="File details" className="enter sticky top-20 hidden w-80 shrink-0 self-start rounded-xl bg-card ring-1 ring-foreground/10 xl:block">
      <div className="flex h-11 items-center justify-between border-b pl-4 pr-1.5">
        <h2 className="text-xs font-medium text-muted-foreground">Details</h2>
        <Button variant="ghost" size="icon" aria-label="Close details" onClick={onClose}><X aria-hidden="true" /></Button>
      </div>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <FileTypeIcon name={file.name} />
          <p className="min-w-0 wrap-break-word text-sm font-semibold leading-snug">{fileTitle(file.name)}</p>
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 truncate text-right">{value}</dd></div>)}
        </dl>
        <Button asChild className="mt-5 w-full"><a href={file.path} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" />Open PDF</a></Button>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Button variant="outline" onClick={onRename}><Pencil aria-hidden="true" />Rename</Button>
          <Button variant="outline" onClick={onMove}><FolderInput aria-hidden="true" />Move</Button>
          <Button variant="outline" onClick={onDelete} className="text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 aria-hidden="true" />Delete</Button>
        </div>
      </div>
    </aside>
  );
}

FileDetails.propTypes = {
  file: PropTypes.shape({ name: PropTypes.string.isRequired, path: PropTypes.string, size: PropTypes.number, created_date: PropTypes.string }).isRequired,
  folder: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), name: PropTypes.string, tone: PropTypes.string }),
  onClose: PropTypes.func.isRequired, onRename: PropTypes.func.isRequired, onMove: PropTypes.func.isRequired, onDelete: PropTypes.func.isRequired,
};
