import { describe, expect, it } from 'vitest';
import { annualSavingsPercent } from './pricing';

const plans = [{ slug: 'free', monthly_price_usd: 0 }, { slug: 'pro', monthly_price_usd: 5 }, { slug: 'premium', monthly_price_usd: 12 }];

describe('annual savings badge', () => {
  it('takes the best saving across purchasable plans, rounded down', () => {
    const catalog = {
      pro: { annual_price_usd: 45, paddle_price_id_annual: 'pri_a' },
      premium: { annual_price_usd: 120, paddle_price_id_annual: 'pri_b' },
    };
    // Pro saves exactly 25%; Premium saves 16.67%, which is not rounded up.
    expect(annualSavingsPercent(plans, catalog)).toBe(25);
    expect(annualSavingsPercent(plans, { premium: catalog.premium })).toBe(16);
  });

  it('ignores plans that cannot be bought yearly', () => {
    expect(annualSavingsPercent(plans, { pro: { annual_price_usd: 45 } })).toBeNull();
    expect(annualSavingsPercent(plans, { free: { annual_price_usd: 0, paddle_price_id_annual: 'x' } })).toBeNull();
  });

  it('hides the badge when there is no saving or no data', () => {
    expect(annualSavingsPercent(plans, { pro: { annual_price_usd: 60, paddle_price_id_annual: 'a' } })).toBeNull();
    expect(annualSavingsPercent(plans, { pro: { annual_price_usd: 80, paddle_price_id_annual: 'a' } })).toBeNull();
    expect(annualSavingsPercent(null, null)).toBeNull();
    expect(annualSavingsPercent(plans, {})).toBeNull();
  });
});
