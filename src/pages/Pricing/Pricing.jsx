import { PricingSkeleton, Skeleton } from '../../components/Loading/Skeletons';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { readPlanSelection, withPlanSelection } from '../../utils/planSelection';
import { toast } from 'sonner';
import Notice from '../../components/Feedback/Notice';
import ConfirmDeleteDialog from '../../components/Cards/ConfirmDeleteDialog';
import usePlanActivation from '../../hooks/usePlanActivation';
import { Check, NotebookPen, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { fetchMyPlan, fetchPlans, formatStorage } from '../../services/planService';
import {
  cancelSubscription,
  createCheckout,
  fetchBillingCatalog,
  fetchSubscription,
} from '../../services/billingService';
import { openCheckout } from '../../services/paddle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/**
 * Every number on this page is fetched from the backend plan catalogue —
 * the same rows the API enforces — so pricing can never drift from reality.
 * Paid plans check out through Paddle (overlay); the plan activates when the
 * subscription webhook lands.
 */

const PAID_CTA_NOTE = 'Checkout is on its way — paid plans open soon.';

function limitRows(plan) {
  return [
    { label: 'AI summaries + key points', value: `${plan.daily_summaries} / day` },
    { label: 'AI chat messages', value: `${plan.daily_chat_messages} / day` },
    { label: 'Video context per request', value: `${(plan.transcript_token_budget / 1000).toFixed(0)}k tokens` },
    { label: 'Cloud storage for PDFs', value: formatStorage(plan.storage_limit_mb) },
    { label: 'Largest single file', value: formatStorage(plan.max_file_size_mb) },
    { label: 'Note length', value: `${plan.max_note_chars.toLocaleString()} characters` },
    { label: 'Notes per video', value: plan.max_notes_per_video.toLocaleString() },
    { label: 'Screenshots per video', value: plan.max_screenshots_per_video.toLocaleString() },
  ];
}

function PlanCard({
  plan,
  purchase,
  cycle,
  highlighted,
  currentSlug,
  isAuthenticated,
  subscription,
  busy,
  detailsLoading = false,
  accountError = false,
  cancelBusy = false,
  checkoutPending = false,
  selected = false,
  onUpgrade,
  onCancel,
}) {
  const isCurrent = currentSlug === plan.slug;
  const isPaid = plan.monthly_price_usd > 0;
  const monthly = Number(plan.monthly_price_usd);
  const annual = purchase ? Number(purchase.annual_price_usd) : null;
  const showAnnual = cycle === 'annual' && isPaid && annual;
  const shownPrice = showAnnual ? annual / 12 : monthly;
  // Paid plans are purchasable only once the backend has synced them to Paddle.
  const purchasable = isPaid && Boolean(cycle === 'annual' ? purchase?.paddle_price_id_annual : purchase?.paddle_price_id_monthly);
  const savings = annual > 0 && monthly > 0 ? Math.max(0, Math.round((1 - annual / (monthly * 12)) * 100)) : 0;

  return (
    <div
      className={`relative flex flex-col rounded-xl bg-card p-6 ring-1 sm:p-8 ${highlighted ? 'ring-primary' : 'ring-foreground/10'}`}
    >
      {highlighted && (
        <Badge className="absolute -top-3 left-1/2 h-6 -translate-x-1/2 px-3 font-semibold">For regular learners</Badge>
      )}

      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{plan.name}</span>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-4xl font-bold text-foreground">
          {isPaid ? `$${+shownPrice.toFixed(2)}` : '$0'}
        </span>
        <span className="text-sm text-muted-foreground">/ month</span>
      </div>
      {showAnnual && (
        <p className="mt-1 text-xs text-muted-foreground">Billed ${annual} per year{savings > 0 ? ` · Save ${savings}%` : ''}</p>
      )}
      <p className="mt-2 text-sm text-muted-foreground min-h-[40px]">{plan.description}</p>

      <div className="mt-4 mb-6">
        {detailsLoading ? <div role="status" aria-label={`Loading ${plan.name} plan options`}><Skeleton className="h-11 w-full rounded-lg" /></div> : accountError ? <Button disabled variant="secondary" className="w-full bg-muted text-muted-foreground">Plan status unavailable</Button> : isCurrent ? (
          <div>
            <span className="flex h-11 w-full items-center justify-center rounded-lg border border-primary text-sm font-medium text-primary">
              Your current plan
            </span>
            {isPaid && subscription?.status === 'active' && !subscription?.cancel_at_period_end && (
              <Button
                variant="link"
                onClick={onCancel}
                disabled={cancelBusy || checkoutPending}
                className="mt-2 h-auto min-h-11 w-full text-xs whitespace-normal text-muted-foreground underline hover:text-destructive"
              >
                {cancelBusy ? 'Cancelling…' : 'Cancel subscription (keeps access until period end)'}
              </Button>
            )}
            {isPaid && subscription?.cancel_at_period_end && (
              <p className="mt-2 text-center text-xs text-warning">
                Ends {new Date(subscription.current_period_end).toLocaleDateString()} — will not renew
              </p>
            )}
          </div>
        ) : purchasable ? (
          <Button
            onClick={() => onUpgrade(plan)}
            disabled={busy || cancelBusy || checkoutPending}
            aria-busy={busy}
            className="w-full disabled:cursor-wait"
          >
            {busy ? 'Opening checkout…' : selected ? (isAuthenticated ? 'Continue to checkout' : 'Sign in to continue') : `Upgrade to ${plan.name}`}
          </Button>
        ) : isPaid ? (
          <Button disabled variant="secondary" title={PAID_CTA_NOTE} className="w-full bg-muted text-muted-foreground">
            Coming soon
          </Button>
        ) : (
          <Button asChild className="w-full">
            <Link to="/signup">{isAuthenticated ? 'Included with your account' : 'Create free account'}</Link>
          </Button>
        )}
      </div>

      <ul className="space-y-2.5 text-sm">
        {limitRows(plan).map((row) => (
          <li key={row.label} className="flex items-start justify-between gap-3">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Check className="w-4 h-4 text-primary shrink-0" />
              {row.label}
            </span>
            <span className="font-semibold text-foreground whitespace-nowrap tabular-nums">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

PlanCard.propTypes = {
  plan: PropTypes.shape({ slug: PropTypes.string, name: PropTypes.string, monthly_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), description: PropTypes.string }).isRequired,
  purchase: PropTypes.shape({ annual_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]), paddle_price_id_annual: PropTypes.string, paddle_price_id_monthly: PropTypes.string }),
  cycle: PropTypes.string.isRequired, highlighted: PropTypes.bool, currentSlug: PropTypes.string,
  detailsLoading: PropTypes.bool, accountError: PropTypes.bool, cancelBusy: PropTypes.bool, checkoutPending: PropTypes.bool,
  selected: PropTypes.bool,
  isAuthenticated: PropTypes.bool, busy: PropTypes.bool, onUpgrade: PropTypes.func.isRequired, onCancel: PropTypes.func.isRequired,
  subscription: PropTypes.shape({ status: PropTypes.string, cancel_at_period_end: PropTypes.bool, current_period_end: PropTypes.string }),
};

const Pricing = () => {
  const { isAuthenticated, authRequest } = useAuth();
  const navigate = useNavigate();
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
  const [currentSlug, setCurrentSlug] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [busyPlan, setBusyPlan] = useState(null);
  const [error, setError] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [accountLoading, setAccountLoading] = useState(isAuthenticated);
  const [accountError, setAccountError] = useState(false);
  const [billingError, setBillingError] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const refreshMine = useCallback(async (active = () => true) => {
    if (!isAuthenticated) return;
    try {
      const mine = await fetchMyPlan(authRequest);
      if (active()) { setCurrentSlug(mine?.plan?.slug ?? null); setAccountError(false); }
      const nextSubscription = await fetchSubscription(authRequest);
      if (active()) setSubscription(nextSubscription);
    } catch (e) {
      if (active()) setAccountError(true);
      // Only the message: an axios error's config holds the Bearer token.
      console.error('Failed to load account billing:', e.message);
    } finally { if (active()) setAccountLoading(false); }
  }, [isAuthenticated, authRequest]);

  useEffect(() => {
    let cancelled = false;
    setError(false); setBillingError(false); setCatalogLoading(true);
    setAccountLoading(isAuthenticated); setAccountError(false);
    fetchPlans()
      .then(value => { if (!cancelled) setPlans(value); })
      .catch(() => { if (!cancelled) setError(true); });
    fetchBillingCatalog()
      .then(value => { if (!cancelled) setCatalog(Object.fromEntries(value.map(item => [item.plan_slug, item]))); })
      .catch(() => { if (!cancelled) setBillingError(true); })
      .finally(() => { if (!cancelled) setCatalogLoading(false); });
    if (isAuthenticated) refreshMine(() => !cancelled);
    else { setCurrentSlug(null); setSubscription(null); }
    return () => { cancelled = true; };
  }, [isAuthenticated, refreshMine, attempt]);

  const activation = usePlanActivation(authRequest, isAuthenticated, refreshMine);
  const handleUpgrade = async (plan) => {
    if (busyPlan || cancelBusy || activation.pending) return;
    if (!isAuthenticated) {
      navigate(withPlanSelection('/login', { plan: plan.slug, billing: cycle }));
      return;
    }
    setBusyPlan(plan.slug);
    setCheckoutError('');
    try {
      const config = await createCheckout(authRequest, plan.slug, cycle);
      await openCheckout(config, {
        onSuccess: () => {
          activation.begin(plan.slug);
        },
        onError: () => setCheckoutError('Checkout couldn’t complete. Check your payment status before trying again, or contact support if you were charged.'),
      });
    } catch (e) {
      setCheckoutError(e.response?.data?.error || e.response?.data?.detail || e.message || 'Could not start checkout. Please try again.');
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
      await refreshMine();
    } finally { setCancelBusy(false); }
  };

  const guest = plans?.find((p) => p.slug === 'guest');
  const selectedPlan = plans?.find(plan => plan.slug === selection?.plan && plan.slug !== 'guest');
  const purchasable = selectedPlan ? [selectedPlan] : plans?.filter((p) => p.slug !== 'guest') ?? [];
  const hasPurchases = Object.keys(catalog).length > 0;

  return (
    <div className="mx-auto max-w-7xl">

      <div className="mb-6 flex min-h-16 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0"><h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">{selectedPlan ? `Your ${selectedPlan.name} plan` : 'A plan for the way you learn.'}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {selectedPlan ? 'Review your selection. Checkout opens only when you choose to continue.' : 'Keep your essentials free, or choose more AI usage and storage.'}
        </p></div>

        {catalogLoading ? <div role="status" aria-label="Loading billing options"><Skeleton className="h-12 w-48 rounded-full" /></div> : hasPurchases && (
          // Single choice, so Radix exposes the options as radio buttons. Ignore the
          // empty value it sends when the active option is clicked again.
          <ToggleGroup type="single" spacing={1} aria-label="Billing period" value={cycle} onValueChange={(value) => { if (value) setCycle(value); }} className="shrink-0 rounded-full border bg-background p-1">
            {['monthly', 'annual'].map((option) => (
              <ToggleGroupItem key={option} value={option} className="h-11 rounded-full px-5 font-medium text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm">
                {option === 'monthly' ? 'Monthly' : 'Annual'}
                {option === 'annual' && <span className="sr-only">billing</span>}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>

      {selectedPlan && <div className="mb-6 flex flex-wrap items-center justify-between gap-4 text-sm"><p className="text-muted-foreground">{isAuthenticated ? 'Your selection is ready to review below.' : 'Sign in or create an account to continue with this plan.'}</p><div className="flex flex-wrap gap-4">{!isAuthenticated && <Link className="font-semibold text-primary underline underline-offset-4" to={withPlanSelection('/signup', { plan: selectedPlan.slug, billing: cycle })}>Create an account</Link>}<Link className="text-muted-foreground underline underline-offset-4" to={`/pricing?billing=${cycle}`}>Compare all plans</Link></div></div>}
      {selection && plans && !selectedPlan && <p role="status" className="mb-6 text-sm text-muted-foreground">That plan is no longer available. Choose from the current plans below.</p>}

      {error && (
        <div className="text-center py-16">
          <p className="text-muted-foreground">Plans couldn&apos;t be loaded. Check your connection and try again.</p>
          <Button onClick={() => setAttempt(value => value + 1)} className="mt-4">Retry</Button>
        </div>
      )}

      {checkoutError && <div className="mb-6"><Notice tone="error">{checkoutError}</Notice></div>}
      {activation.status !== 'idle' && <div className="mb-6"><Notice tone={activation.status === 'confirmed' ? 'success' : activation.status === 'error' ? 'error' : 'info'} action={['delayed', 'error'].includes(activation.status) && <div className="flex flex-wrap gap-4"><Button variant="link" onClick={activation.retry} className="h-11 px-0">Check plan status</Button><a href="https://clipinsights.org/contact" className="inline-flex min-h-11 items-center rounded-sm text-muted-foreground underline underline-offset-4">Contact support</a></div>}>{activation.status === 'checking' ? 'Payment received. We’re waiting for your plan to activate. You don’t need to pay again.' : activation.status === 'confirmed' ? 'Your plan is active. Your updated allowances are ready to use.' : activation.status === 'error' ? 'We couldn’t check your plan status. Check your connection and try again before making another payment.' : 'Your payment is taking a little longer to confirm. Check your plan status again in a moment, or contact support. Please don’t pay again.'}</Notice></div>}
      {!plans && !error && <PricingSkeleton />}
      {(billingError || accountError) && !error && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10"><p>Some billing details couldn’t be loaded. Please retry before choosing a plan.</p><Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Retry billing</Button></div>}

      {plans && (
        <>
          <div className={selectedPlan ? 'mx-auto w-full max-w-xl' : 'grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch'}>
            {purchasable.map((plan) => (
              <PlanCard
                key={plan.slug}
                plan={plan}
                selected={Boolean(selectedPlan)}
                purchase={catalog[plan.slug]}
                cycle={cycle}
                highlighted={plan.slug === 'pro'}
                currentSlug={currentSlug}
                isAuthenticated={isAuthenticated}
                subscription={currentSlug === plan.slug ? subscription : null}
                busy={busyPlan === plan.slug}
                detailsLoading={catalogLoading || accountLoading}
                accountError={accountError || billingError}
                cancelBusy={cancelBusy}
                checkoutPending={Boolean(busyPlan) || activation.pending}
                onUpgrade={handleUpgrade}
                onCancel={requestCancel}
              />
            ))}
          </div>

          <p className="mt-4 text-xs leading-5 text-muted-foreground">AI allowances reset on a rolling 24-hour window. Prices are in USD.</p>

          {guest && !selectedPlan && (
            <div className="mt-6 rounded-xl bg-card p-6 ring-1 ring-foreground/10 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                <NotebookPen className="w-5 h-5 text-primary" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-semibold text-foreground">Just browsing? No account needed.</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Take notes up to {guest.max_note_chars.toLocaleString()} characters ({guest.max_notes_per_video} per
                  video), capture {guest.max_screenshots_per_video} screenshots per video and download your PDF — all
                  in your browser, with no account required. Sign in to use AI within your plan’s limits.
                </p>
              </div>
              {!isAuthenticated && (
                <Button asChild variant="ghost" className="text-primary hover:bg-secondary hover:text-primary-hover">
                  <Link to="/signup"><Sparkles aria-hidden="true" />Unlock AI free</Link>
                </Button>
              )}
            </div>
          )}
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
};

export default Pricing;
