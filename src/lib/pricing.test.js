import { describe, expect, it } from 'vitest';
import { annualSaveLabel } from './pricing';

const plans = [{ slug: 'free', monthly_price_usd: 0 }, { slug: 'pro', monthly_price_usd: 5 }, { slug: 'premium', monthly_price_usd: 12 }];

describe('annual savings badge', () => {
  it('takes the best saving across purchasable plans, rounded down', () => {
    const catalog = {
      pro: { annual_price_usd: 45, paddle_price_id_annual: 'pri_a' },
      premium: { annual_price_usd: 120, paddle_price_id_annual: 'pri_b' },
    };
    // Pro saves exactly 25%; Premium saves 16.67%, which is not rounded up.
    expect(annualSaveLabel(plans, catalog)).toBe('Save up to 25%');
    expect(annualSaveLabel(plans, { premium: catalog.premium })).toBe('Save 16%');
  });

  it('uses one percentage when the floored savings agree', () => {
    const catalog = {
      pro: { annual_price_usd: 50, paddle_price_id_annual: 'pri_a' },
      premium: { annual_price_usd: 120, paddle_price_id_annual: 'pri_b' },
    };
    expect(annualSaveLabel(plans, catalog)).toBe('Save 16%');
    expect(annualSaveLabel(plans, { ...catalog, premium: { ...catalog.premium, annual_price_usd: 144 } })).toBe('Save up to 16%');
  });

  it('ignores plans that cannot be bought yearly', () => {
    expect(annualSaveLabel(plans, { pro: { annual_price_usd: 45 } })).toBeNull();
    expect(annualSaveLabel(plans, { free: { annual_price_usd: 0, paddle_price_id_annual: 'x' } })).toBeNull();
  });

  it('hides the badge when there is no saving or no data', () => {
    expect(annualSaveLabel(plans, { pro: { annual_price_usd: 60, paddle_price_id_annual: 'a' } })).toBeNull();
    expect(annualSaveLabel(plans, { pro: { annual_price_usd: 80, paddle_price_id_annual: 'a' } })).toBeNull();
    expect(annualSaveLabel(null, null)).toBeNull();
    expect(annualSaveLabel(plans, {})).toBeNull();
  });
});
