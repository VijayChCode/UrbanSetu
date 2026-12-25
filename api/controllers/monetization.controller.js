import crypto from 'crypto';
import fetch from 'node-fetch';
import Listing from '../models/listing.model.js';
import Agent from '../models/agent.model.js';
import PromotionOrder from '../models/promotionOrder.model.js';
import Payment from '../models/payment.model.js';
import Notification from '../models/notification.model.js';
import CoinService from '../services/coinService.js';
import { getPayPalAccessToken } from './paypalController.js';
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

const syncPromotionPaymentLedger = async (order, extraMeta = {}) => {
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
      expiresAt: order.expiresAt ? order.expiresAt.toISOString() : null,
      ...extraMeta,
    };

    const payment = await Payment.findOneAndUpdate(
      { paymentId: order.orderId },
      {
        $set: {
          paymentId: order.orderId,
          userId: order.userId,
          listingId: order.listingId || null,
          appointmentId: null,
          amount: Number(order.finalAmount || 0),
          currency: order.currency || 'INR',
          paymentType: order.kind,
          gateway: order.gateway || 'sandbox',
          gatewayOrderId: order.gatewayOrderId || null,
          gatewayPaymentId: order.gatewayPaymentId || null,
          gatewaySignature: order.gatewaySignature || null,
          receiptNumber: order.receiptNumber || null,
          receiptUrl: `/api/payments/${order.orderId}/receipt`,
          status: 'completed',
          completedAt: order.activatedAt || new Date(),
          metadata: metadataMap,
        },
      },
      { upsert: true, new: true }
    );
    return payment;
  } catch (err) {
    console.warn('Payment ledger sync warning for promotion order:', err.message);
    return null;
  }
};

const activateOrderBenefits = async (order) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + order.durationDays * 24 * 60 * 60 * 1000);

  if (order.kind === 'listing_boost' && order.listingId) {
    const plan = getPromotionPlanById(order.planId);
    const listing = await Listing.findById(order.listingId);
    if (!listing) throw new Error('Target property not found during activation');

    const currentExpiry =
      listing.promotion?.isPromoted &&
      listing.promotion?.expiresAt &&
      new Date(listing.promotion.expiresAt) > now
        ? new Date(listing.promotion.expiresAt)
        : now;

    // Extend active duration if re-boosting, keeping whichever tier boost weight is higher
    const stackedExpiresAt = new Date(
      currentExpiry.getTime() + order.durationDays * 24 * 60 * 60 * 1000
    );
    const existingWeight = Number(listing.promotion?.boostWeight || 0);
    const nextWeight = Math.max(existingWeight, plan?.boostWeight || 200);
    const keepExistingTier = existingWeight > (plan?.boostWeight || 0);

    order.baselineImpressions = Number(listing.promotion?.impressions || listing.viewCount || 0);
    order.baselineClicks = Number(listing.promotion?.clicks || 0);
    order.baselineLeads = Number(listing.promotion?.leads || 0);

    listing.promotion = {
      isPromoted: true,
      planId: keepExistingTier ? listing.promotion.planId : plan?.id || order.planId,
      tier: keepExistingTier ? listing.promotion.tier : plan?.tier || 'spotlight',
      badgeLabel: keepExistingTier ? listing.promotion.badgeLabel : plan?.badgeLabel || 'Featured',
      boostWeight: nextWeight,
      startedAt: listing.promotion?.isPromoted && listing.promotion?.startedAt ? listing.promotion.startedAt : now,
      expiresAt: stackedExpiresAt,
      impressions: Number(listing.promotion?.impressions || 0),
      clicks: Number(listing.promotion?.clicks || 0),
      leads: Number(listing.promotion?.leads || 0),
      utmCampaign: order.utmCampaign || listing.promotion?.utmCampaign || `boost_${order.planId}`,
      activeOrderId: order._id,
    };
    await listing.save();

    order.activatedAt = now;
    order.expiresAt = stackedExpiresAt;
    order.status = 'completed';
    await order.save();

    const payment = await syncPromotionPaymentLedger(order, { listingName: listing.name });

    await Notification.create({
      userId: order.userId,
      type: 'platform_update',
      title: `Property Promoted: ${plan?.badgeLabel || 'Featured'}`,
      message: `"${listing.name}" is now boosted until ${stackedExpiresAt.toLocaleDateString('en-IN')}. Track impressions and CTR from My Listings or Agent Dashboard.`,
      listingId: listing._id,
    }).catch(() => {});

    return { listing, payment };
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

    const payment = await syncPromotionPaymentLedger(order, { agentName: agent.name, agentTier: tier.id });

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
  const payment = await syncPromotionPaymentLedger(order);
  return { payment };
};

// GET /api/monetization/catalog
export const getCatalog = async (req, res, next) => {
  try {
    let agentInfo = null;
    let setuCoinsBalance = 0;

    const reqUserId = req.user?.id || req.user?._id?.toString();
    if (reqUserId) {
      const [{ agent, tierId, credits }, balanceData] = await Promise.all([
        getActiveAgentSubscription(reqUserId),
        CoinService.getBalance(reqUserId).catch(() => ({ setuCoinsBalance: 0 })),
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
      if (!listingId) {
        return res.status(400).json({ success: false, message: 'Listing ID is required for promotion.' });
      }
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
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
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
      const rzpData = await rzpRes.json().catch(() => ({}));
      if (!rzpRes.ok || !rzpData.id) {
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

    await Listing.updateOne(
      { _id: listingId, 'promotion.isPromoted': true },
      { $inc: { [incField]: 1 } }
    );

    res.status(200).json({ success: true });
  } catch (error) {
    res.status(200).json({ success: false });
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
    const estimatedMrrInr = proCount * 1499 + eliteCount * 3999;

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
