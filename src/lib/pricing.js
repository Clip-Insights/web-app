/** Whole-percent annual discount for one plan, rounded down so savings are never overstated. */
export function planSavingsPercent(monthlyPrice, annualPrice) {
  const monthly = Number(monthlyPrice);
  const annual = Number(annualPrice);
  if (!(monthly > 0) || !(annual > 0)) return 0;
  // The small epsilon keeps an exact 25% from landing on 24 through float error.
  return Math.max(0, Math.floor(((12 * monthly - annual) / (12 * monthly)) * 100 + 1e-9));
}

/** Label the best saving, qualifying it when eligible plans differ. */
export function annualSaveLabel(plans, catalog) {
  const savings = [];
  for (const plan of plans ?? []) {
    const purchase = catalog?.[plan.slug];
    if (Number(plan.monthly_price_usd) > 0 && purchase?.paddle_price_id_annual && Number(purchase.annual_price_usd) > 0) {
      savings.push(planSavingsPercent(plan.monthly_price_usd, purchase.annual_price_usd));
    }
  }
  const best = Math.max(0, ...savings);
  if (!best) return null;
  return savings.every(saving => saving === best) ? `Save ${best}%` : `Save up to ${best}%`;
}
