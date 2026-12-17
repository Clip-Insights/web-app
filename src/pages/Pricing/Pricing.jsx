import { PricingSkeleton, Skeleton } from '../../components/Loading/Skeletons';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { readPlanSelection, withPlanSelection } from '../../utils/planSelection';
import { annualSavingsPercent, planSavingsPercent } from '../../lib/pricing';
import { formatTokens, formatVideoLength } from '../../lib/videoLength';
import { toast } from 'sonner';
import Notice from '../../components/Feedback/Notice';
import ConfirmDeleteDialog from '../../components/Cards/ConfirmDeleteDialog';
import usePlanActivation from '../../hooks/usePlanActivation';
import { Check, Minus } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAccountUsage } from '../../context/useAccountUsage';
import { useAuth } from '../../context/useAuth';
import { fetchPlans, formatStorage } from '../../services/planService';
import {
  cancelSubscription,
  createCheckout,
  fetchBillingCatalog,
  fetchSubscription,
} from '../../services/billingService';
import { isPaddleLoadError, openCheckout } from '../../services/paddle';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/**
 * Plans & billing for a signed-in account. Visitors compare plans on the
 * marketing site (clipinsights.org/pricing), which sends a chosen plan here
 * through sign-up; this page then reviews it and opens checkout.
 *
 * Every number on this page is fetched from the backend plan catalogue —
 * the same rows the API enforces — so pricing can never drift from reality.
 * Paid plans check out through Paddle (overlay); the plan activates when the
 * subscription webhook lands.
 */

const CHECKOUT_BLOCKED = 'Checkout couldn’t load. An ad blocker or a school or work network may be blocking our payment provider, Paddle. Allow paddle.com or try another network, then try again.';
const CHECKOUT_FAILED = 'Checkout couldn’t start. Please try again.';
const PAID_CTA_NOTE = 'Checkout is on its way — paid plans open soon.';

// Limits grouped the way people think about them. `usage` marks rows that can
// show remaining AI usage on the current plan.
const GROUPS = [
  ['AI help, per rolling 24 hours', [
    { label: 'Summaries + key points', value: plan => plan.daily_summaries, usage: 'summary' },
    { label: 'Chat messages', value: plan => plan.daily_chat_messages, usage: 'chat' },
    { label: 'Video length for AI help', value: plan => plan.transcript_token_budget
      ? <>{formatVideoLength(plan.transcript_token_budget)}<span className="block text-xs font-normal text-muted-foreground">{formatTokens(plan.transcript_token_budget)}</span></>
      : formatVideoLength(0) },
  ]],
  ['Library', [
    { label: 'Cloud storage for PDFs', value: plan => plan.storage_limit_mb ? formatStorage(plan.storage_limit_mb) : 0 },
    { label: 'Largest single file', value: plan => plan.max_file_size_mb ? formatStorage(plan.max_file_size_mb) : 0 },
  ]],
  ['Capture in the extension', [
    { label: 'Note length', value: plan => `${plan.max_note_chars.toLocaleString()} characters` },
    { label: 'Notes per video', value: plan => plan.max_notes_per_video.toLocaleString() },
    { label: 'Screenshots per video', value: plan => plan.max_screenshots_per_video.toLocaleString() },
  ]],
];
// A card shows every limit. Only the extension's capture limits get a subheading,
// because "per video" and "note length" need that context once the table is gone.
const CAPTURE_GROUP = 'Capture in the extension';
const CARD_GROUPS = [
  [null, GROUPS.filter(([group]) => group !== CAPTURE_GROUP).flatMap(([, rows]) => rows)],
  GROUPS.find(([group]) => group === CAPTURE_GROUP),
];

function priceFor(plan, purchase, cycle) {
  const isPaid = Number(plan.monthly_price_usd) > 0;
  const monthly = Number(plan.monthly_price_usd);
  const annual = purchase ? Number(purchase.annual_price_usd) : null;
  const showAnnual = Boolean(cycle === 'annual' && isPaid && annual);
  // Paid plans are purchasable only once the backend has synced them to Paddle.
  const purchasable = isPaid && Boolean(cycle === 'annual' ? purchase?.paddle_price_id_annual : purchase?.paddle_price_id_monthly);
  const savings = planSavingsPercent(monthly, annual);
  return { isPaid, annual, showAnnual, purchasable, savings, shown: showAnnual ? annual / 12 : monthly };
}

function PriceTag({ plan, purchase, cycle, large = false }) {
  const price = priceFor(plan, purchase, cycle);
  return (
    <div>
      <div className="flex items-baseline gap-1">
        <span className={`${large ? 'text-4xl' : 'text-3xl'} font-semibold tracking-tight tabular-nums`}>{price.isPaid ? `$${+price.shown.toFixed(2)}` : '$0'}</span>
        <span className="text-xs text-muted-foreground">/ month</span>
      </div>
      <p className="mt-0.5 min-h-4 text-xs text-muted-foreground">{price.showAnnual ? `Billed $${price.annual} per year${price.savings > 0 ? ` · Save ${price.savings}%` : ''}` : ''}</p>
    </div>
  );
}
PriceTag.propTypes = {
  plan: PropTypes.shape({ monthly_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]) }).isRequired,
  purchase: PropTypes.object, cycle: PropTypes.string.isRequired, large: PropTypes.bool,
};

/** The one action a plan offers this person: upgrade, sign up, cancel, or nothing. */
function PlanAction({
  plan, purchase, cycle, currentSlug, subscription, busy,
  detailsLoading = false, accountError = false, cancelBusy = false, checkoutPending = false, selected = false,
  onUpgrade, onCancel,
}) {
  const { isPaid, purchasable } = priceFor(plan, purchase, cycle);
  if (detailsLoading) return <div role="status" aria-label={`Loading ${plan.name} plan options`}><Skeleton className="h-9 w-full rounded-lg" /></div>;
  if (accountError) return <Button disabled variant="secondary" className="w-full">Plan status unavailable</Button>;
  if (currentSlug === plan.slug) {
    return (
      <div className="space-y-2">
        <p className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-primary/40 text-sm font-medium text-primary"><Check className="size-4" aria-hidden="true" />Your current plan</p>
        {isPaid && subscription?.status === 'active' && !subscription?.cancel_at_period_end && (
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={cancelBusy || checkoutPending} className="w-full text-muted-foreground hover:text-destructive">
            {cancelBusy ? 'Cancelling…' : 'Cancel subscription'}
          </Button>
        )}
        {isPaid && subscription?.cancel_at_period_end && (
          <p className="text-center text-xs text-warning">Ends {new Date(subscription.current_period_end).toLocaleDateString()}; won’t renew</p>
        )}
      </div>
    );
  }
  if (purchasable) {
    return (
      <Button onClick={() => onUpgrade(plan)} disabled={busy || cancelBusy || checkoutPending} aria-busy={busy} variant={plan.slug === 'pro' || selected ? 'default' : 'outline'} className="w-full disabled:cursor-wait">
        {busy ? 'Opening checkout…' : selected ? 'Continue to checkout' : `Upgrade to ${plan.name}`}
      </Button>
    );
  }
  if (isPaid) return <Button disabled variant="secondary" title={PAID_CTA_NOTE} className="w-full">Coming soon</Button>;
  return <p className="flex h-9 items-center justify-center text-sm text-muted-foreground">Included with your account</p>;
}
PlanAction.propTypes = {
  plan: PropTypes.shape({ slug: PropTypes.string, name: PropTypes.string, monthly_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]) }).isRequired,
  purchase: PropTypes.shape({ annual_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), paddle_price_id_annual: PropTypes.string, paddle_price_id_monthly: PropTypes.string }),
  cycle: PropTypes.string.isRequired, currentSlug: PropTypes.string,
  detailsLoading: PropTypes.bool, accountError: PropTypes.bool, cancelBusy: PropTypes.bool, checkoutPending: PropTypes.bool,
  selected: PropTypes.bool, busy: PropTypes.bool,
  onUpgrade: PropTypes.func.isRequired, onCancel: PropTypes.func.isRequired,
  subscription: PropTypes.shape({ status: PropTypes.string, cancel_at_period_end: PropTypes.bool, current_period_end: PropTypes.string }),
};

const leftNow = (usage, key) => usage?.[key] ? `${usage[key].left} of ${usage[key].limit} left now` : null;
const shownValue = (value) => value === 0 ? <Minus className="size-4 text-muted-foreground" aria-label="Not included" /> : value;

/** Desktop: plans as columns, so any one limit compares across a single row. */
function ComparisonTable({ plans, cycle, catalog, currentSlug, usage, action }) {
  const accent = slug => slug === 'pro' ? 'shadow-[inset_0_2px_0_var(--primary)]' : '';
  const tint = slug => currentSlug === slug ? 'bg-secondary/50' : '';
  return (
    <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-foreground/10">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border align-top">
            <th scope="col" className="w-[32%] p-4 text-left text-xs font-normal text-muted-foreground">{cycle === 'annual' ? 'Prices per month, billed yearly' : 'Prices per month'}</th>
            {plans.map(plan => (
              <th key={plan.slug} scope="col" className={`p-4 text-left font-normal ${tint(plan.slug)} ${accent(plan.slug)}`}>
                <span className="block text-sm font-semibold">{plan.name}</span>
                <div className="mt-1"><PriceTag plan={plan} purchase={catalog[plan.slug]} cycle={cycle} /></div>
                <p className="mt-1 mb-4 min-h-10 text-xs leading-5 text-muted-foreground">{plan.description}</p>
                {action(plan)}
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map(([group, rows]) => (
          <tbody key={group}>
            <tr><th colSpan={plans.length + 1} scope="colgroup" className="bg-muted/50 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</th></tr>
            {rows.map(row => (
              <tr key={row.label} className="border-t border-border">
                <th scope="row" className="p-4 text-left font-normal">
                  {row.label}
                  {row.usage && leftNow(usage, row.usage) && <span className="mt-0.5 block text-xs text-muted-foreground">{leftNow(usage, row.usage)}</span>}
                </th>
                {plans.map(plan => <td key={plan.slug} className={`p-4 tabular-nums ${tint(plan.slug)}`}>{shownValue(row.value(plan))}</td>)}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
ComparisonTable.propTypes = {
  plans: PropTypes.arrayOf(PropTypes.object).isRequired, cycle: PropTypes.string.isRequired, catalog: PropTypes.object.isRequired,
  currentSlug: PropTypes.string, usage: PropTypes.object, action: PropTypes.func.isRequired,
};

/** Phones, and the review step: one plan per card, so nothing scrolls sideways. */
function PlanCard({ plan, cycle, catalog, current, usage, action, large = false }) {
  return (
    <div className={`rounded-xl p-5 ring-1 ring-foreground/10 ${current ? 'bg-secondary/50' : 'bg-card'} ${plan.slug === 'pro' ? 'shadow-[inset_0_2px_0_var(--primary)]' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-sm font-semibold">{plan.name}</span>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{plan.description}</p>
        </div>
        <div className="shrink-0 text-right"><PriceTag plan={plan} purchase={catalog[plan.slug]} cycle={cycle} large={large} /></div>
      </div>
      {CARD_GROUPS.map(([group, rows]) => (
        <div key={group ?? 'account'} className={group ? 'mt-4 border-t border-border pt-3' : 'mt-4'}>
          {group && <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</h3>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            {rows.map(row => (
              <div key={row.label}>
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="mt-0.5 text-sm font-medium tabular-nums">{shownValue(row.value(plan))}{row.usage && current && leftNow(usage, row.usage) && <span className="block text-xs font-normal text-muted-foreground">{leftNow(usage, row.usage)}</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <div className="mt-5">{action(plan)}</div>
    </div>
  );
}
PlanCard.propTypes = {
  plan: PropTypes.shape({ slug: PropTypes.string, name: PropTypes.string, description: PropTypes.string }).isRequired,
  cycle: PropTypes.string.isRequired, catalog: PropTypes.object.isRequired, current: PropTypes.bool, usage: PropTypes.object,
  action: PropTypes.func.isRequired, large: PropTypes.bool,
};

function PlansAndBilling() {
  const { authRequest } = useAuth();
  const isMobile = useIsMobile();
  const account = useAccountUsage();
  const usage = account?.usage?.data ?? null;
  const [searchParams, setSearchParams] = useSearchParams();
  const selection = readPlanSelection(searchParams.toString());
  const cycle = searchParams.get('billing') === 'annual' ? 'annual' : 'monthly';
  const setCycle = (value) => {
    const next = new URLSearchParams(searchParams);
    next.set('billing', value);
    setSearchParams(next, { replace: true });
  };
  const [plans, setPlans] = useState(null);
  const [catalog, setCatalog] = useState({});
  const [subscription, setSubscription] = useState(null);
  const [busyPlan, setBusyPlan] = useState(null);
  const [error, setError] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  // Set when Paddle's script was blocked, so the notice can offer to try that plan again.
  const [retryPlan, setRetryPlan] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);
  const [subscriptionError, setSubscriptionError] = useState(false);
  // True while a plan change is being re-read, and after that re-read failed.
  const [settling, setSettling] = useState(false);
  const [planStale, setPlanStale] = useState(false);
  const [planChecking, setPlanChecking] = useState(() => account?.plan?.status === 'ready');
  const [billingError, setBillingError] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const refreshSubscription = useCallback(async (active = () => true) => {
    try {
      const next = await fetchSubscription(authRequest);
      if (active()) { setSubscription(next); setSubscriptionError(false); }
    } catch (e) {
      if (active()) setSubscriptionError(true);
      // Only the message: an axios error's config holds the Bearer token.
      console.error('Failed to load subscription:', e.message);
    } finally { if (active()) setSubscriptionLoading(false); }
  }, [authRequest]);

  // The plan comes from the shared provider (one plans/me/ request for the whole
  // app); the page fetches only what is its own, in parallel with it.
  const sharedPlan = account?.plan;
  const currentSlug = sharedPlan?.data?.slug ?? null;
  const accountLoading = !sharedPlan || sharedPlan.status === 'loading' || subscriptionLoading || settling || planChecking;
  const accountError = sharedPlan?.status === 'error' || planStale || subscriptionError;

  useEffect(() => {
    let cancelled = false;
    setError(false); setBillingError(false); setCatalogLoading(true);
    setSubscriptionLoading(true); setSubscriptionError(false);
    fetchPlans()
      .then(value => { if (!cancelled) setPlans(value); })
      .catch(() => { if (!cancelled) setError(true); });
    fetchBillingCatalog()
      .then(value => { if (!cancelled) setCatalog(Object.fromEntries(value.map(item => [item.plan_slug, item]))); })
      .catch(() => { if (!cancelled) setBillingError(true); })
      .finally(() => { if (!cancelled) setCatalogLoading(false); });
    refreshSubscription(() => !cancelled);
    return () => { cancelled = true; };
  }, [refreshSubscription, attempt]);

  // The header, sidebar and dashboard read the shared account figures, so a plan
  // change refetches those once and the subscription alongside. Purchases stay
  // unavailable (`settling`) until both are re-read, so the old plan is never
  // offered for purchase; a failed quiet refresh keeps old figures, so it is
  // surfaced as an error instead.
  const refreshAfterChange = async () => {
    setSettling(true);
    try {
      const [planRefreshed] = await Promise.all([account?.refresh?.(), refreshSubscription()]);
      setPlanStale(planRefreshed === false);
    } finally { setSettling(false); }
  };
  // Opened from another page, the shared plan may be hours old and checkout doesn't
  // reject a plan the user already has, so re-read it before offering a purchase.
  // On a full page load it is still loading here, so nothing is fetched twice.
  const planOnOpen = useRef(sharedPlan);
  useEffect(() => {
    if (planOnOpen.current?.status !== 'ready') return undefined;
    let active = true;
    planOnOpen.current.refresh().then(ok => { if (active) { setPlanStale(!ok); setPlanChecking(false); } });
    return () => { active = false; };
  }, []);
  // Only a failed shared plan needs its own retry; otherwise it is already fresh.
  const retryBilling = () => {
    if (sharedPlan?.status === 'error' || planStale) { setPlanStale(false); sharedPlan?.retry?.(); }
    setAttempt(value => value + 1);
  };
  const activation = usePlanActivation(authRequest, true, refreshAfterChange);
  const handleUpgrade = async (plan) => {
    if (busyPlan || cancelBusy || activation.pending) return;
    setBusyPlan(plan.slug);
    setCheckoutError(''); setRetryPlan(null);
    try {
      const config = await createCheckout(authRequest, plan.slug, cycle);
      await openCheckout(config, {
        onSuccess: () => {
          activation.begin(plan.slug);
        },
        onError: () => setCheckoutError('Checkout couldn’t complete. Check your payment status before trying again, or contact support if you were charged.'),
      });
    } catch (e) {
      // Only the backend's own message is worded for learners; a library or axios
      // message ("Request failed with status code 500") never is.
      console.error('Checkout failed:', e.message);
      if (isPaddleLoadError(e)) { setCheckoutError(CHECKOUT_BLOCKED); setRetryPlan(plan); }
      else setCheckoutError(e.response?.data?.error || e.response?.data?.detail || CHECKOUT_FAILED);
    } finally {
      setBusyPlan(null);
    }
  };

  // Cancelling is a two-step action: the plan card's link opens a confirmation, and
  // only the dialog's confirm button calls the API.
  const requestCancel = () => { if (!cancelBusy && !busyPlan) setConfirmingCancel(true); };
  // Rejects on failure so the dialog stays open with the reason and a retry.
  const handleCancel = async () => {
    setCancelBusy(true);
    try {
      const result = await cancelSubscription(authRequest);
      setConfirmingCancel(false);
      toast.success(result?.msg || 'Subscription will end at the current period.');
      await refreshAfterChange();
    } finally { setCancelBusy(false); }
  };

  const selectedPlan = plans?.find(plan => plan.slug === selection?.plan && plan.slug !== 'guest');
  const purchasable = selectedPlan ? [selectedPlan] : plans?.filter((p) => p.slug !== 'guest') ?? [];
  const hasPurchases = Object.keys(catalog).length > 0;
  const savings = annualSavingsPercent(purchasable, catalog);
  const currentPlan = plans?.find(p => p.slug === currentSlug);
  const action = (plan) => (
    <PlanAction
      plan={plan}
      selected={Boolean(selectedPlan)}
      purchase={catalog[plan.slug]}
      cycle={cycle}
      currentSlug={currentSlug}
      subscription={currentSlug === plan.slug ? subscription : null}
      busy={busyPlan === plan.slug}
      detailsLoading={catalogLoading || accountLoading}
      accountError={accountError || billingError}
      cancelBusy={cancelBusy}
      checkoutPending={Boolean(busyPlan) || activation.pending}
      onUpgrade={handleUpgrade}
      onCancel={requestCancel}
    />
  );

  return (
    <div className="mx-auto max-w-5xl">

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{selectedPlan ? `Your ${selectedPlan.name} plan` : 'Plans & billing'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {selectedPlan ? 'Review your selection. Checkout opens only when you choose to continue.'
              : currentPlan && usage ? `You’re on ${currentPlan.name}: ${usage.summary.left} of ${usage.summary.limit} summaries and ${usage.chat.left} of ${usage.chat.limit} chat messages left right now.`
              : 'Keep your essentials free, or choose more AI usage and storage.'}
          </p>
        </div>

        {catalogLoading ? <div role="status" aria-label="Loading billing options"><Skeleton className="h-10 w-44 rounded-lg" /></div> : hasPurchases && (
          // Single choice, so Radix exposes the options as radio buttons. Ignore the
          // empty value it sends when the active option is clicked again.
          <ToggleGroup type="single" spacing={1} aria-label="Billing period" value={cycle} onValueChange={(value) => { if (value) setCycle(value); }} className="shrink-0 rounded-lg border bg-card p-0.5">
            {['monthly', 'annual'].map((option) => (
              <ToggleGroupItem key={option} value={option} aria-label={option === 'annual' ? `Annual billing${savings ? `, save up to ${savings}%` : ''}` : 'Monthly billing'} className="group h-9 gap-2 rounded-md px-4 text-sm font-medium text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-foreground data-[state=on]:text-background">
                {option === 'monthly' ? 'Monthly' : 'Annual'}
                {option === 'annual' && savings && <span aria-hidden="true" className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary group-data-[state=on]:bg-secondary group-data-[state=on]:text-secondary-foreground">Save up to {savings}%</span>}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>

      {selectedPlan && <div className="mb-6 flex justify-end text-sm"><Link className="text-muted-foreground underline underline-offset-4" to={`/pricing?billing=${cycle}`}>Compare all plans</Link></div>}
      {selection && plans && !selectedPlan && <p role="status" className="mb-6 text-sm text-muted-foreground">That plan is no longer available. Choose from the current plans below.</p>}

      {error && (
        <div className="text-center py-16">
          <p className="text-muted-foreground">Plans couldn&apos;t be loaded. Check your connection and try again.</p>
          <Button onClick={retryBilling} className="mt-4">Retry</Button>
        </div>
      )}

      {checkoutError && <div className="mb-6"><Notice tone="error" action={retryPlan && <Button variant="outline" onClick={() => handleUpgrade(retryPlan)} disabled={Boolean(busyPlan)}>Try again</Button>}>{checkoutError}</Notice></div>}
      {activation.status !== 'idle' && <div className="mb-6"><Notice tone={activation.status === 'confirmed' ? 'success' : activation.status === 'error' ? 'error' : 'info'} action={['delayed', 'error'].includes(activation.status) && <div className="flex flex-wrap gap-4"><Button variant="link" onClick={activation.retry} className="h-11 px-0">Check plan status</Button><a href="https://clipinsights.org/contact" className="inline-flex min-h-11 items-center rounded-sm text-muted-foreground underline underline-offset-4">Contact support</a></div>}>{activation.status === 'checking' ? 'Payment received. We’re waiting for your plan to activate. You don’t need to pay again.' : activation.status === 'confirmed' ? 'Your plan is active. Your updated allowances are ready to use.' : activation.status === 'error' ? 'We couldn’t check your plan status. Check your connection and try again before making another payment.' : 'Your payment is taking a little longer to confirm. Check your plan status again in a moment, or contact support. Please don’t pay again.'}</Notice></div>}
      {!plans && !error && <PricingSkeleton />}
      {(billingError || accountError) && !error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10"><p>Some billing details couldn’t be loaded. Please retry before choosing a plan.</p><Button variant="outline" onClick={retryBilling}>Retry billing</Button></div>}

      {plans && (
        <>
          {selectedPlan ? (
            <div className="mx-auto w-full max-w-xl">
              <PlanCard plan={selectedPlan} cycle={cycle} catalog={catalog} current={currentSlug === selectedPlan.slug} usage={usage} action={action} large />
            </div>
          ) : isMobile ? (
            <div className="space-y-3">
              {purchasable.map(plan => <PlanCard key={plan.slug} plan={plan} cycle={cycle} catalog={catalog} current={currentSlug === plan.slug} usage={usage} action={action} />)}
            </div>
          ) : (
            <ComparisonTable plans={purchasable} cycle={cycle} catalog={catalog} currentSlug={currentSlug} usage={usage} action={action} />
          )}

          <p className="mt-3 text-xs leading-5 text-muted-foreground">AI allowances reset on a rolling 24-hour window. Prices in USD; checkout and invoices by Paddle. Cancel any time and keep access to the end of the period.</p>
        </>
      )}
      {confirmingCancel && (() => {
        const planName = plans?.find(p => p.slug === currentSlug)?.name || 'paid';
        const end = subscription?.current_period_end ? new Date(subscription.current_period_end) : null;
        const endLabel = end && !Number.isNaN(end.getTime()) ? end.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : null;
        return <ConfirmDeleteDialog
          title={`Cancel your ${planName} plan?`}
          description={endLabel
            ? `You keep ${planName} until ${endLabel}. It won’t renew, and your account then moves to the Free plan and its limits.`
            : `You keep ${planName} until the end of this billing period. It won’t renew, and your account then moves to the Free plan and its limits.`}
          confirmLabel="Cancel subscription"
          cancelLabel={`Keep ${planName}`}
          busyLabel="Cancelling…"
          errorMessage={e => e?.response?.data?.error || 'Cancellation failed. Please try again.'}
          onConfirm={handleCancel}
          onCancel={() => setConfirmingCancel(false)}
        />;
      })()}
    </div>
  );
}

/**
 * Signed-out visitors never see a second public pricing page. With a plan
 * chosen on the marketing site they go to sign-up, keeping the choice; without
 * one they sign in and come straight back (subscribers managing their plan).
 */
export default function Pricing() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (isAuthenticated) return <PlansAndBilling />;
  const selection = readPlanSelection(location.search.replace(/^\?/, ''));
  if (selection) return <Navigate to={withPlanSelection('/signup', selection)} replace />;
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
