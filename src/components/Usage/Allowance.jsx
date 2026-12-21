import PropTypes from 'prop-types';
import { AlertTriangle, Clock } from 'lucide-react';
import { MAX_SEGMENTS } from '@/lib/allowance';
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
      <span aria-hidden="true" data-slot="allowance-meter" className={cn('segments flex h-2 gap-[2px]', className)}>
        {Array.from({ length: allowance.limit }, (_, index) => (
          <span key={index} className={cn('flex-1 first:rounded-l-full last:rounded-r-full', index < allowance.used ? fill : 'bg-muted')} />
        ))}
      </span>
    );
  }
  const fraction = allowance.limit > 0 ? Math.min(1, allowance.used / allowance.limit) : 1;
  return (
    <span aria-hidden="true" data-slot="allowance-meter" className={cn('block h-2 overflow-hidden rounded-full bg-muted', className)}>
      <span className={cn('measure block h-full rounded-full', fill)} style={{ width: `${fraction * 100}%` }} />
    </span>
  );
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
