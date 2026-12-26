import crypto from 'crypto';
import fetch from 'node-fetch';
import Listing from '../models/listing.model.js';
import Agent from '../models/agent.model.js';
import User from '../models/user.model.js';
import PromotionOrder from '../models/promotionOrder.model.js';
import PromotionEvent from '../models/promotionEvent.model.js';
import Payment from '../models/payment.model.js';
import Notification from '../models/notification.model.js';
import CoinService from '../services/coinService.js';
import { getPayPalAccessToken } from './paypalController.js';
import {
  triggerSpotlightAlertsForPromotedPortfolio,
  evaluateAndNotifyPromotedMilestones,
} from '../services/engagementService.js';
import {
  sendPromotionPaymentConfirmationEmail,
  sendPromotionCancellationOTPEmail,
  sendPromotionCancellationConfirmationEmail,
} from '../utils/emailService.js';
import {
  PROMOTION_PLANS,
  AGENT_TIERS,
  getPromotionPlanById,
  getAgentTierById,
  computePromotionPricing,
} from '../services/monetizationCatalog.js';

const generateOrderCode = () =>
  `PRO_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

const generateReceiptCode = () =>
  `RCP_PRO_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

const getSandboxSecret = () =>
  process.env.JWT_TOKEN || process.env.RAZORPAY_KEY_SECRET || 'urbansetu-monetization-sandbox';

const createSandboxToken = (orderId) =>
  crypto.createHmac('sha256', getSandboxSecret()).update(`sandbox:${orderId}`).digest('hex');

const hasRazorpayKeys = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const hasPayPalKeys = () =>
  Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_SECRET);

const getActiveAgentSubscription = async (userId) => {
  const agent = await Agent.findOne({ userId, status: 'approved' });
  if (!agent) return { agent: null, tierId: 'free', credits: 0 };

  const sub = agent.subscription || {};
  const isExpired = sub.expiresAt && new Date(sub.expiresAt) <= new Date();
  if (isExpired && sub.tier && sub.tier !== 'free') {
    return { agent, tierId: 'free', credits: 0 };
  }
  return {
    agent,
    tierId: sub.tier || 'free',
    credits: Number(sub.boostCreditsRemaining || 0),
  };
};

const syncPromotionPaymentLedger = async (order, extraMeta = {}, existingPaymentDoc = null) => {
  try {
    const metadataMap = {
      kind: order.kind,
      planId: order.planId,
      planName: order.planName,
      durationDays: order.durationDays,
      baseAmountInr: order.baseAmountInr || 0,
      tierDiscountInr: order.tierDiscountInr || 0,
      coinsRedeemed: order.coinsRedeemed || 0,
      coinDiscountInr: order.coinDiscountInr || 0,
      promotionOrderId: order.orderId,
      expiresAt: order.expiresAt ? new Date(order.expiresAt).toISOString() : null,
      ...(order.kind === 'listing_boost' ? { portfolioScope: 'all_verified_properties' } : {}),
      ...extraMeta,
    };

    // Strip undefined metadata keys cleanly before saving to Map
    Object.keys(metadataMap).forEach((k) => {
      if (metadataMap[k] === undefined) delete metadataMap[k];
    });

    if (existingPaymentDoc) {
      existingPaymentDoc.listingId = order.listingId || existingPaymentDoc.listingId || null;
      existingPaymentDoc.status = 'completed';
      existingPaymentDoc.completedAt = order.activatedAt || existingPaymentDoc.completedAt || new Date();
      existingPaymentDoc.receiptUrl = existingPaymentDoc.receiptUrl || `/api/payments/${existingPaymentDoc.paymentId}/receipt`;
      if (existingPaymentDoc.metadata instanceof Map) {
        Object.entries(metadataMap).forEach(([k, v]) => existingPaymentDoc.metadata.set(k, v));
      } else {
        existingPaymentDoc.metadata = { ...(existingPaymentDoc.metadata || {}), ...metadataMap };
      }
      if (typeof existingPaymentDoc.save === 'function') {
        await existingPaymentDoc.save();
      }
      return existingPaymentDoc;
    }

    // Legacy / Boost-Credit orders created directly via PromotionOrder: avoid upsert-$setOnInsert default quirks
    const existing = typeof Payment.findOne === 'function'
      ? await Payment.findOne({ $or: [{ paymentId: order.orderId }, { 'metadata.promotionOrderId': order.orderId }] })
      : null;

    if (existing) {
      existing.status = 'completed';
      existing.completedAt = order.activatedAt || existing.completedAt || new Date();
      existing.gatewayPaymentId = order.gatewayPaymentId || existing.gatewayPaymentId;
      existing.gatewayOrderId = order.gatewayOrderId || existing.gatewayOrderId;
      existing.gatewaySignature = order.gatewaySignature || existing.gatewaySignature;
      if (existing.metadata instanceof Map) {
        Object.entries(metadataMap).forEach(([k, v]) => existing.metadata.set(k, v));
      }
      if (typeof existing.save === 'function') await existing.save();
      return existing;
    }

    if (typeof Payment.create === 'function') {
      const payment = await Payment.create({
        paymentId: order.orderId,
        userId: order.userId,
        listingId: order.listingId || null,
        appointmentId: null,
        amount: Number(order.finalAmount ?? order.finalAmountInr ?? 0),
        currency: order.currency || 'INR',
        paymentType: order.kind,
        gateway: order.gateway || 'sandbox',
        gatewayOrderId: order.gatewayOrderId || null,
        gatewayPaymentId: order.gatewayPaymentId || null,
        gatewaySignature: order.gatewaySignature || null,
        receiptNumber: order.receiptNumber || null,
        receiptUrl: `/api/payments/${order.orderId}/receipt`,
        status: 'completed',
        completedAt: order.activatedAt || order.createdAt || new Date(),
        createdAt: order.activatedAt || order.createdAt || new Date(),
        metadata: metadataMap,
      });
      return payment;
    }

    if (typeof Payment.findOneAndUpdate === 'function') {
      return await Payment.findOneAndUpdate(
        { paymentId: order.orderId },
        {
          $set: {
            paymentId: order.orderId,
            userId: order.userId,
            listingId: order.listingId || null,
            appointmentId: null,
            amount: Number(order.finalAmount ?? order.finalAmountInr ?? 0),
            currency: order.currency || 'INR',
            paymentType: order.kind,
            gateway: order.gateway || 'sandbox',
            gatewayOrderId: order.gatewayOrderId || null,
            gatewayPaymentId: order.gatewayPaymentId || null,
            gatewaySignature: order.gatewaySignature || null,
            receiptNumber: order.receiptNumber || null,
            receiptUrl: `/api/payments/${order.orderId}/receipt`,
            status: 'completed',
            completedAt: order.activatedAt || order.createdAt || new Date(),
            metadata: metadataMap,
          },
        },
        { upsert: true, new: true }
      );
    }

    return null;
  } catch (err) {
    console.warn('Payment ledger sync warning for promotion order:', err.message);
    return null;
  }
};

/**
 * Backfills Payment ledger rows for completed/expired PromotionOrders that don't yet have a Payment doc.
 */
export const syncMissingPromotionPayments = async (userId = null) => {
  try {
    const query = {
      status: { $in: ['completed', 'expired'] },
      ...(userId ? { userId } : {}),
    };
    const orders = await PromotionOrder.find(query)
      .populate('listingId', 'name')
      .populate('agentId', 'name subscription')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    if (!orders || orders.length === 0) return 0;

    const orderIds = orders.map((o) => o.orderId).filter(Boolean);
    const existingPayments = await Payment.find({
      $or: [
        { paymentId: { $in: orderIds } },
        { 'metadata.promotionOrderId': { $in: orderIds } },
      ],
    })
      .select('paymentId metadata')
      .lean();
    const existingSet = new Set();
    existingPayments.forEach((p) => {
      if (p.paymentId) existingSet.add(p.paymentId);
      const promoOrdId = p.metadata?.promotionOrderId || p.metadata?.get?.('promotionOrderId');
      if (promoOrdId) existingSet.add(promoOrdId);
    });

    const missing = orders.filter((o) => o.orderId && !existingSet.has(o.orderId));
    for (const ord of missing) {
      const listingName = ord.listingId?.name
        ? `${ord.listingId.name} (Portfolio Boost)`
        : 'All Verified Properties (Portfolio Boost)';
      await syncPromotionPaymentLedger(ord, {
        listingName,
        agentName: ord.agentId?.name,
        agentTier: ord.agentId?.subscription?.tier,
      });
    }
    return missing.length;
  } catch (err) {
    console.warn('Promotion ledger backfill warning:', err.message);
    return 0;
  }
};

/**
 * Ensures a user's active portfolio-wide promotion plan is synced across User.promotionPlan
 * and ALL verified non-deleted properties owned by that user.
 */
export const ensurePortfolioPromotionSynced = async (userId) => {
  if (!userId) return null;
  try {
    const now = new Date();
    const user = await User.findById(userId);
    if (!user) return null;

    let planState = user.promotionPlan;
    const isUserPlanValid = Boolean(
      planState?.isActive && planState?.expiresAt && new Date(planState.expiresAt) > now
    );

    if (!isUserPlanValid) {
      const orderQuery = PromotionOrder.findOne({
        userId,
        kind: 'listing_boost',
        status: 'completed',
        expiresAt: { $gt: now },
      });
      const activeOrder =
        orderQuery && typeof orderQuery.sort === 'function'
          ? await orderQuery.sort({ expiresAt: -1 }).lean()
          : await orderQuery;

      if (activeOrder) {
        const plan = getPromotionPlanById(activeOrder.planId);
        planState = {
          isActive: true,
          planId: plan?.id || activeOrder.planId,
          planName: plan?.name || activeOrder.planName,
          tier: plan?.tier || 'spotlight',
          badgeLabel: plan?.badgeLabel || 'Featured',
          boostWeight: plan?.boostWeight || 200,
          startedAt: activeOrder.activatedAt || activeOrder.createdAt || now,
          expiresAt: new Date(activeOrder.expiresAt),
          activeOrderId: activeOrder._id,
        };
        user.promotionPlan = planState;
        if (typeof user.save === 'function') await user.save();
      } else {
        if (planState?.isActive) {
          user.promotionPlan.isActive = false;
          user.promotionPlan.tier = 'none';
          user.promotionPlan.boostWeight = 0;
          user.promotionPlan.badgeLabel = null;
          if (typeof user.save === 'function') await user.save();
        }
        return null;
      }
    }

    const expiresAt = new Date(planState.expiresAt);
    const boostWeight = Number(planState.boostWeight || 200);

    // Sync any verified listings owned by user that are not yet boosted or have lower tier/older expiry
    await Listing.updateMany(
      {
        userRef: userId,
        isVerified: true,
        isDeleted: { $ne: true },
        $or: [
          { 'promotion.isPromoted': { $ne: true } },
          { 'promotion.expiresAt': { $lt: expiresAt } },
          { 'promotion.expiresAt': null },
          { 'promotion.boostWeight': { $lt: boostWeight } },
        ],
      },
      {
        $set: {
          'promotion.isPromoted': true,
          'promotion.planId': planState.planId || 'spotlight_7',
          'promotion.tier': planState.tier || 'spotlight',
          'promotion.badgeLabel': planState.badgeLabel || 'Spotlight',
          'promotion.boostWeight': boostWeight,
          'promotion.startedAt': planState.startedAt || now,
          'promotion.expiresAt': expiresAt,
          'promotion.utmCampaign': `boost_${planState.planId || 'portfolio'}`,
          'promotion.activeOrderId': planState.activeOrderId || null,
        },
      }
    );

    const coveredListingsCount = await Listing.countDocuments({
      userRef: userId,
      isVerified: true,
      isDeleted: { $ne: true },
    });

    return {
      isActive: true,
      planId: planState.planId,
      planName: planState.planName,
      tier: planState.tier,
      badgeLabel: planState.badgeLabel,
      boostWeight,
      startedAt: planState.startedAt,
      expiresAt,
      coveredListingsCount,
    };
  } catch (err) {
    console.warn('Portfolio promotion sync warning:', err.message);
    return null;
  }
};

/**
 * Applies owner's active portfolio promotion (if any) when a property is newly verified.
 */
export const applyActivePortfolioPromotionToListing = async (listing) => {
  if (!listing || !listing.userRef || !listing.isVerified) return listing;
  try {
    const activePlan = await ensurePortfolioPromotionSynced(listing.userRef);
    if (activePlan?.isActive) {
      listing.promotion = {
        ...(listing.promotion || {}),
        isPromoted: true,
        planId: activePlan.planId,
        tier: activePlan.tier,
        badgeLabel: activePlan.badgeLabel,
        boostWeight: activePlan.boostWeight,
        startedAt: activePlan.startedAt || new Date(),
        expiresAt: activePlan.expiresAt,
        utmCampaign: `boost_${activePlan.planId || 'portfolio'}`,
      };
      await listing.save();
    }
  } catch (err) {
    console.warn('Auto-apply portfolio promotion warning:', err.message);
  }
  return listing;
};

export const activateOrderBenefits = async (order, options = {}) => {
  const { existingPaymentDoc = null } = options;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + order.durationDays * 24 * 60 * 60 * 1000);

  if (order.kind === 'listing_boost') {
    const plan = getPromotionPlanById(order.planId);
    const owner = await User.findById(order.userId);
    const listing = order.listingId ? await Listing.findById(order.listingId) : null;

    const ownerExp =
      owner?.promotionPlan?.isActive &&
      owner?.promotionPlan?.expiresAt &&
      new Date(owner.promotionPlan.expiresAt) > now
        ? new Date(owner.promotionPlan.expiresAt)
        : now;
    const listingExp =
      listing?.promotion?.isPromoted &&
      listing?.promotion?.expiresAt &&
      new Date(listing.promotion.expiresAt) > now
        ? new Date(listing.promotion.expiresAt)
        : now;
    const currentExpiry = ownerExp > listingExp ? ownerExp : listingExp;

    // Extend active duration if renewing/extending, keeping whichever tier boost weight is higher
    const stackedExpiresAt = new Date(
      currentExpiry.getTime() + order.durationDays * 24 * 60 * 60 * 1000
    );
    const existingWeight = Math.max(
      owner?.promotionPlan?.isActive ? Number(owner.promotionPlan.boostWeight || 0) : 0,
      listing?.promotion?.isPromoted ? Number(listing.promotion.boostWeight || 0) : 0
    );
    const nextWeight = Math.max(existingWeight, plan?.boostWeight || 200);
    const keepExistingTier = existingWeight > (plan?.boostWeight || 0);

    const resolvedPlanId = keepExistingTier
      ? (owner?.promotionPlan?.planId || listing?.promotion?.planId || order.planId)
      : (plan?.id || order.planId);
    const resolvedPlanName = keepExistingTier
      ? (owner?.promotionPlan?.planName || order.planName)
      : (plan?.name || order.planName);
    const resolvedTier = keepExistingTier
      ? (owner?.promotionPlan?.tier || listing?.promotion?.tier || 'spotlight')
      : (plan?.tier || 'spotlight');
    const resolvedBadge = keepExistingTier
      ? (owner?.promotionPlan?.badgeLabel || listing?.promotion?.badgeLabel || 'Featured')
      : (plan?.badgeLabel || 'Featured');
    const resolvedStartedAt =
      (owner?.promotionPlan?.isActive && owner.promotionPlan.startedAt) ||
      (listing?.promotion?.isPromoted && listing.promotion.startedAt) ||
      now;
    const utmCampaign = order.utmCampaign || `boost_${resolvedPlanId}`;

    if (listing) {
      order.baselineImpressions = Number(listing.promotion?.impressions || listing.viewCount || 0);
      order.baselineClicks = Number(listing.promotion?.clicks || 0);
      order.baselineLeads = Number(listing.promotion?.leads || 0);
    }

    if (owner) {
      owner.promotionPlan = {
        isActive: true,
        planId: resolvedPlanId,
        planName: resolvedPlanName,
        tier: resolvedTier,
        badgeLabel: resolvedBadge,
        boostWeight: nextWeight,
        startedAt: resolvedStartedAt,
        expiresAt: stackedExpiresAt,
        activeOrderId: order._id,
      };
      if (typeof owner.save === 'function') await owner.save();
    }

    // Boost ALL verified non-deleted listings owned by this user simultaneously (Portfolio-wide coverage)
    const portfolioUpdate = await Listing.updateMany(
      { userRef: order.userId, isVerified: true, isDeleted: { $ne: true } },
      {
        $set: {
          'promotion.isPromoted': true,
          'promotion.planId': resolvedPlanId,
          'promotion.tier': resolvedTier,
          'promotion.badgeLabel': resolvedBadge,
          'promotion.boostWeight': nextWeight,
          'promotion.startedAt': resolvedStartedAt,
          'promotion.expiresAt': stackedExpiresAt,
          'promotion.utmCampaign': utmCampaign,
          'promotion.activeOrderId': order._id,
        },
      }
    );

    if (listing) {
      listing.promotion = {
        isPromoted: true,
        planId: resolvedPlanId,
        tier: resolvedTier,
        badgeLabel: resolvedBadge,
        boostWeight: nextWeight,
        startedAt: resolvedStartedAt,
        expiresAt: stackedExpiresAt,
        impressions: Number(listing.promotion?.impressions || 0),
        clicks: Number(listing.promotion?.clicks || 0),
        leads: Number(listing.promotion?.leads || 0),
        utmCampaign,
        activeOrderId: order._id,
      };
      await listing.save();
    }

    const coveredListingsCount = Math.max(
      Number(portfolioUpdate?.matchedCount || portfolioUpdate?.n || 0),
      listing ? 1 : 0
    );

    order.activatedAt = now;
    order.expiresAt = stackedExpiresAt;
    order.status = 'completed';
    await order.save();

    const payment = await syncPromotionPaymentLedger(
      order,
      {
        listingName: listing ? `${listing.name} (Portfolio Boost)` : 'All Verified Properties (Portfolio)',
        coveredListingsCount,
      },
      existingPaymentDoc
    );

    const isExtension = Boolean(currentExpiry > now);

    await Notification.create({
      userId: order.userId,
      type: 'platform_update',
      title: `Portfolio Promotion Activated: ${resolvedBadge}`,
      message: `Your ${resolvedPlanName} is active across all ${coveredListingsCount || 1} verified ${coveredListingsCount === 1 ? 'property' : 'properties'} until ${stackedExpiresAt.toLocaleDateString('en-IN')}. Newly verified properties during this period are boosted automatically.`,
      listingId: listing?._id || null,
    }).catch(() => {});

    // Send payment confirmation & boosted properties receipt email to the property owner (fire-and-forget)
    if (owner?.email) {
      Promise.resolve()
        .then(async () => {
          const findQuery = Listing.find({ userRef: order.userId, isVerified: true, isDeleted: { $ne: true } });
          const boostedDocs = findQuery && typeof findQuery.select === 'function'
            ? await findQuery.select('_id name city state type regularPrice discountPrice offer imageUrls').limit(25).lean()
            : (listing ? [listing] : []);
          const propertiesForEmail = Array.isArray(boostedDocs) && boostedDocs.length > 0
            ? boostedDocs
            : (listing ? [listing] : []);

          await sendPromotionPaymentConfirmationEmail(
            owner.email,
            owner.username || owner.firstName || 'Partner',
            {
              orderId: order.orderId,
              receiptNumber: order.receiptNumber,
              planName: resolvedPlanName,
              badgeLabel: resolvedBadge,
              boostWeight: nextWeight,
              durationDays: order.durationDays,
              amount: order.finalAmount ?? order.finalAmountInr ?? 0,
              currency: order.currency || 'INR',
              gateway: order.gateway || 'razorpay',
              tierDiscountInr: order.tierDiscountInr || 0,
              coinDiscountInr: order.coinDiscountInr || 0,
              coinsRedeemed: order.coinsRedeemed || 0,
              expiresAt: stackedExpiresAt,
              isExtension,
            },
            propertiesForEmail
          );
        })
        .catch((mailErr) => {
          console.warn('Promotion confirmation email warning:', mailErr?.message || mailErr);
        });
    }

    // Power-boost: intelligently notify saved-search subscribers with matching email preferences (fire-and-forget)
    triggerSpotlightAlertsForPromotedPortfolio(order.userId, {
      planId: resolvedPlanId,
      planName: resolvedPlanName,
      tierBadge: resolvedBadge,
      boostWeight: nextWeight,
      orderId: order.orderId,
    }).catch((alertErr) => {
      console.warn('Spotlight saved-search alert dispatch warning:', alertErr?.message || alertErr);
    });

    return { listing, coveredListingsCount, payment };
  }

  if (order.kind === 'agent_subscription' && order.agentId) {
    const tier = getAgentTierById(order.planId);
    const agent = await Agent.findById(order.agentId);
    if (!agent) throw new Error('Agent profile not found during activation');

    const baseDate =
      agent.subscription?.expiresAt &&
      new Date(agent.subscription.expiresAt) > now &&
      agent.subscription?.tier === tier.id
        ? new Date(agent.subscription.expiresAt)
        : now;

    const stackedExpiresAt = new Date(
      baseDate.getTime() + order.durationDays * 24 * 60 * 60 * 1000
    );

    const existingCredits =
      agent.subscription?.expiresAt && new Date(agent.subscription.expiresAt) > now
        ? Number(agent.subscription?.boostCreditsRemaining || 0)
        : 0;

    agent.subscription = {
      tier: tier.id,
      status: 'active',
      badgeLabel: tier.badgeLabel,
      priorityWeight: tier.priorityWeight,
      boostCreditsRemaining: existingCredits + (tier.includedBoostCredits || 0),
      startedAt: now,
      expiresAt: stackedExpiresAt,
      autoRenew: false,
      lastOrderId: order._id,
    };
    await agent.save();

    order.activatedAt = now;
    order.expiresAt = stackedExpiresAt;
    order.status = 'completed';
    await order.save();

    const payment = await syncPromotionPaymentLedger(
      order,
      { agentName: agent.name, agentTier: tier.id },
      existingPaymentDoc
    );

    await Notification.create({
      userId: order.userId,
      type: 'platform_update',
      title: `${tier.name} Activated`,
      message: `Your ${tier.name} subscription (${tier.includedBoostCredits} boost credits, ${tier.boostDiscountPct}% boost discount) is active until ${stackedExpiresAt.toLocaleDateString('en-IN')}.`,
    }).catch(() => {});

    return { agent, payment };
  }

  order.activatedAt = now;
  order.expiresAt = expiresAt;
  order.status = 'completed';
  await order.save();
  const payment = await syncPromotionPaymentLedger(order, {}, existingPaymentDoc);
  return { payment };
};

/**
 * Activates a PromotionOrder / Portfolio Boost / Agent Tier Subscription directly from a verified PaymentModel doc
 * (triggered by /api/payments/razorpay/verify or /api/payments/verify from PaymentModal.jsx).
 */
export const activatePromotionFromPayment = async (payment, io = null) => {
  if (!payment) return null;
  const getMeta = (key) => (payment.metadata instanceof Map ? payment.metadata.get(key) : payment.metadata?.[key]);
  const promotionOrderId = getMeta('promotionOrderId');
  const kind = getMeta('kind') || payment.paymentType;
  const planId = getMeta('planId');

  let order = promotionOrderId
    ? await PromotionOrder.findOne({ orderId: promotionOrderId })
    : null;

  if (!order && (kind === 'listing_boost' || kind === 'agent_subscription') && planId) {
    const plan = kind === 'listing_boost' ? getPromotionPlanById(planId) : getAgentTierById(planId);
    order = new PromotionOrder({
      orderId: promotionOrderId || `PRO_${payment.paymentId}`,
      userId: payment.userId,
      kind,
      listingId: payment.listingId || null,
      agentId: getMeta('agentId') || null,
      planId,
      planName: getMeta('planName') || plan?.name || 'Portfolio Promotion',
      durationDays: Number(getMeta('durationDays') || plan?.durationDays || 7),
      baseAmountInr: Number(getMeta('baseAmountInr') || 0),
      tierDiscountInr: Number(getMeta('tierDiscountInr') || 0),
      coinsRedeemed: Number(getMeta('coinsRedeemed') || 0),
      coinDiscountInr: Number(getMeta('coinDiscountInr') || 0),
      finalAmountInr: Number(getMeta('finalAmountInr') ?? payment.amount ?? 0),
      finalAmount: Number(payment.amount ?? 0),
      currency: payment.currency || 'INR',
      gateway: payment.gateway || 'razorpay',
      gatewayOrderId: payment.gatewayOrderId || null,
      gatewayPaymentId: payment.gatewayPaymentId || null,
      gatewaySignature: payment.gatewaySignature || null,
      receiptNumber: payment.receiptNumber || null,
      utmCampaign: `${kind}_${planId}`,
    });
  }

  if (!order) return null;
  if (order.status === 'completed') {
    await syncPromotionPaymentLedger(order, {}, payment);
    return { order, payment };
  }

  order.gatewayPaymentId = payment.gatewayPaymentId || order.gatewayPaymentId;
  order.gatewayOrderId = payment.gatewayOrderId || order.gatewayOrderId;
  order.gatewaySignature = payment.gatewaySignature || order.gatewaySignature;
  const activated = await activateOrderBenefits(order, { existingPaymentDoc: payment });

  if (io) {
    io.emit('promotionActivated', {
      orderId: order.orderId,
      kind: order.kind,
      listingId: order.listingId,
      agentId: order.agentId,
      planId: order.planId,
    });
  }

  return { order, ...activated };
};

// Build normalized list of all active cancellable subscriptions (Portfolio Boost + individual active orders + Agent Tier)
const getActiveCancellableSubscriptions = async (userId, portfolioPromotion, agentInfo) => {
  const now = new Date();
  const list = [];

  if (portfolioPromotion?.isActive && (!portfolioPromotion.expiresAt || new Date(portfolioPromotion.expiresAt) > now)) {
    list.push({
      target: 'portfolio_boost',
      kind: 'listing_boost',
      title: portfolioPromotion.planName || 'Portfolio Promotion',
      badgeLabel: portfolioPromotion.badgeLabel || 'Spotlight',
      expiresAt: portfolioPromotion.expiresAt,
      boostWeight: portfolioPromotion.boostWeight || 200,
      coveredListingsCount: portfolioPromotion.coveredListingsCount || 0,
      scopeSummary: `Covers all ${portfolioPromotion.coveredListingsCount || 0} verified properties`,
    });
  }

  if (agentInfo?.tierId && agentInfo.tierId !== 'free' && (!agentInfo.expiresAt || new Date(agentInfo.expiresAt) > now)) {
    const tierObj = getAgentTierById(agentInfo.tierId);
    list.push({
      target: 'agent_subscription',
      kind: 'agent_subscription',
      title: tierObj?.name || (agentInfo.tierId === 'elite' ? 'Elite Agency Partner' : 'UrbanSetu Pro Agent'),
      badgeLabel: agentInfo.badgeLabel || tierObj?.badgeLabel || 'Pro Agent',
      expiresAt: agentInfo.expiresAt,
      boostCreditsRemaining: agentInfo.boostCreditsRemaining || 0,
      scopeSummary: `Agent Tier · ${agentInfo.boostCreditsRemaining || 0} boost credits left`,
    });
  }

  // Check if user has multiple individual completed & un-expired boost orders (e.g., stacked Premier + Spotlight/Featured)
  let activeOrders = [];
  try {
    if (typeof PromotionOrder.find === 'function') {
      const q = PromotionOrder.find({
        userId,
        kind: 'listing_boost',
        status: 'completed',
        $or: [{ expiresAt: { $gt: now } }, { expiresAt: null }],
      });
      if (q && typeof q.select === 'function') {
        const s = q.select('orderId planId planName durationDays expiresAt activatedAt finalAmountInr currency');
        const sorted = s && typeof s.sort === 'function' ? s.sort({ createdAt: -1 }) : s;
        const limited = sorted && typeof sorted.limit === 'function' ? sorted.limit(10) : sorted;
        activeOrders = limited && typeof limited.lean === 'function' ? await limited.lean() : await limited;
      } else if (q) {
        activeOrders = await q;
      }
    }
  } catch (_) {
    activeOrders = [];
  }

  return { activeSubscriptions: list, activeBoostOrders: Array.isArray(activeOrders) ? activeOrders : [] };
};

// GET /api/monetization/catalog
export const getCatalog = async (req, res, next) => {
  try {
    let agentInfo = null;
    let setuCoinsBalance = 0;
    let portfolioPromotion = null;
    let verifiedListingsCount = 0;
    let activeSubscriptions = [];
    let activeBoostOrders = [];

    const reqUserId = req.user?.id || req.user?._id?.toString();
    if (reqUserId) {
      const [{ agent, tierId, credits }, balanceData, syncedPortfolio, verifiedCount] = await Promise.all([
        getActiveAgentSubscription(reqUserId),
        CoinService.getBalance(reqUserId).catch(() => ({ setuCoinsBalance: 0 })),
        ensurePortfolioPromotionSynced(reqUserId),
        Listing.countDocuments({ userRef: reqUserId, isVerified: true, isDeleted: { $ne: true } }),
      ]);

      if (agent) {
        agentInfo = {
          agentId: agent._id,
          tierId,
          badgeLabel: agent.subscription?.badgeLabel || 'Verified Agent',
          boostCreditsRemaining: credits,
          expiresAt: agent.subscription?.expiresAt || null,
        };
      }
      setuCoinsBalance = Number(balanceData?.setuCoinsBalance || 0);
      portfolioPromotion = syncedPortfolio;
      verifiedListingsCount = verifiedCount;
      const subSummary = await getActiveCancellableSubscriptions(reqUserId, portfolioPromotion, agentInfo);
      activeSubscriptions = subSummary.activeSubscriptions;
      activeBoostOrders = subSummary.activeBoostOrders;
    }

    res.status(200).json({
      success: true,
      promotionPlans: PROMOTION_PLANS,
      agentTiers: AGENT_TIERS,
      gateways: {
        razorpayConfigured: hasRazorpayKeys(),
        razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
        paypalConfigured: hasPayPalKeys(),
        sandboxFallbackEnabled: !hasRazorpayKeys(),
      },
      userContext: {
        agent: agentInfo,
        setuCoinsBalance,
        portfolioPromotion,
        verifiedListingsCount,
        activeSubscriptions,
        activeBoostOrders,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/monetization/checkout/create-order
export const createCheckoutOrder = async (req, res, next) => {
  try {
    const {
      kind,
      planId,
      listingId,
      gateway = 'razorpay',
      currency = 'INR',
      useBoostCredit = false,
      coinsToRedeem = 0,
      utmCampaign = '',
    } = req.body;

    const userId = req.user.id || req.user._id?.toString();
    const isAdmin = req.user.role === 'admin' || req.user.role === 'rootadmin';

    const [{ agent, tierId, credits }, balanceData] = await Promise.all([
      getActiveAgentSubscription(userId),
      CoinService.getBalance(userId).catch(() => ({ setuCoinsBalance: 0 })),
    ]);
    const availableCoins = Number(balanceData?.setuCoinsBalance || 0);

    let planName = '';
    let durationDays = 7;
    let baseInr = 0;
    let baseUsd = 0;
    let targetListing = null;
    let targetAgent = null;

    if (kind === 'listing_boost') {
      const plan = getPromotionPlanById(planId);
      if (!plan) {
        return res.status(400).json({ success: false, message: 'Invalid promotion package selected.' });
      }
      if (listingId) {
        targetListing = await Listing.findById(listingId);
        if (!targetListing) {
          return res.status(404).json({ success: false, message: 'Property not found.' });
        }
        const isOwner = targetListing.userRef && targetListing.userRef.toString() === userId;
        if (!isOwner && !isAdmin) {
          return res.status(403).json({ success: false, message: 'You can only promote your own property listings.' });
        }
        if (!targetListing.isVerified && !isAdmin) {
          return res.status(400).json({
            success: false,
            message: 'Only verified public listings can be promoted. Please complete property verification first.',
          });
        }
      } else if (!isAdmin) {
        const verifiedCount = await Listing.countDocuments({
          userRef: userId,
          isVerified: true,
          isDeleted: { $ne: true },
        });
        if (verifiedCount === 0) {
          return res.status(400).json({
            success: false,
            message: 'Verify at least one property first before activating a portfolio promotion plan.',
          });
        }
      }
      planName = plan.name;
      durationDays = plan.durationDays;
      baseInr = plan.priceInr;
      baseUsd = plan.priceUsd;
    } else if (kind === 'agent_subscription') {
      const tier = getAgentTierById(planId);
      if (!tier || tier.id === 'free') {
        return res.status(400).json({ success: false, message: 'Select Pro or Elite Agent tier to subscribe.' });
      }
      if (!agent) {
        return res.status(403).json({
          success: false,
          message: 'You need an approved UrbanSetu Agent profile before subscribing to a paid tier.',
        });
      }
      targetAgent = agent;
      planName = tier.name;
      durationDays = tier.durationDays;
      baseInr = tier.monthlyPriceInr;
      baseUsd = tier.monthlyPriceUsd;
    } else {
      return res.status(400).json({ success: false, message: 'Unsupported checkout type.' });
    }

    const canUseCredit = kind === 'listing_boost' && Boolean(useBoostCredit) && credits > 0;
    const pricing = computePromotionPricing({
      basePriceInr: baseInr,
      basePriceUsd: baseUsd,
      agentTierId: kind === 'listing_boost' ? tierId : 'free',
      useBoostCredit: canUseCredit,
      availableCredits: credits,
      coinsToRedeem,
      availableCoins,
      currency: gateway === 'paypal' ? 'USD' : currency,
    });

    const orderCode = generateOrderCode();
    const receiptNumber = generateReceiptCode();

    // Instant activation using an Agent's included monthly Boost Credit
    if (pricing.usedCredit && agent) {
      const updatedAgent = await Agent.findOneAndUpdate(
        { _id: agent._id, 'subscription.boostCreditsRemaining': { $gt: 0 } },
        { $inc: { 'subscription.boostCreditsRemaining': -1 } },
        { new: true }
      );
      if (!updatedAgent) {
        return res.status(400).json({ success: false, message: 'No remaining boost credits available.' });
      }

      const order = new PromotionOrder({
        orderId: orderCode,
        userId,
        kind,
        listingId: targetListing?._id || null,
        agentId: agent._id,
        planId,
        planName,
        durationDays,
        baseAmountInr: pricing.baseAmountInr,
        tierDiscountInr: pricing.tierDiscountInr,
        coinsRedeemed: 0,
        coinDiscountInr: 0,
        finalAmountInr: 0,
        finalAmount: 0,
        currency: 'INR',
        gateway: 'credits',
        receiptNumber,
        utmCampaign: utmCampaign?.trim() || `credit_${planId}`,
      });
      await order.save();
      const activated = await activateOrderBenefits(order);

      return res.status(201).json({
        success: true,
        instantActivated: true,
        message: `${planName} activated using 1 Agent Boost Credit!`,
        order,
        ...activated,
      });
    }

    // Paid gateway checkout (Razorpay / PayPal / configured Sandbox fallback)
    const resolvedGateway =
      gateway === 'paypal'
        ? 'paypal'
        : hasRazorpayKeys()
          ? 'razorpay'
          : 'sandbox';

    const order = new PromotionOrder({
      orderId: orderCode,
      userId,
      kind,
      listingId: targetListing?._id || null,
      agentId: targetAgent?._id || agent?._id || null,
      planId,
      planName,
      durationDays,
      baseAmountInr: pricing.baseAmountInr,
      tierDiscountInr: pricing.tierDiscountInr,
      coinsRedeemed: pricing.coinsRedeemed,
      coinDiscountInr: pricing.coinDiscountInr,
      finalAmountInr: pricing.finalAmountInr,
      finalAmount: pricing.finalAmount,
      currency: pricing.currency,
      gateway: resolvedGateway,
      receiptNumber,
      utmCampaign: utmCampaign?.trim() || `${kind}_${planId}`,
    });

    if (resolvedGateway === 'razorpay') {
      const keyId = process.env.RAZORPAY_KEY_ID;
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      let rzpRes;
      let rzpData = {};
      try {
        rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
          body: JSON.stringify({
            amount: Math.max(100, Math.round(pricing.finalAmountInr * 100)),
            currency: 'INR',
            receipt: receiptNumber,
            payment_capture: 1,
            notes: { orderId: orderCode, kind, planId },
          }),
        });
        rzpData = await rzpRes.json().catch(() => ({}));
      } catch (fetchErr) {
        console.error('Razorpay order fetch error:', fetchErr?.message || fetchErr);
        return res.status(502).json({
          success: false,
          message: 'Unable to reach Razorpay gateway right now. Please try again shortly.',
        });
      }
      if (!rzpRes.ok || !rzpData.id) {
        console.warn('Razorpay order rejected:', rzpRes.status, rzpData?.error || rzpData);
        return res.status(502).json({
          success: false,
          message: rzpData?.error?.description || 'Failed to initialize Razorpay order.',
        });
      }
      order.gatewayOrderId = rzpData.id;
      await order.save();

      return res.status(201).json({
        success: true,
        order,
        pricing,
        razorpay: {
          orderId: rzpData.id,
          amount: Math.max(100, Math.round(pricing.finalAmountInr * 100)),
          currency: 'INR',
          keyId,
        },
      });
    }

    if (resolvedGateway === 'paypal') {
      if (!hasPayPalKeys()) {
        return res.status(400).json({
          success: false,
          message: 'PayPal gateway credentials are not configured on the server.',
        });
      }
      const { accessToken, baseUrl } = await getPayPalAccessToken();
      const ppRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: orderCode,
              amount: { currency_code: 'USD', value: Number(pricing.finalAmountUsd).toFixed(2) },
            },
          ],
        }),
      });
      const ppData = await ppRes.json().catch(() => ({}));
      if (!ppRes.ok || !ppData.id) {
        return res.status(502).json({ success: false, message: 'Failed to create PayPal order.' });
      }
      order.gatewayOrderId = ppData.id;
      await order.save();

      return res.status(201).json({
        success: true,
        order,
        pricing,
        paypal: { orderId: ppData.id, amount: pricing.finalAmountUsd, currency: 'USD' },
      });
    }

    // Signed Sandbox fallback when server gateway env keys aren't set (local/staging verification)
    const sandboxToken = createSandboxToken(orderCode);
    order.gatewayOrderId = `SBX_${orderCode}`;
    await order.save();

    return res.status(201).json({
      success: true,
      order,
      pricing,
      sandbox: { orderId: order.gatewayOrderId, sandboxToken },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/monetization/checkout/verify
export const verifyCheckoutOrder = async (req, res, next) => {
  try {
    const {
      orderId,
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      paypal_order_id,
      sandboxToken,
    } = req.body;

    const order = await PromotionOrder.findOne({ orderId });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Promotion order not found.' });
    }
    const reqUserId = req.user.id || req.user._id?.toString();
    if (order.userId.toString() !== reqUserId && req.user.role !== 'rootadmin') {
      return res.status(403).json({ success: false, message: 'Unauthorized order verification attempt.' });
    }
    if (order.status === 'completed') {
      return res.status(200).json({ success: true, message: 'Order already verified.', order });
    }

    if (order.gateway === 'razorpay') {
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret || !razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
        return res.status(400).json({ success: false, message: 'Missing Razorpay signature details.' });
      }
      const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (expected !== razorpay_signature || razorpay_order_id !== order.gatewayOrderId) {
        order.status = 'failed';
        await order.save();
        return res.status(400).json({ success: false, message: 'Razorpay signature verification failed.' });
      }
      order.gatewayPaymentId = razorpay_payment_id;
      order.gatewaySignature = razorpay_signature;
    } else if (order.gateway === 'paypal') {
      const ppOrderId = paypal_order_id || order.gatewayOrderId;
      if (!ppOrderId) {
        return res.status(400).json({ success: false, message: 'Missing PayPal order ID.' });
      }
      const { accessToken, baseUrl } = await getPayPalAccessToken();
      const capRes = await fetch(`${baseUrl}/v2/checkout/orders/${ppOrderId}/capture`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      });
      const capData = await capRes.json().catch(() => ({}));
      if (!capRes.ok && capData?.details?.[0]?.issue !== 'ORDER_ALREADY_CAPTURED') {
        order.status = 'failed';
        await order.save();
        return res.status(400).json({ success: false, message: 'PayPal capture failed.' });
      }
      order.gatewayPaymentId = ppOrderId;
    } else if (order.gateway === 'sandbox') {
      if (hasRazorpayKeys()) {
        return res.status(403).json({ success: false, message: 'Sandbox checkout disabled when live keys are set.' });
      }
      const expectedSandbox = createSandboxToken(order.orderId);
      if (!sandboxToken || sandboxToken !== expectedSandbox) {
        return res.status(400).json({ success: false, message: 'Invalid sandbox verification token.' });
      }
      order.gatewayPaymentId = `SBXPAY_${Date.now()}`;
    } else {
      return res.status(400).json({ success: false, message: 'Order gateway cannot be manually verified.' });
    }

    // Debit SetuCoins if discount was applied
    if (order.coinsRedeemed > 0) {
      try {
        await CoinService.debit({
          userId: order.userId,
          amount: order.coinsRedeemed,
          source: 'redemption_promotion',
          description: `SetuCoins discount on ${order.planName}`,
          referenceModel: 'PromotionOrder',
          referenceId: order._id,
        });
      } catch (coinErr) {
        console.warn('SetuCoins debit warning during promotion verification:', coinErr.message);
      }
    }

    const activated = await activateOrderBenefits(order);

    const io = req.app.get('io');
    if (io) {
      io.emit('promotionActivated', {
        orderId: order.orderId,
        kind: order.kind,
        listingId: order.listingId,
        agentId: order.agentId,
        planId: order.planId,
      });
    }

    res.status(200).json({
      success: true,
      message: `${order.planName} verified and activated!`,
      order,
      ...activated,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/monetization/my-orders
export const getMyOrders = async (req, res, next) => {
  try {
    const reqUserId = req.user.id || req.user._id?.toString();
    const orders = await PromotionOrder.find({ userId: reqUserId })
      .populate('listingId', 'name city type regularPrice discountPrice offer imageUrls promotion viewCount')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.status(200).json({
      success: true,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/monetization/track/:listingId
// Deduplicates promoted events per viewer (userId or hashed ip+ua) per 6h window and skips owners/admins.
export const trackPromotionEvent = async (req, res) => {
  try {
    const { listingId } = req.params;
    const { eventType = 'click' } = req.body;
    const fieldMap = {
      impression: 'promotion.impressions',
      click: 'promotion.clicks',
      lead: 'promotion.leads',
    };
    const incField = fieldMap[eventType];
    if (!incField) {
      return res.status(400).json({ success: false, message: 'Invalid eventType' });
    }

    const listing = await Listing.findById(listingId, 'userRef promotion');
    if (!listing || !listing.promotion?.isPromoted) {
      return res.status(200).json({ success: true, counted: false });
    }
    if (listing.promotion?.expiresAt && new Date(listing.promotion.expiresAt) <= new Date()) {
      return res.status(200).json({ success: true, counted: false, reason: 'expired' });
    }

    const userId = req.user?._id || req.user?.id;
    const userRole = req.user?.role;
    if (
      userRole === 'admin' ||
      userRole === 'rootadmin' ||
      (userId && listing.userRef && String(listing.userRef) === String(userId))
    ) {
      return res.status(200).json({ success: true, counted: false, reason: 'owner_or_admin' });
    }

    let viewerId;
    if (userId) {
      viewerId = `u:${userId}`;
    } else {
      const ip = (req.headers['x-forwarded-for'] || req.connection?.remoteAddress || req.ip || '')
        .toString()
        .split(',')[0]
        .trim();
      const ua = (req.headers['user-agent'] || '').toString();
      const hash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex');
      viewerId = `g:${hash}`;
    }

    const windowMs = 6 * 60 * 60 * 1000; // 6-hour deduplication window
    const since = new Date(Date.now() - windowMs);

    const promoEventQuery = PromotionEvent.findOne({
      listingId,
      viewerId,
      eventType,
      createdAt: { $gte: since },
    });
    const existing = promoEventQuery && typeof promoEventQuery.lean === 'function'
      ? await promoEventQuery.lean()
      : await promoEventQuery;

    if (existing) {
      return res.status(200).json({ success: true, counted: false, reason: 'deduplicated' });
    }

    await PromotionEvent.create({ listingId, viewerId, eventType });
    await Listing.updateOne(
      { _id: listingId, 'promotion.isPromoted': true },
      { $inc: { [incField]: 1 } }
    );

    if (eventType === 'click' || eventType === 'lead') {
      evaluateAndNotifyPromotedMilestones(listingId, {
        triggerSource: eventType,
        app: req.app,
      }).catch(() => {});
    }

    res.status(200).json({ success: true, counted: true });
  } catch (error) {
    res.status(200).json({ success: false, counted: false });
  }
};

// GET /api/monetization/admin/roi
export const getAdminRoiStats = async (req, res, next) => {
  try {
    const days = Math.max(1, Math.min(365, parseInt(req.query.days, 10) || 30));
    const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const now = new Date();

    const [
      completedOrders,
      activeBoostedListings,
      activePaidAgents,
      topPromotedListings,
      revenueSeries,
    ] = await Promise.all([
      PromotionOrder.find({ status: 'completed', createdAt: { $gte: sinceDate } })
        .populate('userId', 'username email')
        .populate('listingId', 'name city type promotion viewCount')
        .sort({ createdAt: -1 })
        .lean(),
      Listing.countDocuments({
        'promotion.isPromoted': true,
        'promotion.expiresAt': { $gt: now },
      }),
      Agent.find({
        status: 'approved',
        'subscription.tier': { $in: ['pro', 'elite'] },
        $or: [{ 'subscription.expiresAt': { $gt: now } }, { 'subscription.expiresAt': null }],
      })
        .select('name city subscription')
        .lean(),
      Listing.find({ 'promotion.isPromoted': true })
        .select('name city type regularPrice discountPrice offer promotion viewCount imageUrls')
        .sort({ 'promotion.clicks': -1, 'promotion.impressions': -1 })
        .limit(10)
        .lean(),
      PromotionOrder.aggregate([
        { $match: { status: 'completed', createdAt: { $gte: sinceDate } } },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              kind: '$kind',
            },
            revenueInr: { $sum: '$finalAmountInr' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.date': 1 } },
      ]),
    ]);

    let boostRevenueInr = 0;
    let subscriptionRevenueInr = 0;
    let totalBoostOrders = 0;
    let totalSubOrders = 0;

    for (const ord of completedOrders) {
      if (ord.kind === 'listing_boost') {
        boostRevenueInr += Number(ord.finalAmountInr || 0);
        totalBoostOrders += 1;
      } else if (ord.kind === 'agent_subscription') {
        subscriptionRevenueInr += Number(ord.finalAmountInr || 0);
        totalSubOrders += 1;
      }
    }

    const totalRevenueInr = boostRevenueInr + subscriptionRevenueInr;
    const totalImpressions = topPromotedListings.reduce((acc, l) => acc + Number(l.promotion?.impressions || 0), 0);
    const totalClicks = topPromotedListings.reduce((acc, l) => acc + Number(l.promotion?.clicks || 0), 0);
    const totalLeads = topPromotedListings.reduce((acc, l) => acc + Number(l.promotion?.leads || 0), 0);
    const avgCtrPct = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

    const proCount = activePaidAgents.filter((a) => a.subscription?.tier === 'pro').length;
    const eliteCount = activePaidAgents.filter((a) => a.subscription?.tier === 'elite').length;
    const estimatedMrrInr =
      proCount * getAgentTierById('pro').monthlyPriceInr +
      eliteCount * getAgentTierById('elite').monthlyPriceInr;

    const dailyMap = new Map();
    for (const row of revenueSeries) {
      const date = row._id.date;
      if (!dailyMap.has(date)) {
        dailyMap.set(date, { date, listingBoostInr: 0, agentSubInr: 0, orders: 0 });
      }
      const entry = dailyMap.get(date);
      if (row._id.kind === 'listing_boost') entry.listingBoostInr += row.revenueInr;
      else entry.agentSubInr += row.revenueInr;
      entry.orders += row.count;
    }

    res.status(200).json({
      success: true,
      summary: {
        days,
        totalRevenueInr,
        boostRevenueInr,
        subscriptionRevenueInr,
        estimatedMrrInr,
        totalOrders: completedOrders.length,
        totalBoostOrders,
        totalSubOrders,
        activeBoostedListings,
        activePaidAgentsCount: activePaidAgents.length,
        proAgentsCount: proCount,
        eliteAgentsCount: eliteCount,
        totalImpressions,
        totalClicks,
        totalLeads,
        avgCtrPct,
      },
      dailyTrend: Array.from(dailyMap.values()),
      topCampaigns: topPromotedListings,
      recentOrders: completedOrders.slice(0, 15),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/monetization/admin/toggle-boost/:listingId
export const adminToggleListingBoost = async (req, res, next) => {
  try {
    const { listingId } = req.params;
    const { enable = true, planId = 'featured_15' } = req.body;
    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    if (!enable) {
      listing.promotion = {
        ...(listing.promotion || {}),
        isPromoted: false,
        tier: 'none',
        badgeLabel: null,
        boostWeight: 0,
        expiresAt: new Date(),
      };
      await listing.save();
      return res.status(200).json({ success: true, message: 'Promotion removed from listing.', listing });
    }

    const plan = getPromotionPlanById(planId) || PROMOTION_PLANS[1];
    const now = new Date();
    const expiresAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

    const order = await PromotionOrder.create({
      orderId: generateOrderCode(),
      userId: req.user.id || req.user._id?.toString(),
      kind: 'listing_boost',
      listingId: listing._id,
      planId: plan.id,
      planName: `Admin Grant: ${plan.name}`,
      durationDays: plan.durationDays,
      baseAmountInr: plan.priceInr,
      tierDiscountInr: plan.priceInr,
      finalAmountInr: 0,
      finalAmount: 0,
      currency: 'INR',
      gateway: 'admin',
      receiptNumber: generateReceiptCode(),
      status: 'completed',
      activatedAt: now,
      expiresAt,
      utmCampaign: `admin_grant_${plan.id}`,
    });

    listing.promotion = {
      isPromoted: true,
      planId: plan.id,
      tier: plan.tier,
      badgeLabel: plan.badgeLabel,
      boostWeight: plan.boostWeight,
      startedAt: now,
      expiresAt,
      impressions: Number(listing.promotion?.impressions || 0),
      clicks: Number(listing.promotion?.clicks || 0),
      leads: Number(listing.promotion?.leads || 0),
      utmCampaign: `admin_grant_${plan.id}`,
      activeOrderId: order._id,
    };
    await listing.save();

    res.status(200).json({
      success: true,
      message: `${plan.badgeLabel} boost granted until ${expiresAt.toLocaleDateString('en-IN')}.`,
      listing,
    });
  } catch (error) {
    next(error);
  }
};

// Hash helper for promotion cancellation OTP
const hashCancelOtp = (userId, otp) =>
  crypto
    .createHmac('sha256', getSandboxSecret())
    .update(`cancel:${String(userId)}:${String(otp).trim()}`)
    .digest('hex');

const resolveCancellationTargets = (target, activeSubscriptions = [], activeBoostOrders = []) => {
  if (target === 'all') {
    return {
      cancelPortfolio: activeSubscriptions.some((s) => s.target === 'portfolio_boost'),
      cancelAgent: activeSubscriptions.some((s) => s.target === 'agent_subscription'),
      specificOrderId: null,
      selectedItems: activeSubscriptions,
    };
  }
  if (target === 'portfolio_boost') {
    return {
      cancelPortfolio: true,
      cancelAgent: false,
      specificOrderId: null,
      selectedItems: activeSubscriptions.filter((s) => s.target === 'portfolio_boost'),
    };
  }
  if (target === 'agent_subscription') {
    return {
      cancelPortfolio: false,
      cancelAgent: true,
      specificOrderId: null,
      selectedItems: activeSubscriptions.filter((s) => s.target === 'agent_subscription'),
    };
  }
  if (typeof target === 'string' && target.startsWith('order:')) {
    const orderId = target.slice('order:'.length);
    const matchedOrder = activeBoostOrders.find((o) => o.orderId === orderId);
    return {
      cancelPortfolio: Boolean(matchedOrder),
      cancelAgent: false,
      specificOrderId: matchedOrder ? orderId : null,
      selectedItems: matchedOrder
        ? [{ title: matchedOrder.planName, badgeLabel: 'Boost Order', expiresAt: matchedOrder.expiresAt, kind: 'listing_boost' }]
        : [],
    };
  }
  return { cancelPortfolio: false, cancelAgent: false, specificOrderId: null, selectedItems: [] };
};

// POST /api/monetization/subscription/cancel/send-otp
export const sendPromotionCancelOtp = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id?.toString();
    const { target = 'portfolio_boost', reason = '' } = req.body || {};

    const user = await User.findById(userId).select(
      'username firstName email promotionPlan +promotionCancellation.otpHash +promotionCancellation.expiresAt +promotionCancellation.target +promotionCancellation.reason +promotionCancellation.attempts'
    );
    if (!user?.email) {
      return res.status(404).json({ success: false, message: 'User account or verified email not found.' });
    }

    const [{ agent, tierId, credits }, syncedPortfolio] = await Promise.all([
      getActiveAgentSubscription(userId),
      ensurePortfolioPromotionSynced(userId),
    ]);
    const agentInfo = agent
      ? {
          agentId: agent._id,
          tierId,
          badgeLabel: agent.subscription?.badgeLabel || 'Verified Agent',
          boostCreditsRemaining: credits,
          expiresAt: agent.subscription?.expiresAt || null,
        }
      : null;

    const { activeSubscriptions, activeBoostOrders } = await getActiveCancellableSubscriptions(
      userId,
      syncedPortfolio,
      agentInfo
    );

    if (activeSubscriptions.length === 0) {
      return res.status(400).json({ success: false, message: 'No active promotion or agent subscription found to cancel.' });
    }

    const resolvedTarget = activeSubscriptions.some((s) => s.target === target) || target === 'all' || target.startsWith('order:')
      ? target
      : activeSubscriptions[0].target;

    const planScope = resolveCancellationTargets(resolvedTarget, activeSubscriptions, activeBoostOrders);
    if (!planScope.selectedItems.length) {
      return res.status(400).json({ success: false, message: 'Selected subscription plan is no longer active.' });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    user.promotionCancellation = {
      otpHash: hashCancelOtp(userId, otp),
      expiresAt,
      target: resolvedTarget,
      reason: String(reason || '').trim().slice(0, 200),
      attempts: 0,
    };
    if (typeof user.save === 'function') await user.save();

    const primaryPlan = planScope.selectedItems[0];
    const targetLabel =
      resolvedTarget === 'all' && planScope.selectedItems.length > 1
        ? `All Active Plans (${planScope.selectedItems.map((i) => i.title).join(' + ')})`
        : primaryPlan.title;

    const mailRes = await sendPromotionCancellationOTPEmail(
      user.email,
      user.username || user.firstName || 'Partner',
      otp,
      {
        targetLabel,
        planName: targetLabel,
        expiresAt: primaryPlan.expiresAt,
        coveredPropertiesCount: syncedPortfolio?.coveredListingsCount || 0,
        reason: String(reason || '').trim(),
        plansBreakdown: planScope.selectedItems,
      }
    );

    if (mailRes && mailRes.success === false) {
      return res.status(502).json({
        success: false,
        message: 'Failed to send verification OTP email. Please try again shortly.',
      });
    }

    const maskedEmail = user.email.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => `${a}${'*'.repeat(Math.min(6, Math.max(2, b.length)))}${c}`);

    return res.status(200).json({
      success: true,
      message: `Verification OTP sent to ${maskedEmail}. Valid for 10 minutes.`,
      maskedEmail,
      target: resolvedTarget,
      expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/monetization/subscription/cancel/confirm
export const confirmPromotionCancel = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id?.toString();
    const { otp, target: bodyTarget, reason: bodyReason } = req.body || {};

    if (!otp || !String(otp).trim()) {
      return res.status(400).json({ success: false, message: 'Please enter the 6-digit verification OTP.' });
    }

    const user = await User.findById(userId).select(
      'username firstName email promotionPlan +promotionCancellation.otpHash +promotionCancellation.expiresAt +promotionCancellation.target +promotionCancellation.reason +promotionCancellation.attempts'
    );
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    const stored = user.promotionCancellation || {};
    if (!stored.otpHash || !stored.expiresAt) {
      return res.status(400).json({ success: false, message: 'No active cancellation OTP found. Please request a new OTP.' });
    }
    if (new Date(stored.expiresAt) <= new Date()) {
      user.promotionCancellation = { otpHash: null, expiresAt: null, target: null, reason: null, attempts: 0 };
      if (typeof user.save === 'function') await user.save();
      return res.status(400).json({ success: false, message: 'Verification OTP expired. Please request a new OTP.' });
    }

    const expectedHash = hashCancelOtp(userId, String(otp).trim());
    if (stored.otpHash !== expectedHash) {
      const nextAttempts = Number(stored.attempts || 0) + 1;
      if (nextAttempts >= 5) {
        user.promotionCancellation = { otpHash: null, expiresAt: null, target: null, reason: null, attempts: 0 };
        if (typeof user.save === 'function') await user.save();
        return res.status(429).json({ success: false, message: 'Too many invalid OTP attempts. Please request a fresh OTP.' });
      }
      user.promotionCancellation.attempts = nextAttempts;
      if (typeof user.save === 'function') await user.save();
      return res.status(400).json({
        success: false,
        message: `Invalid verification OTP. ${5 - nextAttempts} attempt(s) remaining.`,
      });
    }

    const now = new Date();
    const effectiveTarget = stored.target || bodyTarget || 'portfolio_boost';
    const effectiveReason = stored.reason || bodyReason || 'User requested cancellation';

    const [{ agent, tierId, credits }, syncedPortfolio] = await Promise.all([
      getActiveAgentSubscription(userId),
      ensurePortfolioPromotionSynced(userId),
    ]);
    const agentInfo = agent
      ? {
          agentId: agent._id,
          tierId,
          badgeLabel: agent.subscription?.badgeLabel || 'Verified Agent',
          boostCreditsRemaining: credits,
          expiresAt: agent.subscription?.expiresAt || null,
        }
      : null;

    const { activeSubscriptions, activeBoostOrders } = await getActiveCancellableSubscriptions(
      userId,
      syncedPortfolio,
      agentInfo
    );
    const planScope = resolveCancellationTargets(effectiveTarget, activeSubscriptions, activeBoostOrders);

    // Fetch affected listings & telemetry BEFORE halting so the confirmation email has exact snapshot numbers
    const affectedListings = await Listing.find({ userRef: userId, isVerified: true, isDeleted: { $ne: true } })
      .select('_id name city state viewCount promotion')
      .lean();

    const totalViews = affectedListings.reduce((sum, l) => sum + Number(l.viewCount || 0), 0);
    const totalClicks = affectedListings.reduce((sum, l) => sum + Number(l.promotion?.clicks || 0), 0);
    const totalImpressions = affectedListings.reduce((sum, l) => sum + Number(l.promotion?.impressions || 0), 0);

    const cancelledPlansSummary = [];
    let remainingActivePlan = null;

    if (planScope.cancelPortfolio) {
      if (planScope.specificOrderId) {
        const ord = activeBoostOrders.find((o) => o.orderId === planScope.specificOrderId);
        await PromotionOrder.updateOne(
          { userId, orderId: planScope.specificOrderId },
          { $set: { status: 'cancelled', expiresAt: now } }
        );
        if (ord) {
          cancelledPlansSummary.push({
            planName: ord.planName,
            previousExpiresAt: ord.expiresAt,
          });
        }

        // Check if another active listing_boost order still exists; otherwise halt all portfolio boost
        const remainingOrders = await PromotionOrder.find({
          userId,
          kind: 'listing_boost',
          status: 'completed',
          expiresAt: { $gt: now },
        })
          .sort({ expiresAt: -1 })
          .lean();

        if (remainingOrders.length > 0) {
          const topRemaining = remainingOrders[0];
          const topPlan = getPromotionPlanById(topRemaining.planId);
          user.promotionPlan = {
            isActive: true,
            planId: topPlan?.id || topRemaining.planId,
            planName: topPlan?.name || topRemaining.planName,
            tier: topPlan?.tier || 'spotlight',
            badgeLabel: topPlan?.badgeLabel || 'Spotlight',
            boostWeight: topPlan?.boostWeight || 200,
            startedAt: topRemaining.activatedAt || now,
            expiresAt: new Date(topRemaining.expiresAt),
            activeOrderId: topRemaining._id,
          };
          remainingActivePlan = user.promotionPlan;
          await Listing.updateMany(
            { userRef: userId, isVerified: true, isDeleted: { $ne: true } },
            {
              $set: {
                'promotion.isPromoted': true,
                'promotion.planId': user.promotionPlan.planId,
                'promotion.tier': user.promotionPlan.tier,
                'promotion.badgeLabel': user.promotionPlan.badgeLabel,
                'promotion.boostWeight': user.promotionPlan.boostWeight,
                'promotion.expiresAt': user.promotionPlan.expiresAt,
                'promotion.activeOrderId': topRemaining._id,
              },
            }
          );
        } else {
          user.promotionPlan = {
            isActive: false,
            planId: null,
            planName: null,
            tier: 'none',
            badgeLabel: null,
            boostWeight: 0,
            startedAt: null,
            expiresAt: now,
            activeOrderId: null,
          };
          await Listing.updateMany(
            { userRef: userId },
            {
              $set: {
                'promotion.isPromoted': false,
                'promotion.tier': 'none',
                'promotion.boostWeight': 0,
                'promotion.badgeLabel': null,
                'promotion.expiresAt': now,
              },
            }
          );
        }
      } else {
        if (syncedPortfolio?.isActive) {
          cancelledPlansSummary.push({
            planName: syncedPortfolio.planName || 'Portfolio Promotion',
            previousExpiresAt: syncedPortfolio.expiresAt,
          });
        }
        await PromotionOrder.updateMany(
          { userId, kind: 'listing_boost', status: 'completed' },
          { $set: { status: 'cancelled', expiresAt: now } }
        );
        user.promotionPlan = {
          isActive: false,
          planId: null,
          planName: null,
          tier: 'none',
          badgeLabel: null,
          boostWeight: 0,
          startedAt: null,
          expiresAt: now,
          activeOrderId: null,
        };
        await Listing.updateMany(
          { userRef: userId },
          {
            $set: {
              'promotion.isPromoted': false,
              'promotion.tier': 'none',
              'promotion.boostWeight': 0,
              'promotion.badgeLabel': null,
              'promotion.expiresAt': now,
            },
          }
        );
      }
    }

    if (planScope.cancelAgent && agent) {
      const tierObj = getAgentTierById(agentInfo?.tierId || agent.subscription?.tier);
      cancelledPlansSummary.push({
        planName: tierObj?.name || 'UrbanSetu Paid Agent Tier',
        previousExpiresAt: agent.subscription?.expiresAt,
      });
      await PromotionOrder.updateMany(
        { userId, kind: 'agent_subscription', status: 'completed' },
        { $set: { status: 'cancelled', expiresAt: now } }
      );
      agent.subscription = {
        tier: 'free',
        status: 'cancelled',
        badgeLabel: 'Verified Agent',
        priorityWeight: 0,
        boostCreditsRemaining: 0,
        startedAt: agent.subscription?.startedAt || null,
        expiresAt: now,
        autoRenew: false,
        lastOrderId: agent.subscription?.lastOrderId || null,
      };
      if (typeof agent.save === 'function') await agent.save();
    }

    // Clear OTP state
    user.promotionCancellation = { otpHash: null, expiresAt: null, target: null, reason: null, attempts: 0 };
    if (typeof user.save === 'function') await user.save();

    // Send detailed confirmation email (non-blocking)
    if (user.email) {
      sendPromotionCancellationConfirmationEmail(
        user.email,
        user.username || user.firstName || 'Partner',
        {
          cancelledPlans: cancelledPlansSummary,
          reason: effectiveReason,
          haltedAt: now,
          affectedProperties: planScope.cancelPortfolio ? affectedListings : [],
          remainingActivePlan,
          totalViews,
          totalClicks,
          totalImpressions,
        }
      ).catch((mailErr) => {
        console.warn('Cancellation confirmation email warning:', mailErr?.message || mailErr);
      });
    }

    const cancelledTitles = cancelledPlansSummary.map((c) => c.planName).join(' & ') || 'Subscription';
    const notification = await Notification.create({
      userId,
      type: 'platform_update',
      title: `Subscription Halted: ${cancelledTitles}`,
      message: `Your ${cancelledTitles} has been cancelled and halted. Full details and final metrics have been sent to your email.`,
    }).catch(() => null);

    const io = req.app?.get ? req.app.get('io') : null;
    if (io) {
      if (typeof io.emit === 'function') {
        io.emit('promotionCancelled', { userId, target: effectiveTarget });
      }
      if (notification && typeof io.to === 'function') {
        io.to(userId.toString()).emit('notificationCreated', notification);
      }
    }

    return res.status(200).json({
      success: true,
      message: `${cancelledTitles} has been cancelled and halted. Confirmation email sent.`,
      cancelledPlans: cancelledPlansSummary,
      remainingActivePlan,
    });
  } catch (error) {
    next(error);
  }
};
