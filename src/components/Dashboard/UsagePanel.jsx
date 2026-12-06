import PropTypes from 'prop-types';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatResetTime } from '../../services/planService';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

const USAGE_ROWS = [
  { key: 'summary', label: 'Summaries + key points' },
  { key: 'chat', label: 'Chat messages' },
];

// Meter color carries state: brand while fine, amber when running low, red when spent.
const meterColor = (fraction) => {
  if (fraction >= 1) return 'bg-destructive';
  if (fraction >= 0.8) return 'bg-amber-500';
  return 'bg-primary';
};

const Meter = ({ label, used, limit, resetsAt }) => {
  const fraction = limit > 0 ? Math.min(1, used / limit) : 1;
  // Only a spent meter needs the unblock time; formatResetTime renders the
  // backend's UTC timestamp in the viewer's timezone.
  const resetPhrase = fraction >= 1 && resetsAt ? formatResetTime(resetsAt) : null;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-sm font-semibold tabular-nums">
          {used}<span className="font-normal text-muted-foreground"> / {limit}</span>
        </span>
      </div>
      <Progress value={fraction * 100} aria-label={label} aria-valuetext={`${used} of ${limit} used`} className="h-2" indicatorClassName={meterColor(fraction)} />
      {resetPhrase && <p className="mt-1.5 text-xs text-muted-foreground">Resets {resetPhrase}</p>}
    </div>
  );
};

/** Daily AI usage meters, driven by GET /api/plans/me/. */
const UsagePanel = ({ planName, usage }) => {
  if (!usage) return null;

  return (
    <section className="flex h-full flex-col rounded-2xl bg-card p-6 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-sm font-semibold">Today’s AI usage</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Limits reset on a rolling 24-hour window</p>
        </div>
        <Badge variant="secondary" className="h-6 shrink-0 px-2.5 font-semibold">{planName}</Badge>
      </div>

      <div className="flex-1 flex flex-col justify-center space-y-6">
        {USAGE_ROWS.map(({ key, label }) => {
          const row = usage[key];
          if (!row) return null;
          return <Meter key={key} label={label} used={row.used} limit={row.limit} resetsAt={row.resets_at} />;
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div><p className="text-sm font-medium">More room to learn</p><p className="mt-1 text-xs text-muted-foreground">Explore plans with higher AI limits.</p></div>
<Button asChild variant="outline"><Link to="/pricing">Compare plans<ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </section>
  );
};

const usageRow = PropTypes.shape({ used: PropTypes.number.isRequired, limit: PropTypes.number.isRequired, resets_at: PropTypes.string });
Meter.propTypes = { label: PropTypes.string.isRequired, used: PropTypes.number.isRequired, limit: PropTypes.number.isRequired, resetsAt: PropTypes.string };
UsagePanel.propTypes = { planName: PropTypes.string.isRequired, usage: PropTypes.objectOf(usageRow) };

export default UsagePanel;
