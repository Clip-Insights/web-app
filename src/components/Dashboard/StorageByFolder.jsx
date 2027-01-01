import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { Skeleton } from '../Loading/Skeletons';
import { UNFILED, formatBytes, sharePercent, storageBreakdown } from '@/lib/library';

const SHOWN = 5;
const REST_TONE = 'color-mix(in oklab, var(--muted-foreground) 45%, var(--card))';

function Dot({ tone }) {
  return <span aria-hidden="true" className="size-2 shrink-0 rounded-full sm:hidden" style={{ background: tone }} />;
}
Dot.propTypes = { tone: PropTypes.string.isRequired };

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
  const restSize = rest.reduce((sum, entry) => sum + entry.size, 0);
  const segments = rest.length > 0 ? [...shown, { key: 'rest', size: restSize, tone: REST_TONE }] : shown;

  return (
    <section
      aria-labelledby="space-title"
      className={embedded ? 'px-4 py-3.5 max-sm:py-4' : 'border-t pt-2 lg:border-t-0 lg:pt-0'}
    >
      <div className="max-sm:flex max-sm:items-baseline max-sm:justify-between max-sm:gap-3">
        <h2
          id="space-title"
          className="text-xs font-medium text-muted-foreground max-sm:text-sm max-sm:font-semibold max-sm:text-foreground"
        >
          Where your storage goes
        </h2>
        {library.status === 'loading' ? (
          <Skeleton role="status" aria-label="Loading storage by folder" className="mt-1.5 mb-1 h-3 w-20" />
        ) : (
          <p className="mt-0.5 text-sm font-semibold tabular-nums max-sm:mt-0 max-sm:shrink-0 max-sm:text-xs max-sm:font-normal max-sm:text-muted-foreground">
            {total > 0 ? `${formatBytes(total)} saved` : 'Nothing stored yet'}
          </p>
        )}
      </div>
      {library.status === 'loading' && <Skeleton className="mt-3 h-2 w-full rounded-full sm:hidden" />}
      {entries.length > 0 && (
        <div
          aria-hidden="true"
          data-slot="storage-segments"
          className="measure mt-3 flex h-2 gap-[2px] overflow-hidden rounded-full sm:hidden"
        >
          {segments.map(({ key, size, tone }) => (
            <span key={key} className="min-w-[2px] basis-0" style={{ flexGrow: size, background: tone }} />
          ))}
        </div>
      )}
      {entries.length > 0 && (
        <ul className="mt-3 space-y-3 border-t pt-3 max-sm:mt-1 max-sm:-mb-2 max-sm:space-y-0 max-sm:border-t-0 max-sm:pt-0">
          {shown.map((entry) => (
            <li key={entry.key} className="max-sm:relative">
              <div className="flex items-center justify-between gap-3 text-xs">
                <Link
                  to={entry.to}
                  className="inline-flex min-w-0 items-center rounded-sm font-medium outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-8 max-sm:gap-2 max-sm:after:absolute max-sm:after:inset-0 sm:[@media(pointer:coarse)]:min-h-11"
                >
                  <Dot tone={entry.tone} />
                  <span className="truncate">{entry.name}</span>
                </Link>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatBytes(entry.size)} · {sharePercent(entry.size, total)}%
                </span>
              </div>
              <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-muted max-sm:hidden">
                <span
                  className="measure block h-full rounded-full"
                  style={{ width: `${(entry.size / total) * 100}%`, background: entry.tone }}
                />
              </span>
            </li>
          ))}
          {rest.length > 0 && (
            <li className="flex items-center justify-between text-xs text-muted-foreground max-sm:relative">
              <Link
                to="/folders"
                className="inline-flex items-center rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-8 max-sm:gap-2 max-sm:after:absolute max-sm:after:inset-0 sm:[@media(pointer:coarse)]:min-h-11"
              >
                <Dot tone={REST_TONE} />
                {rest.length} more {rest.length === 1 ? 'folder' : 'folders'}
              </Link>
              <span className="tabular-nums">{formatBytes(restSize)}</span>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

StorageByFolder.propTypes = { library: PropTypes.object.isRequired, embedded: PropTypes.bool };
