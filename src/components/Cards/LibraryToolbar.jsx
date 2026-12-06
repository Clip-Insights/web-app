import { Skeleton } from '../Loading/Skeletons';
import PropTypes from 'prop-types';
import SortSelect from './SortSelect';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export default function LibraryToolbar({ title, description, count, query, onQueryChange, sort, onSortChange, sortOptions, action, children, loading = false }) {
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p></div>
      <div className="shrink-0">{action}</div>
    </div>
    {children}
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:max-w-xs"><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground" /><Input type="search" aria-label={`Search ${title}`} placeholder={`Search ${title.toLowerCase()}…`} value={query} onChange={(e) => onQueryChange(e.target.value)} className="pl-10" /></div>
      <span className="text-xs tabular-nums text-muted-foreground">{loading ? <Skeleton className="h-3 w-12" /> : `${count} ${count === 1 ? 'item' : 'items'}`}</span>
      <SortSelect value={sort} onChange={onSortChange} options={sortOptions} />
    </div>
  </>;
}
LibraryToolbar.propTypes = { loading: PropTypes.bool, title: PropTypes.string.isRequired, description: PropTypes.string.isRequired, count: PropTypes.number.isRequired, query: PropTypes.string.isRequired, onQueryChange: PropTypes.func.isRequired, sort: PropTypes.string.isRequired, onSortChange: PropTypes.func.isRequired, sortOptions: PropTypes.arrayOf(PropTypes.string).isRequired, action: PropTypes.node, children: PropTypes.node };
