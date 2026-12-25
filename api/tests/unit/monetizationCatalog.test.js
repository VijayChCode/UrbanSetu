import { describe, it, expect } from 'vitest';
import {
  PROMOTION_PLANS,
  AGENT_TIERS,
  getPromotionPlanById,
  getAgentTierById,
  computePromotionPricing,
} from '../../services/monetizationCatalog.js';

describe('monetizationCatalog pricing & tiers', () => {
  it('resolves valid promotion plans and agent tiers with expected weights', () => {
    const premier = getPromotionPlanById('homepage_30');
    expect(premier).toBeTruthy();
    expect(premier.boostWeight).toBeGreaterThan(getPromotionPlanById('spotlight_7').boostWeight);

    const elite = getAgentTierById('elite');
    expect(elite.priorityWeight).toBeGreaterThan(getAgentTierById('pro').priorityWeight);
    expect(getAgentTierById('unknown').id).toBe('free');
    expect(PROMOTION_PLANS).toHaveLength(3);
    expect(AGENT_TIERS).toHaveLength(3);
  });

  it('activates instant ₹0 boost when valid Agent Boost Credit is redeemed', () => {
    const res = computePromotionPricing({
      basePriceInr: 999,
      basePriceUsd: 12,
      agentTierId: 'pro',
      useBoostCredit: true,
      availableCredits: 2,
      coinsToRedeem: 500,
      availableCoins: 1000,
    });

    expect(res.usedCredit).toBe(true);
    expect(res.finalAmountInr).toBe(0);
    expect(res.finalAmount).toBe(0);
    expect(res.coinsRedeemed).toBe(0);
  });

  it('applies Agent tier percentage discount and caps SetuCoin redemption at 25% of post-tier subtotal', () => {
    // Base 1000, Elite 40% discount -> 600; max coin discount = 25% of 600 = ₹150 (1500 coins)
    const res = computePromotionPricing({
      basePriceInr: 1000,
      basePriceUsd: 12,
      agentTierId: 'elite',
      useBoostCredit: false,
      coinsToRedeem: 5000,
      availableCoins: 5000,
      currency: 'INR',
    });

    expect(res.usedCredit).toBe(false);
    expect(res.tierDiscountPct).toBe(40);
    expect(res.tierDiscountInr).toBe(400);
    expect(res.coinsRedeemed).toBe(1500);
    expect(res.coinDiscountInr).toBe(150);
    expect(res.finalAmountInr).toBe(450);
  });
});
