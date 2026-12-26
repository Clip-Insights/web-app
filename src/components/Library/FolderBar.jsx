import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { ChevronDown, FileText, Folder, Library, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { UNFILED, sameId } from '@/lib/library';

const row =
  'flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-secondary aria-[current=page]:font-medium';
const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

export default function FolderBar({ view, total, folders, unfiledCount }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const folder = folders.find((entry) => sameId(entry.id, view));
  const label = view == null ? 'All files' : view === UNFILED ? 'Not in a folder' : (folder?.name ?? 'Folder');
  const count = (value) => <span className="ml-auto pl-2 text-xs tabular-nums text-muted-foreground">{value}</span>;
  const item = (to, current, content) => (
    <li>
      <Link to={to} onClick={close} aria-current={current ? 'page' : undefined} className={row}>
        {content}
      </Link>
    </li>
  );
  return (
    <nav aria-label="Folders" className="mb-4 md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="h-11 w-full justify-between gap-3 bg-card px-3">
            <span className="min-w-0 truncate">
              <span className="sr-only">Folder: </span>
              {label}
            </span>
            <ChevronDown aria-hidden="true" className="text-muted-foreground" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[80svh] gap-0 overflow-y-auto rounded-t-xl pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle>Choose a folder</SheetTitle>
            <SheetDescription className="sr-only">Show all files or the files in one folder.</SheetDescription>
          </SheetHeader>
          <ul className="space-y-0.5 px-2">
            {item(
              '/files',
              view == null,
              <>
                <Library className="size-[18px]" aria-hidden="true" />
                All files{count(total)}
              </>
            )}
            {[...folders].sort(byName).map((entry) => (
              <li key={entry.id}>
                <Link
                  to={`/files/${entry.id}`}
                  onClick={close}
                  aria-current={sameId(view, entry.id) ? 'page' : undefined}
                  className={row}
                >
                  <Folder className="size-[18px] shrink-0" aria-hidden="true" style={{ color: entry.tone }} />
                  <span className="min-w-0 truncate">{entry.name}</span>
                  {count(entry.items)}
                </Link>
              </li>
            ))}
            {unfiledCount > 0 &&
              item(
                `/files/${UNFILED}`,
                view === UNFILED,
                <>
                  <FileText className="size-[18px]" aria-hidden="true" />
                  Not in a folder{count(unfiledCount)}
                </>
              )}
            {item(
              '/folders',
              false,
              <>
                <Settings2 className="size-[18px]" aria-hidden="true" />
                Manage folders
              </>
            )}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

FolderBar.propTypes = {
  view: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  total: PropTypes.number.isRequired,
  folders: PropTypes.array.isRequired,
  unfiledCount: PropTypes.number.isRequired,
};
