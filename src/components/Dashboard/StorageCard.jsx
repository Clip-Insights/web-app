import PropTypes from 'prop-types';

/**
 * Storage overview: one donut + the two numbers that matter (used, total).
 * Replaces the old trio of Total/Remaining/Used bar cards, which repeated the
 * same fact three ways (and always showed "Total" as a 100% filled bar).
 */
const SIZE = 144;
const RADIUS = 56;
const STROKE = 11;
const CENTER = SIZE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const StorageCard = ({ usedMb, totalMb }) => {
  const total = Number(totalMb) || 0;
  const used = Number(usedMb) || 0;
  const fraction = total > 0 ? Math.min(1, used / total) : 0;
  const percentage = (fraction * 100).toFixed(1);
  const remaining = Math.max(0, total - used).toFixed(1);

  return (
    <section className="flex h-full flex-col rounded-2xl bg-card p-6 ring-1 ring-foreground/10">
      <h2 className="text-sm font-semibold">Storage</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">Cloud space for your exported PDFs</p>

      <div className="flex-1 flex flex-col items-center justify-center py-4">
        <div className="relative">
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${percentage}% of storage used`}>
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="var(--muted)" strokeWidth={STROKE} />
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-bold tabular-nums">{percentage}%</span>
            <span className="mt-0.5 text-xs text-muted-foreground">used</span>
          </div>
        </div>

        <p className="mt-4 text-sm text-muted-foreground tabular-nums">
          <span className="font-semibold text-foreground">{used} MB</span> of {total} MB
        </p>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">{remaining} MB free</p>
      </div>
    </section>
  );
};

StorageCard.propTypes = { usedMb: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), totalMb: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

export default StorageCard;
