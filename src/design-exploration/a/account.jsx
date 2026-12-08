/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { AShell, AInlineError } from './shell';
import { ConfirmDialog } from '../dialogs';
import { ProtoLink, Shimmer, formatStorage } from '../shared';
import { catalog, plans, user } from '../fixtures';

const ROWS = [
  ['AI summaries + key points', p => `${p.daily_summaries} a day`],
  ['AI chat messages', p => `${p.daily_chat_messages} a day`],
  ['Video context per request', p => `${p.transcript_token_budget / 1000}k tokens`],
  ['Cloud storage for PDFs', p => formatStorage(p.storage_limit_mb)],
  ['Largest PDF upload', p => formatStorage(p.max_file_size_mb)],
  ['Note length', p => `${p.max_note_chars.toLocaleString()} characters`],
  ['Notes per video', p => p.max_notes_per_video.toLocaleString()],
  ['Screenshots per video', p => p.max_screenshots_per_video.toLocaleString()],
];

export function Cycle({ cycle, setCycle }) {
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-full border bg-card p-1 text-sm">
      {[['monthly', 'Monthly'], ['annual', 'Yearly']].map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={cycle === id} onClick={() => setCycle(id)} className="flex h-9 items-center gap-2 rounded-full px-4 font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:bg-foreground aria-checked:text-background">
          {label}{id === 'annual' && <span className="rounded-full bg-success/15 px-1.5 text-[11px] font-semibold text-success aria-checked:text-success">2 months free</span>}
        </button>
      ))}
    </div>
  );
}

export const priceOf = (plan, cycle) => {
  if (!plan.monthly_price_usd) return { main: '$0', note: 'Free forever' };
  if (cycle === 'annual') return { main: `$${+(catalog[plan.slug].annual_price_usd / 12).toFixed(2)}`, note: `$${catalog[plan.slug].annual_price_usd} billed yearly` };
  return { main: `$${plan.monthly_price_usd}`, note: 'Billed monthly' };
};

export function Pricing({ state }) {
  const [cycle, setCycle] = useState('monthly');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelled, setCancelled] = useState(state === 'cancelling');
  const signedIn = state !== 'guest';
  const current = state === 'pro' || state === 'cancelling' ? 'pro' : signedIn ? 'free' : null;
  const shown = plans.filter(plan => plan.slug !== 'guest');
  const guest = plans[0];

  if (state === 'selected') {
    const plan = plans.find(entry => entry.slug === 'pro');
    const price = priceOf(plan, 'annual');
    return (
      <AShell width="max-w-lg">
        <p className="text-sm font-medium text-primary">Step 2 of 2 · Review</p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-tight">Your Pro plan</h1>
        <div className="mt-8 rounded-2xl border bg-card p-6">
          <div className="flex items-baseline justify-between"><span className="text-lg font-semibold">Pro, yearly</span><span className="text-lg font-semibold">${catalog.pro.annual_price_usd}<span className="text-sm font-normal text-muted-foreground"> / year</span></span></div>
          <p className="mt-1 text-sm text-muted-foreground">{price.main} a month · 2 months free compared with monthly</p>
          <ul className="mt-5 space-y-2 border-t pt-5 text-sm">{ROWS.slice(0, 4).map(([label, value]) => <li key={label} className="flex justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium">{value(plan)}</span></li>)}</ul>
          <Button size="lg" className="mt-6 w-full">Continue to secure checkout</Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">Checkout opens in a Paddle window. Cancel any time; you keep access until the period ends.</p>
        </div>
        <div className="mt-5 flex justify-between text-sm"><button type="button" onClick={() => setCycle(cycle)} className="text-muted-foreground underline-offset-4 hover:underline">Switch to monthly</button><ProtoLink to="pricing" className="text-muted-foreground underline-offset-4 hover:underline">Compare all plans</ProtoLink></div>
      </AShell>
    );
  }

  return (
    <AShell width="max-w-5xl" signedIn={signedIn}>
      <div className="mx-auto max-w-xl text-center">
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight">More room to learn, when you need it</h1>
        <p className="mt-3 text-[15px] leading-7 text-muted-foreground">Notes, screenshots and PDF export are free. Plans change how much AI help and cloud storage you get.</p>
        <div className="mt-6"><Cycle cycle={cycle} setCycle={setCycle} /></div>
      </div>

      {state === 'activating' && <div role="status" className="mx-auto mt-8 flex max-w-xl items-center gap-3 rounded-xl border bg-card p-4 text-sm"><Loader2 className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" /><span>Payment received. Your Pro plan is activating; this usually takes a few seconds. <strong className="font-semibold">You don’t need to pay again.</strong></span></div>}
      {state === 'error' && <div className="mx-auto mt-10 max-w-xl"><AInlineError onRetry={() => {}}>Plans couldn’t load. Check your connection and try again.</AInlineError></div>}

      {state !== 'error' && (
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {shown.map(plan => {
            const price = priceOf(plan, cycle);
            const isCurrent = current === plan.slug;
            const featured = plan.slug === 'pro' && !current;
            return (
              <section key={plan.slug} aria-label={`${plan.name} plan`} className={`flex flex-col rounded-2xl bg-card p-6 ring-1 ${featured || isCurrent ? 'ring-2 ring-primary' : 'ring-foreground/10'}`}>
                {state === 'loading' ? <div role="status" aria-label="Loading plan" className="space-y-3"><Shimmer className="h-4 w-16" /><Shimmer className="h-9 w-24" /><Shimmer className="h-11 w-full" /></div> : <>
                  <div className="flex items-center justify-between"><h2 className="font-semibold">{plan.name}</h2>{isCurrent && <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">Your plan</span>}{featured && <span className="text-xs font-medium text-primary">Most learners pick this</span>}</div>
                  <p className="mt-4"><span className="text-4xl font-semibold tracking-tight">{price.main}</span><span className="text-sm text-muted-foreground"> / month</span></p>
                  <p className="mt-1 text-xs text-muted-foreground">{price.note}</p>
                  <dl className="my-6 space-y-2.5 text-sm">
                    {[['AI summaries', `${plan.daily_summaries} a day`], ['AI chat messages', `${plan.daily_chat_messages} a day`], ['Storage for PDFs', formatStorage(plan.storage_limit_mb)]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{value}</dd></div>)}
                  </dl>
                  <div className="mt-auto">
                    {isCurrent ? (plan.slug === 'pro' ? (cancelled
                      ? <p className="text-center text-sm text-warning">Ends Jan 8, 2027. It won’t renew.</p>
                      : <Button variant="outline" className="w-full" onClick={() => setConfirmCancel(true)}>Cancel subscription</Button>)
                      : <p className="flex h-11 items-center justify-center gap-1.5 text-sm text-muted-foreground"><Check className="size-4" aria-hidden="true" />Included with your account</p>)
                      : plan.monthly_price_usd === 0 ? (signedIn ? <p className="flex h-11 items-center justify-center text-sm text-muted-foreground">{current === 'pro' ? 'You’ll return here if you cancel' : ''}</p> : <Button asChild variant="outline" className="w-full"><ProtoLink to="signup">Create free account</ProtoLink></Button>)
                      : <Button className="w-full" variant={featured || plan.slug === 'pro' ? 'default' : 'outline'} disabled={state === 'activating'} onClick={() => toast('Paddle checkout would open here')}>{signedIn ? `Upgrade to ${plan.name}` : `Get ${plan.name}`}</Button>}
                  </div>
                </>}
              </section>
            );
          })}
        </div>
      )}

      {state !== 'error' && state !== 'loading' && (
        <Collapsible className="mt-8">
          <CollapsibleTrigger asChild><Button variant="ghost" className="group mx-auto flex text-muted-foreground">Compare every limit<ChevronDown aria-hidden="true" className="transition-transform group-data-[state=open]:rotate-180" /></Button></CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-4 overflow-x-auto rounded-2xl border bg-card">
              <table className="w-full min-w-[560px] text-sm">
                <thead><tr className="border-b text-left"><th scope="col" className="p-4 font-medium text-muted-foreground">Limit</th>{[guest, ...shown].map(plan => <th key={plan.slug} scope="col" className="p-4 text-right font-semibold">{plan.name}</th>)}</tr></thead>
                <tbody>{ROWS.map(([label, value]) => <tr key={label} className="border-b last:border-0"><th scope="row" className="p-4 text-left font-normal text-muted-foreground">{label}</th>{[guest, ...shown].map(plan => <td key={plan.slug} className="p-4 text-right tabular-nums">{plan.slug === 'guest' && label.match(/AI|context|storage|upload/i) ? '—' : value(plan)}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">Guest = using the extension without an account. AI allowances reset on a rolling 24-hour window. Prices in USD.</p>
          </CollapsibleContent>
        </Collapsible>
      )}
      {confirmCancel && <ConfirmDialog title="Cancel your Pro subscription?" description="You keep Pro until Jan 8, 2027. After that you move to Free: 5 summaries a day and 100 MB of storage. Files over the limit stay, but you can’t upload more." confirmLabel="Cancel subscription" onConfirm={() => { setCancelled(true); toast('Your subscription won’t renew'); }} onClose={() => setConfirmCancel(false)} />}
    </AShell>
  );
}

function Row({ label, children, action }) {
  return (
    <div className="grid gap-2 border-b py-5 sm:grid-cols-[180px_1fr_auto] sm:items-center sm:gap-6">
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="min-w-0 text-[15px] text-muted-foreground">{children}</dd>
      {action && <dd>{action}</dd>}
    </div>
  );
}

export function Settings({ state }) {
  const [sent, setSent] = useState(false);
  const loading = state === 'loading';
  const value = (text) => loading ? <Shimmer className="h-4 w-40" /> : text;
  return (
    <AShell width="max-w-2xl">
      <h1 className="text-[28px] font-semibold tracking-tight">Account</h1>
      {state === 'error' && <div className="mt-6"><AInlineError onRetry={() => {}}>Your plan details couldn’t load. Profile details are shown below.</AInlineError></div>}
      <h2 className="mt-10 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Profile</h2>
      <dl className="mt-2 border-t">
        <Row label="Name">{value(user.name)}</Row>
        <Row label="Email">{value(user.email)}</Row>
        <Row label="Password" action={!loading && <Button variant="outline" size="sm" disabled={sent} onClick={() => { setSent(true); toast.success(`Reset link sent to ${user.email}`); }}>{sent ? 'Link sent' : 'Send reset link'}</Button>}>{sent ? `Check ${user.email} for a link to choose a new password.` : 'We’ll email you a link to change it.'}</Row>
      </dl>
      <h2 className="mt-10 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Plan</h2>
      <dl className="mt-2 border-t">
        <Row label="Current plan" action={state !== 'error' && !loading && <Button asChild variant="outline" size="sm"><ProtoLink to="pricing">Change plan</ProtoLink></Button>}>{state === 'error' ? 'Unavailable right now' : value('Free · 5 summaries and 15 chat messages a day, 100 MB storage')}</Row>
      </dl>
      <h2 className="mt-10 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Session</h2>
      <dl className="mt-2 border-t">
        <Row label="Sign out" action={<Button variant="outline" size="sm" asChild><ProtoLink to="login">Sign out</ProtoLink></Button>}>Signed in on this browser.</Row>
      </dl>
      <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">{[['Help & support', 'contact'], ['Privacy policy', 'privacy'], ['Terms', 'terms']].map(([label, path]) => <a key={path} href={`https://clipinsights.org/${path}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 hover:text-foreground">{label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>)}</div>
    </AShell>
  );
}
