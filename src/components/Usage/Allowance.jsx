import PropTypes from 'prop-types';
import { MAX_SEGMENTS } from '@/lib/allowance';
import { cn } from '@/lib/utils';

const FILL = { ok: 'bg-primary', low: 'bg-warning', out: 'bg-destructive' };

export function AllowanceMeter({ allowance, className }) {
  const fill = FILL[allowance.status];
  if (!allowance.unit && allowance.limit > 0 && allowance.limit <= MAX_SEGMENTS) {
    return (
      <span aria-hidden="true" data-slot="allowance-meter" className={cn('segments flex h-2 gap-[2px]', className)}>
        {Array.from({ length: allowance.limit }, (_, index) => (
          <span
            key={index}
            className={cn(
              'flex-1 first:rounded-l-full last:rounded-r-full',
              index < allowance.used ? fill : 'bg-muted'
            )}
          />
        ))}
      </span>
    );
  }
  const fraction = allowance.limit > 0 ? Math.min(1, allowance.used / allowance.limit) : 1;
  return (
    <span
      aria-hidden="true"
      data-slot="allowance-meter"
      className={cn('block h-2 overflow-hidden rounded-full bg-muted', className)}
    >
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
AllowanceMeter.propTypes = { allowance: allowanceShape.isRequired, className: PropTypes.string };
