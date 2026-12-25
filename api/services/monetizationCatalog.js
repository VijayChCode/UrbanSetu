// Shared Monetization Catalog for Promoted Listings & Agent Subscription Tiers

export const PROMOTION_PLANS = [
  {
    id: 'spotlight_7',
    name: '7-Day Portfolio Spotlight',
    tier: 'spotlight',
    badgeLabel: 'Spotlight',
    durationDays: 7,
    priceInr: 49,
    priceUsd: 1,
    boostWeight: 200,
    features: [
      'Boosts ALL verified properties in your portfolio simultaneously',
      'Priority placement & Spotlight badge in search results',
      'Real-time impression, click & lead CTR telemetry',
    ],
  },
  {
    id: 'featured_15',
    name: '15-Day Featured Portfolio Pro',
    tier: 'featured',
    badgeLabel: 'Featured',
    durationDays: 15,
    priceInr: 99,
    priceUsd: 2,
    boostWeight: 500,
    popular: true,
    features: [
      'Covers every verified listing you own for 15 days',
      'Homepage Featured Spotlight carousel placement',
      'Featured Pro badge & priority saved-search alert matching',
    ],
  },
  {
    id: 'homepage_30',
    name: '30-Day Premier Portfolio Hero',
    tier: 'premier',
    badgeLabel: 'Premier Sponsor',
    durationDays: 30,
    priceInr: 199,
    priceUsd: 3,
    boostWeight: 1000,
    features: [
      'Covers all current & newly verified listings for 30 days',
      'Top-tier #1 ranking priority & Premier Homepage Spotlight',
      'Maximum visibility badge across web & mobile discovery',
    ],
  },
];

export const AGENT_TIERS = [
  {
    id: 'free',
    name: 'Starter Free',
    badgeLabel: 'Verified Agent',
    monthlyPriceInr: 0,
    monthlyPriceUsd: 0,
    durationDays: 365,
    maxActiveListings: 5,
    boostDiscountPct: 0,
    includedBoostCredits: 0,
    priorityWeight: 0,
    features: [
      'Public RERA & Verified Agent directory profile',
      'Up to 5 active property listings',
      'Standard client inquiry & review management',
    ],
  },
  {
    id: 'pro',
    name: 'UrbanSetu Pro Agent',
    badgeLabel: 'Pro Agent',
    monthlyPriceInr: 149,
    monthlyPriceUsd: 2,
    durationDays: 30,
    maxActiveListings: 25,
    boostDiscountPct: 20,
    includedBoostCredits: 2,
    priorityWeight: 50,
    popular: true,
    features: [
      'Up to 25 active property listings',
      '20% instant discount on all portfolio promotions',
      '2 monthly portfolio boost credits included',
      'Priority ranking in Find Agents directory + Pro badge',
    ],
  },
  {
    id: 'elite',
    name: 'Elite Agency Partner',
    badgeLabel: 'Elite Partner',
    monthlyPriceInr: 299,
    monthlyPriceUsd: 4,
    durationDays: 30,
    maxActiveListings: 200,
    boostDiscountPct: 40,
    includedBoostCredits: 5,
    priorityWeight: 100,
    features: [
      'Up to 200 active property listings',
      '40% instant discount on all portfolio promotions',
      '5 monthly portfolio boost credits + campaign ROI analytics',
      '#1 Elite Partner placement in Find Agents & priority support',
    ],
  },
];

export const getPromotionPlanById = (planId) =>
  PROMOTION_PLANS.find((p) => p.id === planId) || null;

export const getAgentTierById = (tierId) =>
  AGENT_TIERS.find((t) => t.id === tierId) || AGENT_TIERS[0];

/**
 * Computes exact checkout pricing after Agent Tier discount and SetuCoins redemption.
 * 100 SetuCoins = ₹10 discount (max 25% of post-tier subtotal).
 */
export const computePromotionPricing = ({
  basePriceInr = 0,
  basePriceUsd = 0,
  agentTierId = 'free',
  useBoostCredit = false,
  availableCredits = 0,
  coinsToRedeem = 0,
  availableCoins = 0,
  currency = 'INR',
} = {}) => {
  const baseInr = Math.max(0, Number(basePriceInr) || 0);
  const baseUsd = Math.max(0, Number(basePriceUsd) || 0);

  if (useBoostCredit && availableCredits > 0 && baseInr > 0) {
    return {
      usedCredit: true,
      baseAmountInr: baseInr,
      tierDiscountInr: baseInr,
      tierDiscountPct: 100,
      coinsRedeemed: 0,
      coinDiscountInr: 0,
      finalAmountInr: 0,
      finalAmountUsd: 0,
      finalAmount: 0,
      currency: currency.toUpperCase(),
    };
  }

  const tier = getAgentTierById(agentTierId);
  const tierDiscountPct = tier?.boostDiscountPct || 0;
  const tierDiscountInr = Math.round((baseInr * tierDiscountPct) / 100);
  const afterTierInr = Math.max(0, baseInr - tierDiscountInr);

  // 10 SetuCoins = ₹1 discount, capped at 25% of after-tier INR amount
  const maxCoinDiscountInr = Math.floor(afterTierInr * 0.25);
  const maxRedeemableCoins = maxCoinDiscountInr * 10;
  const safeCoins = Math.max(
    0,
    Math.min(Math.floor(Number(coinsToRedeem) || 0), Math.floor(Number(availableCoins) || 0), maxRedeemableCoins)
  );
  const coinDiscountInr = Math.floor(safeCoins / 10);
  const finalAmountInr = Math.max(0, afterTierInr - coinDiscountInr);

  const discountRatio = baseInr > 0 ? finalAmountInr / baseInr : 1;
  const finalAmountUsd = baseUsd > 0 ? Math.max(1, Number((baseUsd * discountRatio).toFixed(2))) : 0;
  const normCurrency = currency.toUpperCase() === 'USD' ? 'USD' : 'INR';

  return {
    usedCredit: false,
    baseAmountInr: baseInr,
    tierDiscountInr,
    tierDiscountPct,
    coinsRedeemed: safeCoins,
    coinDiscountInr,
    finalAmountInr,
    finalAmountUsd,
    finalAmount: normCurrency === 'USD' ? finalAmountUsd : finalAmountInr,
    currency: normCurrency,
  };
};
