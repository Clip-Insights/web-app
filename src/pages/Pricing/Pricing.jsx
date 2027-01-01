import { PricingSkeleton, Skeleton } from '../../components/Loading/Skeletons';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { readPlanSelection, withPlanSelection } from '../../utils/planSelection';
import { annualSaveLabel, planSavingsPercent } from '../../lib/pricing';
import { formatTokens, formatVideoLength } from '../../lib/videoLength';
import { toast } from 'sonner';
import Notice from '../../components/Feedback/Notice';
import ConfirmDeleteDialog from '../../components/Cards/ConfirmDeleteDialog';
import usePlanActivation from '../../hooks/usePlanActivation';
import { Check, CircleAlert, Minus } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAccountUsage } from '../../context/useAccountUsage';
import { useAuth } from '../../context/useAuth';
import { fetchPlans, formatStorage } from '../../services/planService';
import {
  cancelSubscription,
  createCheckout,
  createPortalSession,
  fetchBillingCatalog,
  fetchSubscription,
  releaseCheckout,
} from '../../services/billingService';
import { isPaddleLoadError, openCheckout } from '../../services/paddle';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const CHECKOUT_BLOCKED =
  'Checkout couldn’t load. An ad blocker or a school or work network may be blocking our payment provider, Paddle. Allow paddle.com or try another network, then try again.';
const CHECKOUT_FAILED = 'Checkout couldn’t start. Please try again.';
const PAYMENT_UNKNOWN =
  'We couldn’t confirm your payment. Check your payment status before trying again, or contact support if you were charged.';
const PAID_CTA_NOTE = 'Checkout is on its way — paid plans open soon.';
const SUBSCRIPTION_ACTIVE_CONFLICT = 'You already have an active subscription. Your plan details have been refreshed.';
const CHECKOUT_PENDING_CONFLICT = 'A checkout is already in progress. Check your plan status before trying again.';

const PORTAL_FAILED = 'The billing page couldn’t be opened. Please try again.';

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing', 'past_due']);
const isActiveSubscription = (subscription) =>
  Boolean(subscription && ACTIVE_SUBSCRIPTION_STATUSES.has(subscription.status));

function formatPeriodEnd(iso, options) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString(undefined, options);
}

function checkoutConflictFromError(error) {
  if (error?.response?.status !== 409) return null;
  const data = error.response.data;
  const code = data?.code;
  if (code !== 'subscription_active' && code !== 'checkout_pending') return null;
  const fallback = code === 'subscription_active' ? SUBSCRIPTION_ACTIVE_CONFLICT : CHECKOUT_PENDING_CONFLICT;
  const message = typeof data?.error === 'string' && data.error.trim() ? data.error : fallback;
  return { code, message };
}

const GROUPS = [
  [
    'AI help, per rolling 24 hours',
    [
      { label: 'Summaries + key points', value: (plan) => plan.daily_summaries, usage: 'summary' },
      { label: 'Chat messages', value: (plan) => plan.daily_chat_messages, usage: 'chat' },
      {
        label: 'Video length for AI help',
        value: (plan) =>
          plan.transcript_token_budget ? (
            <>
              {formatVideoLength(plan.transcript_token_budget)}
              <span className="block text-xs font-normal text-muted-foreground">
                {formatTokens(plan.transcript_token_budget)}
              </span>
            </>
          ) : (
            formatVideoLength(0)
          ),
      },
    ],
  ],
  [
    'Library',
    [
      {
        label: 'Cloud storage for PDFs',
        value: (plan) => (plan.storage_limit_mb ? formatStorage(plan.storage_limit_mb) : 0),
      },
      {
        label: 'Largest single file',
        value: (plan) => (plan.max_file_size_mb ? formatStorage(plan.max_file_size_mb) : 0),
      },
    ],
  ],
  [
    'Capture in the extension',
    [
      { label: 'Note length', value: (plan) => `${plan.max_note_chars.toLocaleString()} characters` },
      { label: 'Notes per video', value: (plan) => plan.max_notes_per_video.toLocaleString() },
      { label: 'Screenshots per video', value: (plan) => plan.max_screenshots_per_video.toLocaleString() },
    ],
  ],
];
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
  const purchasable =
    isPaid && Boolean(cycle === 'annual' ? purchase?.paddle_price_id_annual : purchase?.paddle_price_id_monthly);
  const savings = planSavingsPercent(monthly, annual);
  return { isPaid, annual, showAnnual, purchasable, savings, shown: showAnnual ? annual / 12 : monthly };
}

function PriceTag({ plan, purchase, cycle, large = false }) {
  const price = priceFor(plan, purchase, cycle);
  return (
    <div>
      <div className="flex items-baseline gap-1">
        <span className={`${large ? 'text-4xl' : 'text-3xl'} font-semibold tracking-tight tabular-nums`}>
          {price.isPaid ? `$${+price.shown.toFixed(2)}` : '$0'}
        </span>
        <span className="text-xs text-muted-foreground">/ month</span>
      </div>
      <p className="mt-0.5 min-h-4 text-xs text-muted-foreground">
        {price.showAnnual
          ? `Billed $${price.annual} per year${price.savings > 0 ? ` · Save ${price.savings}%` : ''}`
          : ''}
      </p>
    </div>
  );
}
PriceTag.propTypes = {
  plan: PropTypes.shape({ monthly_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]) }).isRequired,
  purchase: PropTypes.object,
  cycle: PropTypes.string.isRequired,
  large: PropTypes.bool,
};

function PlanAction({
  plan,
  purchase,
  cycle,
  currentSlug,
  subscription,
  hasActiveSubscription = false,
  busy,
  detailsLoading = false,
  accountError = false,
  cancelBusy = false,
  checkoutPending = false,
  paymentPending = false,
  checkoutBlockedByConflict = false,
  selected = false,
  onUpgrade,
  onCancel,
}) {
  const { isPaid, purchasable } = priceFor(plan, purchase, cycle);
  if (detailsLoading)
    return (
      <div role="status" aria-label={`Loading ${plan.name} plan options`}>
        <Skeleton className="h-9 w-full rounded-lg" />
      </div>
    );
  if (accountError)
    return (
      <Button disabled variant="secondary" className="w-full">
        Plan status unavailable
      </Button>
    );
  if (currentSlug === plan.slug) {
    const endLabel = formatPeriodEnd(subscription?.current_period_end);
    return (
      <div className="space-y-2">
        <p className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-primary/40 text-sm font-medium text-primary">
          <Check className="size-4" aria-hidden="true" />
          Your current plan
        </p>
        {isPaid &&
          hasActiveSubscription &&
          subscription?.status !== 'past_due' &&
          !subscription?.cancel_at_period_end && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onCancel}
              disabled={cancelBusy || checkoutPending}
              className="w-full text-muted-foreground hover:text-destructive"
            >
              {cancelBusy ? 'Cancelling…' : 'Cancel subscription'}
            </Button>
          )}
        {isPaid && hasActiveSubscription && subscription?.cancel_at_period_end && (
          <p className="text-center text-xs text-warning">
            {endLabel ? `Ends ${endLabel}; won’t renew` : 'Ends at period end; won’t renew'}
          </p>
        )}
      </div>
    );
  }
  if (isPaid && (hasActiveSubscription || checkoutBlockedByConflict)) {
    const ending = hasActiveSubscription && Boolean(subscription?.cancel_at_period_end);
    return (
      <div className="space-y-1.5">
        <Button disabled variant="secondary" className="w-full">
          {ending ? 'Current plan ending' : 'Active subscription'}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {ending
            ? 'Available after your current plan ends.'
            : 'One active subscription per account. Cancel your current plan to switch when it ends.'}
        </p>
      </div>
    );
  }
  if (purchasable) {
    return (
      <Button
        onClick={() => onUpgrade(plan)}
        disabled={busy || cancelBusy || checkoutPending}
        aria-busy={busy}
        variant={plan.slug === 'pro' || selected ? 'default' : 'outline'}
        className="w-full disabled:cursor-wait"
      >
        {busy
          ? 'Opening checkout…'
          : paymentPending
            ? 'Payment pending'
            : selected
              ? 'Continue to checkout'
              : `Upgrade to ${plan.name}`}
      </Button>
    );
  }
  if (isPaid)
    return (
      <Button disabled variant="secondary" title={PAID_CTA_NOTE} className="w-full">
        Coming soon
      </Button>
    );
  return (
    <p className="flex h-9 items-center justify-center text-sm text-muted-foreground">Included with your account</p>
  );
}
PlanAction.propTypes = {
  plan: PropTypes.shape({
    slug: PropTypes.string,
    name: PropTypes.string,
    monthly_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  }).isRequired,
  purchase: PropTypes.shape({
    annual_price_usd: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    paddle_price_id_annual: PropTypes.string,
    paddle_price_id_monthly: PropTypes.string,
  }),
  cycle: PropTypes.string.isRequired,
  currentSlug: PropTypes.string,
  hasActiveSubscription: PropTypes.bool,
  detailsLoading: PropTypes.bool,
  accountError: PropTypes.bool,
  cancelBusy: PropTypes.bool,
  checkoutPending: PropTypes.bool,
  paymentPending: PropTypes.bool,
  checkoutBlockedByConflict: PropTypes.bool,
  selected: PropTypes.bool,
  busy: PropTypes.bool,
  onUpgrade: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  subscription: PropTypes.shape({
    status: PropTypes.string,
    cancel_at_period_end: PropTypes.bool,
    current_period_end: PropTypes.string,
  }),
};

const leftNow = (usage, key) => (usage?.[key] ? `${usage[key].left} of ${usage[key].limit} left now` : null);
const shownValue = (value) =>
  value === 0 ? <Minus className="size-4 text-muted-foreground" aria-label="Not included" /> : value;

function ComparisonTable({ plans, cycle, catalog, currentSlug, usage, action }) {
  const accent = (slug) => (slug === 'pro' ? 'shadow-[inset_0_2px_0_var(--primary)]' : '');
  const tint = (slug) => (currentSlug === slug ? 'bg-secondary/50' : '');
  return (
    <div className="overflow-x-auto rounded-xl bg-card ring-1 ring-foreground/10">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border align-top">
            <th scope="col" className="w-[32%] p-4 text-left text-xs font-normal text-muted-foreground">
              {cycle === 'annual' ? 'Prices per month, billed yearly' : 'Prices per month'}
            </th>
            {plans.map((plan) => (
              <th
                key={plan.slug}
                scope="col"
                className={`p-4 text-left font-normal ${tint(plan.slug)} ${accent(plan.slug)}`}
              >
                <span className="block text-sm font-semibold">{plan.name}</span>
                <div className="mt-1">
                  <PriceTag plan={plan} purchase={catalog[plan.slug]} cycle={cycle} />
                </div>
                <p className="mt-1 mb-4 min-h-10 text-xs leading-5 text-muted-foreground">{plan.description}</p>
                {action?.(plan)}
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map(([group, rows]) => (
          <tbody key={group}>
            <tr>
              <th
                colSpan={plans.length + 1}
                scope="colgroup"
                className="bg-muted/50 px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {group}
              </th>
            </tr>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-border">
                <th scope="row" className="p-4 text-left font-normal">
                  {row.label}
                  {row.usage && leftNow(usage, row.usage) && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">{leftNow(usage, row.usage)}</span>
                  )}
                </th>
                {plans.map((plan) => (
                  <td key={plan.slug} className={`p-4 tabular-nums ${tint(plan.slug)}`}>
                    {shownValue(row.value(plan))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
ComparisonTable.propTypes = {
  plans: PropTypes.arrayOf(PropTypes.object).isRequired,
  cycle: PropTypes.string.isRequired,
  catalog: PropTypes.object.isRequired,
  currentSlug: PropTypes.string,
  usage: PropTypes.object,
  action: PropTypes.func,
};

function PlanCard({ plan, cycle, catalog, current, usage, action, large = false }) {
  return (
    <div
      id={`plan-${plan.slug}`}
      tabIndex={-1}
      className={`scroll-mt-20 rounded-xl p-5 ring-1 ring-foreground/10 ${current ? 'bg-secondary/50' : 'bg-card'} ${plan.slug === 'pro' ? 'shadow-[inset_0_2px_0_var(--primary)]' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="text-sm font-semibold">{plan.name}</span>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{plan.description}</p>
        </div>
        <div className="shrink-0 text-right">
          <PriceTag plan={plan} purchase={catalog[plan.slug]} cycle={cycle} large={large} />
        </div>
      </div>
      {CARD_GROUPS.map(([group, rows]) => (
        <div key={group ?? 'account'} className={group ? 'mt-4 border-t border-border pt-3' : 'mt-4'}>
          {group && (
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</h3>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            {rows.map((row) => (
              <div key={row.label}>
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="mt-0.5 text-sm font-medium tabular-nums">
                  {shownValue(row.value(plan))}
                  {row.usage && current && leftNow(usage, row.usage) && (
                    <span className="block text-xs font-normal text-muted-foreground">{leftNow(usage, row.usage)}</span>
                  )}
                </dd>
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
  cycle: PropTypes.string.isRequired,
  catalog: PropTypes.object.isRequired,
  current: PropTypes.bool,
  usage: PropTypes.object,
  action: PropTypes.func.isRequired,
  large: PropTypes.bool,
};

function MobilePlanSummary({ plans, cycle, catalog, onCompare }) {
  return (
    <nav aria-label="Plan summary" className="mb-4">
      <ul className="grid grid-cols-3 gap-2">
        {plans.map((plan) => {
          const price = priceFor(plan, catalog[plan.slug], cycle);
          return (
            <li key={plan.slug}>
              <a
                href={`#plan-${plan.slug}`}
                className="flex h-full flex-col gap-1 rounded-lg border bg-card p-2 text-xs focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="font-semibold underline underline-offset-2">{plan.name}</span>
                <span className="font-medium tabular-nums">
                  {price.showAnnual ? `$${price.annual}/yr` : `$${price.shown}/mo`}
                </span>
                <span className="text-muted-foreground">{formatVideoLength(plan.transcript_token_budget)}</span>
                <span className="text-muted-foreground">
                  {plan.daily_summaries} AI summaries /{'\u00a0'}24{'\u00a0'}h
                </span>
                <span className="text-muted-foreground">{formatStorage(plan.storage_limit_mb)} storage</span>
              </a>
            </li>
          );
        })}
      </ul>
      <a
        href="#plan-comparison"
        onClick={onCompare}
        className="mt-1 inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
      >
        Compare all details ↓
      </a>
    </nav>
  );
}
MobilePlanSummary.propTypes = {
  plans: PropTypes.arrayOf(PropTypes.object).isRequired,
  cycle: PropTypes.string.isRequired,
  catalog: PropTypes.object.isRequired,
  onCompare: PropTypes.func.isRequired,
};

function CheckoutRecovery({ failure, busy, disabled, onRetry }) {
  const recovery = useRef(null);
  useEffect(() => {
    recovery.current?.focus();
  }, [failure]);

  return (
    <div className="space-y-2">
      <p
        role={busy ? undefined : 'alert'}
        className="flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--destructive)_35%,var(--border))] bg-[color-mix(in_srgb,var(--destructive)_6%,var(--background))] p-3 text-sm text-foreground"
      >
        <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
        <span>{failure.message}</span>
      </p>
      {failure.paymentUnknown ? (
        <a
          ref={recovery}
          href="https://clipinsights.org/contact"
          className="inline-flex min-h-11 items-center rounded-sm text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
        >
          Contact support
        </a>
      ) : (
        <Button
          ref={recovery}
          variant="outline"
          className="w-full"
          onClick={onRetry}
          disabled={disabled}
          aria-busy={busy}
        >
          Try again
        </Button>
      )}
    </div>
  );
}
CheckoutRecovery.propTypes = {
  failure: PropTypes.shape({ message: PropTypes.string.isRequired, paymentUnknown: PropTypes.bool }).isRequired,
  busy: PropTypes.bool.isRequired,
  disabled: PropTypes.bool.isRequired,
  onRetry: PropTypes.func.isRequired,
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
    if (!checkoutFailure?.paymentUnknown && !busyPlan) setCheckoutFailure(null);
    next.set('billing', value);
    setSearchParams(next, { replace: true });
  };
  const [plans, setPlans] = useState(null);
  const [catalog, setCatalog] = useState({});
  const [subscription, setSubscription] = useState(null);
  const [busyPlan, setBusyPlan] = useState(null);
  const [error, setError] = useState(false);
  const [checkoutFailure, setCheckoutFailure] = useState(null);
  const [checkoutConflict, setCheckoutConflict] = useState(null);
  const checkoutOpen = useRef(false);
  const comparison = useRef(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);
  const [subscriptionError, setSubscriptionError] = useState(false);
  const [settling, setSettling] = useState(false);
  const [planStale, setPlanStale] = useState(false);
  const [planChecking, setPlanChecking] = useState(() => account?.plan?.status === 'ready');
  const [billingError, setBillingError] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [portalBusy, setPortalBusy] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const refreshSubscription = useCallback(
    async (active = () => true) => {
      try {
        const next = await fetchSubscription(authRequest, (pending) => {
          if (!active()) return;
          setCheckoutConflict((previous) => {
            if (!pending) return null;
            return previous?.code === 'checkout_pending'
              ? previous
              : {
                  code: 'checkout_pending',
                  message: CHECKOUT_PENDING_CONFLICT,
                };
          });
        });
        if (active()) {
          setSubscription(next);
          setSubscriptionError(false);
        }
        return next;
      } catch (e) {
        if (active()) setSubscriptionError(true);
        console.error('Failed to load subscription:', e.message);
        return undefined;
      } finally {
        if (active()) setSubscriptionLoading(false);
      }
    },
    [authRequest]
  );

  const sharedPlan = account?.plan;
  const currentSlug = sharedPlan?.data?.slug ?? null;
  const activeSubscription = isActiveSubscription(subscription);
  const paused = subscription?.status === 'paused';
  const pastDue = subscription?.status === 'past_due';
  const activeSubscriptionSlug = activeSubscription
    ? subscription.plan_slug || (currentSlug && currentSlug !== 'free' ? currentSlug : null)
    : null;
  const effectiveCurrentSlug = activeSubscriptionSlug || currentSlug;
  const accountLoading =
    !sharedPlan || sharedPlan.status === 'loading' || subscriptionLoading || settling || planChecking;
  const accountError = sharedPlan?.status === 'error' || planStale || subscriptionError;

  useEffect(() => {
    let cancelled = false;
    setError(false);
    setBillingError(false);
    setCatalogLoading(true);
    setSubscriptionLoading(true);
    setSubscriptionError(false);
    fetchPlans()
      .then((value) => {
        if (!cancelled) setPlans(value);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    fetchBillingCatalog()
      .then((value) => {
        if (!cancelled) setCatalog(Object.fromEntries(value.map((item) => [item.plan_slug, item])));
      })
      .catch(() => {
        if (!cancelled) setBillingError(true);
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });
    refreshSubscription(() => !cancelled);
    return () => {
      cancelled = true;
    };
  }, [refreshSubscription, attempt]);

  const refreshAfterChange = async () => {
    setSettling(true);
    try {
      const [planRefreshed, nextSubscription] = await Promise.all([account?.refresh?.(), refreshSubscription()]);
      setPlanStale(planRefreshed === false);
      return nextSubscription;
    } finally {
      setSettling(false);
    }
  };
  const planOnOpen = useRef(sharedPlan);
  useEffect(() => {
    if (planOnOpen.current?.status !== 'ready') return undefined;
    let active = true;
    planOnOpen.current.refresh().then((ok) => {
      if (active) {
        setPlanStale(!ok);
        setPlanChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const retryBilling = () => {
    if (sharedPlan?.status === 'error' || planStale) {
      setPlanStale(false);
      sharedPlan?.retry?.();
    }
    setAttempt((value) => value + 1);
  };
  const activation = usePlanActivation(authRequest, true, refreshAfterChange);
  const serverCheckoutPending = checkoutConflict?.code === 'checkout_pending' && !activeSubscription;
  const serverSubscriptionConflict = checkoutConflict?.code === 'subscription_active' && !activeSubscription;
  const paymentPending = activation.pending || Boolean(checkoutFailure?.paymentUnknown) || serverCheckoutPending;
  const checkoutLocked = Boolean(busyPlan) || paymentPending;
  const refreshConflictStatus = async () => {
    if (settling) return;
    const nextSubscription = await refreshAfterChange();
    if (isActiveSubscription(nextSubscription)) setCheckoutConflict(null);
  };
  const handleUpgrade = async (plan, billingCycle = cycle) => {
    if (
      checkoutOpen.current ||
      cancelBusy ||
      accountLoading ||
      accountError ||
      billingError ||
      activeSubscription ||
      paused ||
      paymentPending ||
      serverSubscriptionConflict
    )
      return;
    checkoutOpen.current = true;
    setBusyPlan(plan.slug);
    let checkoutId = null;
    let settled = false;
    let released = false;
    const finish = (failure = null) => {
      checkoutOpen.current = false;
      setBusyPlan(null);
      setCheckoutFailure(failure);
    };
    const fail = (message, paymentUnknown = false) =>
      finish({
        slug: plan.slug,
        cycle: billingCycle,
        message,
        paymentUnknown,
      });
    const release = async () => {
      if (!checkoutId || released) return;
      released = true;
      try {
        await releaseCheckout(authRequest, checkoutId);
      } catch (releaseError) {
        console.error('Failed to release checkout:', releaseError?.message);
      }
    };
    try {
      const config = await createCheckout(authRequest, plan.slug, billingCycle);
      checkoutId = typeof config?.checkout_id === 'string' && config.checkout_id ? config.checkout_id : null;
      await openCheckout(config, {
        onSuccess: () => {
          activation.begin(plan.slug);
          if (settled) {
            setCheckoutFailure(null);
            return;
          }
          settled = true;
          finish();
        },
        onClose: async (paymentUnknown) => {
          if (settled) return;
          settled = true;
          if (paymentUnknown) {
            fail(PAYMENT_UNKNOWN, true);
            return;
          }
          await release();
          finish();
        },
        onError: (paymentUnknown) => {
          if (settled) return;
          settled = true;
          fail(paymentUnknown ? PAYMENT_UNKNOWN : CHECKOUT_FAILED, paymentUnknown);
        },
      });
      if (checkoutOpen.current && !settled) setCheckoutFailure(null);
    } catch (e) {
      console.error('Checkout failed:', e?.message);
      const conflict = !checkoutId ? checkoutConflictFromError(e) : null;
      if (conflict) {
        setCheckoutFailure(null);
        setCheckoutConflict(conflict);
        try {
          await refreshAfterChange();
        } finally {
          checkoutOpen.current = false;
          setBusyPlan(null);
        }
        return;
      }
      if (!settled) {
        settled = true;
        await release();
        fail(
          isPaddleLoadError(e)
            ? CHECKOUT_BLOCKED
            : e?.response?.data?.error || e?.response?.data?.detail || CHECKOUT_FAILED
        );
      }
    }
  };

  const openPortal = async (link) => {
    setPortalBusy(true);
    try {
      const links = await createPortalSession(authRequest);
      window.location.assign(links[link]);
    } catch (e) {
      toast.error(e?.response?.data?.error || PORTAL_FAILED);
    } finally {
      setPortalBusy(false);
    }
  };

  const requestCancel = () => {
    if (!cancelBusy && !checkoutLocked) setConfirmingCancel(true);
  };
  const handleCancel = async () => {
    setCancelBusy(true);
    try {
      const result = await cancelSubscription(authRequest);
      setConfirmingCancel(false);
      setCheckoutConflict(null);
      toast.success(result?.msg || 'Subscription will end at the current period.');
      await refreshAfterChange();
    } finally {
      setCancelBusy(false);
    }
  };

  const selectedPlan = plans?.find((plan) => plan.slug === selection?.plan && plan.slug !== 'guest');
  const purchasable = selectedPlan ? [selectedPlan] : (plans?.filter((p) => p.slug !== 'guest') ?? []);
  const hasPurchases = Object.keys(catalog).length > 0;
  const savings = annualSaveLabel(purchasable, catalog);
  const currentPlan = plans?.find((p) => p.slug === currentSlug);
  const subscribedPlan = plans?.find((p) => p.slug === activeSubscriptionSlug) ?? null;
  const subscribedPlanVisible = Boolean(
    activeSubscriptionSlug && purchasable.some((p) => p.slug === activeSubscriptionSlug)
  );
  const action = (plan) =>
    checkoutFailure?.slug === plan.slug && !activeSubscription && !serverSubscriptionConflict ? (
      <CheckoutRecovery
        failure={checkoutFailure}
        busy={busyPlan === plan.slug}
        disabled={
          Boolean(busyPlan) ||
          cancelBusy ||
          accountLoading ||
          accountError ||
          billingError ||
          paymentPending ||
          activeSubscription ||
          serverSubscriptionConflict
        }
        onRetry={() => handleUpgrade(plan, checkoutFailure.cycle)}
      />
    ) : (
      <PlanAction
        plan={plan}
        selected={Boolean(selectedPlan)}
        purchase={catalog[plan.slug]}
        cycle={cycle}
        currentSlug={effectiveCurrentSlug}
        subscription={subscription}
        hasActiveSubscription={activeSubscription}
        busy={busyPlan === plan.slug}
        detailsLoading={catalogLoading || accountLoading}
        accountError={accountError || billingError || paused}
        cancelBusy={cancelBusy}
        checkoutPending={checkoutLocked}
        paymentPending={paymentPending}
        checkoutBlockedByConflict={serverSubscriptionConflict}
        onUpgrade={handleUpgrade}
        onCancel={requestCancel}
      />
    );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {selectedPlan ? `Your ${selectedPlan.name} plan` : 'Plans & billing'}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {selectedPlan
              ? 'Review your selection. Checkout opens only when you choose to continue.'
              : currentPlan && usage
                ? `You’re on ${currentPlan.name}: ${usage.summary.left} of ${usage.summary.limit} summaries and ${usage.chat.left} of ${usage.chat.limit} chat messages left right now.`
                : 'Keep your essentials free, or choose more AI usage and storage.'}
          </p>
        </div>

        {catalogLoading ? (
          <div role="status" aria-label="Loading billing options">
            <Skeleton className="h-10 w-44 rounded-lg" />
          </div>
        ) : (
          hasPurchases && (
            <ToggleGroup
              type="single"
              disabled={Boolean(busyPlan)}
              spacing={1}
              aria-label="Billing period"
              value={cycle}
              onValueChange={(value) => {
                if (value) setCycle(value);
              }}
              className="shrink-0 rounded-lg border bg-card p-0.5"
            >
              {['monthly', 'annual'].map((option) => (
                <ToggleGroupItem
                  key={option}
                  value={option}
                  aria-label={
                    option === 'annual'
                      ? `Annual billing${savings ? `, ${savings.toLowerCase()}` : ''}`
                      : 'Monthly billing'
                  }
                  className="group h-9 gap-2 rounded-md px-4 text-sm font-medium text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-foreground data-[state=on]:text-background"
                >
                  {option === 'monthly' ? 'Monthly' : 'Annual'}
                  {option === 'annual' && savings && (
                    <span
                      aria-hidden="true"
                      className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary group-data-[state=on]:bg-secondary group-data-[state=on]:text-secondary-foreground"
                    >
                      {savings}
                    </span>
                  )}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )
        )}
      </div>

      {selectedPlan && (
        <div className="mb-6 flex justify-end text-sm">
          <Link className="text-muted-foreground underline underline-offset-4" to={`/pricing?billing=${cycle}`}>
            Compare all plans
          </Link>
        </div>
      )}
      {selection && plans && purchasable.length > 0 && !selectedPlan && (
        <p role="status" className="mb-6 text-sm text-muted-foreground">
          That plan is no longer available. Choose from the current plans below.
        </p>
      )}

      {error && (
        <div className="text-center py-16">
          <p className="text-muted-foreground">Plans couldn&apos;t be loaded. Check your connection and try again.</p>
          <Button onClick={retryBilling} className="mt-4">
            Retry
          </Button>
        </div>
      )}

      {activation.status !== 'idle' && (
        <div className="mb-6">
          <Notice
            tone={activation.status === 'confirmed' ? 'success' : activation.status === 'error' ? 'error' : 'info'}
            action={
              ['delayed', 'error'].includes(activation.status) && (
                <div className="flex flex-wrap gap-4">
                  <Button variant="link" onClick={activation.retry} className="h-11 px-0">
                    Check plan status
                  </Button>
                  <a
                    href="https://clipinsights.org/contact"
                    className="inline-flex min-h-11 items-center rounded-sm text-muted-foreground underline underline-offset-4"
                  >
                    Contact support
                  </a>
                </div>
              )
            }
          >
            {activation.status === 'checking'
              ? 'Payment received. We’re waiting for your plan to activate. You don’t need to pay again.'
              : activation.status === 'confirmed'
                ? 'Your plan is active. Your updated allowances are ready to use.'
                : activation.status === 'error'
                  ? 'We couldn’t check your plan status. Check your connection and try again before making another payment.'
                  : 'Your payment is taking a little longer to confirm. Check your plan status again in a moment, or contact support. Please don’t pay again.'}
          </Notice>
        </div>
      )}
      {(paused || pastDue) && (
        <div className="mb-6">
          <Notice
            tone={pastDue ? 'error' : 'info'}
            action={
              <div className="flex flex-wrap items-center gap-4">
                {pastDue && (
                  <Button onClick={() => openPortal('updatePaymentMethodUrl')} disabled={portalBusy}>
                    Update payment method
                  </Button>
                )}
                <Button variant="outline" onClick={() => openPortal('overviewUrl')} disabled={portalBusy}>
                  Manage subscription
                </Button>
              </div>
            }
          >
            {pastDue
              ? 'Your last renewal payment failed. You keep your plan while our payment provider, Paddle, tries again. Update your payment method to avoid losing it.'
              : 'Your subscription is paused. Resolve it before starting a new plan.'}
          </Notice>
        </div>
      )}
      {checkoutConflict && (
        <div className="mb-6">
          <Notice
            tone="error"
            action={
              !activeSubscription && (
                <div className="flex flex-wrap gap-4">
                  <Button variant="link" onClick={refreshConflictStatus} disabled={settling} className="h-11 px-0">
                    Check plan status
                  </Button>
                  {checkoutConflict.code === 'checkout_pending' && (
                    <a
                      href="https://clipinsights.org/contact"
                      className="inline-flex min-h-11 items-center rounded-sm text-muted-foreground underline underline-offset-4"
                    >
                      Contact support
                    </a>
                  )}
                </div>
              )
            }
          >
            {checkoutConflict.message}
          </Notice>
        </div>
      )}
      {activeSubscription &&
        !subscribedPlanVisible &&
        !accountLoading &&
        !accountError &&
        (() => {
          const activeName = subscribedPlan?.name || 'paid';
          const endLabel = formatPeriodEnd(subscription?.current_period_end, {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          });
          return (
            <div className="mb-6">
              <Notice
                tone="info"
                action={
                  !pastDue &&
                  !subscription?.cancel_at_period_end && (
                    <Button variant="outline" size="sm" onClick={requestCancel} disabled={cancelBusy || checkoutLocked}>
                      {cancelBusy ? 'Cancelling…' : 'Cancel subscription'}
                    </Button>
                  )
                }
              >
                {subscription?.cancel_at_period_end
                  ? `Your ${activeName} subscription is scheduled to end${endLabel ? ` on ${endLabel}` : ' at the end of this billing period'} and won’t renew. You can start another plan after it ends.`
                  : `You already have an active ${activeName} subscription. One active subscription is allowed per account; cancel it and wait for the current period to end before starting another plan.`}
              </Notice>
            </div>
          );
        })()}
      {!plans && !error && <PricingSkeleton />}
      {(billingError || accountError) && !error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10"
        >
          <p>Some billing details couldn’t be loaded. Please retry before choosing a plan.</p>
          <Button variant="outline" onClick={retryBilling}>
            Retry billing
          </Button>
        </div>
      )}

      {plans && purchasable.length === 0 && !error && (
        <div className="text-center py-16">
          <p className="text-muted-foreground">Plans are currently unavailable. Please try again shortly.</p>
          <Button onClick={retryBilling} className="mt-4">
            Retry
          </Button>
        </div>
      )}

      {plans && purchasable.length > 0 && (
        <>
          {selectedPlan ? (
            <div className="mx-auto w-full max-w-xl">
              <PlanCard
                plan={selectedPlan}
                cycle={cycle}
                catalog={catalog}
                current={effectiveCurrentSlug === selectedPlan.slug}
                usage={usage}
                action={action}
                large
              />
            </div>
          ) : isMobile ? (
            <>
              <MobilePlanSummary
                plans={purchasable}
                cycle={cycle}
                catalog={catalog}
                onCompare={() => {
                  comparison.current.open = true;
                }}
              />
              <details ref={comparison} className="mb-4 rounded-xl border bg-card">
                <summary
                  id="plan-comparison"
                  className="min-h-11 scroll-mt-20 cursor-pointer rounded-xl px-4 py-3 text-sm font-medium"
                >
                  Plan comparison
                </summary>
                <ComparisonTable
                  plans={purchasable}
                  cycle={cycle}
                  catalog={catalog}
                  currentSlug={effectiveCurrentSlug}
                  usage={usage}
                />
              </details>
              <div className="space-y-3">
                {purchasable.map((plan) => (
                  <PlanCard
                    key={plan.slug}
                    plan={plan}
                    cycle={cycle}
                    catalog={catalog}
                    current={effectiveCurrentSlug === plan.slug}
                    usage={usage}
                    action={action}
                  />
                ))}
              </div>
            </>
          ) : (
            <ComparisonTable
              plans={purchasable}
              cycle={cycle}
              catalog={catalog}
              currentSlug={effectiveCurrentSlug}
              usage={usage}
              action={action}
            />
          )}

          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            AI allowances reset on a rolling 24-hour window. Prices in USD; checkout and invoices by Paddle. Cancel any
            time and keep access to the end of the period.
          </p>
        </>
      )}
      {confirmingCancel &&
        (() => {
          const planName = plans?.find((p) => p.slug === effectiveCurrentSlug)?.name || 'paid';
          const endLabel = formatPeriodEnd(subscription?.current_period_end, {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          });
          return (
            <ConfirmDeleteDialog
              title={`Cancel your ${planName} plan?`}
              description={
                endLabel
                  ? `You keep ${planName} until ${endLabel}. It won’t renew, and your account then moves to the Free plan and its limits.`
                  : `You keep ${planName} until the end of this billing period. It won’t renew, and your account then moves to the Free plan and its limits.`
              }
              confirmLabel="Cancel subscription"
              cancelLabel={`Keep ${planName}`}
              busyLabel="Cancelling…"
              errorMessage={(e) => e?.response?.data?.error || 'Cancellation failed. Please try again.'}
              onConfirm={handleCancel}
              onCancel={() => setConfirmingCancel(false)}
            />
          );
        })()}
    </div>
  );
}

export default function Pricing() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (isAuthenticated) return <PlansAndBilling />;
  const selection = readPlanSelection(location.search.replace(/^\?/, ''));
  if (selection) return <Navigate to={withPlanSelection('/signup', selection)} replace />;
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}
