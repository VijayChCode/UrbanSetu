import express from 'express';
import { verifyToken, verifyAdmin } from '../utils/verify.js';
import { uploadRateLimitPreCheck, uploadRateLimitCommit } from '../middleware/uploadRateLimiter.js';
import { getUserYearInReview, getAdminYearInReview, uploadYearInReviewImage, getYearInReviewStatus } from '../controllers/yearInReview.controller.js';

const router = express.Router();

router.get('/status', verifyToken, getYearInReviewStatus);
router.get('/user/:year', verifyToken, getUserYearInReview);
router.get('/admin/:year', verifyToken, verifyAdmin, getAdminYearInReview);
router.post('/upload', verifyToken, uploadRateLimitPreCheck('media'), uploadRateLimitCommit('media'), uploadYearInReviewImage);

export default router;
