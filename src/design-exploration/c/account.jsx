/* eslint-disable react/prop-types -- throwaway prototype code, removed once a direction is chosen */
import { useState } from 'react';
import { ArrowUpRight, Camera, FileText, HardDrive, Loader2, MessageSquare, NotebookPen, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CShell, CError } from './shell';
import { Cycle, priceOf } from '../a/account';
import { ConfirmDialog } from '../dialogs';
import { ProtoLink, Shimmer, formatStorage } from '../shared';
import { plans, user } from '../fixtures';

const FEATURES = [
  [Sparkles, p => `${p.daily_summaries} summaries + key points a day`],
  [MessageSquare, p => `${p.daily_chat_messages} chat messages a day`],
  [FileText, p => `${p.transcript_token_budget / 1000}k tokens of video context`],
  [HardDrive, p => `${formatStorage(p.storage_limit_mb)} for PDFs, ${formatStorage(p.max_file_size_mb)} each`],
  [NotebookPen, p => `${p.max_notes_per_video.toLocaleString()} notes of ${p.max_note_chars.toLocaleString()} characters per video`],
  [Camera, p => `${p.max_screenshots_per_video} screenshots per video`],
];

export function Pricing({ state }) {
  const [cycle, setCycle] = useState(state === 'selected' ? 'annual' : 'monthly');
  const [confirm, setConfirm] = useState(false);
  const [cancelled, setCancelled] = useState(state === 'cancelling');
  const signedIn = state !== 'guest';
  const current = state === 'pro' || state === 'cancelling' ? 'pro' : signedIn ? 'free' : null;
  const shown = plans.filter(plan => plan.slug !== 'guest');
  const guest = plans[0];

  const page = (
    <>
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Plans</p>
        <h1 className="mx-auto mt-2 max-w-2xl font-display text-4xl font-medium leading-[1.1] tracking-tight sm:text-5xl">{state === 'selected' ? 'Ready when you are.' : 'Study with more room.'}</h1>
        <p className="mx-auto mt-4 max-w-lg text-[15px] leading-7 text-muted-foreground">{state === 'selected' ? 'You picked Pro, yearly on our website. It’s highlighted below; checkout opens only when you continue.' : 'Capture and export are always free. Paid plans add AI help and cloud space for your study notes.'}</p>
        <div className="mt-7"><Cycle cycle={cycle} setCycle={setCycle} /></div>
      </div>
      {state === 'activating' && <p role="status" className="mx-auto mt-8 flex max-w-lg items-center justify-center gap-2 rounded-full bg-card px-5 py-3 text-sm ring-1 ring-foreground/10"><Loader2 className="size-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />Payment received. Activating Pro; no need to pay again.</p>}
      {state === 'error' ? <div className="mx-auto mt-12 max-w-xl"><CError>Plans couldn’t load. You haven’t been charged.</CError></div> : (
        <div className="mt-14 grid items-stretch gap-6 lg:grid-cols-3">
          {shown.map(plan => {
            const ink = plan.slug === 'pro';
            const price = priceOf(plan, cycle);
            const isCurrent = current === plan.slug;
            return (
              <section key={plan.slug} aria-label={`${plan.name} plan`} className={`flex flex-col rounded-2xl p-7 ${ink ? 'ink-surface bg-[var(--ink)] text-[var(--ink-text)] shadow-2xl lg:-my-4 lg:py-11' : 'bg-card ring-1 ring-foreground/10'}`}>
                {state === 'loading' ? <div className="space-y-4" role="status" aria-label="Loading plan"><Shimmer className="h-6 w-24" /><Shimmer className="h-12 w-28" /><Shimmer className="h-32 w-full" /></div> : <>
                  <div className="flex items-center justify-between"><h2 className="font-display text-2xl">{plan.name}</h2>{isCurrent && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ink ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>Current</span>}</div>
                  <p className={`mt-1 text-sm ${ink ? 'text-[var(--ink-muted)]' : 'text-muted-foreground'}`}>{plan.description}</p>
                  <p className="mt-6 font-display text-5xl">{price.main}<span className={`ml-1 font-sans text-sm ${ink ? 'text-[var(--ink-muted)]' : 'text-muted-foreground'}`}>/ month</span></p>
                  <p className={`mt-1 h-4 text-xs ${ink ? 'text-[var(--ink-muted)]' : 'text-muted-foreground'}`}>{plan.monthly_price_usd ? price.note : ''}</p>
                  <div className="mt-6">
                    {isCurrent ? (plan.slug === 'pro' ? (cancelled ? <p className="text-sm text-[#f2a600]">Ends Jan 8, 2027 · won’t renew</p> : <Button variant="outline" className="w-full border-[var(--ink-line)] bg-transparent text-[var(--ink-text)] hover:bg-[var(--ink-raised)] hover:text-[var(--ink-text)]" onClick={() => setConfirm(true)}>Cancel subscription</Button>) : <p className="h-11 text-sm leading-[44px] text-muted-foreground">Included with your account</p>)
                      : !plan.monthly_price_usd ? (signedIn ? <p className="h-11" /> : <Button asChild variant="outline" className="w-full"><ProtoLink to="signup">Create a free account</ProtoLink></Button>)
                      : <Button className={`w-full ${ink ? '' : ''}`} size="lg" variant={ink ? 'default' : 'outline'} disabled={state === 'activating'} onClick={() => toast('Paddle checkout would open here')}>{state === 'selected' && ink ? 'Continue to checkout' : signedIn ? `Upgrade to ${plan.name}` : `Get ${plan.name}`}</Button>}
                  </div>
                  <ul className={`mt-8 space-y-3.5 border-t pt-6 text-sm ${ink ? 'border-[var(--ink-line)]' : ''}`}>
                    {FEATURES.map(([Icon, text], index) => <li key={index} className="flex gap-3"><Icon className={`mt-0.5 size-4 shrink-0 ${ink ? 'text-[#a3adff]' : 'text-primary'}`} aria-hidden="true" /><span>{text(plan)}</span></li>)}
                  </ul>
                </>}
              </section>
            );
          })}
        </div>
      )}
      <p className="mx-auto mt-12 max-w-2xl text-center text-sm leading-6 text-muted-foreground">No account? The extension still works as a <strong className="font-medium text-foreground">Guest</strong>: {guest.max_notes_per_video} notes and {guest.max_screenshots_per_video} screenshots per video, with PDF export. AI allowances reset on a rolling 24-hour window. Prices in USD.</p>
      {confirm && <ConfirmDialog title="Cancel your Pro subscription?" description="Pro stays active until Jan 8, 2027. Then you’ll move to Free: 5 summaries and 15 chats a day, 100 MB of storage." confirmLabel="Cancel subscription" onConfirm={() => setCancelled(true)} onClose={() => setConfirm(false)} />}
    </>
  );
  if (!signedIn) return <div className="paper-grain min-h-screen bg-background px-5 py-10 text-foreground sm:px-10"><header className="mx-auto mb-10 flex max-w-6xl items-center justify-between"><img src="/Logo/wordmark.svg" alt="Clip Insights" className="h-6" /><Button asChild variant="ghost"><ProtoLink to="login">Sign in</ProtoLink></Button></header><main className="mx-auto max-w-6xl">{page}</main></div>;
  return <CShell>{page}</CShell>;
}

export function Settings({ state }) {
  const [sent, setSent] = useState(false);
  const loading = state === 'loading';
  return (
    <CShell>
      <div className="mx-auto max-w-3xl">
        <section className="flex flex-wrap items-center gap-6 rounded-2xl bg-card p-7 ring-1 ring-foreground/10">
          <span className="flex size-20 items-center justify-center rounded-full bg-primary font-display text-3xl text-primary-foreground">M</span>
          <div className="min-w-0">{loading ? <div className="space-y-2" role="status" aria-label="Loading profile"><Shimmer className="h-8 w-48" /><Shimmer className="h-4 w-56" /></div> : <><h1 className="font-display text-3xl">{user.name}</h1><p className="mt-1 text-sm text-muted-foreground">{user.email}</p></>}</div>
        </section>
        {state === 'error' && <div className="mt-6"><CError>Your plan couldn’t load. Profile and security still work.</CError></div>}
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <section aria-labelledby="c-sec" className="flex flex-col rounded-2xl bg-card p-6 ring-1 ring-foreground/10"><h2 id="c-sec" className="font-display text-xl">Password</h2><p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{sent ? `A reset link is on its way to ${user.email}.` : 'We’ll email you a secure link to set a new one.'}</p><Button variant="outline" className="mt-5 self-start" disabled={sent || loading} onClick={() => setSent(true)}>{sent ? 'Link sent' : 'Email me a link'}</Button></section>
          <section aria-labelledby="c-plan" className="ink-surface flex flex-col rounded-2xl bg-[var(--ink)] p-6 text-[var(--ink-text)]"><h2 id="c-plan" className="font-display text-xl">Free plan</h2><p className="mt-2 flex-1 text-sm leading-6 text-[var(--ink-muted)]">{state === 'error' ? 'Details unavailable right now.' : '5 summaries and 15 chat messages a day · 100 MB of storage'}</p><Button asChild className="mt-5 self-start"><ProtoLink to="pricing">See plans</ProtoLink></Button></section>
        </div>
        <section className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-card p-6 ring-1 ring-foreground/10"><div><h2 className="font-display text-xl">Sign out</h2><p className="mt-1 text-sm text-muted-foreground">You’re signed in on this browser.</p></div><Button variant="outline" asChild><ProtoLink to="login">Sign out</ProtoLink></Button></section>
        <div className="mt-8 flex flex-wrap gap-6 text-sm text-muted-foreground">{[['Help & support', 'contact'], ['Privacy', 'privacy'], ['Terms', 'terms']].map(([label, path]) => <a key={path} href={`https://clipinsights.org/${path}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 hover:text-foreground">{label}<ArrowUpRight className="size-3.5" aria-hidden="true" /></a>)}</div>
      </div>
    </CShell>
  );
}

