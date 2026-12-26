import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  process.env.JWT_TOKEN = 'urbansetu-monetization-test-secret-2026';
  process.env.NODE_ENV = 'test';
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
});

import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const {
  mockUserFindById,
  mockAgentFindOne,
  mockAgentFindOneAndUpdate,
  mockListingFindById,
  mockListingUpdateOne,
  mockListingUpdateMany,
  mockListingCountDocuments,
  mockOrderFindOne,
  mockOrderSave,
  mockPromotionEventFindOne,
  mockPromotionEventCreate,
  mockPaymentFindOneAndUpdate,
  mockPaymentFindOne,
  mockPaymentCreate,
  mockNotificationCreate,
  mockCoinGetBalance,
  mockTriggerSpotlightAlerts,
  mockEvaluateMilestones,
  mockSendPromotionConfirmationEmail,
  mockSendPromotionCancelOtpEmail,
  mockSendPromotionCancelConfirmEmail,
  mockOrderUpdateOne,
  mockOrderUpdateMany,
  mockListingFind,
} = vi.hoisted(() => ({
  mockUserFindById: vi.fn(),
  mockAgentFindOne: vi.fn(),
  mockAgentFindOneAndUpdate: vi.fn(),
  mockListingFindById: vi.fn(),
  mockListingUpdateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
  mockListingUpdateMany: vi.fn().mockResolvedValue({ matchedCount: 3, modifiedCount: 3 }),
  mockListingCountDocuments: vi.fn().mockResolvedValue(3),
  mockOrderFindOne: vi.fn().mockResolvedValue(null),
  mockOrderSave: vi.fn().mockResolvedValue(true),
  mockPromotionEventFindOne: vi.fn().mockResolvedValue(null),
  mockPromotionEventCreate: vi.fn().mockResolvedValue({ _id: 'pe-1' }),
  mockPaymentFindOneAndUpdate: vi.fn().mockResolvedValue({ _id: 'pay-synced-1', paymentId: 'PRO_TEST_1' }),
  mockPaymentFindOne: vi.fn().mockResolvedValue(null),
  mockPaymentCreate: vi.fn().mockImplementation(async (doc) => ({ _id: 'pay-created-1', ...doc })),
  mockNotificationCreate: vi.fn().mockResolvedValue({ _id: 'notif-1' }),
  mockCoinGetBalance: vi.fn().mockResolvedValue({ setuCoinsBalance: 500 }),
  mockTriggerSpotlightAlerts: vi.fn().mockResolvedValue({ emailsSent: 2, matchedUsers: 2 }),
  mockEvaluateMilestones: vi.fn().mockResolvedValue({ notified: true, alertType: 'click_milestone' }),
  mockSendPromotionConfirmationEmail: vi.fn().mockResolvedValue({ success: true }),
  mockSendPromotionCancelOtpEmail: vi.fn().mockResolvedValue({ success: true }),
  mockSendPromotionCancelConfirmEmail: vi.fn().mockResolvedValue({ success: true }),
  mockOrderUpdateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
  mockOrderUpdateMany: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
  mockListingFind: vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({
      lean: vi.fn().mockResolvedValue([
        { _id: 'l-1', name: 'Skyline Crest', city: 'Warangal', type: 'rent', viewCount: 25, promotion: { clicks: 4, impressions: 50 } },
      ]),
      limit: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          { _id: 'l-1', name: 'Skyline Crest', city: 'Warangal', type: 'rent', regularPrice: 42500 },
        ]),
      }),
    }),
  }),
}));

vi.mock('../../models/user.model.js', () => ({
  default: {
    findById: mockUserFindById,
    findOneAndUpdate: vi.fn().mockResolvedValue(null),
    findByIdAndUpdate: vi.fn().mockResolvedValue(null),
  },
}));

vi.mock('../../models/agent.model.js', () => ({
  default: {
    findOne: mockAgentFindOne,
    findOneAndUpdate: mockAgentFindOneAndUpdate,
    findById: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock('../../models/listing.model.js', () => ({
  default: {
    findById: mockListingFindById,
    updateOne: mockListingUpdateOne,
    updateMany: mockListingUpdateMany,
    find: mockListingFind,
    countDocuments: mockListingCountDocuments,
  },
}));

vi.mock('../../models/promotionOrder.model.js', () => {
  function MockPromotionOrder(doc) {
    Object.assign(this, { _id: 'ord-mongo-1', ...doc });
    this.save = mockOrderSave.mockResolvedValue(this);
  }
  MockPromotionOrder.findOne = mockOrderFindOne;
  MockPromotionOrder.find = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnValue({
        limit: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([]),
        }),
      }),
    }),
  });
  MockPromotionOrder.updateOne = mockOrderUpdateOne;
  MockPromotionOrder.updateMany = mockOrderUpdateMany;
  MockPromotionOrder.aggregate = vi.fn();
  return { default: MockPromotionOrder };
});

vi.mock('../../models/promotionEvent.model.js', () => ({
  default: {
    findOne: mockPromotionEventFindOne,
    create: mockPromotionEventCreate,
  },
}));

vi.mock('../../services/engagementService.js', () => ({
  triggerSpotlightAlertsForPromotedPortfolio: mockTriggerSpotlightAlerts,
  evaluateAndNotifyPromotedMilestones: mockEvaluateMilestones,
}));

vi.mock('../../utils/emailService.js', () => ({
  sendPromotionPaymentConfirmationEmail: mockSendPromotionConfirmationEmail,
  sendPromotionCancellationOTPEmail: mockSendPromotionCancelOtpEmail,
  sendPromotionCancellationConfirmationEmail: mockSendPromotionCancelConfirmEmail,
}));

vi.mock('../../models/payment.model.js', () => ({
  default: {
    findOne: mockPaymentFindOne,
    create: mockPaymentCreate,
    findOneAndUpdate: mockPaymentFindOneAndUpdate,
  },
}));

vi.mock('../../models/notification.model.js', () => ({
  default: { create: mockNotificationCreate },
}));

vi.mock('../../services/coinService.js', () => ({
  default: {
    getBalance: mockCoinGetBalance,
    debit: vi.fn().mockResolvedValue(true),
  },
}));

import monetizationRouter from '../../routes/monetization.route.js';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.set('io', { emit: vi.fn() });
  app.use('/api/monetization', monetizationRouter);
  app.use((err, _req, res, _next) => {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  });
  return app;
};

describe('Monetization Express Router Integration (Supertest)', () => {
  const userId = '507f1f77bcf86cd799439022';
  const sessionId = 'monetization-sess-01';
  let app;
  let validToken;

  beforeEach(() => {
    vi.clearAllMocks();
    app = buildTestApp();
    validToken = jwt.sign({ id: userId, sessionId }, process.env.JWT_TOKEN, { expiresIn: '1h' });
    mockUserFindById.mockResolvedValue({
      _id: userId,
      role: 'user',
      status: 'active',
      activeSessions: [{ sessionId }],
      save: vi.fn().mockResolvedValue(true),
    });
  });

  it('serves GET /api/monetization/catalog publicly without auth', async () => {
    const res = await request(app).get('/api/monetization/catalog');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.promotionPlans).toHaveLength(3);
    expect(res.body.agentTiers).toHaveLength(3);
  });

  it('rejects unverified listing boost attempts for non-admin owners', async () => {
    mockAgentFindOne.mockResolvedValue(null);
    mockListingFindById.mockResolvedValue({
      _id: 'listing-unverified',
      userRef: userId,
      isVerified: false,
    });

    const res = await request(app)
      .post('/api/monetization/checkout/create-order')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        kind: 'listing_boost',
        planId: 'featured_15',
        listingId: 'listing-unverified',
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/verified/i);
  });

  it('activates a listing promotion immediately using an Agent Boost Credit', async () => {
    mockAgentFindOne.mockResolvedValue({
      _id: 'agent-1',
      subscription: { tier: 'pro', boostCreditsRemaining: 2, expiresAt: new Date(Date.now() + 86400_000) },
    });
    mockAgentFindOneAndUpdate.mockResolvedValue({ _id: 'agent-1' });

    const targetListing = {
      _id: 'listing-verified-1',
      name: 'Emerald Crown 3 BHK',
      userRef: userId,
      isVerified: true,
      promotion: { isPromoted: false, impressions: 10, clicks: 2, leads: 0 },
      save: vi.fn().mockResolvedValue(true),
    };
    mockListingFindById.mockResolvedValue(targetListing);

    const res = await request(app)
      .post('/api/monetization/checkout/create-order')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        kind: 'listing_boost',
        planId: 'featured_15',
        listingId: 'listing-verified-1',
        useBoostCredit: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.instantActivated).toBe(true);
    expect(targetListing.save).toHaveBeenCalled();
    expect(targetListing.promotion.isPromoted).toBe(true);
    expect(targetListing.promotion.badgeLabel).toBe('Featured');
    expect(mockListingUpdateMany).toHaveBeenCalledWith(
      { userRef: userId, isVerified: true, isDeleted: { $ne: true } },
      expect.objectContaining({
        $set: expect.objectContaining({
          'promotion.isPromoted': true,
          'promotion.planId': 'featured_15',
          'promotion.badgeLabel': 'Featured',
        }),
      })
    );
    expect(mockPaymentCreate).toHaveBeenCalled();
  });

  it('allows portfolio-wide sandbox checkout without a specific listingId and syncs Payment ledger', async () => {
    mockAgentFindOne.mockResolvedValue(null);
    mockListingCountDocuments.mockResolvedValue(2);
    mockListingUpdateMany.mockResolvedValueOnce({ matchedCount: 2, modifiedCount: 2 });

    const createRes = await request(app)
      .post('/api/monetization/checkout/create-order')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        kind: 'listing_boost',
        planId: 'spotlight_7',
        gateway: 'razorpay',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.pricing.finalAmountInr).toBe(49);
    expect(createRes.body.sandbox).toBeTruthy();

    const { order, sandbox } = createRes.body;
    mockOrderFindOne.mockResolvedValueOnce({
      ...order,
      _id: 'ord-portfolio-1',
      status: 'pending',
      gateway: 'sandbox',
      coinsRedeemed: 0,
      save: mockOrderSave,
    });

    const verifyRes = await request(app)
      .post('/api/monetization/checkout/verify')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        orderId: order.orderId,
        sandboxToken: sandbox.sandboxToken,
      });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.success).toBe(true);
    expect(verifyRes.body.coveredListingsCount).toBe(2);
    expect(mockListingUpdateMany).toHaveBeenCalled();
    expect(mockPaymentCreate).toHaveBeenCalled();
  });

  it('records deduplicated promoted click events via POST /api/monetization/track/:listingId and ignores duplicates & owner', async () => {
    const promotedDoc = {
      _id: 'listing-verified-1',
      userRef: '507f1f77bcf86cd799439999',
      promotion: { isPromoted: true, expiresAt: new Date(Date.now() + 86400_000) },
    };
    mockListingFindById.mockResolvedValue(promotedDoc);
    mockPromotionEventFindOne.mockResolvedValueOnce(null);

    const firstRes = await request(app)
      .post('/api/monetization/track/listing-verified-1')
      .send({ eventType: 'click' });

    expect(firstRes.status).toBe(200);
    expect(firstRes.body.counted).toBe(true);
    expect(mockPromotionEventCreate).toHaveBeenCalledTimes(1);
    expect(mockListingUpdateOne).toHaveBeenCalledWith(
      { _id: 'listing-verified-1', 'promotion.isPromoted': true },
      { $inc: { 'promotion.clicks': 1 } }
    );
    expect(mockEvaluateMilestones).toHaveBeenCalledWith(
      'listing-verified-1',
      expect.objectContaining({ triggerSource: 'click' })
    );

    // Repeat click within 6h window should be deduplicated
    mockPromotionEventFindOne.mockResolvedValueOnce({ _id: 'existing-ev' });
    const dupRes = await request(app)
      .post('/api/monetization/track/listing-verified-1')
      .send({ eventType: 'click' });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.counted).toBe(false);
    expect(dupRes.body.reason).toBe('deduplicated');

    // Owner viewing/clicking their own listing should never increment metrics
    mockListingFindById.mockResolvedValueOnce({
      ...promotedDoc,
      userRef: userId,
    });
    const ownerRes = await request(app)
      .post('/api/monetization/track/listing-verified-1')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ eventType: 'click' });
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.counted).toBe(false);
    expect(ownerRes.body.reason).toBe('owner_or_admin');
  });

  it('triggers smart saved-search spotlight alerts when portfolio boost activates', async () => {
    mockAgentFindOne.mockResolvedValue(null);
    mockListingCountDocuments.mockResolvedValue(1);
    const createRes = await request(app)
      .post('/api/monetization/checkout/create-order')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ kind: 'listing_boost', planId: 'spotlight_7' });

    mockOrderFindOne.mockResolvedValueOnce({
      ...createRes.body.order,
      _id: 'ord-alert-1',
      status: 'pending',
      gateway: 'sandbox',
      coinsRedeemed: 0,
      save: mockOrderSave,
    });

    const verifyRes = await request(app)
      .post('/api/monetization/checkout/verify')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        orderId: createRes.body.order.orderId,
        sandboxToken: createRes.body.sandbox.sandboxToken,
      });

    expect(verifyRes.status).toBe(200);
    expect(mockTriggerSpotlightAlerts).toHaveBeenCalledWith(
      userId,
      expect.objectContaining({ planId: 'spotlight_7' })
    );
  });

  it('smart-extends an active Premier plan with +7d retaining higher tier and sends confirmation email', async () => {
    const existingExpiry = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    const ownerDoc = {
      _id: userId,
      username: 'vijay_owner',
      email: 'owner@urbansetu.test',
      role: 'user',
      status: 'active',
      activeSessions: [{ sessionId }],
      promotionPlan: {
        isActive: true,
        planId: 'homepage_30',
        planName: '30-Day Premier Portfolio Hero',
        tier: 'premier',
        badgeLabel: 'Premier Sponsor',
        boostWeight: 1000,
        startedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        expiresAt: existingExpiry,
      },
      save: vi.fn().mockResolvedValue(true),
    };
    mockUserFindById.mockResolvedValue(ownerDoc);
    mockAgentFindOne.mockResolvedValue(null);
    mockListingCountDocuments.mockResolvedValue(2);

    const createRes = await request(app)
      .post('/api/monetization/checkout/create-order')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ kind: 'listing_boost', planId: 'spotlight_7' });

    expect(createRes.status).toBe(201);
    mockOrderFindOne.mockResolvedValueOnce({
      ...createRes.body.order,
      _id: 'ord-extend-1',
      status: 'pending',
      gateway: 'sandbox',
      coinsRedeemed: 0,
      save: mockOrderSave,
    });

    const verifyRes = await request(app)
      .post('/api/monetization/checkout/verify')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        orderId: createRes.body.order.orderId,
        sandboxToken: createRes.body.sandbox.sandboxToken,
      });

    expect(verifyRes.status).toBe(200);
    // Retains higher Premier tier while adding +7 days
    expect(ownerDoc.promotionPlan.planId).toBe('homepage_30');
    expect(ownerDoc.promotionPlan.boostWeight).toBe(1000);
    expect(ownerDoc.promotionPlan.expiresAt.getTime()).toBeGreaterThan(existingExpiry.getTime() + 6 * 86400_000);

    await new Promise((r) => setTimeout(r, 20));
    expect(mockSendPromotionConfirmationEmail).toHaveBeenCalledWith(
      'owner@urbansetu.test',
      'vijay_owner',
      expect.objectContaining({
        isExtension: true,
        badgeLabel: 'Premier Sponsor',
        boostWeight: 1000,
      }),
      expect.arrayContaining([expect.objectContaining({ name: 'Skyline Crest' })])
    );
  });

  it('sends OTP email and halts active portfolio boost after OTP verification with confirmation email', async () => {
    const activeExpiry = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
    const ownerDoc = {
      _id: userId,
      username: 'vijay_owner',
      email: 'owner@urbansetu.test',
      role: 'user',
      status: 'active',
      activeSessions: [{ sessionId }],
      promotionPlan: {
        isActive: true,
        planId: 'featured_15',
        planName: '15-Day Featured Portfolio Pro',
        tier: 'featured',
        badgeLabel: 'Featured',
        boostWeight: 500,
        startedAt: new Date(Date.now() - 86400_000),
        expiresAt: activeExpiry,
      },
      promotionCancellation: {},
      save: vi.fn().mockResolvedValue(true),
    };
    const makeSelectableUserQuery = () => Object.assign(Promise.resolve(ownerDoc), {
      select: vi.fn().mockResolvedValue(ownerDoc),
    });
    mockUserFindById.mockImplementation(makeSelectableUserQuery);
    mockAgentFindOne.mockResolvedValue(null);
    mockListingCountDocuments.mockResolvedValue(4);

    // Step 1: Send cancellation OTP
    const otpRes = await request(app)
      .post('/api/monetization/subscription/cancel/send-otp')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ target: 'portfolio_boost', reason: 'Property rented out' });

    expect(otpRes.status).toBe(200);
    expect(otpRes.body.success).toBe(true);
    expect(mockSendPromotionCancelOtpEmail).toHaveBeenCalledTimes(1);
    const sentOtp = mockSendPromotionCancelOtpEmail.mock.calls[0][2];
    expect(sentOtp).toMatch(/^\d{6}$/);

    // Invalid OTP rejects safely
    const badRes = await request(app)
      .post('/api/monetization/subscription/cancel/confirm')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ otp: '000000' });
    expect(badRes.status).toBe(400);

    // Valid OTP halts subscription across User, Listing, and PromotionOrder + sends confirmation mail
    const confirmRes = await request(app)
      .post('/api/monetization/subscription/cancel/confirm')
      .set('Authorization', `Bearer ${validToken}`)
      .send({ otp: sentOtp });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.success).toBe(true);
    expect(ownerDoc.promotionPlan.isActive).toBe(false);
    expect(mockOrderUpdateMany).toHaveBeenCalledWith(
      { userId, kind: 'listing_boost', status: 'completed' },
      expect.objectContaining({ $set: expect.objectContaining({ status: 'cancelled' }) })
    );
    expect(mockListingUpdateMany).toHaveBeenCalledWith(
      { userRef: userId },
      expect.objectContaining({ $set: expect.objectContaining({ 'promotion.isPromoted': false, 'promotion.tier': 'none' }) })
    );
    expect(mockSendPromotionCancelConfirmEmail).toHaveBeenCalledWith(
      'owner@urbansetu.test',
      'vijay_owner',
      expect.objectContaining({ reason: 'Property rented out', totalViews: 25, totalClicks: 4 })
    );
  });
});
