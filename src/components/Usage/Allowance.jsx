import PropTypes from 'prop-types';
import { AlertTriangle, Clock } from 'lucide-react';
import { MAX_SEGMENTS, formatClock, formatMegabytes, leftLabel } from '@/lib/allowance';
import { formatResetTime, formatStorage } from '../../services/planService';
import { cn } from '@/lib/utils';

const FILL = { ok: 'bg-primary', low: 'bg-warning', out: 'bg-destructive' };

/** "Running low" or "Used up", always with an icon and words, never colour alone. Nothing when fine. */
export function StatusTag({ status, className }) {
  if (status !== 'low' && status !== 'out') return null;
  const out = status === 'out';
  const Icon = out ? AlertTriangle : Clock;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium leading-4', out ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning', className)}>
      <Icon className="size-3" aria-hidden="true" />{out ? 'Used up' : 'Running low'}
    </span>
  );
}

/**
 * The allowance bar. Countable allowances (no unit, small limit) get one segment per
 * use; storage and large limits get a continuous bar. It is decorative: every place
 * that shows it also prints the numbers as text.
 */
export function AllowanceMeter({ allowance, className }) {
  const fill = FILL[allowance.status];
  if (!allowance.unit && allowance.limit > 0 && allowance.limit <= MAX_SEGMENTS) {
    return (
      <span aria-hidden="true" data-slot="allowance-meter" className={cn('flex h-2 gap-[2px]', className)}>
        {Array.from({ length: allowance.limit }, (_, index) => (
          <span key={index} className={cn('flex-1 first:rounded-l-full last:rounded-r-full', index < allowance.used ? fill : 'bg-muted')} />
        ))}
      </span>
    );
  }
  const fraction = allowance.limit > 0 ? Math.min(1, allowance.used / allowance.limit) : 1;
  return (
    <span aria-hidden="true" data-slot="allowance-meter" className={cn('block h-2 overflow-hidden rounded-full bg-muted', className)}>
      <span className={cn('block h-full rounded-full', fill)} style={{ width: `${fraction * 100}%` }} />
    </span>
  );
}

/** Compact line for the sidebar: name, what's left (or when the next use is back), bar. */
export function AllowanceLine({ label, allowance }) {
  const back = allowance.status === 'out' && formatClock(allowance.resetsAt);
  return (
    <div className="text-xs">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-muted-foreground">{label}</span>
        {back ? (
          <span className="flex items-center gap-1 font-medium">
            <AlertTriangle className="size-3 text-destructive" aria-hidden="true" /><span className="sr-only">Used up. </span>Back {back}
          </span>
        ) : (
          <span className="flex items-center gap-1 tabular-nums">
            {allowance.status === 'low' && <><Clock className="size-3 text-warning" aria-hidden="true" /><span className="sr-only">Running low: </span></>}
            {allowance.status === 'out' && <span className="sr-only">Used up: </span>}
            <LeftPhrase allowance={allowance} />
          </span>
        )}
      </div>
      <AllowanceMeter allowance={allowance} />
    </div>
  );
}

/**
 * The fuller form for dashboard cards: name and status, what's left in large type,
 * the bar, then how much is used and when the next use comes back.
 */
export function AllowanceDetail({ label, allowance, nowMs }) {
  const [figure, ...rest] = leftLabel(allowance).split(' ');
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm text-muted-foreground">{label}</h3>
        <StatusTag status={allowance.status} />
      </div>
      <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
        <span className="text-3xl font-semibold tracking-tight">{figure}</span>
        <span className="text-sm text-muted-foreground">{rest.join(' ')}</span>
      </p>
      <AllowanceMeter allowance={allowance} className="mt-3" />
      <p className="mt-2 text-xs leading-5 text-muted-foreground tabular-nums">{detailLine(allowance, nowMs)}</p>
    </div>
  );
}

function detailLine(allowance, nowMs) {
  if (allowance.unit) {
    const used = `${formatMegabytes(allowance.used)} of ${formatStorage(allowance.limit)} used`;
    return allowance.status === 'ok' ? used : `${used} · Doesn’t refill: delete files to free space`;
  }
  const used = `${allowance.used} of ${allowance.limit} used`;
  if (allowance.used === 0) return `${used} · All ${allowance.limit} available`;
  const clock = formatClock(allowance.resetsAt);
  const until = formatResetTime(allowance.resetsAt, nowMs);
  return clock ? `${used} · Next one back ${clock}${until ? `, ${until}` : ''}` : used;
}

// The number is emphasised, the rest of the phrase is quieter.
function LeftPhrase({ allowance }) {
  const [figure, ...rest] = leftLabel(allowance).split(' ');
  return <><span className="font-medium text-foreground">{figure}</span><span className="text-muted-foreground"> {rest.join(' ')}</span></>;
}

const allowanceShape = PropTypes.shape({
  used: PropTypes.number.isRequired,
  limit: PropTypes.number.isRequired,
  left: PropTypes.number.isRequired,
  status: PropTypes.oneOf(['ok', 'low', 'out']).isRequired,
  unit: PropTypes.string,
  resetsAt: PropTypes.string,
});
StatusTag.propTypes = { status: PropTypes.oneOf(['ok', 'low', 'out']), className: PropTypes.string };
AllowanceMeter.propTypes = { allowance: allowanceShape.isRequired, className: PropTypes.string };
AllowanceLine.propTypes = { label: PropTypes.string.isRequired, allowance: allowanceShape.isRequired };
AllowanceDetail.propTypes = { label: PropTypes.string.isRequired, allowance: allowanceShape.isRequired, nowMs: PropTypes.number };
LeftPhrase.propTypes = { allowance: allowanceShape.isRequired };
