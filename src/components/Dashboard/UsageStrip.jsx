import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { AlertTriangle, Clock } from 'lucide-react';
import ResourceError from '../Feedback/ResourceError';
import { AllowanceMeter } from '../Usage/Allowance';
import { Skeleton } from '../Loading/Skeletons';
import { formatClock, formatMegabytes, leftLabel, nextPlanUp } from '@/lib/allowance';
import { formatStorage } from '../../services/planService';
import { cn } from '@/lib/utils';

function warning(label, allowance, nowMs) {
  if (!allowance || allowance.status === 'ok') return null;
  const out = allowance.status === 'out';
  if (allowance.unit)
    return {
      label,
      out,
      text: out
        ? 'Storage full · delete files to free space'
        : `Storage running low · ${formatMegabytes(allowance.left)} free`,
    };
  const clock = formatClock(allowance.resetsAt, nowMs);
  return {
    label,
    out,
    text: `${label} ${out ? 'used up' : 'running low'}${clock ? ` · ${out ? 'back' : 'next back'} ${clock}` : ''}`,
  };
}

function storageLabel({ used, limit }) {
  const usedText = formatMegabytes(used);
  const limitText = formatStorage(limit);
  const unit = limitText.split(' ')[1];
  return `${usedText.endsWith(` ${unit}`) ? usedText.slice(0, -unit.length - 1) : usedText} of ${limitText}`;
}

function Meter({ label, allowance, loading, storage = false }) {
  const pending = loading || !allowance;
  return (
    <div
      className={cn(
        'flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 @2xl:block',
        storage ? 'max-sm:col-span-full max-sm:grid max-sm:grid-cols-subgrid' : 'max-sm:block'
      )}
    >
      <dt
        className={cn(
          'wrap-anywhere text-xs leading-4 text-muted-foreground @2xl:text-[11px]',
          storage && 'max-sm:col-start-2'
        )}
      >
        {label}
      </dt>
      <dd
        className={cn(
          'min-w-0 wrap-anywhere text-xs font-medium leading-4 tabular-nums @2xl:mt-0.5',
          !storage && 'max-sm:mt-0.5 max-sm:text-[15px] max-sm:font-semibold max-sm:leading-5',
          pending && 'self-center'
        )}
      >
        {pending ? (
          <span
            role="status"
            aria-label={`Loading ${label.toLowerCase()}`}
            className={cn('flex h-4 items-center', !storage && 'max-sm:h-5')}
          >
            <Skeleton className="h-3 w-16" />
          </span>
        ) : allowance.unit ? (
          storageLabel(allowance)
        ) : (
          leftLabel(allowance)
        )}
      </dd>
      <dd
        aria-hidden="true"
        className={cn('mt-1.5 w-full', storage ? 'max-sm:col-span-full max-sm:mt-2.5' : 'max-sm:hidden')}
      >
        {pending ? <Skeleton className="h-1 w-full" /> : <AllowanceMeter allowance={allowance} className="h-1" />}
      </dd>
    </div>
  );
}
Meter.propTypes = {
  label: PropTypes.string.isRequired,
  allowance: PropTypes.object,
  loading: PropTypes.bool,
  storage: PropTypes.bool,
};

function Failed({ what, onRetry, className }) {
  return (
    <div className={cn('min-w-0 text-xs text-muted-foreground', className)}>
      <dt className="sr-only">{what}</dt>
      <dd>
        {what} couldn’t load.{' '}
        <button
          type="button"
          onClick={onRetry}
          className="rounded-sm font-medium text-foreground underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Try again<span className="sr-only">: {what}</span>
        </button>
      </dd>
    </div>
  );
}
Failed.propTypes = {
  what: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
  className: PropTypes.string,
};

export default function UsageStrip({ account, plans, nowMs, embedded = false }) {
  const { plan, usage, storage } = account;
  if (usage.status === 'error' && storage.status === 'error') {
    return (
      <ResourceError
        embedded={embedded}
        title="Your usage couldn’t load"
        onRetry={() => {
          usage.retry();
          storage.retry();
        }}
      />
    );
  }
  const summary = usage.data?.summary;
  const chat = usage.data?.chat;
  const warnings = [
    warning('Summaries', summary, nowMs),
    warning('AI chat', chat, nowMs),
    warning('Storage', storage.data, nowMs),
  ].filter(Boolean);
  const next = nextPlanUp(plans, plan.data?.slug);
  const upgrade = plan.data && (plan.data.slug === 'free' || warnings.length > 0) && (!plans || next);

  return (
    <section
      aria-labelledby="usage-title"
      className={cn('@container', !embedded && 'overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10')}
    >
      <div className="grid items-center gap-x-5 px-4 py-3.5 max-sm:grid-cols-[minmax(min-content,1fr)_auto_auto] max-sm:items-baseline max-sm:gap-x-1.5 max-sm:gap-y-4 max-sm:py-4 @2xl:grid-cols-[auto_minmax(0,1fr)] @2xl:py-2.5">
        <h2 id="usage-title" className="min-w-0 text-sm font-semibold max-sm:col-start-1 max-sm:row-start-1">
          {plan.status === 'loading' ? (
            <>
              <span className="sr-only">Usage</span>
              <Skeleton className="h-4 w-16" />
            </>
          ) : plan.data?.name ? (
            `${plan.data.name} plan`
          ) : (
            'Usage'
          )}
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-4 max-sm:contents @2xl:mt-0 @2xl:grid-cols-3">
          <dl className="min-w-0 max-sm:col-span-full max-sm:row-start-1 max-sm:grid max-sm:grid-cols-subgrid @2xl:self-end">
            {storage.status === 'error' ? (
              <Failed
                what="Storage"
                onRetry={storage.retry}
                className="max-sm:col-span-2 max-sm:col-start-2 max-sm:text-right"
              />
            ) : (
              <Meter storage label="Storage" allowance={storage.data} loading={storage.status === 'loading'} />
            )}
          </dl>
          <div role="group" aria-labelledby="usage-window" className="min-w-0 max-sm:col-span-full @2xl:col-span-2">
            <p id="usage-window" className="mb-2 text-xs font-medium text-muted-foreground @2xl:mb-1">
              Last 24 hours
            </p>
            <dl
              className={cn(
                'grid grid-cols-1 gap-3 @2xl:grid-cols-2 @2xl:gap-4',
                usage.status !== 'error' &&
                  'max-sm:grid-cols-2 max-sm:gap-0 max-sm:divide-x max-sm:*:first:pr-4 max-sm:*:last:pl-4'
              )}
            >
              {usage.status === 'error' ? (
                <Failed what="AI allowances" onRetry={usage.retry} className="@2xl:col-span-2" />
              ) : (
                <>
                  <Meter label="Summaries" allowance={summary} loading={usage.status === 'loading'} />
                  <Meter label="AI chat" allowance={chat} loading={usage.status === 'loading'} />
                </>
              )}
            </dl>
          </div>
        </div>
      </div>
      {(warnings.length > 0 || upgrade) && (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 max-sm:pb-4">
          {warnings.map(({ label, out, text }) => {
            const Icon = out ? AlertTriangle : Clock;
            return (
              <span
                key={label}
                data-slot="usage-warning"
                className={cn(
                  'inline-flex min-w-0 items-start gap-1.5 rounded-xl px-2 py-0.5 text-[11px] font-medium leading-4',
                  out ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'
                )}
              >
                <Icon aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                <span className="min-w-0 wrap-anywhere">{text}</span>
              </span>
            );
          })}
          {upgrade && (
            <Link
              to="/pricing"
              className="inline-flex min-h-11 items-center rounded-sm text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:-my-3.5 md:min-h-7 @2xl:ml-auto"
            >
              {next ? `Upgrade to ${next.name}` : 'See plans'}
              <span aria-hidden="true">&nbsp;→</span>
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

const resource = PropTypes.shape({ status: PropTypes.string, data: PropTypes.any, retry: PropTypes.func });
UsageStrip.propTypes = {
  account: PropTypes.shape({ plan: resource.isRequired, usage: resource.isRequired, storage: resource.isRequired })
    .isRequired,
  plans: PropTypes.array,
  nowMs: PropTypes.number,
  embedded: PropTypes.bool,
};
