import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { Skeleton } from '../Loading/Skeletons';
import { UNFILED, formatBytes, isUnfiled } from '@/lib/library';

const SHOWN = 5;

/**
 * Which folders take the most space, largest first, as shares of what's used.
 * The bars are decorative; each row prints its size and share.
 */
export default function StorageByFolder({ library }) {
  if (library.status === 'loading') {
    return <Panel><div role="status" aria-label="Loading storage by folder" className="space-y-4">{[0, 1, 2].map(row => <Skeleton key={row} className="h-6 w-full" />)}</div></Panel>;
  }
  const unfiled = library.files.filter(isUnfiled).reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  const entries = [
    ...library.folders.map(folder => ({ key: folder.id, name: folder.name, size: folder.size, tone: folder.tone, to: `/files/${folder.id}` })),
    ...(unfiled > 0 ? [{ key: UNFILED, name: 'Not in a folder', size: unfiled, tone: 'var(--muted-foreground)', to: `/files/${UNFILED}` }] : []),
  ].filter(entry => entry.size > 0).sort((a, b) => b.size - a.size);
  const total = entries.reduce((sum, entry) => sum + entry.size, 0);
  const shown = entries.slice(0, SHOWN);
  const rest = entries.slice(SHOWN);

  return (
    <Panel>
      {entries.length === 0 ? <p className="text-xs text-muted-foreground">Nothing stored yet.</p> : (
        <ul className="space-y-3">
          {shown.map(entry => {
            const share = entry.size / total;
            return (
              <li key={entry.key}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <Link to={entry.to} className="min-w-0 truncate rounded-sm font-medium outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">{entry.name}</Link>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatBytes(entry.size)} · {Math.max(1, Math.round(share * 100))}%</span>
                </div>
                <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="measure block h-full rounded-full" style={{ width: `${share * 100}%`, background: entry.tone }} />
                </span>
              </li>
            );
          })}
          {rest.length > 0 && (
            <li className="flex justify-between text-xs text-muted-foreground">
              <Link to="/folders" className="rounded-sm outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">{rest.length} more {rest.length === 1 ? 'folder' : 'folders'}</Link>
              <span className="tabular-nums">{formatBytes(rest.reduce((sum, entry) => sum + entry.size, 0))}</span>
            </li>
          )}
        </ul>
      )}
    </Panel>
  );
}

function Panel({ children }) {
  return (
    <section aria-labelledby="space-title">
      <h2 id="space-title" className="mb-2 text-sm font-semibold">Where your storage goes</h2>
      <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">{children}</div>
    </section>
  );
}

StorageByFolder.propTypes = { library: PropTypes.object.isRequired };
Panel.propTypes = { children: PropTypes.node };
