/** Whole-percent annual discount for one plan, rounded down so savings are never overstated. */
export function planSavingsPercent(monthlyPrice, annualPrice) {
  const monthly = Number(monthlyPrice);
  const annual = Number(annualPrice);
  if (!(monthly > 0) || !(annual > 0)) return 0;
  // The small epsilon keeps an exact 25% from landing on 24 through float error.
  return Math.max(0, Math.floor(((12 * monthly - annual) / (12 * monthly)) * 100 + 1e-9));
}

/**
 * The best saving from paying yearly, as a whole percent rounded down, across the
 * plans a learner can buy: 1 - annual / (12 x monthly). Null when no plan has both
 * prices, so the page never shows a made-up or zero saving.
 */
export function annualSavingsPercent(plans, catalog) {
  let best = 0;
  for (const plan of plans ?? []) {
    const purchase = catalog?.[plan.slug];
    if (!purchase?.paddle_price_id_annual) continue;
    best = Math.max(best, planSavingsPercent(plan.monthly_price_usd, purchase.annual_price_usd));
  }
  return best > 0 ? best : null;
}
