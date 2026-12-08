/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { Check, Loader2, Minus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { BShell, BError } from './shell';
import { ConfirmDialog } from '../dialogs';
import { Kbd, ProtoLink, Shimmer, formatStorage } from '../shared';
import { catalog, plans, usageFor, user } from '../fixtures';

const GROUPS = [
  ['AI help (per rolling 24 hours)', [
    ['Summaries + key points', p => p.daily_summaries, 'summary'],
    ['Chat messages', p => p.daily_chat_messages, 'chat'],
    ['Video context per request', p => p.transcript_token_budget ? `${p.transcript_token_budget / 1000}k tokens` : 0],
  ]],
  ['Library', [
    ['Cloud storage', p => p.storage_limit_mb ? formatStorage(p.storage_limit_mb) : 0],
    ['Largest PDF', p => p.max_file_size_mb ? formatStorage(p.max_file_size_mb) : 0],
  ]],
  ['Capture in the extension', [
    ['Note length', p => `${p.max_note_chars.toLocaleString()} chars`],
    ['Notes per video', p => p.max_notes_per_video.toLocaleString()],
    ['Screenshots per video', p => p.max_screenshots_per_video],
  ]],
];

// A signed-out visitor gets the brand and a way in, not someone's workspace.
function Frame({ guest, children }) {
  if (!guest) return <BShell crumbs={['Plans & billing']}>{children}</BShell>;
  return (
    <div className="min-h-screen bg-background text-[13px] text-foreground">
      <header className="flex h-14 items-center justify-between gap-3 border-b bg-card px-4 sm:px-6">
        <a href="https://clipinsights.org" aria-label="Clip Insights home"><img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-7 w-auto" /></a>
        <div className="flex items-center gap-1.5"><Button size="sm" variant="ghost" asChild><ProtoLink to="login">Sign in</ProtoLink></Button><Button size="sm" asChild><ProtoLink to="signup">Create account</ProtoLink></Button></div>
      </header>
      <main>{children}</main>
    </div>
  );
}

export function Pricing({ state }) {
  const [cycle, setCycle] = useState('monthly');
  const [confirm, setConfirm] = useState(false);
  const [cancelled, setCancelled] = useState(state === 'cancelling');
  const current = state === 'pro' || state === 'cancelling' ? 'pro' : state === 'guest' ? null : 'free';
  const columns = plans.filter(plan => plan.slug !== 'guest' || state === 'guest');
  const usage = usageFor('populated');
  const price = (plan) => !plan.monthly_price_usd ? '$0' : cycle === 'annual' ? `$${+(catalog[plan.slug].annual_price_usd / 12).toFixed(2)}` : `$${plan.monthly_price_usd}`;

  const cta = (plan) => {
    if (state === 'loading') return <Shimmer className="h-8 w-full" />;
    if (current === plan.slug) return plan.slug === 'pro'
      ? (cancelled ? <p className="text-[12px] text-warning">Ends Jan 8, 2027</p> : <Button size="sm" variant="outline" className="w-full" onClick={() => setConfirm(true)}>Cancel plan</Button>)
      : <p className="flex h-8 items-center justify-center gap-1 text-[12px] font-medium text-primary"><Check className="size-3.5" />Current plan</p>;
    if (plan.slug === 'guest') return <p className="h-8 text-[12px] leading-8 text-muted-foreground">No account</p>;
    if (!plan.monthly_price_usd) return current ? <p className="h-8 text-[12px] leading-8 text-muted-foreground">—</p> : <Button size="sm" variant="outline" className="w-full" asChild><ProtoLink to="signup">Sign up free</ProtoLink></Button>;
    return <Button size="sm" className="w-full" variant={plan.slug === 'pro' ? 'default' : 'outline'} disabled={state === 'activating'} onClick={() => toast('Paddle checkout would open here')}>{current === 'pro' ? 'Switch' : 'Upgrade'}</Button>;
  };

  return (
    <Frame guest={state === 'guest'}>
      <div className="mx-auto max-w-5xl p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="text-lg font-semibold">{current ? 'Plans & billing' : 'Plans'}</h1><p className="text-[13px] text-muted-foreground">{current ? `You’re on ${current === 'pro' ? 'Pro' : 'Free'}: ${usage.summary.remaining} of ${usage.summary.limit} summaries and ${usage.chat.remaining} of ${usage.chat.limit} chat messages left right now.` : 'Compare what each plan includes.'}</p></div>
          <div role="radiogroup" aria-label="Billing period" className="flex rounded-md border bg-card p-0.5 text-[12px]">
            {[['monthly', 'Monthly'], ['annual', 'Yearly · 2 months free']].map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={cycle === id} onClick={() => setCycle(id)} className="h-7 rounded px-2.5 font-medium text-muted-foreground aria-checked:bg-foreground aria-checked:text-background">{label}</button>)}
          </div>
        </div>
        {state === 'selected' && <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-secondary px-3.5 py-2.5 text-[13px] text-secondary-foreground"><span>You chose <strong>Pro, yearly</strong> on clipinsights.org. Review below and continue when ready.</span><Button size="xs">Continue to checkout · $50/yr</Button></div>}
        {state === 'activating' && <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border bg-card px-3.5 py-2.5 text-[13px]"><Loader2 className="size-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />Payment received, activating Pro… Don’t pay again; this page updates by itself.</div>}
        {state === 'error' ? <BError>The plan catalogue couldn’t load. Nothing has been charged.</BError> : (
          <>
          {/* Phones: one card per plan, so prices and buttons never scroll sideways. */}
          <ul className="mt-5 space-y-3 md:hidden">
            {columns.map(plan => (
              <li key={plan.slug} className={`rounded-lg border p-4 ${current === plan.slug ? 'bg-secondary/50' : 'bg-card'} ${plan.slug === 'pro' ? 'shadow-[inset_0_2px_0_var(--primary)]' : ''}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[14px] font-semibold">{plan.name}</span>
                  <span className="text-right"><span className="text-xl font-semibold tracking-tight">{state === 'loading' ? <Shimmer className="h-6 w-10" /> : price(plan)}</span><span className="text-[11px] text-muted-foreground">{plan.monthly_price_usd ? ' / month' : ''}</span></span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
                  {GROUPS.flatMap(([, rows]) => rows).slice(0, 5).map(([label, value, usageKey]) => { const shown = value(plan); return (
                    <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{shown === 0 ? 'Not included' : shown}{usageKey && current === plan.slug && <span className="font-normal text-muted-foreground"> · {usage[usageKey].remaining} left now</span>}</dd></div>
                  ); })}
                </dl>
                <div className="mt-4">{cta(plan)}</div>
              </li>
            ))}
          </ul>
          <div className="mt-5 hidden overflow-x-auto rounded-lg border bg-card md:block">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead>
                <tr className="border-b align-top">
                  <th scope="col" className="w-[34%] p-3.5 text-left font-normal text-muted-foreground">{cycle === 'annual' ? 'Prices per month, billed yearly' : 'Prices per month'}</th>
                  {columns.map(plan => (
                    <th key={plan.slug} scope="col" className={`p-3.5 text-left font-normal ${current === plan.slug ? 'bg-secondary/50' : ''} ${plan.slug === 'pro' ? 'shadow-[inset_0_2px_0_var(--primary)]' : ''}`}>
                      <span className="block text-[13px] font-semibold">{plan.name}</span>
                      <span className="mt-0.5 block text-2xl font-semibold tracking-tight">{state === 'loading' ? <Shimmer className="h-7 w-12" /> : price(plan)}</span>
                      <span className="mb-3 block h-4 text-[11px] text-muted-foreground">{cycle === 'annual' && plan.monthly_price_usd ? `$${catalog[plan.slug].annual_price_usd} a year` : ''}</span>
                      {cta(plan)}
                    </th>
                  ))}
                </tr>
              </thead>
              {GROUPS.map(([group, rows]) => (
                <tbody key={group}>
                  <tr><th colSpan={columns.length + 1} scope="colgroup" className="bg-muted/50 px-3.5 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</th></tr>
                  {rows.map(([label, value, usageKey]) => (
                    <tr key={label} className="border-t">
                      <th scope="row" className="p-3.5 text-left font-normal">{label}{usageKey && current && <span className="ml-2 text-[11px] text-muted-foreground">{usage[usageKey].remaining} of {usage[usageKey].limit} left now</span>}</th>
                      {columns.map(plan => { const shown = value(plan); return <td key={plan.slug} className={`p-3.5 tabular-nums ${current === plan.slug ? 'bg-secondary/50' : ''}`}>{shown === 0 ? <Minus className="size-3.5 text-muted-foreground" aria-label="Not included" /> : shown}</td>; })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          </>
        )}
        <p className="mt-3 text-[12px] text-muted-foreground">Prices in USD. Checkout and invoices by Paddle. Cancel any time; access continues to the end of the period.</p>
      </div>
      {confirm && <ConfirmDialog title="Cancel Pro?" description="Pro stays active until Jan 8, 2027, then you move to Free (5 summaries, 15 chats a day, 100 MB)." confirmLabel="Cancel plan" onConfirm={() => setCancelled(true)} onClose={() => setConfirm(false)} />}
    </Frame>
  );
}

const SECTIONS = [['profile', 'Profile'], ['security', 'Security'], ['plan', 'Plan'], ['shortcuts', 'Keyboard'], ['session', 'Session']];

export function Settings({ state }) {
  const [sent, setSent] = useState(false);
  const loading = state === 'loading';
  const field = (label, value) => <div className="grid grid-cols-[140px_1fr] items-center gap-3 border-b py-2.5 last:border-0"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 truncate">{loading ? <Shimmer className="h-3.5 w-40" /> : value}</dd></div>;
  return (
    <BShell crumbs={['Settings']}>
      <div className="mx-auto flex max-w-4xl gap-8 p-4 sm:p-6">
        <nav aria-label="Settings sections" className="sticky top-6 hidden w-40 shrink-0 self-start md:block">
          <ul className="space-y-0.5">{SECTIONS.map(([id, label]) => <li key={id}><a href={`#${id}`} className="block rounded-md px-2 py-1.5 text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground">{label}</a></li>)}</ul>
        </nav>
        <div className="min-w-0 flex-1 space-y-6 text-[13px]">
          {state === 'error' && <BError>Plan details couldn’t load. Other settings are fine.</BError>}
          <section id="profile" aria-labelledby="h-profile"><h2 id="h-profile" className="mb-2 font-semibold">Profile</h2><dl className="rounded-lg border bg-card px-3.5">{field('Name', user.name)}{field('Email', user.email)}</dl></section>
          <section id="security" aria-labelledby="h-security"><h2 id="h-security" className="mb-2 font-semibold">Security</h2><div className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-3"><span className="text-muted-foreground">{sent ? `Reset link sent to ${user.email}.` : 'Change your password with a link sent to your email.'}</span><Button size="xs" variant="outline" disabled={sent || loading} onClick={() => setSent(true)}>{sent ? 'Sent' : 'Send link'}</Button></div></section>
          <section id="plan" aria-labelledby="h-plan"><h2 id="h-plan" className="mb-2 font-semibold">Plan</h2><dl className="rounded-lg border bg-card px-3.5">{state === 'error' ? <p className="py-3 text-muted-foreground">Unavailable</p> : <>{field('Plan', <span>Free <ProtoLink to="pricing" className="ml-2 text-primary">Change</ProtoLink></span>)}{field('AI per 24 hours', '5 summaries · 15 chat messages')}{field('Storage', '43.9 of 100 MB · 10 MB per file')}</>}</dl></section>
          <section id="shortcuts" aria-labelledby="h-keys"><h2 id="h-keys" className="mb-2 font-semibold">Keyboard</h2><dl className="grid grid-cols-2 gap-x-6 rounded-lg border bg-card px-3.5 py-2">{[['Ctrl K', 'Search and commands'], ['U', 'Upload'], ['N', 'New folder'], ['E', 'Rename'], ['M', 'Move'], ['?', 'All shortcuts']].map(([key, label]) => <div key={key} className="flex justify-between py-1.5"><dt className="text-muted-foreground">{label}</dt><dd><Kbd>{key}</Kbd></dd></div>)}</dl></section>
          <section id="session" aria-labelledby="h-session"><h2 id="h-session" className="mb-2 font-semibold">Session</h2><div className="flex items-center justify-between rounded-lg border bg-card px-3.5 py-3"><span className="text-muted-foreground">Signed in on this browser</span><Button size="xs" variant="outline" asChild><ProtoLink to="login">Sign out</ProtoLink></Button></div></section>
        </div>
      </div>
    </BShell>
  );
}
