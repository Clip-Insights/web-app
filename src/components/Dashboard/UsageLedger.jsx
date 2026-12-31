import PropTypes from 'prop-types';
import { Link } from 'react-router';
import { AllowanceMeter, StatusTag } from '../Usage/Allowance';
import { Skeleton } from '../Loading/Skeletons';
import { formatClock, formatMegabytes, leftLabel, nextPlanUp, planPrice as price } from '@/lib/allowance';
import { formatResetTime, formatStorage } from '../../services/planService';

const dollars = (value) => `$${Number.isInteger(value) ? value : value.toFixed(2)}`;

const amount = (row, value) => (row.unit ? formatStorage(value) : Number(value).toLocaleString());
const used = (row) =>
  row.unit
    ? `${formatMegabytes(row.allowance.used)} of ${formatStorage(row.allowance.limit)} used`
    : `${row.allowance.used} of ${row.allowance.limit} used`;

function NextBack({ allowance, nowMs }) {
  if (allowance.unit) return <span className="text-muted-foreground">Doesn’t refill: delete files to free space</span>;
  if (allowance.limit === 0) return <span className="text-muted-foreground">Not included on this plan</span>;
  if (allowance.used === 0) return <span className="text-muted-foreground">All {allowance.limit} available</span>;
  const clock = formatClock(allowance.resetsAt, nowMs);
  if (!clock) return <span className="text-muted-foreground">—</span>;
  const until = formatResetTime(allowance.resetsAt, nowMs);
  return (
    <span className={allowance.status === 'out' ? 'font-medium' : undefined}>
      {clock}
      {until && <span className="font-normal text-muted-foreground"> · {until}</span>}
    </span>
  );
}

function OnNextPlan({ row, next, current }) {
  const theirs = Number(row.planValue(next));
  if (!theirs) return <span className="text-muted-foreground">—</span>;
  const ours = Number(row.planValue(current)) || Number(row.allowance?.limit) || 0;
  const times = ours > 0 ? theirs / ours : null;
  return (
    <>
      <span className="font-medium">{amount(row, theirs)}</span>
      {times > 1 && (
        <span className="text-muted-foreground">
          {' '}
          · {Number.isInteger(times) || times >= 10 ? Math.round(times) : times.toFixed(1)}×
        </span>
      )}
    </>
  );
}

export default function UsageLedger({ account, plans, nowMs }) {
  const { plan, usage, storage } = account;
  const current = plans?.find((entry) => entry.slug === plan.data?.slug) ?? null;
  const next = nextPlanUp(plans, plan.data?.slug);
  const fileCap = current?.max_file_size_mb;
  const rows = [
    {
      key: 'summary',
      name: 'Summaries',
      window: 'Rolling 24 hours',
      allowance: usage.data?.summary,
      resource: usage,
      planValue: (entry) => entry?.daily_summaries,
    },
    {
      key: 'chat',
      name: 'AI chat',
      window: 'Rolling 24 hours',
      allowance: usage.data?.chat,
      resource: usage,
      planValue: (entry) => entry?.daily_chat_messages,
    },
    {
      key: 'storage',
      name: 'Storage',
      window: fileCap ? `Kept until you delete · ${fileCap} MB per file` : 'Kept until you delete',
      allowance: storage.data,
      resource: storage,
      planValue: (entry) => entry?.storage_limit_mb,
      unit: 'MB',
    },
  ];
  const cell = '@2xl:py-3.5 @2xl:pr-5';

  return (
    <div className="@container">
      <p className="px-4 py-3 text-xs text-muted-foreground">
        Summaries and chat come back one at a time, 24 hours after each use.
      </p>
      <table role="table" className="w-full text-sm">
        <caption className="sr-only">
          What’s left of each allowance{next ? `, and what the ${next.name} plan gives` : ''}
        </caption>
        <thead
          role="rowgroup"
          className="hidden bg-muted/40 text-left text-xs text-muted-foreground @2xl:table-header-group"
        >
          <tr role="row" className="border-y">
            <th role="columnheader" scope="col" className="px-4 py-2 font-medium">
              Allowance
            </th>
            <th role="columnheader" scope="col" className="py-2 pr-5 font-medium">
              Left
            </th>
            <th role="columnheader" scope="col" className="w-[24%] py-2 pr-5 font-medium">
              Used
            </th>
            <th role="columnheader" scope="col" className="py-2 pr-5 font-medium">
              Next one back
            </th>
            {next && (
              <th role="columnheader" scope="col" className="border-l px-4 py-2 font-medium">
                <Link
                  to="/pricing"
                  className="rounded-sm text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  On {next.name} · {dollars(price(next))}/mo
                </Link>
              </th>
            )}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr
              role="row"
              key={row.key}
              className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 border-b px-4 py-3.5 first:border-t last:border-0 @2xl:table-row @2xl:p-0 @2xl:first:border-t-0"
            >
              <th
                role="rowheader"
                scope="row"
                className="col-start-1 row-start-1 min-w-0 text-left align-middle font-medium @2xl:px-4 @2xl:py-3.5"
              >
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {row.name}
                  {row.allowance && <StatusTag status={row.allowance.status} />}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">{row.window}</span>
              </th>
              {row.resource.status === 'loading' ? (
                <>
                  <td role="cell" className={`col-start-2 row-start-1 ${cell}`}>
                    <Skeleton className="h-5 w-14" />
                  </td>
                  <td role="cell" className={`col-span-2 ${cell}`}>
                    <Skeleton className="h-2 w-full" />
                  </td>
                  <td role="cell" className={`col-span-2 ${cell}`}>
                    <Skeleton className="h-3 w-28" />
                  </td>
                  {next && <td role="cell" className="col-span-2 @2xl:border-l @2xl:px-4" />}
                </>
              ) : !row.allowance ? (
                <td role="cell" colSpan={next ? 4 : 3} className={`col-span-2 text-xs text-muted-foreground ${cell}`}>
                  Couldn’t load.{' '}
                  <button
                    type="button"
                    onClick={row.resource.retry}
                    className="font-medium text-foreground underline underline-offset-2"
                  >
                    Try again<span className="sr-only">: {row.name}</span>
                  </button>
                </td>
              ) : (
                <>
                  <td
                    role="cell"
                    className={`col-start-2 row-start-1 wrap-anywhere text-right tabular-nums @2xl:text-left ${cell}`}
                  >
                    <Left allowance={row.allowance} />
                  </td>
                  <td role="cell" className={`col-span-2 ${cell}`}>
                    <AllowanceMeter allowance={row.allowance} />
                    <span className="mt-1 block text-xs tabular-nums text-muted-foreground">{used(row)}</span>
                  </td>
                  <td role="cell" className={`col-span-2 text-xs ${cell}`}>
                    {!row.unit && <span className="text-muted-foreground @2xl:hidden">Next one back: </span>}
                    <NextBack allowance={row.allowance} nowMs={nowMs} />
                  </td>
                  {next && (
                    <td role="cell" className="col-span-2 text-xs @2xl:border-l @2xl:px-4 @2xl:py-3.5">
                      <span className="text-muted-foreground @2xl:hidden">On {next.name}: </span>
                      <OnNextPlan row={row} next={next} current={current} />
                    </td>
                  )}
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Left({ allowance }) {
  const [figure, ...rest] = leftLabel(allowance).split(' ');
  return (
    <>
      <span className="text-xl font-semibold leading-none tracking-tight">{figure}</span>
      <span className="text-xs text-muted-foreground"> {rest.join(' ')}</span>
    </>
  );
}

const resource = PropTypes.shape({ status: PropTypes.string, data: PropTypes.any, retry: PropTypes.func });
UsageLedger.propTypes = {
  account: PropTypes.shape({ plan: resource.isRequired, usage: resource.isRequired, storage: resource.isRequired })
    .isRequired,
  plans: PropTypes.array,
  nowMs: PropTypes.number,
};
NextBack.propTypes = { allowance: PropTypes.object.isRequired, nowMs: PropTypes.number };
OnNextPlan.propTypes = {
  row: PropTypes.object.isRequired,
  next: PropTypes.object.isRequired,
  current: PropTypes.object,
};
Left.propTypes = { allowance: PropTypes.object.isRequired };
