/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
// Iterations on the Workbench "plan ledger" dashboard. Every one shows the same
// real numbers: /plans/me usage counters (used, limit, remaining, resets_at),
// storage-info (used/allowed MB), the plan catalogue and the file list.
import { AlertTriangle, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { BShell, BError } from './shell';
import { Checklist } from './home';
import { Meter, PdfGlyph, ProtoLink, Shimmer, daysSince, formatSize, formatStorage, relativeDay, title, useLibrary } from '../shared';
import { NOW, catalog, plans, storageFor, toneVar, usageFor, usageHistoryFor } from '../fixtures';
import { StatusTag, UnitMeter, clock, level, until } from './usage';

const MB = 1024 * 1024;
const FREE = plans.find(plan => plan.slug === 'free');
const PRO = plans.find(plan => plan.slug === 'pro');
const sumMb = (files) => Math.round(files.reduce((sum, file) => sum + file.size, 0) / MB * 10) / 10;
const newest = (a, b) => new Date(b.created_date) - new Date(a.created_date);

function useDashboard(state) {
  const library = useLibrary(state === 'new' ? 'empty' : state);
  return {
    library,
    usage: usageFor(state),
    storage: storageFor(state),
    recent: [...library.files].sort(newest),
    loading: state === 'loading',
    error: state === 'error',
    isNew: state === 'new',
    atLimit: state === 'limit',
  };
}

function Page({ library, children }) {
  return (
    <BShell library={library} crumbs={['Overview']} showUsage={false} actions={<Button size="sm" asChild><ProtoLink to="files"><Upload aria-hidden="true" />Upload</ProtoLink></Button>}>
      <div className="mx-auto max-w-6xl p-4 sm:p-6">{children}</div>
    </BShell>
  );
}

function Head({ id, children, action }) {
  return <div className="mb-2 flex items-center justify-between gap-3"><h2 id={id} className="text-[13px] font-semibold">{children}</h2>{action}</div>;
}

function FolderTag({ library, id }) {
  const folder = library.folders.find(entry => entry.id === id);
  if (!folder) return <span className="text-muted-foreground">Not in a folder</span>;
  return <span className="flex min-w-0 items-center gap-1.5"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: toneVar[folder.tone] }} /><span className="truncate">{folder.name}</span></span>;
}

function RecentList({ library, files, loading, rows = 6, empty = 'No PDFs yet.', aside }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {loading ? Array.from({ length: rows }, (_, row) => <div key={row} className="flex h-12 items-center gap-3 border-b px-3 last:border-0 sm:h-10"><Shimmer className="size-5" /><Shimmer className="h-3 w-1/2" /></div>)
        : files.length === 0 ? <div className="px-4 py-8 text-center text-[13px] text-muted-foreground">{empty}</div>
        : files.slice(0, rows).map(file => (
          <a key={file.id} href={file.path} className="flex h-12 items-center gap-3 border-b px-3 outline-none last:border-0 hover:bg-muted/50 focus-visible:bg-muted sm:h-10">
            <PdfGlyph className="size-5 text-[6px]" />
            <span className="min-w-0 flex-1 truncate text-[13px]">{title(file.name)}</span>
            <span className="hidden w-48 text-[12px] text-muted-foreground md:block"><FolderTag library={library} id={file.folder_id} /></span>
            <span className="w-20 shrink-0 text-right text-[12px] tabular-nums text-muted-foreground">{aside ? aside(file) : relativeDay(file.created_date)}</span>
          </a>
        ))}
    </div>
  );
}

const ViewAll = () => <ProtoLink to="files" className="text-[12px] text-muted-foreground hover:text-foreground">View all →</ProtoLink>;

/* ------------------------------------------------------------------------ */
/* 1 · Plan ledger, as first proposed                                        */
/* ------------------------------------------------------------------------ */

function StorageByFolder({ library, loading }) {
  const rows = [...library.folders.map(folder => ({ id: folder.id, name: folder.name, tone: folder.tone, size: library.files.filter(file => file.folder_id === folder.id).reduce((sum, file) => sum + file.size, 0) })),
    { id: 'none', name: 'Not in a folder', size: library.files.filter(file => !file.folder_id).reduce((sum, file) => sum + file.size, 0) }]
    .filter(row => row.size > 0).sort((a, b) => b.size - a.size);
  const max = rows[0]?.size || 1;
  if (loading) return <div className="space-y-3 rounded-lg border bg-card p-3.5">{[0, 1, 2, 3].map(row => <Shimmer key={row} className="h-3 w-full" />)}</div>;
  if (rows.length === 0) return <p className="rounded-lg border bg-card p-3.5 text-[12px] text-muted-foreground">Nothing stored yet.</p>;
  return (
    <ul className="space-y-2.5 rounded-lg border bg-card p-3.5">
      {rows.map(row => (
        <li key={row.id} className="text-[12px]">
          <div className="flex justify-between gap-3"><span className="truncate">{row.name}</span><span className="shrink-0 tabular-nums text-muted-foreground">{formatSize(row.size)}</span></div>
          <span aria-hidden="true" className="mt-1 block h-1.5 rounded-full bg-primary/70" style={{ width: `${Math.max(2, row.size / max * 100)}%` }} />
        </li>
      ))}
    </ul>
  );
}

export function Dashboard3({ state }) {
  const { library, usage, storage, recent, loading, error, isNew, atLimit } = useDashboard(state);
  const rows = [
    { name: 'Summaries', note: 'per 24 hours, rolling', used: usage.summary.used, limit: usage.summary.limit, left: usage.summary.remaining, back: usage.summary.resets_at ? `${clock(usage.summary.resets_at)}, then one at a time` : 'Nothing used', pro: `${PRO.daily_summaries}`, row: usage.summary },
    { name: 'Chat messages', note: 'per 24 hours, rolling', used: usage.chat.used, limit: usage.chat.limit, left: usage.chat.remaining, back: usage.chat.resets_at ? `${clock(usage.chat.resets_at)}, then one at a time` : 'Nothing used', pro: `${PRO.daily_chat_messages}`, row: usage.chat },
    { name: 'Storage', note: `${FREE.max_file_size_mb} MB per file`, used: storage.usedMb, limit: storage.totalMb, left: `${(storage.totalMb - storage.usedMb).toFixed(1)} MB`, back: 'When you delete files', pro: '1 GB', unit: ' MB', row: { used: storage.usedMb, limit: storage.totalMb } },
  ];
  return (
    <Page library={library}>
      {error ? <BError>Usage couldn’t load. Your files are listed below.</BError> : (
        <section aria-labelledby="usage" className="overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <h2 id="usage" className="flex items-center gap-2 text-[14px] font-semibold">Usage <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">Free plan</span></h2>
            <Button size="xs" variant={atLimit ? 'default' : 'outline'} asChild><ProtoLink to="pricing">Compare plans</ProtoLink></Button>
          </div>
          <table className="w-full text-[13px]">
            <thead className="hidden text-left text-[11px] text-muted-foreground md:table-header-group">
              <tr className="border-b"><th scope="col" className="px-4 py-2 font-medium">Resource</th><th scope="col" className="w-[30%] py-2 pr-6 font-medium">Used</th><th scope="col" className="py-2 pr-6 font-medium">Left</th><th scope="col" className="py-2 pr-6 font-medium">Comes back</th><th scope="col" className="bg-secondary/50 px-4 py-2 font-medium text-secondary-foreground">On Pro · ${PRO.monthly_price_usd}/mo</th></tr>
            </thead>
            <tbody>
              {rows.map(entry => {
                const status = level(entry.row);
                return (
                  <tr key={entry.name} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 border-b px-4 py-3 last:border-0 md:table-row md:p-0">
                    <th scope="row" className="col-start-1 row-start-1 text-left font-medium md:px-4 md:py-3">{entry.name}<span className="block text-[11px] font-normal text-muted-foreground">{entry.note}</span></th>
                    <td className="col-span-2 row-start-2 md:py-3 md:pr-6">
                      {loading ? <Shimmer className="h-3 w-full" /> : <div className="flex items-center gap-3"><Meter value={entry.used} max={entry.limit} className="h-2 flex-1" /><span className="shrink-0 whitespace-nowrap text-right text-[12px] tabular-nums text-muted-foreground md:w-28">{entry.used}{entry.unit} / {entry.limit}{entry.unit}</span></div>}
                    </td>
                    <td className="col-start-2 row-start-1 text-right tabular-nums md:py-3 md:pr-6 md:text-left">
                      {loading ? <Shimmer className="h-3 w-10" /> : <span className={`inline-flex items-center gap-1 ${status === 'ok' ? '' : 'font-semibold'}`}>{status === 'out' && <AlertTriangle className="size-3.5 text-warning" aria-label="Used up" />}{entry.left}<span className="font-normal text-muted-foreground md:hidden"> left</span></span>}
                    </td>
                    <td className="col-span-2 text-[12px] text-muted-foreground md:py-3 md:pr-6">{loading ? <Shimmer className="h-3 w-24" /> : <><span className="md:hidden">Comes back: </span>{status === 'out' && entry.row.resets_at ? <span className="font-medium text-foreground">{clock(entry.row.resets_at)} ({until(entry.row.resets_at)})</span> : entry.back}</>}</td>
                    <td className="col-span-2 text-[12px] md:bg-secondary/50 md:px-4 md:py-3 md:text-[13px] md:font-medium md:text-secondary-foreground"><span className="text-muted-foreground md:hidden">On Pro: </span>{entry.pro}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {atLimit && <p className="border-t bg-warning/5 px-4 py-2.5 text-[12px]">Everything is at or near its limit. Pro is ${PRO.monthly_price_usd} a month, or $50 a year.</p>}
        </section>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <section aria-labelledby="recent" className="min-w-0"><Head id="recent" action={<ViewAll />}>Recently saved</Head><RecentList library={library} files={recent} loading={loading} rows={7} empty="No PDFs yet. Finish the setup steps to add your first." /></section>
        <aside className="space-y-6">
          {isNew ? <section aria-labelledby="setup"><Head id="setup">Get set up · 0 of 3</Head><Checklist /></section>
            : <section aria-labelledby="space"><Head id="space">Where your storage goes</Head><StorageByFolder library={library} loading={loading} /></section>}
        </aside>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------------ */
/* Ledger iterations: shared pieces                                          */
/* ------------------------------------------------------------------------ */

const PREMIUM = plans.find(plan => plan.slug === 'premium');
const counter = (row) => ({ used: row.used, limit: row.limit, left: row.remaining, resets: row.resets_at });
const times = (value) => `${Number.isInteger(value) || value >= 10 ? Math.round(value) : value.toFixed(1)}×`;

// Same three allowances in every iteration, in the order people hit them.
function ledgerRows(usage, storage, loading = false) {
  return [
    { key: 'summary', name: 'Summaries', window: 'Rolling 24 hours', ...counter(usage.summary), refills: true, planValue: plan => plan.daily_summaries },
    { key: 'chat', name: 'Chat messages', window: 'Rolling 24 hours', ...counter(usage.chat), refills: true, planValue: plan => plan.daily_chat_messages },
    { key: 'storage', name: 'Storage', window: `Kept until you delete · ${FREE.max_file_size_mb} MB per file`, used: storage.usedMb, limit: storage.totalMb, left: Math.round((storage.totalMb - storage.usedMb) * 10) / 10, resets: null, unit: 'MB', refills: false, planValue: plan => plan.storage_limit_mb },
  ].map(row => ({ ...row, pending: loading }));
}
const amount = (row, value) => row.unit ? formatStorage(value) : value.toLocaleString();
const leftLabel = (row) => row.unit ? 'MB free' : `of ${row.limit} left`;



function NextBack({ row, prefix = '' }) {
  if (!row.refills) return <span className="text-muted-foreground">Doesn’t refill: delete files to free space</span>;
  if (!row.resets) return <span className="text-muted-foreground">Nothing used yet</span>;
  const out = level(row) === 'out';
  return <span className={out ? 'font-medium text-foreground' : 'text-foreground'}>{prefix}{clock(row.resets)}<span className="font-normal text-muted-foreground"> · {until(row.resets)}</span></span>;
}

function LimitFooter({ storage }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-warning/5 px-4 py-2.5 text-[12px]">
      <span>AI allowance used up and storage {Math.round(storage.usedMb / storage.totalMb * 100)}% full. Pro is ${PRO.monthly_price_usd} a month, or ${catalog.pro.annual_price_usd} a year.</span>
      <Button size="xs" asChild><ProtoLink to="pricing">Upgrade to Pro</ProtoLink></Button>
    </div>
  );
}

const RollingNote = () => <p className="text-[12px] text-muted-foreground">Summaries and chat come back one at a time, 24 hours after each use.</p>;

function LowerHalf({ library, recent, loading, isNew, rows = 7 }) {
  if (isNew) return <section aria-labelledby="setup" className="mt-6 max-w-2xl"><Head id="setup">Get set up · 0 of 3</Head><Checklist /><p className="mt-2 text-[12px] text-muted-foreground">Your PDFs will show up here once the first one is in the library.</p></section>;
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
      <section aria-labelledby="recent" className="min-w-0"><Head id="recent" action={<ViewAll />}>Recently saved</Head><RecentList library={library} files={recent} loading={loading} rows={rows} empty="No PDFs yet. Finish the setup steps to add your first." /></section>
      <aside className="space-y-6">
        {isNew ? <section aria-labelledby="setup"><Head id="setup">Get set up · 0 of 3</Head><Checklist /></section>
          : <section aria-labelledby="space"><Head id="space">Where your storage goes</Head><StorageByFolder library={library} loading={loading} /></section>}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* 2 · Refined ledger                                                        */
/* ------------------------------------------------------------------------ */

export function Dashboard6({ state }) {
  const { library, usage, storage, recent, loading, error, isNew, atLimit } = useDashboard(state);
  const rows = ledgerRows(usage, storage, loading);
  const cell = 'md:py-3.5 md:pr-6';
  return (
    <Page library={library}>
      {error ? <BError>Usage couldn’t load. Your files are listed below.</BError> : (
        <section aria-labelledby="usage" className="overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3">
            <div><h2 id="usage" className="text-[14px] font-semibold">Usage on the Free plan</h2><RollingNote /></div>
            <Button size="xs" variant={atLimit ? 'default' : 'outline'} asChild><ProtoLink to="pricing">Compare plans</ProtoLink></Button>
          </div>
          <table className="w-full text-[13px]">
            <thead className="hidden text-left text-[11px] text-muted-foreground md:table-header-group">
              <tr className="border-b">
                <th scope="col" className="px-4 py-2 font-medium">Allowance</th>
                <th scope="col" className="py-2 pr-6 font-medium">Left</th>
                <th scope="col" className="w-[26%] py-2 pr-6 font-medium">Used</th>
                <th scope="col" className="py-2 pr-6 font-medium">Next one back</th>
                <th scope="col" className="border-l px-4 py-2 font-medium"><ProtoLink to="pricing" className="text-primary hover:underline">On Pro · ${PRO.monthly_price_usd}/mo →</ProtoLink></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.key} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 border-b px-4 py-3.5 last:border-0 md:table-row md:p-0">
                  <th scope="row" className="col-start-1 row-start-1 text-left align-middle font-medium md:px-4 md:py-3.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">{row.name}<StatusTag row={row} /></span>
                    <span className="block text-[11px] font-normal text-muted-foreground">{row.window}</span>
                  </th>
                  <td className={`col-start-2 row-start-1 whitespace-nowrap text-right md:text-left ${cell}`}>
                    {loading ? <Shimmer className="h-5 w-12" /> : <><span className="text-[20px] font-semibold leading-none tracking-tight">{row.left}</span><span className="text-[12px] text-muted-foreground"> {leftLabel(row)}</span></>}
                  </td>
                  <td className={`col-span-2 ${cell}`}>
                    {loading ? <Shimmer className="h-2 w-full" /> : <><UnitMeter row={row} /><span className="mt-1 block text-[11px] tabular-nums text-muted-foreground">{amount(row, row.used)} of {amount(row, row.limit)} used</span></>}
                  </td>
                  <td className={`col-span-2 text-[12px] ${cell}`}>{loading ? <Shimmer className="h-3 w-28" /> : <>{row.refills && <span className="text-muted-foreground md:hidden">Next one back: </span>}<NextBack row={row} /></>}</td>
                  <td className="col-span-2 text-[12px] md:border-l md:px-4 md:py-3.5 md:text-[13px]">
                    <span className="text-muted-foreground md:hidden">On Pro: </span><span className="font-medium">{amount(row, row.planValue(PRO))}</span><span className="text-muted-foreground"> · {times(row.planValue(PRO) / row.planValue(FREE))}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {atLimit && <LimitFooter storage={storage} />}
        </section>
      )}
      <LowerHalf library={library} recent={recent} loading={loading} isNew={isNew} />
    </Page>
  );
}

/* ------------------------------------------------------------------------ */
/* 3 · Plan columns: your usage inside Free, Pro and Premium beside it       */
/* ------------------------------------------------------------------------ */

export function Dashboard7({ state }) {
  const { library, usage, storage, recent, loading, error, isNew, atLimit } = useDashboard(state);
  const rows = ledgerRows(usage, storage, loading);
  const caps = [{ key: 'file', name: 'Largest upload', window: 'Per PDF', value: plan => `${plan.max_file_size_mb} MB` }];
  const paid = [[PRO, catalog.pro.annual_price_usd, ''], [PREMIUM, catalog.premium.annual_price_usd, 'hidden md:table-cell']];
  return (
    <Page library={library}>
      {error ? <BError>Usage couldn’t load. Your files are listed below.</BError> : (
        <section aria-labelledby="usage" className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b text-left align-bottom">
                <th scope="col" className="w-[30%] px-4 py-3 font-normal md:w-[24%]"><h2 id="usage" className="text-[14px] font-semibold">Usage and plans</h2><span className="hidden text-[11px] text-muted-foreground sm:block">AI comes back 24 h after each use</span></th>
                <th scope="col" className="bg-secondary/60 px-4 py-3 font-normal">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold">Free<span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-medium leading-4 text-primary-foreground">Your plan</span></span>
                  <span className="block text-[11px] text-muted-foreground">$0</span>
                </th>
                {paid.map(([plan, yearly, visibility]) => (
                  <th key={plan.slug} scope="col" className={`px-4 py-3 font-normal ${visibility}`}>
                    <span className="block text-[13px] font-semibold">{plan.name}</span>
                    <span className="block text-[11px] text-muted-foreground">${plan.monthly_price_usd}/mo · ${yearly}/yr</span>
                    <Button size="xs" variant={plan.slug === 'pro' && atLimit ? 'default' : 'outline'} className="mt-2" asChild><ProtoLink to="pricing">Upgrade</ProtoLink></Button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.key} className="border-b last:border-0">
                  <th scope="row" className="px-4 py-3 text-left align-top font-medium">{row.name}<span className="hidden text-[11px] font-normal text-muted-foreground sm:block">{row.refills ? 'Rolling 24 hours' : 'Kept until you delete'}</span></th>
                  <td className="bg-secondary/30 px-4 py-3 align-top">
                    {loading ? <><Shimmer className="h-4 w-20" /><Shimmer className="mt-2 h-2 w-full" /></> : <>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1"><span className="whitespace-nowrap"><span className="text-[15px] font-semibold">{row.left}</span> <span className="text-[12px] text-muted-foreground">{leftLabel(row)}</span></span><StatusTag row={row} /></div>
                      <UnitMeter row={row} className="mt-1.5" />
                      <p className="mt-1 text-[11px] text-muted-foreground">{row.refills ? (row.resets ? <>Next back <span className={level(row) === 'out' ? 'font-medium text-foreground' : ''}>{clock(row.resets)}</span></> : 'Nothing used yet') : `${amount(row, row.used)} of ${amount(row, row.limit)} used`}</p>
                    </>}
                  </td>
                  {paid.map(([plan, , visibility]) => (
                    <td key={plan.slug} className={`px-4 py-3 align-top ${visibility}`}>
                      <span className="text-[15px] font-semibold">{amount(row, row.planValue(plan))}</span>
                      <span className="block text-[11px] text-muted-foreground">{times(row.planValue(plan) / row.planValue(FREE))} Free</span>
                    </td>
                  ))}
                </tr>
              ))}
              {caps.map(cap => (
                <tr key={cap.key}>
                  <th scope="row" className="px-4 py-3 text-left align-top font-medium">{cap.name}<span className="hidden text-[11px] font-normal text-muted-foreground sm:block">{cap.window}</span></th>
                  <td className="bg-secondary/30 px-4 py-3 align-top text-[15px] font-semibold">{cap.value(FREE)}</td>
                  {paid.map(([plan, , visibility]) => <td key={plan.slug} className={`px-4 py-3 align-top text-[15px] font-semibold ${visibility}`}>{cap.value(plan)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t px-4 py-2.5 text-[12px] text-muted-foreground md:hidden">Premium: {PREMIUM.daily_summaries} summaries, {PREMIUM.daily_chat_messages} chats a day and {formatStorage(PREMIUM.storage_limit_mb)}. <ProtoLink to="pricing" className="font-medium text-primary">All plans →</ProtoLink></p>
        </section>
      )}
      <LowerHalf library={library} recent={recent} loading={loading} isNew={isNew} />
    </Page>
  );
}

/* ------------------------------------------------------------------------ */
/* 4 · Ledger with a 7-day column: how often you hit each limit              */
/* ------------------------------------------------------------------------ */

const weekDays = Array.from({ length: 7 }, (_, index) => { const date = new Date(NOW); date.setDate(date.getDate() - 6 + index); return date; });
const dayName = (date, index) => index === 6 ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'short' });

function WeekBars({ values, limit, unit = '', noun }) {
  const max = Math.max(limit ?? 0, ...values, 1);
  return (
    <div className="flex h-9 items-end gap-1" aria-hidden="true">
      {values.map((value, index) => {
        const capped = limit != null && value >= limit;
        return (
          <Tooltip key={index}>
            <TooltipTrigger asChild>
              <span className="flex h-full w-3 items-end">
                <span className={`block w-full rounded-t-[3px] ${value === 0 ? 'h-px bg-border' : capped ? 'bg-warning' : index === 6 ? 'bg-primary' : 'bg-primary/45'}`} style={value ? { height: `${Math.max(8, value / max * 100)}%` } : undefined} />
              </span>
            </TooltipTrigger>
            <TooltipContent>{dayName(weekDays[index], index)}: {value}{unit} {noun}{capped ? ' · hit the limit' : ''}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}

export function Dashboard8({ state }) {
  const { library, usage, storage, recent, loading, error, isNew, atLimit } = useDashboard(state);
  const history = usageHistoryFor(state);
  // Storage added per day comes from the files' own dates: data the API already returns.
  const added = weekDays.map(day => sumMb(library.files.filter(file => daysSince(file.created_date) === daysSince(day.toISOString()))));
  const rows = ledgerRows(usage, storage, loading).map(row => {
    if (row.key === 'storage') {
      const total = Math.round(added.reduce((sum, value) => sum + value, 0) * 10) / 10;
      return { ...row, week: added, weekNote: total ? `${total} MB added this week` : 'Nothing added this week', unitLabel: ' MB', noun: 'added' };
    }
    const values = history[row.key];
    const capped = values.filter(value => value >= row.limit).length;
    return { ...row, week: values, cap: row.limit, weekNote: capped ? `Hit the limit on ${capped} of 7 days` : `Most in a day: ${Math.max(...values)} of ${row.limit}`, noun: row.key === 'summary' ? 'summaries' : 'messages' };
  });
  return (
    <Page library={library}>
      {error ? <BError>Usage couldn’t load. Your files are listed below.</BError> : (
        <section aria-labelledby="usage" className="overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3">
            <div><h2 id="usage" className="text-[14px] font-semibold">Usage on the Free plan</h2><RollingNote /></div>
            <Button size="xs" variant={atLimit ? 'default' : 'outline'} asChild><ProtoLink to="pricing">Compare plans</ProtoLink></Button>
          </div>
          <table className="w-full text-[13px]">
            <thead className="hidden text-left text-[11px] text-muted-foreground md:table-header-group">
              <tr className="border-b"><th scope="col" className="px-4 py-2 font-medium">Allowance</th><th scope="col" className="py-2 pr-6 font-medium">Left now</th><th scope="col" className="w-[22%] py-2 pr-6 font-medium">Used</th><th scope="col" className="py-2 pr-6 font-medium">Last 7 days</th><th scope="col" className="bg-secondary/50 px-4 py-2 font-medium text-secondary-foreground">On Pro · ${PRO.monthly_price_usd}/mo</th></tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.key} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 border-b px-4 py-3.5 last:border-0 md:table-row md:p-0">
                  <th scope="row" className="col-start-1 row-start-1 text-left font-medium md:px-4 md:py-3.5"><span className="flex flex-wrap items-center gap-x-2 gap-y-1">{row.name}<StatusTag row={row} /></span><span className="block text-[11px] font-normal text-muted-foreground">{row.refills ? (row.resets ? <>Next back {clock(row.resets)}</> : 'Rolling 24 hours') : 'Kept until you delete'}</span></th>
                  <td className="col-start-2 row-start-1 whitespace-nowrap text-right md:py-3.5 md:pr-6 md:text-left">{loading ? <Shimmer className="h-5 w-12" /> : <><span className="text-[20px] font-semibold leading-none tracking-tight">{row.left}</span><span className="text-[12px] text-muted-foreground"> {leftLabel(row)}</span></>}</td>
                  <td className="col-span-2 md:py-3.5 md:pr-6">{loading ? <Shimmer className="h-2 w-full" /> : <><UnitMeter row={row} /><span className="mt-1 block text-[11px] tabular-nums text-muted-foreground">{amount(row, row.used)} of {amount(row, row.limit)}</span></>}</td>
                  <td className="col-span-2 md:py-3.5 md:pr-6">
                    {loading ? <Shimmer className="h-9 w-28" /> : (
                      <div className="flex items-end gap-3">
                        <WeekBars values={row.week} limit={row.cap} unit={row.unitLabel} noun={row.noun} />
                        <span className="pb-0.5 text-[11px] leading-4 text-muted-foreground">{row.weekNote}</span>
                        <span className="sr-only">{row.week.map((value, index) => `${dayName(weekDays[index], index)} ${value}`).join(', ')}</span>
                      </div>
                    )}
                  </td>
                  <td className="col-span-2 text-[12px] md:bg-secondary/50 md:px-4 md:py-3.5 md:text-[13px]"><span className="text-muted-foreground md:hidden">On Pro: </span><span className="font-medium">{amount(row, row.planValue(PRO))}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {atLimit && <LimitFooter storage={storage} />}
        </section>
      )}
      <LowerHalf library={library} recent={recent} loading={loading} isNew={isNew} />
    </Page>
  );
}

/* ------------------------------------------------------------------------ */
/* 5 · Side ledger: files lead, the ledger is a column beside them           */
/* ------------------------------------------------------------------------ */

export function Dashboard9({ state }) {
  const { library, usage, storage, recent, loading, error, isNew, atLimit } = useDashboard(state);
  const rows = ledgerRows(usage, storage, loading);
  return (
    <Page library={library}>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {isNew && <section aria-labelledby="setup"><Head id="setup">Get set up · 0 of 3</Head><Checklist /></section>}
          <section aria-labelledby="recent"><Head id="recent" action={<ViewAll />}>Recently saved</Head><RecentList library={library} files={recent} loading={loading} rows={10} empty="No PDFs yet. Your first one will show up here." /></section>
          {!isNew && <section aria-labelledby="space"><Head id="space">Where your storage goes</Head><StorageByFolder library={library} loading={loading} /></section>}
        </div>
        <aside className="order-first lg:order-none">
          {error ? <BError>Usage couldn’t load.</BError> : (
            <section aria-labelledby="usage" className="overflow-hidden rounded-lg border bg-card lg:sticky lg:top-0">
              <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                <h2 id="usage" className="text-[14px] font-semibold">Free plan</h2>
                <Button size="xs" variant={atLimit ? 'default' : 'outline'} asChild><ProtoLink to="pricing">Compare plans</ProtoLink></Button>
              </div>
              <dl className="divide-y">
                {rows.map(row => (
                  <div key={row.key} className="px-4 py-3.5">
                    <dt className="flex items-center justify-between gap-2 text-[12px]"><span className="font-medium">{row.name}</span><StatusTag row={row} /></dt>
                    {loading ? <dd><Shimmer className="mt-2 h-6 w-20" /><Shimmer className="mt-2 h-2 w-full" /></dd> : <>
                      <dd className="mt-1.5 flex items-baseline justify-between gap-2"><span><span className="text-[22px] font-semibold leading-none tracking-tight">{row.left}</span><span className="text-[12px] text-muted-foreground"> {leftLabel(row)}</span></span><span className="text-[11px] text-muted-foreground">Pro: {amount(row, row.planValue(PRO))}</span></dd>
                      <dd className="mt-2"><UnitMeter row={row} /></dd>
                      <dd className="mt-1.5 text-[11px]">{row.refills ? <NextBack row={row} prefix="Next back " /> : <span className="text-muted-foreground">{amount(row, row.used)} used · doesn’t refill</span>}</dd>
                    </>}
                  </div>
                ))}
              </dl>
              <div className="border-t bg-muted/40 px-4 py-2.5 text-[11px] leading-4 text-muted-foreground">Summaries and chat come back one at a time, 24 hours after each use. {FREE.max_file_size_mb} MB per PDF.</div>
              {atLimit && <LimitFooter storage={storage} />}
            </section>
          )}
        </aside>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------------ */
/* 6 · Full plan: every limit, grouped by how it behaves                     */
/* ------------------------------------------------------------------------ */

export function Dashboard10({ state }) {
  const { library, usage, storage, recent, loading, error, isNew, atLimit } = useDashboard(state);
  const [summary, chat, store] = ledgerRows(usage, storage, loading);
  const number = (value, unit = '') => `${value.toLocaleString()}${unit}`;
  const groups = [
    { title: 'Comes back 24 hours after each use', rows: [summary, chat].map(row => ({ ...row, free: number(row.limit), pro: number(row.planValue(PRO)), measured: true })) },
    { title: 'Kept until you delete', rows: [
      { ...store, free: formatStorage(FREE.storage_limit_mb), pro: formatStorage(PRO.storage_limit_mb), measured: true },
      { key: 'file', name: 'Largest upload', free: `${FREE.max_file_size_mb} MB`, pro: `${PRO.max_file_size_mb} MB`, note: 'Per PDF', usageNote: 'Checked when you upload' },
    ] },
    { title: 'In the extension, per video', rows: [
      { key: 'notes', name: 'Notes', free: number(FREE.max_notes_per_video), pro: number(PRO.max_notes_per_video) },
      { key: 'chars', name: 'Note length', free: number(FREE.max_note_chars, ' characters'), pro: number(PRO.max_note_chars, ' characters') },
      { key: 'shots', name: 'Screenshots', free: number(FREE.max_screenshots_per_video), pro: number(PRO.max_screenshots_per_video) },
      { key: 'transcript', name: 'Transcript the AI reads', free: number(FREE.transcript_token_budget, ' tokens'), pro: number(PRO.transcript_token_budget, ' tokens'), note: 'Longer transcripts are trimmed', usageNote: 'Applied when you summarise or chat' },
    ] },
  ];
  return (
    <Page library={library}>
      {error ? <BError>Usage couldn’t load. Your files are listed below.</BError> : (
        <section aria-labelledby="usage" className="overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3">
            <div><h2 id="usage" className="text-[14px] font-semibold">Everything in your Free plan</h2><p className="text-[12px] text-muted-foreground">What you’ve used where the web app can see it, and what Pro gives you.</p></div>
            <Button size="xs" variant={atLimit ? 'default' : 'outline'} asChild><ProtoLink to="pricing">Compare plans</ProtoLink></Button>
          </div>
          <table className="w-full text-[13px]">
            <thead className="hidden text-left text-[11px] text-muted-foreground md:table-header-group">
              <tr className="border-b"><th scope="col" className="px-4 py-2 font-medium">Limit</th><th scope="col" className="py-2 pr-6 font-medium">Free</th><th scope="col" className="w-[34%] py-2 pr-6 font-medium">Your usage</th><th scope="col" className="bg-secondary/50 px-4 py-2 font-medium text-secondary-foreground">Pro · ${PRO.monthly_price_usd}/mo</th></tr>
            </thead>
            {groups.map(group => (
              <tbody key={group.title}>
                <tr><th scope="colgroup" colSpan={4} className="border-b bg-muted/50 px-4 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group.title}</th></tr>
                {group.rows.map((row, index) => (
                  <tr key={row.key} className={`grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 px-4 py-3 md:table-row md:p-0 ${group === groups[groups.length - 1] && index === group.rows.length - 1 ? '' : 'border-b'}`}>
                    <th scope="row" className="col-start-1 row-start-1 text-left font-medium md:px-4 md:py-3"><span className="flex flex-wrap items-center gap-x-2 gap-y-1">{row.name}{row.measured && <StatusTag row={row} />}</span>{row.note && <span className="block text-[11px] font-normal text-muted-foreground">{row.note}</span>}</th>
                    <td className="col-start-2 row-start-1 whitespace-nowrap text-right md:py-3 md:pr-6 md:text-left">{row.free}<span className="text-[11px] text-muted-foreground md:hidden"> on Free</span></td>
                    <td className="col-span-2 text-[12px] md:py-3 md:pr-6">
                      {!row.measured ? <span className="text-muted-foreground">{row.usageNote ?? 'Checked in the extension'}</span>
                        : loading ? <Shimmer className="h-2 w-full" />
                        : <div className="flex items-center gap-3"><UnitMeter row={row} className="flex-1" /><span className="w-28 shrink-0 text-right tabular-nums text-muted-foreground"><span className="font-medium text-foreground">{row.left}</span> {row.unit ? 'MB free' : 'left'}{row.refills && row.resets ? ` · ${clock(row.resets)}` : ''}</span></div>}
                    </td>
                    <td className="col-span-2 text-[12px] md:bg-secondary/50 md:px-4 md:py-3 md:text-[13px] md:font-medium"><span className="text-muted-foreground md:hidden">On Pro: </span>{row.pro}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
          {atLimit && <LimitFooter storage={storage} />}
        </section>
      )}
      <LowerHalf library={library} recent={recent} loading={loading} isNew={isNew} rows={6} />
    </Page>
  );
}
