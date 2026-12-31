import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { Skeleton } from '../Loading/Skeletons';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { UNFILED, formatBytes, sharePercent, storageBreakdown } from '@/lib/library';

const SHOWN = 5;

export default function StorageByFolder({ library, embedded = false }) {
  const { unfiled, total } = storageBreakdown(library.folders, library.files);
  const entries = [
    ...library.folders.map((folder) => ({
      key: folder.id,
      name: folder.name,
      size: folder.size,
      tone: folder.tone,
      to: `/files/${folder.id}`,
    })),
    ...(unfiled.size > 0
      ? [
          {
            key: UNFILED,
            name: 'Not in a folder',
            size: unfiled.size,
            tone: 'var(--muted-foreground)',
            to: `/files/${UNFILED}`,
          },
        ]
      : []),
  ]
    .filter((entry) => entry.size > 0)
    .sort((a, b) => b.size - a.size);
  const shown = entries.slice(0, SHOWN);
  const rest = entries.slice(SHOWN);

  return (
    <Collapsible asChild>
      <section
        aria-labelledby="space-title"
        className={embedded ? 'px-4 py-3.5' : 'border-t pt-2 lg:border-t-0 lg:pt-0'}
      >
        <div className="flex min-h-11 items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 id="space-title" className="text-xs font-medium text-muted-foreground">
              Where your storage goes
            </h2>
            {library.status === 'loading' ? (
              <Skeleton role="status" aria-label="Loading storage by folder" className="mt-1 h-3 w-20" />
            ) : (
              <p className="mt-0.5 text-sm font-semibold tabular-nums">
                {total > 0 ? `${formatBytes(total)} saved` : 'Nothing stored yet'}
              </p>
            )}
          </div>
          {entries.length > 0 && (
            <CollapsibleTrigger className="group -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-8 [@media(pointer:coarse)]:min-h-11">
              Details
              <ChevronDown
                aria-hidden="true"
                className="size-4 motion-safe:transition-transform group-data-[state=open]:rotate-180"
              />
            </CollapsibleTrigger>
          )}
        </div>
        <CollapsibleContent>
          <ul className="mt-3 space-y-3 border-t pt-3">
            {shown.map((entry) => (
              <li key={entry.key}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <Link
                    to={entry.to}
                    className="inline-flex min-w-0 items-center rounded-sm font-medium outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 [@media(pointer:coarse)]:min-h-11"
                  >
                    <span className="truncate">{entry.name}</span>
                  </Link>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatBytes(entry.size)} · {sharePercent(entry.size, total)}%
                  </span>
                </div>
                <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="measure block h-full rounded-full"
                    style={{ width: `${(entry.size / total) * 100}%`, background: entry.tone }}
                  />
                </span>
              </li>
            ))}
            {rest.length > 0 && (
              <li className="flex items-center justify-between text-xs text-muted-foreground">
                <Link
                  to="/folders"
                  className="inline-flex items-center rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 [@media(pointer:coarse)]:min-h-11"
                >
                  {rest.length} more {rest.length === 1 ? 'folder' : 'folders'}
                </Link>
                <span className="tabular-nums">{formatBytes(rest.reduce((sum, entry) => sum + entry.size, 0))}</span>
              </li>
            )}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

StorageByFolder.propTypes = { library: PropTypes.object.isRequired, embedded: PropTypes.bool };
