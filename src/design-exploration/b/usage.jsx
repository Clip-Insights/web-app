/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
// One way of showing an allowance everywhere in the Workbench: "what's left"
// first, a bar split into one segment per use when the limit is small, and a
// labelled status (never colour alone). Used by the dashboard ledger, the
// sidebar and the plans page so the three always read the same.
import { AlertTriangle, Clock } from 'lucide-react';
import { Meter } from '../shared';
import { NOW } from '../fixtures';
import { formatResetTime } from '../../services/planService';

export const level = (row) => row.used >= row.limit ? 'out' : row.used / row.limit >= 0.8 ? 'low' : 'ok';
export const clock = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
export const until = (iso) => formatResetTime(iso, NOW.getTime());

export function StatusTag({ row }) {
  const status = level(row);
  if (status === 'ok' || row.pending) return null;
  const out = status === 'out';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium leading-4 ${out ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'}`}>
      {out ? <AlertTriangle className="size-3" aria-hidden="true" /> : <Clock className="size-3" aria-hidden="true" />}{out ? 'Used up' : 'Running low'}
    </span>
  );
}

// Small allowances are countable, so the bar is split into one segment per use.
export function UnitMeter({ row, className = '' }) {
  if (row.unit || row.limit > 30) return <Meter value={row.used} max={row.limit} className={`h-2 ${className}`} />;
  const status = level(row);
  const fill = status === 'out' ? 'bg-destructive' : status === 'low' ? 'bg-warning' : 'bg-primary';
  return (
    <span aria-hidden="true" className={`flex h-2 gap-[2px] ${className}`}>
      {Array.from({ length: row.limit }, (_, index) => <span key={index} className={`flex-1 first:rounded-l-full last:rounded-r-full ${index < row.used ? fill : 'bg-muted'}`} />)}
    </span>
  );
}

// Compact form for the sidebar: name, what's left (or when it's back), bar.
export function AllowanceLine({ label, row }) {
  const status = level(row);
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-muted-foreground">{label}</span>
        {status === 'out' && row.resets
          ? <span className="flex items-center gap-1 font-medium"><AlertTriangle className="size-3 text-destructive" aria-label="Used up" />Back {clock(row.resets)}</span>
          : <span className="flex items-center gap-1 tabular-nums">{status === 'low' && <Clock className="size-3 text-warning" aria-label="Running low" />}<span className="font-medium">{row.left}</span><span className="text-muted-foreground">{row.unit ? ' MB free' : ` of ${row.limit} left`}</span></span>}
      </div>
      <UnitMeter row={row} />
    </div>
  );
}
