const PENDING_PLAN_KEY = 'clipinsights.pending-plan';
const PENDING_PLAN_TTL = 24 * 60 * 60 * 1000;

export function readPlanSelection(search) {
  const params = new URLSearchParams(search);
  const plan = params.get('plan');
  if (!plan || plan === 'guest' || !/^[a-z0-9-]{1,30}$/.test(plan)) return null;
  return { plan, billing: params.get('billing') === 'annual' ? 'annual' : 'monthly' };
}

const PAID_PLAN_NAMES = { pro: 'Pro', premium: 'Premium' };

export function paidPlanSelection(selection) {
  if (!selection || !Object.hasOwn(PAID_PLAN_NAMES, selection.plan)) return null;
  return { ...selection, name: PAID_PLAN_NAMES[selection.plan] };
}

export function withPlanSelection(path, selection) {
  if (!selection) return path;
  return `${path}?${new URLSearchParams(selection)}`;
}

export function planDestination(selection) {
  return selection && selection.plan !== 'free' ? withPlanSelection('/pricing', selection) : '/';
}

export function rememberPlanSelection(selection) {
  if (!selection) return;
  try {
    localStorage.setItem(PENDING_PLAN_KEY, JSON.stringify({ ...selection, savedAt: Date.now() }));
  } catch {
    return;
  }
}

export function pendingPlanSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_PLAN_KEY));
    if (
      !saved ||
      typeof saved.plan !== 'string' ||
      !['monthly', 'annual'].includes(saved.billing) ||
      !Number.isFinite(saved.savedAt) ||
      Date.now() - saved.savedAt > PENDING_PLAN_TTL ||
      saved.savedAt > Date.now()
    )
      return null;
    return readPlanSelection(new URLSearchParams({ plan: saved.plan, billing: saved.billing }).toString());
  } catch {
    return null;
  }
}

export function clearPendingPlanSelection() {
  try {
    localStorage.removeItem(PENDING_PLAN_KEY);
  } catch {
    return;
  }
}
