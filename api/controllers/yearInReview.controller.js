import mongoose from 'mongoose';
import PropertyView from "../models/propertyView.model.js";
import Booking from "../models/booking.model.js";
import Review from "../models/review.model.js";
import ReviewReply from "../models/reviewReply.model.js";
import Wishlist from "../models/wishlist.model.js";
import CoinTransaction from "../models/coinTransaction.model.js";
import Listing from "../models/listing.model.js";
import User from "../models/user.model.js";
import RentLockContract from "../models/rentLockContract.model.js";
import ImageFavorite from "../models/imageFavorite.model.js";
import Dispute from "../models/dispute.model.js";
import PropertyVerification from "../models/propertyVerification.model.js";
import PropertyWatchlist from "../models/propertyWatchlist.model.js";
import ServiceRequest from "../models/serviceRequest.model.js";
import MoversRequest from "../models/moversRequest.model.js";
import ForumPost from "../models/forumPost.model.js";
import CalculationHistory from "../models/calculationHistory.model.js";
import Blog from "../models/blog.model.js";
import Payment from "../models/payment.model.js";
import RentalLoan from "../models/rentalLoan.model.js";
import RentalRating from "../models/rentalRating.model.js";
import ChatHistory from "../models/chatHistory.model.js";
import SavedSearch from "../models/savedSearch.model.js";
import Notification from "../models/notification.model.js";
import Route from "../models/Route.js";
import CallHistory from "../models/callHistory.model.js";
import Reminder from "../models/reminder.model.js";
import AdminLog from "../models/adminLog.model.js";
import ImageShare from "../models/imageShare.model.js";
import {
  getOrCreateYearInReviewToken,
  readYearInReviewToken,
  buildYearInReviewRoute,
} from "../utils/yearInReviewToken.js";

import cloudinary from 'cloudinary';
import {
  getCloudinaryInstance,
  recordUpload,
  recordFailure,
} from '../utils/cloudinaryPool.js';

// Cloudinary is now configured dynamically via CloudinaryPool
// (no static cloudinary.v2.config() needed here)


const buildYearInReviewSourceKey = ({ userId, year, isAdmin, slideId, contentHash }) => {
    if (!userId || !year || !slideId) return null;
    const roleScope = isAdmin ? 'admin' : 'user';
    const safeSlide = String(slideId).replace(/[^a-zA-Z0-9_-]/g, '');
    const safeHash = contentHash ? String(contentHash).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : '';
    if (!safeSlide) return null;
    return `yir:${userId}:${year}:${roleScope}:${safeSlide}${safeHash ? `:${safeHash}` : ''}`;
};

const getExistingYearInReviewShares = async (userId, year, isAdmin = false) => {
    try {
        const roleScope = isAdmin ? 'admin' : 'user';
        const prefix = `yir:${userId}:${year}:${roleScope}:`;
        const docs = await ImageShare.find({
            createdBy: userId,
            isActive: true,
            sourceKey: { $regex: `^${prefix}` },
            $or: [
                { expiresAt: null },
                { expiresAt: { $gt: new Date() } }
            ]
        }).select('sourceKey token').lean();

        const map = {};
        for (const doc of docs) {
            if (doc.sourceKey && doc.token) {
                map[doc.sourceKey] = doc.token;
            }
        }
        return map;
    } catch (err) {
        console.warn('[YearInReview] Failed fetching existing share map:', err?.message);
        return {};
    }
};

// Multi-signal weighted persona engine so every user gets an identity matched to their actual activity
const getPersonality = (stats) => {
    const candidates = [
        {
            key: 'mogul',
            type: 'The Property Mogul',
            tag: 'Portfolio Builder',
            score: (stats.listingsCreated || 0) * 14 + (stats.listingsSold || 0) * 30 + (stats.listingsRented || 0) * 24,
            desc: () => {
                const parts = [];
                if (stats.listingsCreated > 0) parts.push(`${stats.listingsCreated} listings`);
                if (stats.listingsSold > 0) parts.push(`${stats.listingsSold} sales`);
                if (stats.listingsRented > 0) parts.push(`${stats.listingsRented} rentals closed`);
                return `Leading the market with ${parts.join(', ')}.`;
            }
        },
        {
            key: 'trust',
            type: 'The Trust Architect',
            tag: 'Verified Host',
            score: (stats.verificationsEarned || 0) * 12 + (stats.rentalRatings || 0) * 10,
            desc: () =>
                stats.verificationsEarned > 0
                    ? `Earned ${stats.verificationsEarned} verified property badge${stats.verificationsEarned === 1 ? '' : 's'} to build lasting trust.`
                    : `Exchanged ${stats.rentalRatings} verified rental rating${stats.rentalRatings === 1 ? '' : 's'} this year.`
        },
        {
            key: 'action',
            type: 'The Deal Maker',
            tag: 'Action Taker',
            score: (stats.bookings || 0) * 28 + (stats.rentals || 0) * 28 + (stats.loans || 0) * 16,
            desc: () => {
                const moves = (stats.bookings || 0) + (stats.rentals || 0);
                return moves > 0
                    ? `Turned plans into action with ${moves} booking${moves === 1 ? '' : 's'} & rental contract${moves === 1 ? '' : 's'}.`
                    : `Backed your move with smart rental financing this year.`;
            }
        },
        {
            key: 'ai',
            type: 'The AI Power User',
            tag: 'SetuAI Insider',
            score: Math.min(240, (stats.aiQuestions || stats.aiMessages || 0) * 1.6) + (stats.savedSearches || 0) * 14,
            desc: () => {
                const q = stats.aiQuestions || stats.aiMessages || 0;
                return `Unlocked smarter real estate decisions with ${q} SetuAI prompt${q === 1 ? '' : 's'}.`;
            }
        },
        {
            key: 'planner',
            type: 'The Schedule Master',
            tag: 'Task Planner',
            score: (stats.remindersCompleted || 0) * 5 + (stats.remindersTotal || 0) * 2 + (stats.totalCalls || 0) * 4,
            desc: () => `Stayed ahead of every milestone with ${stats.remindersTotal || 0} SetuAI reminder${stats.remindersTotal === 1 ? '' : 's'} (${stats.remindersCompleted || 0} completed).`
        },
        {
            key: 'community',
            type: 'The Community Voice',
            tag: 'Community Star',
            score: (stats.reviews || 0) * 12 + (stats.reviewReplies || 0) * 6 + (stats.forumPosts || 0) * 14 + (stats.forumEngagement || 0) * 5 + (stats.blogComments || 0) * 6 + (stats.helpfulVotesReceived || 0) * 4,
            desc: () => `Shaped UrbanSetu with your reviews, forum discussions, and community insights.`
        },
        {
            key: 'coins',
            type: 'The SetuCoin Strategist',
            tag: 'Reward Hunter',
            score: Math.min(200, Math.sqrt(Math.max(0, stats.coins || 0)) * 3.2) + (stats.referrals || 0) * 20,
            desc: () => `Stacked ${(stats.coins || 0).toLocaleString('en-IN')} SetuCoins${stats.referrals > 0 ? ` and brought in ${stats.referrals} new member${stats.referrals === 1 ? '' : 's'}` : ''}.`
        },
        {
            key: 'finance',
            type: 'The Financial Architect',
            tag: 'Numbers Pro',
            score: (stats.calculations || 0) * 10 + (stats.loansManagedInYear || 0) * 18,
            desc: () =>
                stats.calculations > 0
                    ? `Backed every move with ${stats.calculations} real estate calculation${stats.calculations === 1 ? '' : 's'}.`
                    : `Actively managed your rental financing throughout the year.`
        },
        {
            key: 'navigator',
            type: 'The Urban Navigator',
            tag: 'Route Planner',
            score: (stats.routesSaved || 0) * 16 + Math.min(120, (stats.routeDistance || 0) * 0.5),
            desc: () => `Mapped ${stats.routesSaved} smart route${stats.routesSaved === 1 ? '' : 's'} covering ${stats.routeDistance || 0}km across the city.`
        },
        {
            key: 'explorer',
            type: 'The Master Explorer',
            tag: 'Property Hunter',
            score: Math.min(200, (stats.views || 0) * 2.2) + (stats.maxStreak || 0) * 6,
            desc: () => `Unlocked ${stats.views} property detail${stats.views === 1 ? '' : 's'}${stats.maxStreak > 1 ? ` with a ${stats.maxStreak}-day streak` : ''}.`
        },
        {
            key: 'dreamer',
            type: 'The Visionary Curator',
            tag: 'Curator',
            score: (stats.wishlist || 0) * 5 + (stats.favorites || 0) * 4,
            desc: () => `Curated ${stats.wishlist || 0} saved homes and ${stats.favorites || 0} favorite property shots.`
        },
        {
            key: 'concierge',
            type: 'The Effortless Mover',
            tag: 'Concierge Pro',
            score: ((stats.serviceRequests || 0) + (stats.moversRequests || 0)) * 22,
            desc: () => `Made city living smooth with ${(stats.serviceRequests || 0) + (stats.moversRequests || 0)} service & mover requests.`
        }
    ];

    const ranked = candidates
        .filter((c) => c.score > 0)
        .sort((a, b) => b.score - a.score);

    if (ranked.length === 0) {
        return {
            type: 'The Urban Resident',
            desc: 'A visionary hunter of perfect spaces.',
            tags: ['UrbanSetu Member']
        };
    }

    const primary = ranked[0];
    const tags = ranked.slice(0, 3).map((c) => c.tag);

    return {
        type: primary.type,
        desc: primary.desc(),
        tags
    };
};

const getAdminPersonality = (stats) => {
    const candidates = [
        {
            key: 'economic',
            type: 'The Economic Catalyst',
            tag: 'Revenue Driver',
            score: Math.min(260, (stats.revenue || 0) / 5000) + (stats.bookings || 0) * 3,
            desc: () => `Drove ₹${(stats.revenue || 0).toLocaleString('en-IN')} in platform transactions across ${stats.bookings || 0} bookings.`
        },
        {
            key: 'guardian',
            type: 'The Platform Guardian',
            tag: 'Trust & Safety',
            score: (stats.resolvedDisputes || 0) * 14 + (stats.verifications || 0) * 8,
            desc: () => `Issued ${stats.verifications || 0} verification badges and resolved ${stats.resolvedDisputes || 0} disputes.`
        },
        {
            key: 'curator',
            type: 'The Visionary Curator',
            tag: 'Content Leader',
            score: (stats.blogs || 0) * 14 + (stats.forumPosts || 0) * 6,
            desc: () => `Published ${stats.blogs || 0} blog posts and oversaw ${stats.forumPosts || 0} community threads.`
        },
        {
            key: 'scale',
            type: 'The Scale Strategist',
            tag: 'Growth Lead',
            score: (stats.users || 0) * 2.5 + (stats.listings || 0) * 2 + (stats.referrals || 0) * 4,
            desc: () => `Scaled UrbanSetu with ${stats.users || 0} new users and ${stats.listings || 0} verified listings.`
        },
        {
            key: 'ops',
            type: 'The Urban Architect',
            tag: 'Operations Pro',
            score: (stats.serviceRequests || 0) * 6 + (stats.moversRequests || 0) * 6 + (stats.reminders || 0) * 2 + (stats.aiMessages || 0) * 0.4,
            desc: () => `Building the foundations of future city living with seamless operations.`
        }
    ];

    const ranked = candidates.filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
    if (ranked.length === 0) {
        return {
            type: 'The Urban Architect',
            desc: 'Building the foundations of future city living.',
            tags: ['Platform Admin']
        };
    }

    return {
        type: ranked[0].type,
        desc: ranked[0].desc(),
        tags: ranked.slice(0, 3).map((c) => c.tag)
    };
};

// Year in Review emails dispatch Dec 20-31 (Asia/Kolkata); banner stays available Dec 20 through Jan 15
const FLASHBACK_WINDOW_START_DAY_DEC = 20;
const FLASHBACK_WINDOW_END_DAY_JAN = 15;

const getISTDateParts = (now = new Date()) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(now);

    return {
        year: parseInt(parts.find(p => p.type === 'year')?.value || now.getFullYear(), 10),
        month: parseInt(parts.find(p => p.type === 'month')?.value || (now.getMonth() + 1), 10),
        day: parseInt(parts.find(p => p.type === 'day')?.value || now.getDate(), 10)
    };
};

// True ONLY on January 1st (IST) of the year immediately following the flashback year (e.g., Jan 1, 2027 for 2026 review)
const isNewYearDayForReview = (reviewYear, now = new Date()) => {
    const parsedYear = parseInt(reviewYear, 10);
    if (!Number.isFinite(parsedYear)) return false;
    const { year: istYear, month: istMonth, day: istDay } = getISTDateParts(now);
    return istYear === parsedYear + 1 && istMonth === 1 && istDay === 1;
};

const getFlashbackAvailabilityWindow = (now = new Date()) => {
    const { year, month, day } = getISTDateParts(now);

    if (month === 12 && day >= FLASHBACK_WINDOW_START_DAY_DEC) {
        return {
            inWindow: true,
            targetYear: year,
            validUntil: `${year + 1}-01-${String(FLASHBACK_WINDOW_END_DAY_JAN).padStart(2, '0')}`
        };
    }

    if (month === 1 && day <= FLASHBACK_WINDOW_END_DAY_JAN) {
        return {
            inWindow: true,
            targetYear: year - 1,
            validUntil: `${year}-01-${String(FLASHBACK_WINDOW_END_DAY_JAN).padStart(2, '0')}`
        };
    }

    return { inWindow: false, targetYear: year, validUntil: null };
};

export const getYearInReviewStatus = async (req, res, next) => {
    try {
        const windowInfo = getFlashbackAvailabilityWindow();
        if (!windowInfo.inWindow) {
            return res.status(200).json({ available: false, reason: 'outside_window' });
        }

        const user = await User.findById(req.user.id).select('role createdAt yearInReviewSent status');
        if (!user || user.status !== 'active') {
            return res.status(200).json({ available: false, reason: 'ineligible_user' });
        }

        const isAdmin = user.role === 'admin' || user.role === 'rootadmin';
        const joinDate = new Date(user.createdAt);
        const oneDay = 24 * 60 * 60 * 1000;

        if (!isAdmin) {
            if (windowInfo.targetYear < joinDate.getFullYear() || (Date.now() - joinDate.getTime()) < oneDay) {
                return res.status(200).json({ available: false, reason: 'account_too_new' });
            }

            const sentYears = user.yearInReviewSent || [];
            const isReleased = sentYears.some(y => y.toString() === windowInfo.targetYear.toString());
            if (!isReleased) {
                return res.status(200).json({ available: false, reason: 'not_released_yet' });
            }
        }

        const reviewToken = await getOrCreateYearInReviewToken(user._id, windowInfo.targetYear);

        return res.status(200).json({
            available: true,
            year: windowInfo.targetYear,
            isAdmin,
            reviewToken,
            route: buildYearInReviewRoute(windowInfo.targetYear, reviewToken, isAdmin),
            validUntil: windowInfo.validUntil
        });
    } catch (error) {
        next(error);
    }
};

export const getUserYearInReview = async (req, res, next) => {
    try {
        const { year } = req.params;
        const userId = req.user.id;
        const userObjectId = new mongoose.Types.ObjectId(userId);
        const currentYear = new Date().getFullYear();

        if (parseInt(year) > currentYear) {
            return res.status(400).json({ message: "The future hasn't been written yet! Check back at the end of the year." });
        }

        // Check if user is brand new (less than 1 day old)
        const user = await User.findById(userId);
        const joinDate = new Date(user.createdAt);
        const joinYear = joinDate.getFullYear();
        const targetYear = parseInt(year);

        if (targetYear < joinYear) {
            return res.status(400).json({
                message: `You weren't a member of UrbanSetu in ${year}. Your journey started in ${joinYear}!`
            });
        }

        const now = new Date();
        const oneDay = 24 * 60 * 60 * 1000;


        if (now - joinDate < oneDay) {
            return res.status(400).json({ message: "Welcome to UrbanSetu! Your journey has just begun. Come back later to see your flashback!" });
        }

        // Check if the review has been released via email
        // This ensures the page is only available after the automated email is sent
        const sentYears = user.yearInReviewSent || [];
        const isReleased = sentYears.some(y => y.toString() === year.toString());

        if (!isReleased) {
            return res.status(400).json({
                message: `Your ${year} Flashback is still being accepted/prepared! You will be notified via email when it is ready.`
            });
        }

        // Validate per-user token if supplied in the URL
        const requestedToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
        const storedToken = readYearInReviewToken(user, year);
        if (requestedToken && (!storedToken || storedToken !== requestedToken)) {
            return res.status(403).json({
                code: 'INVALID_REVIEW_TOKEN',
                message: 'This Flashback link is invalid or belongs to another account.'
            });
        }
        const reviewToken = storedToken || await getOrCreateYearInReviewToken(user._id, year);


        const startDate = new Date(`${year}-01-01T00:00:00.000Z`);
        const endDate = new Date(`${year}-12-31T23:59:59.999Z`);

        // 1. Property Views & Active Days/Streaks
        const viewsAgg = await PropertyView.aggregate([
            {
                $match: {
                    viewerId: `u:${userId}`,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        const activeDays = viewsAgg.length;
        let streak = 0;
        let maxStreak = 0;
        if (activeDays > 0) {
            streak = 1;
            maxStreak = 1;
            for (let i = 1; i < viewsAgg.length; i++) {
                const prev = new Date(viewsAgg[i - 1]._id);
                const curr = new Date(viewsAgg[i]._id);
                const diffTime = Math.abs(curr - prev);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays === 1) {
                    streak++;
                    maxStreak = Math.max(maxStreak, streak);
                } else {
                    streak = 1;
                }
            }
        }

        const viewsCount = await PropertyView.countDocuments({
            viewerId: `u:${userId}`,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        // 2. Exploration & Top Type
        const explorationAgg = await PropertyView.aggregate([
            {
                $match: {
                    viewerId: `u:${userId}`,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $lookup: {
                    from: "listings",
                    localField: "propertyId",
                    foreignField: "_id",
                    as: "listing"
                }
            },
            { $unwind: "$listing" },
            {
                $facet: {
                    topCities: [
                        { $group: { _id: "$listing.city", count: { $sum: 1 } } },
                        { $sort: { count: -1 } },
                        { $limit: 3 }
                    ],
                    topType: [
                        { $group: { _id: "$listing.type", count: { $sum: 1 } } },
                        { $sort: { count: -1 } },
                        { $limit: 1 }
                    ]
                }
            }
        ]);

        // 3. Activity by Month
        const monthlyActivity = await PropertyView.aggregate([
            {
                $match: {
                    viewerId: `u:${userId}`,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: { $month: "$createdAt" },
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } },
            { $limit: 1 }
        ]);

        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const peakMonth = monthlyActivity.length > 0 ? monthNames[monthlyActivity[0]._id - 1] : null;

        // 4. Bookings & Rentals
        const bookingsCount = await Booking.countDocuments({
            buyerId: userId,
            createdAt: { $gte: startDate, $lte: endDate },
            status: { $nin: ['cancelledByBuyer', 'cancelledBySeller', 'cancelledByAdmin'] }
        });

        const rentalsCount = await RentLockContract.countDocuments({
            tenantId: userId,
            createdAt: { $gte: startDate, $lte: endDate },
            status: 'active'
        });

        const wishlistCount = await Wishlist.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const watchlistCount = await PropertyWatchlist.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const favoriteCount = await ImageFavorite.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const reviewsCount = await Review.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const serviceCount = await ServiceRequest.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const moversCount = await MoversRequest.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const forumPostsCount = await ForumPost.countDocuments({
            author: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const calculationsCount = await CalculationHistory.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const referralsCount = await CoinTransaction.countDocuments({
            userId: userId,
            source: 'referral',
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const loansCount = await RentalLoan.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        // Also capture ongoing loans created in an earlier year that had activity/EMIs/status updates in this year
        const loansManagedInYear = await RentalLoan.countDocuments({
            userId: userId,
            $or: [
                { createdAt: { $gte: startDate, $lte: endDate } },
                { disbursedAt: { $gte: startDate, $lte: endDate } },
                { approvedAt: { $gte: startDate, $lte: endDate } },
                { defaultedAt: { $gte: startDate, $lte: endDate } },
                { repaidAt: { $gte: startDate, $lte: endDate } },
                { settledAt: { $gte: startDate, $lte: endDate } },
                { updatedAt: { $gte: startDate, $lte: endDate } },
                { 'emiSchedule.dueDate': { $gte: startDate, $lte: endDate } },
                { 'emiSchedule.paidAt': { $gte: startDate, $lte: endDate } }
            ]
        });

        const totalLoansAllTime = await RentalLoan.countDocuments({ userId: userId });

        // User disputes summary (raised by user or raised against user in target year)
        const userDisputesList = await Dispute.find({
            $or: [{ raisedBy: userObjectId }, { raisedAgainst: userObjectId }],
            $and: [
                {
                    $or: [
                        { createdAt: { $gte: startDate, $lte: endDate } },
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } }
                    ]
                }
            ]
        }).select('raisedBy raisedAgainst status contractId bookingId').lean();

        const disputesTotal = userDisputesList.length;
        const disputesRaisedByMe = userDisputesList.filter(d => String(d.raisedBy) === String(userObjectId)).length;
        const disputesAgainstMe = userDisputesList.filter(d => String(d.raisedAgainst) === String(userObjectId)).length;
        const disputesResolved = userDisputesList.filter(d => d.status === 'resolved' || d.status === 'closed').length;
        const disputesActive = userDisputesList.filter(d => ['open', 'under_review', 'escalated'].includes(d.status)).length;
        const disputesRental = userDisputesList.filter(d => Boolean(d.contractId)).length;
        const disputesSales = userDisputesList.filter(d => Boolean(d.bookingId)).length;

        // Reminders stats (from RemindersPage & SetuAI scheduling)
        const reminderAgg = await Reminder.aggregate([
            {
                $match: {
                    userId: userObjectId,
                    $or: [
                        { scheduledTime: { $gte: startDate, $lte: endDate } },
                        { createdAt: { $gte: startDate, $lte: endDate } }
                    ]
                }
            },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        const reminderStatusMap = {};
        for (const r of reminderAgg) {
            reminderStatusMap[r._id] = r.count;
        }
        const remindersCompleted = (reminderStatusMap.triggered || 0) + (reminderStatusMap.dismissed || 0);
        const remindersActive = (reminderStatusMap.scheduled || 0) + (reminderStatusMap.snoozed || 0);
        const remindersCancelled = reminderStatusMap.cancelled || 0;
        const remindersTotal = remindersCompleted + remindersActive + remindersCancelled;

        const rentalRatingsCount = await RentalRating.countDocuments({
            $or: [{ tenantId: userId }, { landlordId: userId }],
            createdAt: { $gte: startDate, $lte: endDate }
        });

        // NEW: Blog Comment Activity
        const blogCommentsAgg = await Blog.aggregate([
            { $unwind: "$comments" },
            {
                $match: {
                    "comments.user": userObjectId,
                    "comments.createdAt": { $gte: startDate, $lte: endDate }
                }
            },
            { $count: "total" }
        ]);
        const blogCommentsCount = blogCommentsAgg.length > 0 ? blogCommentsAgg[0].total : 0;

        // NEW: Forum Engagement (Comments + Replies)
        const forumActivityAgg = await ForumPost.aggregate([
            {
                $project: {
                    comments: 1
                }
            },
            { $unwind: "$comments" },
            {
                $facet: {
                    "commentsCount": [
                        {
                            $match: {
                                "comments.user": userObjectId,
                                "comments.createdAt": { $gte: startDate, $lte: endDate }
                            }
                        },
                        { $count: "total" }
                    ],
                    "repliesCount": [
                        { $unwind: "$comments.replies" },
                        {
                            $match: {
                                "comments.replies.user": userObjectId,
                                "comments.replies.createdAt": { $gte: startDate, $lte: endDate }
                            }
                        },
                        { $count: "total" }
                    ]
                }
            }
        ]);

        const forumCommentsCount = forumActivityAgg[0].commentsCount[0]?.total || 0;
        const forumRepliesCount = forumActivityAgg[0].repliesCount[0]?.total || 0;
        const forumEngagementCount = forumCommentsCount + forumRepliesCount;

        const coinsAgg = await CoinTransaction.aggregate([
            {
                $match: {
                    userId: userObjectId,
                    type: 'credit',
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            { $group: { _id: null, total: { $sum: "$amount" } } }
        ]);
        const coinsEarned = coinsAgg.length > 0 ? coinsAgg[0].total : 0;

        // Count actual user prompts asked in this year (not session totalMessages which includes assistant replies & ignores message timestamps)
        const chatUserAgg = await ChatHistory.aggregate([
            { $match: { userId: userObjectId } },
            { $unwind: '$messages' },
            {
                $match: {
                    'messages.role': 'user',
                    'messages.timestamp': { $gte: startDate, $lte: endDate }
                }
            },
            { $count: 'total' }
        ]);
        const aiQuestionsCount = chatUserAgg[0]?.total || 0;

        // Keep session-level totalMessages as fallback for legacy sessions without per-message timestamps
        const chatAgg = await ChatHistory.aggregate([
            {
                $match: {
                    userId: userObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            { $group: { _id: null, total: { $sum: "$totalMessages" } } }
        ]);
        const totalMessages = aiQuestionsCount > 0 ? aiQuestionsCount : (chatAgg.length > 0 ? chatAgg[0].total : 0);

        const totalSearches = await SavedSearch.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const totalNotifs = await Notification.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const routesAgg = await Route.aggregate([
            {
                $match: {
                    userId: userObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: null,
                    count: { $sum: 1 },
                    totalStops: { $sum: { $size: "$stops" } },
                    totalDistance: { $sum: "$route.distance" }
                }
            }
        ]);

        const routesSaved = routesAgg.length > 0 ? routesAgg[0].count : 0;
        const totalRouteStops = routesAgg.length > 0 ? routesAgg[0].totalStops : 0;
        const totalRouteDistance = routesAgg.length > 0 ? Math.round(routesAgg[0].totalDistance / 1000) : 0;

        const totalInteractions = viewsCount + bookingsCount + wishlistCount + watchlistCount +
            reviewsCount + rentalsCount + favoriteCount + serviceCount +
            moversCount + forumPostsCount + forumEngagementCount + blogCommentsCount + calculationsCount + referralsCount +
            loansManagedInYear + rentalRatingsCount + totalMessages + totalSearches + (coinsEarned > 0 ? 1 : 0) + routesSaved + remindersTotal;

        // ... (Property Mogul code follows)

        // NEW: Property Mogul Stats (Owner/Seller side)
        const userListingsCount = await Listing.countDocuments({
            userRef: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        // Revised approach for Sales/Landlord stats:
        // 1. Get all listing IDs owned by user
        const userListings = await Listing.find({ userRef: userId }).select('_id');
        const userListingIds = userListings.map(l => l._id);

        const userSales = await Booking.countDocuments({
            listingId: { $in: userListingIds },
            createdAt: { $gte: startDate, $lte: endDate },
            status: 'completed'
        });

        const userLandlordContracts = await RentLockContract.countDocuments({
            landlordId: userId,
            createdAt: { $gte: startDate, $lte: endDate },
            status: 'active'
        });

        // NEW: User Property Verifications
        // Since PropertyVerification model typically links to a listing, and we know the user's listings
        const userVerifications = await PropertyVerification.countDocuments({
            listingId: { $in: userListingIds }, // Using the list of user listing IDs from Property Mogul step
            status: 'verified',
            badgeIssuedAt: { $gte: startDate, $lte: endDate }
        });

        // NEW: Call History Stats (Audio/Video)
        const callsAgg = await CallHistory.aggregate([
            {
                $match: {
                    $or: [{ callerId: userObjectId }, { receiverId: userObjectId }],
                    status: { $in: ['accepted', 'ended'] }, // Only count successful calls
                    startTime: { $gte: startDate, $lte: endDate }
                }
            },
            {
                $group: {
                    _id: null,
                    totalCalls: { $sum: 1 },
                    totalDuration: { $sum: "$duration" }, // in seconds
                    audioCalls: {
                        $sum: { $cond: [{ $eq: ["$callType", "audio"] }, 1, 0] }
                    },
                    videoCalls: {
                        $sum: { $cond: [{ $eq: ["$callType", "video"] }, 1, 0] }
                    }
                }
            }
        ]);

        const totalCalls = callsAgg.length > 0 ? callsAgg[0].totalCalls : 0;
        const totalCallDuration = callsAgg.length > 0 ? Math.round(callsAgg[0].totalDuration / 60) : 0; // Convert to minutes
        const audioCallsCount = callsAgg.length > 0 ? callsAgg[0].audioCalls : 0;
        const videoCallsCount = callsAgg.length > 0 ? callsAgg[0].videoCalls : 0;

        // NEW: Review Engagement
        const reviewRepliesCount = await ReviewReply.countDocuments({
            userId: userId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        const helpfulVotesGiven = await Review.countDocuments({
            "helpfulVotes.userId": userId,
            "helpfulVotes.votedAt": { $gte: startDate, $lte: endDate }
        });

        const helpfulVotesReceivedAgg = await Review.aggregate([
            {
                $match: {
                    userId: userObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }
            },
            { $group: { _id: null, total: { $sum: "$helpfulCount" } } }
        ]);
        const helpfulVotesReceived = helpfulVotesReceivedAgg.length > 0 ? helpfulVotesReceivedAgg[0].total : 0;

        const stats = {
            views: viewsCount,
            activeDays,
            maxStreak,
            bookings: bookingsCount,
            rentals: rentalsCount,
            wishlist: wishlistCount + watchlistCount,
            favorites: favoriteCount,
            reviews: reviewsCount,
            reviewReplies: reviewRepliesCount,
            helpfulVotesGiven,
            helpfulVotesReceived,
            coins: coinsEarned,
            serviceRequests: serviceCount,
            moversRequests: moversCount,
            forumPosts: forumPostsCount,
            forumEngagement: forumEngagementCount,
            blogComments: blogCommentsCount,
            totalForumActivity: forumPostsCount + forumEngagementCount,
            calculations: calculationsCount,
            referrals: referralsCount,
            loans: loansCount,
            loansManagedInYear,
            totalLoansAllTime,
            remindersTotal,
            remindersCompleted,
            remindersActive,
            remindersCancelled,
            disputesTotal,
            disputesRaisedByMe,
            disputesAgainstMe,
            disputesResolved,
            disputesActive,
            disputesRental,
            disputesSales,
            rentalRatings: rentalRatingsCount,
            aiMessages: totalMessages,
            aiQuestions: aiQuestionsCount || totalMessages,
            savedSearches: totalSearches,
            notifications: totalNotifs,
            peakMonth,
            topType: explorationAgg[0]?.topType[0]?._id || null,
            totalInteractions: totalInteractions + reviewRepliesCount + helpfulVotesGiven + userListingsCount + userSales + userLandlordContracts + userVerifications + totalCalls,
            listingsCreated: userListingsCount,
            listingsSold: userSales,
            listingsRented: userLandlordContracts,
            verificationsEarned: userVerifications,
            routesSaved,
            routeStops: totalRouteStops,
            routeDistance: totalRouteDistance,
            totalCalls,
            callDuration: totalCallDuration,
            audioCalls: audioCallsCount,
            videoCalls: videoCallsCount
        };

        const personality = getPersonality(stats);
        const existingShares = await getExistingYearInReviewShares(userId, year, false);

        res.status(200).json({
            year,
            stats,
            topCities: explorationAgg[0]?.topCities.map(c => c._id).filter(Boolean),
            personality,
            isCurrentYear: parseInt(year) === currentYear,
            isNewYearDay: isNewYearDayForReview(year),
            existingShares,
            reviewToken,
            reviewRoute: buildYearInReviewRoute(year, reviewToken, false)
        });

    } catch (error) {
        next(error);
    }
};

export const getAdminYearInReview = async (req, res, next) => {
    try {
        const { year } = req.params;
        const currentYear = new Date().getFullYear();
        const adminId = req.user.id;
        const adminObjectId = new mongoose.Types.ObjectId(adminId);
        const isRootAdmin = req.user.role === 'rootadmin' || Boolean(req.user.isDefaultAdmin);
        const scope = isRootAdmin ? 'platform' : 'personal';

        if (parseInt(year) > currentYear) {
            return res.status(400).json({ message: "System logs for the future are currently unavailable." });
        }

        // Validate per-admin token if supplied in the URL
        const requestedToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
        const storedToken = readYearInReviewToken(req.user, year);
        if (requestedToken && (!storedToken || storedToken !== requestedToken)) {
            return res.status(403).json({
                code: 'INVALID_REVIEW_TOKEN',
                message: 'This Flashback link is invalid or belongs to another account.'
            });
        }
        const reviewToken = storedToken || await getOrCreateYearInReviewToken(adminId, year);

        const startDate = new Date(`${year}-01-01T00:00:00.000Z`);
        const endDate = new Date(`${year}-12-31T23:59:59.999Z`);

        // Track this specific admin's logged actions for both personal recap & milestone count
        const adminActionsCount = await AdminLog.countDocuments({
            adminId: adminObjectId,
            createdAt: { $gte: startDate, $lte: endDate }
        });

        let adminStats;
        let hasActivity = false;

        if (isRootAdmin) {
            // Root Admin / Default Admin sees full platform-wide executive recap
            const [
                listingsAgg,
                verifications,
                bookingsAgg,
                usersCount,
                resolvedDisputes,
                activeReports,
                forumPostsTotal,
                blogPostsTotal,
                serviceRequestsTotal,
                moversRequestsTotal,
                calculationsTotal,
                cityAgg,
                referralsTotal,
                loansTotal,
                rentalRatingsTotal,
                chatAggTotal,
                platformSearches,
                platformNotifs,
                platformReminders
            ] = await Promise.all([
                Listing.aggregate([
                    { $match: { isVerified: true, updatedAt: { $gte: startDate, $lte: endDate } } },
                    { $count: "total" }
                ]),
                PropertyVerification.countDocuments({
                    status: 'verified',
                    badgeIssuedAt: { $gte: startDate, $lte: endDate }
                }),
                Booking.aggregate([
                    { $match: { createdAt: { $gte: startDate, $lte: endDate }, status: 'completed' } },
                    { $group: { _id: null, count: { $sum: 1 }, totalRevenue: { $sum: "$amount" } } }
                ]),
                User.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
                Dispute.countDocuments({
                    status: 'resolved',
                    $or: [
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } },
                        { updatedAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Dispute.countDocuments({
                    status: { $in: ['open', 'under_review', 'escalated', 'pending'] },
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                ForumPost.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
                Blog.countDocuments({ published: true, publishedAt: { $gte: startDate, $lte: endDate } }),
                ServiceRequest.countDocuments({ status: 'completed', updatedAt: { $gte: startDate, $lte: endDate } }),
                MoversRequest.countDocuments({ status: 'completed', updatedAt: { $gte: startDate, $lte: endDate } }),
                CalculationHistory.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
                Listing.aggregate([
                    { $match: { isVerified: true, createdAt: { $gte: startDate, $lte: endDate } } },
                    { $group: { _id: "$city", count: { $sum: 1 } } },
                    { $sort: { count: -1 } },
                    { $limit: 1 }
                ]),
                CoinTransaction.countDocuments({ source: 'referral', createdAt: { $gte: startDate, $lte: endDate } }),
                RentalLoan.countDocuments({ status: { $in: ['approved', 'disbursed', 'repaid'] }, createdAt: { $gte: startDate, $lte: endDate } }),
                RentalRating.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
                ChatHistory.aggregate([
                    { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
                    { $group: { _id: null, total: { $sum: "$totalMessages" } } }
                ]),
                SavedSearch.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
                Notification.countDocuments({ createdAt: { $gte: startDate, $lte: endDate } }),
                Reminder.countDocuments({
                    $or: [
                        { scheduledTime: { $gte: startDate, $lte: endDate } },
                        { createdAt: { $gte: startDate, $lte: endDate } }
                    ]
                })
            ]);

            const totalRevenue = bookingsAgg.length > 0 ? bookingsAgg[0].totalRevenue : 0;
            const totalBookings = bookingsAgg.length > 0 ? bookingsAgg[0].count : 0;

            // Detailed Dispute Resolution breakdown matching AdminDisputeResolution.jsx
            const [rentalDisputesResolved, salesDisputesResolved, underReviewDisputes, escalatedDisputes, closedDisputes] = await Promise.all([
                Dispute.countDocuments({
                    status: { $in: ['resolved', 'closed'] },
                    contractId: { $ne: null },
                    $or: [
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } },
                        { updatedAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Dispute.countDocuments({
                    status: { $in: ['resolved', 'closed'] },
                    bookingId: { $ne: null },
                    $or: [
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } },
                        { updatedAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Dispute.countDocuments({ status: 'under_review' }),
                Dispute.countDocuments({ status: 'escalated' }),
                Dispute.countDocuments({ status: 'closed', updatedAt: { $gte: startDate, $lte: endDate } })
            ]);

            hasActivity = verifications > 0 || totalBookings > 0 || usersCount > 0 || blogPostsTotal > 0 || adminActionsCount > 0;

            adminStats = {
                listings: listingsAgg[0]?.total || 0,
                verifications,
                bookings: totalBookings,
                users: usersCount,
                revenue: totalRevenue,
                topCity: cityAgg.length > 0 ? cityAgg[0]._id : null,
                resolvedDisputes,
                closedDisputes,
                rentalDisputesResolved,
                salesDisputesResolved,
                underReviewDisputes,
                escalatedDisputes,
                activeReports,
                blogs: blogPostsTotal,
                forumPosts: forumPostsTotal,
                serviceRequests: serviceRequestsTotal,
                moversRequests: moversRequestsTotal,
                calculations: calculationsTotal,
                referrals: referralsTotal,
                loans: loansTotal,
                rentalRatings: rentalRatingsTotal,
                aiMessages: chatAggTotal.length > 0 ? chatAggTotal[0].total : 0,
                savedSearches: platformSearches,
                notifications: platformNotifs,
                reminders: platformReminders,
                adminActions: adminActionsCount
            };
        } else {
            // Regular Admin sees their OWN personal contribution/activity (distinct per admin account!)
            const [
                myListingsCount,
                myListingIds,
                myVerifications,
                myResolvedDisputes,
                myActiveDisputes,
                myForumPosts,
                myBlogs,
                myCalculations,
                myLoansHandled,
                myRentalRatings,
                myReferrals,
                myChatQuestionsAgg,
                myChatFallbackAgg,
                mySavedSearches,
                myNotifications,
                myReminders,
                myCityAgg,
                myServiceLogs,
                myMoversLogs
            ] = await Promise.all([
                Listing.countDocuments({
                    userRef: adminId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                Listing.find({ userRef: adminId }).distinct('_id'),
                PropertyVerification.countDocuments({
                    $or: [
                        { 'documents.ownershipProof.verifiedBy': adminObjectId },
                        { 'documents.identityProof.verifiedBy': adminObjectId },
                        { 'documents.addressProof.verifiedBy': adminObjectId },
                        { 'physicalInspection.inspector': adminObjectId }
                    ],
                    updatedAt: { $gte: startDate, $lte: endDate }
                }),
                Dispute.countDocuments({
                    'resolution.decidedBy': adminObjectId,
                    status: { $in: ['resolved', 'closed'] },
                    $or: [
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } },
                        { updatedAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Dispute.countDocuments({
                    status: { $in: ['open', 'under_review', 'escalated', 'pending'] },
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                ForumPost.countDocuments({
                    author: adminObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                Blog.countDocuments({
                    author: adminObjectId,
                    published: true,
                    publishedAt: { $gte: startDate, $lte: endDate }
                }),
                CalculationHistory.countDocuments({
                    userId: adminObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                RentalLoan.countDocuments({
                    $or: [
                        { approvedBy: adminObjectId },
                        { rejectedBy: adminObjectId },
                        { settledBy: adminObjectId },
                        { writtenOffBy: adminObjectId }
                    ],
                    updatedAt: { $gte: startDate, $lte: endDate }
                }),
                RentalRating.countDocuments({
                    $or: [{ tenantId: adminId }, { landlordId: adminId }],
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                CoinTransaction.countDocuments({
                    userId: adminObjectId,
                    source: 'referral',
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                ChatHistory.aggregate([
                    { $match: { userId: adminObjectId } },
                    { $unwind: '$messages' },
                    { $match: { 'messages.role': 'user', 'messages.timestamp': { $gte: startDate, $lte: endDate } } },
                    { $count: 'total' }
                ]),
                ChatHistory.aggregate([
                    { $match: { userId: adminObjectId, createdAt: { $gte: startDate, $lte: endDate } } },
                    { $group: { _id: null, total: { $sum: "$totalMessages" } } }
                ]),
                SavedSearch.countDocuments({
                    userId: adminObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                Notification.countDocuments({
                    userId: adminObjectId,
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                Reminder.countDocuments({
                    userId: adminObjectId,
                    $or: [
                        { scheduledTime: { $gte: startDate, $lte: endDate } },
                        { createdAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Listing.aggregate([
                    { $match: { userRef: adminId, createdAt: { $gte: startDate, $lte: endDate } } },
                    { $group: { _id: "$city", count: { $sum: 1 } } },
                    { $sort: { count: -1 } },
                    { $limit: 1 }
                ]),
                AdminLog.countDocuments({
                    adminId: adminObjectId,
                    targetModel: { $in: ['ServiceRequest', 'Service'] },
                    createdAt: { $gte: startDate, $lte: endDate }
                }),
                AdminLog.countDocuments({
                    adminId: adminObjectId,
                    targetModel: { $in: ['MoversRequest', 'Movers'] },
                    createdAt: { $gte: startDate, $lte: endDate }
                })
            ]);

            const myBookingsAgg = myListingIds.length > 0
                ? await Booking.aggregate([
                    {
                        $match: {
                            listingId: { $in: myListingIds },
                            createdAt: { $gte: startDate, $lte: endDate },
                            status: 'completed'
                        }
                    },
                    { $group: { _id: null, count: { $sum: 1 }, totalRevenue: { $sum: "$amount" } } }
                ])
                : [];

            const myBookings = myBookingsAgg[0]?.count || 0;
            const myRevenue = myBookingsAgg[0]?.totalRevenue || 0;
            const myAiMessages = myChatQuestionsAgg[0]?.total || myChatFallbackAgg[0]?.total || 0;

            // Detailed Dispute Resolution breakdown for THIS admin (matching AdminDisputeResolution.jsx)
            const [myRentalDisputesResolved, mySalesDisputesResolved, underReviewDisputes, escalatedDisputes] = await Promise.all([
                Dispute.countDocuments({
                    'resolution.decidedBy': adminObjectId,
                    status: { $in: ['resolved', 'closed'] },
                    contractId: { $ne: null },
                    $or: [
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } },
                        { updatedAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Dispute.countDocuments({
                    'resolution.decidedBy': adminObjectId,
                    status: { $in: ['resolved', 'closed'] },
                    bookingId: { $ne: null },
                    $or: [
                        { 'resolution.resolutionDate': { $gte: startDate, $lte: endDate } },
                        { updatedAt: { $gte: startDate, $lte: endDate } }
                    ]
                }),
                Dispute.countDocuments({ status: 'under_review' }),
                Dispute.countDocuments({ status: 'escalated' })
            ]);

            adminStats = {
                listings: myListingsCount,
                verifications: myVerifications,
                bookings: myBookings,
                users: adminActionsCount, // Personal logged admin actions instead of global user count
                revenue: myRevenue,
                topCity: myCityAgg.length > 0 ? myCityAgg[0]._id : null,
                resolvedDisputes: myResolvedDisputes,
                rentalDisputesResolved: myRentalDisputesResolved,
                salesDisputesResolved: mySalesDisputesResolved,
                underReviewDisputes,
                escalatedDisputes,
                activeReports: myActiveDisputes,
                blogs: myBlogs,
                forumPosts: myForumPosts,
                serviceRequests: myServiceLogs,
                moversRequests: myMoversLogs,
                calculations: myCalculations,
                referrals: myReferrals,
                loans: myLoansHandled,
                rentalRatings: myRentalRatings,
                aiMessages: myAiMessages,
                savedSearches: mySavedSearches,
                notifications: myNotifications,
                reminders: myReminders,
                adminActions: adminActionsCount
            };

            hasActivity = (
                adminActionsCount > 0 ||
                myListingsCount > 0 ||
                myVerifications > 0 ||
                myResolvedDisputes > 0 ||
                myBlogs > 0 ||
                myForumPosts > 0 ||
                myBookings > 0 ||
                myLoansHandled > 0 ||
                myAiMessages > 0 ||
                myReminders > 0 ||
                myCalculations > 0 ||
                myNotifications > 0
            );
        }

        const personality = getAdminPersonality(adminStats);
        const existingShares = await getExistingYearInReviewShares(adminId, year, true);

        res.status(200).json({
            year,
            scope,
            isRootAdmin,
            stats: adminStats,
            personality,
            hasActivity,
            isCurrentYear: parseInt(year) === currentYear,
            isNewYearDay: isNewYearDayForReview(year),
            existingShares,
            reviewToken,
            reviewRoute: buildYearInReviewRoute(year, reviewToken, true)
        });
    } catch (error) {
        next(error);
    }
};

export const uploadYearInReviewImage = async (req, res, next) => {
    try {
        const { image, year, title, slideId, isAdmin = false, contentHash = '' } = req.body;
        const userId = req.user.id;

        const sourceKey = buildYearInReviewSourceKey({
            userId,
            year,
            isAdmin: Boolean(isAdmin),
            slideId,
            contentHash
        });

        // 1. Reuse existing permanent upload & share token if this exact slide was already uploaded
        if (sourceKey) {
            const existingByKey = await ImageShare.findOne({
                sourceKey,
                isActive: true,
                $or: [
                    { expiresAt: null },
                    { expiresAt: { $gt: new Date() } }
                ]
            });

            if (existingByKey) {
                res.locals.skipUploadRateLimitRecord = true;
                return res.status(200).json({
                    imageUrl: existingByKey.imageUrl,
                    token: existingByKey.token,
                    shareUrl: `/i/${existingByKey.token}`,
                    reused: true
                });
            }
        }

        if (!image) {
            return res.status(400).json({ message: "No image data provided" });
        }

        // 2. Upload to Cloudinary via smart pool (deterministic public_id when sourceKey exists)
        const estimatedBytes = typeof image === 'string' ? Math.floor(image.length * 0.75) : 0;
        const pool = await getCloudinaryInstance([], {
            fileSize: estimatedBytes,
            mediaType: 'image',
            resourceType: 'image',
        });
        if (!pool) {
            return res.status(500).json({ message: 'No Cloudinary accounts available in pool' });
        }

        const safeSlide = slideId ? String(slideId).replace(/[^a-zA-Z0-9_-]/g, '') : '';
        const safeHash = contentHash ? String(contentHash).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) : '';
        const deterministicPublicId = safeSlide
            ? `flashback_${userId}_${year}_${isAdmin ? 'admin' : 'user'}_${safeSlide}${safeHash ? `_${safeHash}` : ''}`
            : `flashback_${userId}_${Date.now()}`;

        const uploadResponse = await pool.instance.uploader.upload(image, {
            folder: `urbansetu/flashbacks/${year}`,
            public_id: deterministicPublicId,
            overwrite: false,
            resource_type: 'image'
        });
        await recordUpload(pool.account.accountIndex, uploadResponse.bytes || estimatedBytes);
        console.log(`[CloudinaryPool] Flashback upload on account ${pool.account.cloudName}`);

        const imageUrl = uploadResponse.secure_url;

        // 3. Create or reuse a permanent UrbanSetu /i/:token share link for this image
        let imageShare = await ImageShare.findOne({
            $or: [
                ...(sourceKey ? [{ sourceKey }] : []),
                { imageUrl }
            ],
            isActive: true,
            $and: [
                {
                    $or: [
                        { expiresAt: null },
                        { expiresAt: { $gt: new Date() } }
                    ]
                }
            ]
        });

        if (!imageShare) {
            imageShare = new ImageShare({
                imageUrl,
                createdBy: userId || null,
                title: title || `UrbanSetu ${year} Flashback`,
                sourceKey: sourceKey || null
            });
            await imageShare.save();
        } else if (sourceKey && !imageShare.sourceKey) {
            imageShare.sourceKey = sourceKey;
            await imageShare.save();
        }

        res.status(200).json({
            imageUrl,
            publicId: uploadResponse.public_id,
            token: imageShare.token,
            shareUrl: `/i/${imageShare.token}`,
            reused: false
        });
    } catch (error) {
        console.error("Flashback upload error:", error);
        res.status(500).json({ message: "Failed to upload flashback image", error: error.message });
    }
}
