import mongoose from 'mongoose';

const promotionOrderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    kind: {
      type: String,
      enum: ['listing_boost', 'agent_subscription'],
      required: true,
      index: true,
    },
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Listing',
      default: null,
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
      index: true,
    },
    planId: {
      type: String,
      required: true,
    },
    planName: {
      type: String,
      required: true,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },
    baseAmountInr: {
      type: Number,
      default: 0,
      min: 0,
    },
    tierDiscountInr: {
      type: Number,
      default: 0,
      min: 0,
    },
    coinsRedeemed: {
      type: Number,
      default: 0,
      min: 0,
    },
    coinDiscountInr: {
      type: Number,
      default: 0,
      min: 0,
    },
    finalAmountInr: {
      type: Number,
      default: 0,
      min: 0,
    },
    finalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
    },
    gateway: {
      type: String,
      enum: ['razorpay', 'paypal', 'credits', 'sandbox', 'admin'],
      required: true,
    },
    gatewayOrderId: {
      type: String,
      default: null,
    },
    gatewayPaymentId: {
      type: String,
      default: null,
    },
    gatewaySignature: {
      type: String,
      default: null,
    },
    receiptNumber: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'cancelled', 'expired'],
      default: 'pending',
      index: true,
    },
    utmCampaign: {
      type: String,
      default: null,
    },
    activatedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    // ROI snapshot at activation for exact campaign lift calculation
    baselineImpressions: {
      type: Number,
      default: 0,
    },
    baselineClicks: {
      type: Number,
      default: 0,
    },
    baselineLeads: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const PromotionOrder = mongoose.model('PromotionOrder', promotionOrderSchema);

export default PromotionOrder;
