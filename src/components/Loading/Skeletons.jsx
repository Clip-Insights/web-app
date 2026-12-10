import PropTypes from 'prop-types';
import { cn } from '@/lib/utils';

// Same look as shadcn's ui/skeleton, but a <span> so it can sit inside text
// (headings, table cells, labels) where a <div> isn't valid HTML.
export function Skeleton({ className = '' }) {
  return <span aria-hidden="true" data-slot="skeleton" className={cn('block animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)} />;
}
Skeleton.propTypes = { className: PropTypes.string };

export function FileListSkeleton({ compact = false }) {
  return <div role="status" aria-label="Loading files" aria-busy="true" className="rounded-xl bg-card ring-1 ring-foreground/10">
    <div aria-hidden="true" className="flex h-12 items-center gap-6 border-b border-border px-6"><Skeleton className="h-5 w-5 rounded-full" /><Skeleton className="h-3 w-16" /></div>
    {[0,1,2,3].map(row => <div key={row} aria-hidden="true" className="flex min-h-16 items-center gap-5 border-b border-border px-6 py-3 last:border-0">
      <Skeleton className="h-5 w-5 shrink-0 rounded-full" /><Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2"><Skeleton className={row % 2 ? 'h-3 w-2/3 max-w-64' : 'h-3 w-3/4 max-w-80'} /><Skeleton className="h-2.5 w-24" /></div>
      <Skeleton className="hidden h-3 w-24 md:block" />{!compact && <Skeleton className="ml-4 hidden h-3 w-12 sm:block" />}<Skeleton className="ml-3 h-2 w-5 shrink-0" />
    </div>)}
  </div>;
}
FileListSkeleton.propTypes = { compact: PropTypes.bool };


export function FolderOptionsSkeleton() {
  return <div role="status" aria-label="Loading folder destinations" aria-busy="true" className="space-y-1">{[0,1,2].map(row => <div key={row} aria-hidden="true" className="flex h-12 items-center gap-3 px-3"><Skeleton className="h-5 w-5" /><Skeleton className="h-3 w-2/3" /></div>)}</div>;
}

export function PricingSkeleton() {
  return <div role="status" aria-label="Loading plans" aria-busy="true" className="rounded-lg border border-border bg-card">
    <div aria-hidden="true" className="grid grid-cols-[1.4fr_repeat(3,1fr)] gap-4 border-b border-border p-4">
      <Skeleton className="h-3 w-24" />{[0,1,2].map(column => <div key={column} className="space-y-2"><Skeleton className="h-3 w-12" /><Skeleton className="h-8 w-16" /><Skeleton className="h-9 w-full rounded-lg" /></div>)}
    </div>
    {[0,1,2,3,4].map(row => <div key={row} aria-hidden="true" className="grid grid-cols-[1.4fr_repeat(3,1fr)] gap-4 border-b border-border p-4 last:border-0"><Skeleton className="h-3 w-32" />{[0,1,2].map(column => <Skeleton key={column} className="h-3 w-14" />)}</div>)}
  </div>;
}

export function ProfileSkeleton() {
  return <div role="status" aria-label="Loading profile" aria-busy="true" className="mt-5 grid gap-5 sm:grid-cols-2">{[0,1].map(row => <div key={row} aria-hidden="true" className="space-y-2"><Skeleton className="h-3 w-20" /><Skeleton className="h-4 w-3/4 max-w-64" /></div>)}</div>;
}
export function PlanDetailsSkeleton() {
  return <div role="status" aria-label="Loading account plan" aria-busy="true"><Skeleton className="mt-2 h-5 w-24" /><div aria-hidden="true" className="mt-5 grid gap-5 border-t border-border pt-5 sm:grid-cols-3">{[0,1,2].map(row => <div key={row} className="space-y-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-4 w-20" /></div>)}</div></div>;
}
