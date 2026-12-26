import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { Gauge } from 'lucide-react';
import { useAccountUsage } from '@/context/useAccountUsage';
import { leftLabel } from '@/lib/allowance';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const fractionLeft = ([, allowance]) => (allowance.limit ? allowance.left / allowance.limit : 0);

function summarize(rows, loading, constrained) {
  if (constrained) {
    const [label, allowance] = constrained;
    if (allowance.unit) return allowance.status === 'out' ? 'Storage full' : `${leftLabel(allowance)} in storage`;
    return `${allowance.left} of ${allowance.limit} ${label} left`;
  }
  if (loading) return 'Checking allowances…';
  return rows.every(([, allowance]) => allowance) ? 'All allowances OK' : 'Some allowances unavailable';
}

export default function AllowanceSummary({ compact = false, onNavigate }) {
  const account = useAccountUsage();
  if (!account) return null;
  const { plan, usage, storage } = account;
  const rows = [
    ['summaries', usage.data?.summary],
    ['chat messages', usage.data?.chat],
    ['storage', storage.data],
  ];
  const constrained = rows
    .filter(([, allowance]) => allowance && allowance.status !== 'ok')
    .sort((a, b) => fractionLeft(a) - fractionLeft(b))[0];
  const status = constrained?.[1].status;
  const summary = summarize(
    rows,
    [usage, storage].some((resource) => resource.status === 'loading'),
    constrained
  );
  const name = plan.data?.name ?? 'Plan';

  if (compact)
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button asChild variant="ghost" size="icon" className="hidden text-muted-foreground md:inline-flex">
              <Link to="/pricing" aria-label="Plan and allowances" className="relative">
                <Gauge aria-hidden="true" />
                {status && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute top-1 right-1 size-2 rounded-full',
                      status === 'out' ? 'bg-destructive' : 'bg-[var(--warning)]'
                    )}
                  />
                )}
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {name} · {summary}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );

  return (
    <section
      aria-label="Allowances"
      className={cn(
        'my-2 flex items-center justify-between gap-2 rounded-lg p-2.5 text-xs',
        status === 'out' && 'bg-destructive/10 text-destructive',
        status === 'low' && 'bg-[color-mix(in_oklab,var(--warning)_10%,transparent)] text-[var(--warning)]',
        !status && 'bg-secondary text-secondary-foreground'
      )}
    >
      <p className="min-w-0 wrap-anywhere">
        <strong className="font-semibold">{name}</strong> · <span>{summary}</span>
      </p>
      {plan.data?.slug !== 'premium' && (
        <Link
          to="/pricing"
          onClick={onNavigate}
          className="inline-flex min-h-9 shrink-0 items-center rounded-sm font-medium underline underline-offset-2 outline-none hover:decoration-2 focus-visible:ring-3 focus-visible:ring-ring/50 [@media(pointer:coarse)]:min-h-11"
        >
          {plan.data ? 'Upgrade' : 'See plans'}
        </Link>
      )}
    </section>
  );
}

AllowanceSummary.propTypes = { compact: PropTypes.bool, onNavigate: PropTypes.func };
