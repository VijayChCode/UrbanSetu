import express from 'express';
import { verifyToken, verifyAdmin, optionalAuth } from '../utils/verify.js';
import {
  getCatalog,
  createCheckoutOrder,
  verifyCheckoutOrder,
  getMyOrders,
  trackPromotionEvent,
  getAdminRoiStats,
  adminToggleListingBoost,
  sendPromotionCancelOtp,
  confirmPromotionCancel,
} from '../controllers/monetization.controller.js';

const router = express.Router();

// Public/Optional-Auth catalog & event tracking
router.get('/catalog', optionalAuth, getCatalog);
router.post('/track/:listingId', optionalAuth, trackPromotionEvent);

// Authenticated monetization & checkout routes
router.post('/checkout/create-order', verifyToken, createCheckoutOrder);
router.post('/checkout/verify', verifyToken, verifyCheckoutOrder);
router.get('/my-orders', verifyToken, getMyOrders);
router.post('/subscription/cancel/send-otp', verifyToken, sendPromotionCancelOtp);
router.post('/subscription/cancel/confirm', verifyToken, confirmPromotionCancel);

// Admin ROI & manual boost override
router.get('/admin/roi', verifyToken, verifyAdmin, getAdminRoiStats);
router.post('/admin/toggle-boost/:listingId', verifyToken, verifyAdmin, adminToggleListingBoost);

export default router;
