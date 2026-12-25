import Listing from '../models/listing.model.js';
import RentLockContract from '../models/rentLockContract.model.js';
import SavedSearch from '../models/savedSearch.model.js';
import Notification from '../models/notification.model.js';
import User from '../models/user.model.js';
import PropertyView from '../models/propertyView.model.js';
import PromotionEvent from '../models/promotionEvent.model.js';
import {
    buildSavedSearchListingQuery,
    appendNotifiedListingIds
} from '../controllers/savedSearch.controller.js';
import {
    sendSearchAlertEmail,
    sendSpotlightPromotionAlertEmail,
    sendPromotedPropertyMilestoneEmail,
    sendLeaseRenewalReminderEmail,
    sendIncompleteListingOnboardingEmail
} from '../utils/emailService.js';

const getCurrentISTHour = () => {
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(now.getTime() + istOffsetMs);
    return istDate.getUTCHours();
};

const isWithinQuietHours = (quietHours) => {
    if (!quietHours?.enabled) return false;
    const start = Number.isInteger(quietHours.startHour) ? quietHours.startHour : 22;
    const end = Number.isInteger(quietHours.endHour) ? quietHours.endHour : 8;
    const hour = getCurrentISTHour();
    if (start === end) return false;
    if (start > end) {
        // Wraps midnight (e.g., 22 -> 8)
        return hour >= start || hour < end;
    }
    return hour >= start && hour < end;
};

const formatPropertyForAlert = (p) => ({
    _id: p._id,
    title: p.name,
    location: `${p.city}${p.state ? `, ${p.state}` : ''}`,
    price: p.offer && p.discountPrice > 0 ? p.discountPrice : p.regularPrice,
    regularPrice: p.regularPrice,
    offer: Boolean(p.offer),
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    area: p.area,
    isVerified: Boolean(p.isVerified),
    type: p.type,
    image: p.imageUrls?.[0]
});

// 1A. Real-time Instant Search Alerts when a listing is verified/republished/price-dropped
export const triggerInstantSearchAlertsForListing = async (listingOrId, options = {}) => {
    const { app = null, isPriceDrop = false, reason = 'verified' } = options;
    try {
        const listing = typeof listingOrId === 'string' || !listingOrId?.name
            ? await Listing.findById(listingOrId).lean()
            : (typeof listingOrId.toObject === 'function' ? listingOrId.toObject() : listingOrId);

        if (!listing) return { triggered: 0 };

        const isPublic = !listing.visibility || listing.visibility === 'public';
        const isAvailable = !listing.availabilityStatus || listing.availabilityStatus === 'available';
        if (!listing.isVerified || !isPublic || !isAvailable) {
            return { triggered: 0 };
        }

        const searchFilter = {
            isActive: true,
            frequency: 'instant'
        };
        if (!isPriceDrop) {
            searchFilter.notifiedListingIds = { $ne: listing._id };
        }

        const candidateSearches = await SavedSearch.find(searchFilter);
        if (!candidateSearches.length) return { triggered: 0 };

        const io = app?.get ? app.get('io') : null;
        let triggered = 0;

        for (const search of candidateSearches) {
            try {
                // Prevent owner from getting an alert for their own listing
                if (listing.userRef && search.userId && listing.userRef.toString() === search.userId.toString()) {
                    continue;
                }

                const matchQuery = buildSavedSearchListingQuery(search.criteria || {}, {
                    listingId: listing._id,
                    verifiedOnly: true
                });
                const isMatch = await Listing.exists(matchQuery);
                if (!isMatch) continue;

                const channels = search.channels || { email: true, inApp: true };
                const quiet = isWithinQuietHours(search.quietHours);
                const user = await User.findById(search.userId).select('username email');
                if (!user) continue;

                let emailDispatched = false;
                let inAppDispatched = false;

                if (channels.email !== false && user.email && !quiet) {
                    const propData = [formatPropertyForAlert(listing)];
                    await sendSearchAlertEmail(user.email, user.username || 'User', search.criteria || {}, propData, {
                        searchName: search.name,
                        frequency: 'instant',
                        totalMatches: 1,
                        triggerType: 'instant',
                        savedSearchId: search._id.toString()
                    });
                    emailDispatched = true;
                }

                if (channels.inApp !== false) {
                    const effectivePrice = listing.offer && listing.discountPrice > 0 ? listing.discountPrice : listing.regularPrice;
                    const priceText = `₹${Number(effectivePrice || 0).toLocaleString('en-IN')}${listing.type === 'rent' ? '/mo' : ''}`;
                    const notification = await Notification.create({
                        userId: search.userId,
                        type: 'saved_search_match',
                        title: isPriceDrop
                            ? `Price Drop Match: ${search.name || 'Saved Search'}`
                            : `⚡ Instant Match: ${search.name || 'Saved Search'}`,
                        message: isPriceDrop
                            ? `"${listing.name}" (${priceText}) in ${listing.city} dropped in price and matches your saved search.`
                            : `"${listing.name}" (${priceText}) in ${listing.city} is now verified & live and matches your saved search.`,
                        listingId: listing._id,
                        meta: {
                            savedSearchId: search._id,
                            reason,
                            imageUrl: listing.imageUrls?.[0] || null,
                            category: 'property_alert',
                            actions: [{ title: '🔍 View Property', identifier: 'view_listing' }]
                        }
                    });
                    if (io) io.to(search.userId.toString()).emit('notificationCreated', notification);
                    inAppDispatched = true;
                }

                // If email was delayed due to quiet hours, avoid marking notified yet if email is enabled
                if (emailDispatched || (channels.email === false && inAppDispatched)) {
                    search.notifiedListingIds = appendNotifiedListingIds(search.notifiedListingIds || [], [listing._id]);
                    search.lastAlertSentAt = new Date();
                    search.lastAlertMatchCount = 1;
                    search.alertsSentCount = (search.alertsSentCount || 0) + 1;
                    await search.save();
                }

                if (emailDispatched || inAppDispatched) {
                    triggered++;
                }
            } catch (perSearchErr) {
                console.error(`Instant alert error for savedSearch ${search._id}:`, perSearchErr);
            }
        }

        return { triggered };
    } catch (error) {
        console.error('Error in triggerInstantSearchAlertsForListing:', error);
        return { triggered: 0, error: error.message };
    }
};

// 1B. Scheduled Search Alerts Logic (Daily 7PM IST Digest & Weekly Roundup + Quiet Hours Catch-up)
export const checkAndSendSearchAlerts = async (app = null) => {
    console.log('🔍 Checking for new properties matching saved searches...');
    try {
        const activeSearches = await SavedSearch.find({ isActive: true });
        const io = app?.get ? app.get('io') : null;
        let emailsSent = 0;
        let notificationsSent = 0;
        const now = Date.now();

        for (const search of activeSearches) {
            const frequency = search.frequency || 'daily';
            // Respect weekly alert cadence when last alert was sent within 7 days
            if (frequency === 'weekly' && search.lastAlertSentAt) {
                const elapsedMs = now - new Date(search.lastAlertSentAt).getTime();
                if (elapsedMs < 7 * 24 * 60 * 60 * 1000) {
                    continue;
                }
            }

            // Find properties created since last alert (or fallback 24h / 7d), excluding already-notified listings
            const fallbackWindowMs = frequency === 'weekly' ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
            const lastCheck = search.lastAlertSentAt || new Date(now - fallbackWindowMs);

            const query = buildSavedSearchListingQuery(search.criteria || {}, {
                since: lastCheck,
                verifiedOnly: true,
                excludeListingIds: search.notifiedListingIds || []
            });

            const newProperties = await Listing.find(query).sort({ createdAt: -1 }).limit(10).lean();
            if (newProperties.length === 0) continue;

            const user = await User.findById(search.userId).select('username email');
            if (!user) continue;

            const channels = search.channels || { email: true, inApp: true };
            let sentAny = false;

            if (channels.email !== false && user.email) {
                const propData = newProperties.slice(0, 5).map(formatPropertyForAlert);
                await sendSearchAlertEmail(user.email, user.username || 'User', search.criteria || {}, propData, {
                    searchName: search.name,
                    frequency,
                    totalMatches: newProperties.length,
                    triggerType: frequency,
                    savedSearchId: search._id.toString()
                });
                emailsSent++;
                sentAny = true;
            }

            if (channels.inApp !== false) {
                const topProp = newProperties[0];
                const notification = await Notification.create({
                    userId: search.userId,
                    type: 'saved_search_match',
                    title: `${newProperties.length} New ${newProperties.length === 1 ? 'Match' : 'Matches'}: ${search.name || 'Saved Search'}`,
                    message: newProperties.length === 1
                        ? `"${topProp.name}" in ${topProp.city} matches your saved search.`
                        : `${newProperties.length} new verified properties including "${topProp.name}" match "${search.name || 'your saved search'}".`,
                    listingId: topProp._id,
                    meta: {
                        savedSearchId: search._id,
                        frequency,
                        imageUrl: topProp.imageUrls?.[0] || null,
                        category: 'property_alert',
                        actions: [{ title: '🔍 View Property', identifier: 'view_listing' }]
                    }
                });
                if (io) io.to(search.userId.toString()).emit('notificationCreated', notification);
                notificationsSent++;
                sentAny = true;
            }

            if (sentAny) {
                search.notifiedListingIds = appendNotifiedListingIds(
                    search.notifiedListingIds || [],
                    newProperties.map((p) => p._id)
                );
                search.lastAlertSentAt = new Date();
                search.lastAlertMatchCount = newProperties.length;
                search.alertsSentCount = (search.alertsSentCount || 0) + 1;
                await search.save();
            }
        }
        return { success: true, emailsSent, notificationsSent };
    } catch (error) {
        console.error('Error sending search alerts:', error);
        return { success: false, error: error.message };
    }
};

// 2. Lease Renewal Reminders Logic
export const checkAndSendLeaseRenewalReminders = async () => {
    console.log('📜 Checking for expiring leases...');
    try {
        const today = new Date();
        // Check for exactly 60 days or 30 days away
        const targetDates = [60, 30].map(days => {
            const date = new Date(today);
            date.setDate(date.getDate() + days);
            return { days, date };
        });

        let emailsSent = 0;

        for (const { days, date } of targetDates) {
            // Find contracts expiring on this specific date (ignoring time)
            const startOfDay = new Date(date.setHours(0, 0, 0, 0));
            const endOfDay = new Date(date.setHours(23, 59, 59, 999));

            const expiringContracts = await RentLockContract.find({
                status: 'active',
                endDate: { $gte: startOfDay, $lte: endOfDay }
            }).populate('landlordId tenantId listingId');

            for (const contract of expiringContracts) {
                const propertyName = contract.listingId?.name || 'Property';
                const tenantName = contract.tenantId?.username || 'Tenant';
                const landlordName = contract.landlordId?.username || 'Landlord';

                if (contract.landlordId && contract.landlordId.email) {
                    await sendLeaseRenewalReminderEmail(
                        contract.landlordId.email,
                        contract.landlordId.username,
                        {
                            id: contract.contractId,
                            propertyName,
                            tenantName,
                            landlordName,
                            recipientRole: 'landlord',
                            expiryDate: contract.endDate
                        },
                        days
                    );
                    emailsSent++;
                }

                if (contract.tenantId && contract.tenantId.email) {
                    await sendLeaseRenewalReminderEmail(
                        contract.tenantId.email,
                        contract.tenantId.username,
                        {
                            id: contract.contractId,
                            propertyName,
                            tenantName,
                            landlordName,
                            recipientRole: 'tenant',
                            expiryDate: contract.endDate
                        },
                        days
                    );
                    emailsSent++;
                }
            }
        }
        return { success: true, emailsSent };
    } catch (error) {
        console.error('Error sending lease reminders:', error);
        return { success: false, error: error.message };
    }
};

// 3. Incomplete Listing Nudges Logic
export const checkAndSendIncompleteListingNudges = async () => {
    console.log('📝 Checking for incomplete listings...');
    try {
        // Find listings created > 24 hours ago but < 48 hours ago, and still private
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);

        const draftListings = await Listing.find({
            visibility: 'private',
            isVerified: false,
            createdAt: { $gte: fortyEightHoursAgo, $lte: twentyFourHoursAgo }
        }).populate('userRef');

        let emailsSent = 0;

        for (const listing of draftListings) {
            if (listing.userRef && listing.userRef.email) {
                // Calculate abstract "completion percentage" based on missing fields
                let score = 0;
                if (listing.name) score += 10;
                if (listing.imageUrls.length > 0) score += 30;
                if (listing.regularPrice) score += 20;
                if (listing.address) score += 20;
                if (listing.description) score += 10;
                if (score < 100) score += 10; // Bonus for starting

                await sendIncompleteListingOnboardingEmail(
                    listing.userRef.email,
                    listing.userRef.username,
                    {
                        id: listing._id,
                        title: listing.name,
                        completionPercentage: Math.min(90, score) // Cap at 90 to show "almost there"
                    }
                );
                emailsSent++;
            }
        }
        return { success: true, emailsSent };
    } catch (error) {
        console.error('Error sending incomplete listing nudges:', error);
        return { success: false, error: error.message };
    }
};

// 4. Intelligent Spotlight Promotion Matcher (combining Saved Searches + User Email Preferences)
const scoreSpotlightMatch = (listing, criteria = {}) => {
    let score = 20; // base score for passing strict SavedSearch criteria query
    const cCity = (criteria.city || criteria.location || '').toString().trim().toLowerCase();
    const lCity = (listing.city || '').toString().trim().toLowerCase();
    if (cCity && lCity && lCity.includes(cCity)) score += 35;

    if (criteria.type && criteria.type !== 'all' && listing.type === criteria.type) score += 20;
    if (criteria.bedrooms && Number(listing.bedrooms) === Number(criteria.bedrooms)) score += 15;
    if (criteria.maxPrice && Number(listing.regularPrice) <= Number(criteria.maxPrice)) score += 10;
    if (criteria.parking && listing.parking) score += 5;
    if (criteria.furnished && listing.furnished) score += 5;
    if (listing.offer) score += 5;

    const tier = listing.promotion?.tier || 'spotlight';
    if (tier === 'premier') score += 25;
    else if (tier === 'featured') score += 15;
    else score += 8;

    return score;
};

const summarizeSearchCriteria = (criteria = {}) => {
    const tags = [];
    if (criteria.type && criteria.type !== 'all') tags.push(criteria.type === 'rent' ? 'For Rent' : 'For Sale');
    const loc = criteria.city || criteria.location || criteria.state;
    if (loc) tags.push(loc);
    if (criteria.bedrooms) tags.push(`${criteria.bedrooms}+ BHK`);
    if (criteria.maxPrice) tags.push(`Under ₹${Number(criteria.maxPrice).toLocaleString('en-IN')}`);
    if (criteria.furnished) tags.push('Furnished');
    if (criteria.parking) tags.push('Parking');
    if (criteria.offer) tags.push('Special Offers');
    return tags;
};

export const triggerSpotlightAlertsForPromotedPortfolio = async (ownerUserId, planInfo = {}, options = {}) => {
    const { app = null, maxRecipients = 25 } = options;
    try {
        if (!ownerUserId) return { emailsSent: 0, matchedUsers: 0 };

        const now = new Date();
        const boostedListings = await Listing.find({
            userRef: ownerUserId,
            isVerified: true,
            isDeleted: { $ne: true },
            $or: [{ visibility: 'public' }, { visibility: { $exists: false } }],
            'promotion.isPromoted': true,
            'promotion.expiresAt': { $gt: now },
        })
            .select('_id name city state type regularPrice discountPrice offer bedrooms bathrooms area imageUrls isVerified promotion parking furnished')
            .sort({ 'promotion.boostWeight': -1, createdAt: -1 })
            .limit(15)
            .lean();

        if (!boostedListings.length) return { emailsSent: 0, matchedUsers: 0 };

        const boostedIds = boostedListings.map((l) => l._id);
        const listingMap = new Map(boostedListings.map((l) => [l._id.toString(), l]));

        const cooldownCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        // Fetch active Saved Searches whose email channel is enabled and not on 24h spotlight cooldown
        const candidateSearches = await SavedSearch.find({
            isActive: true,
            userId: { $ne: ownerUserId },
            'channels.email': { $ne: false },
            $or: [
                { lastSpotlightNotifiedAt: null },
                { lastSpotlightNotifiedAt: { $lte: cooldownCutoff } },
            ],
        }).limit(200);

        if (!candidateSearches.length) return { emailsSent: 0, matchedUsers: 0 };

        // Group matching properties per user so a user never receives duplicate spotlight emails
        const userMatchBuckets = new Map();

        for (const search of candidateSearches) {
            try {
                if (isWithinQuietHours(search.quietHours)) continue;

                const query = buildSavedSearchListingQuery(search.criteria || {}, {
                    listingId: { $in: boostedIds },
                    excludeListingIds: search.notifiedListingIds || [],
                    verifiedOnly: true,
                });

                const matchedDocs = await Listing.find(query).select('_id').limit(6).lean();
                if (!matchedDocs.length) continue;

                const uKey = search.userId.toString();
                if (!userMatchBuckets.has(uKey)) {
                    userMatchBuckets.set(uKey, {
                        userId: search.userId,
                        primarySearch: search,
                        bestScore: 0,
                        scoredListings: new Map(),
                        matchedSearches: [],
                    });
                }

                const bucket = userMatchBuckets.get(uKey);
                bucket.matchedSearches.push(search);
                const freqBonus = search.frequency === 'instant' ? 15 : search.frequency === 'daily' ? 8 : 0;

                for (const m of matchedDocs) {
                    const full = listingMap.get(m._id.toString());
                    if (!full) continue;
                    const score = scoreSpotlightMatch(full, search.criteria || {}) + freqBonus;
                    const prev = bucket.scoredListings.get(m._id.toString());
                    if (!prev || score > prev.score) {
                        bucket.scoredListings.set(m._id.toString(), { listing: full, score, search });
                    }
                    if (score > bucket.bestScore) {
                        bucket.bestScore = score;
                        bucket.primarySearch = search;
                    }
                }
            } catch (perSearchErr) {
                console.warn(`Spotlight saved-search match error (${search._id}):`, perSearchErr.message);
            }
        }

        if (!userMatchBuckets.size) return { emailsSent: 0, matchedUsers: 0 };

        // Rank recipients by strongest affinity & send curated top 1-3 spotlight homes up to maxRecipients
        const rankedUsers = Array.from(userMatchBuckets.values())
            .sort((a, b) => b.bestScore - a.bestScore)
            .slice(0, maxRecipients);

        const io = app?.get ? app.get('io') : null;
        let emailsSent = 0;

        for (const bucket of rankedUsers) {
            try {
                const user = await User.findById(bucket.userId).select('username email isSubscribed');
                if (!user?.email) continue;

                // Pick only the top 1-3 highest-scoring spotlight properties for this user (not all properties)
                const selectedTop = Array.from(bucket.scoredListings.values())
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 3)
                    .map(({ listing }) => ({
                        ...formatPropertyForAlert(listing),
                        badgeLabel: listing.promotion?.badgeLabel || planInfo.tierBadge || 'Spotlight',
                    }));

                if (!selectedTop.length) continue;

                const primaryCriteria = bucket.primarySearch?.criteria || {};
                const criteriaTags = summarizeSearchCriteria(primaryCriteria);

                const mailRes = await sendSpotlightPromotionAlertEmail(
                    user.email,
                    user.username || 'User',
                    selectedTop,
                    {
                        searchName: bucket.primarySearch?.name || 'Saved Search',
                        criteriaSummary: criteriaTags,
                        savedSearchId: bucket.primarySearch?._id?.toString() || '',
                        tierBadge: planInfo.tierBadge || selectedTop[0].badgeLabel || 'Spotlight',
                        planName: planInfo.planName || 'Featured Spotlight',
                    }
                );

                if (mailRes?.success) {
                    emailsSent++;
                    const sentIds = selectedTop.map((p) => p._id);

                    // Update matched saved searches with cooldown timestamp + notified IDs
                    await Promise.all(
                        bucket.matchedSearches.map((s) => {
                            s.lastSpotlightNotifiedAt = now;
                            s.notifiedListingIds = appendNotifiedListingIds(s.notifiedListingIds || [], sentIds);
                            return s.save().catch(() => {});
                        })
                    );

                    if (bucket.primarySearch?.channels?.inApp !== false) {
                        const lead = selectedTop[0];
                        const notification = await Notification.create({
                            userId: bucket.userId,
                            type: 'saved_search_match',
                            title: `✨ Spotlight Match: ${lead.title}`,
                            message: `"${lead.title}" in ${lead.location} was spotlighted and matches your saved search "${bucket.primarySearch?.name || 'Saved Search'}".`,
                            listingId: lead._id,
                            meta: {
                                savedSearchId: bucket.primarySearch?._id,
                                category: 'property_alert',
                                spotlightOrderId: planInfo.orderId || null,
                                imageUrl: lead.image || null,
                            },
                        }).catch(() => null);
                        if (notification && io) {
                            io.to(bucket.userId.toString()).emit('notificationCreated', notification);
                        }
                    }
                }
            } catch (perUserErr) {
                console.warn(`Spotlight email dispatch failed for user ${bucket.userId}:`, perUserErr.message);
            }
        }

        // Notify property owner if interested subscribers were reached
        if (emailsSent > 0) {
            await Notification.create({
                userId: ownerUserId,
                type: 'platform_update',
                title: `Smart Spotlight Alerts Sent (${emailsSent})`,
                message: `UrbanSetu matched your spotlighted portfolio against active Saved Searches and sent curated alerts to ${emailsSent} high-intent buyer/renter${emailsSent === 1 ? '' : 's'}.`,
            }).catch(() => {});
        }

        return { emailsSent, matchedUsers: rankedUsers.length };
    } catch (error) {
        console.error('Error in triggerSpotlightAlertsForPromotedPortfolio:', error);
        return { emailsSent: 0, matchedUsers: 0, error: error.message };
    }
};

// 5. Intelligent Boosted Property Milestones & Peak Engagement Alerts (Views & Clicks)
const PROMOTED_VIEW_MILESTONES = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
const PROMOTED_CLICK_MILESTONES = [5, 10, 25, 50, 100, 250, 500, 1000];

export const evaluateAndNotifyPromotedMilestones = async (listingId, options = {}) => {
    const { triggerSource = 'view', app = null } = options;
    try {
        if (!listingId) return { notified: false };

        const listing = await Listing.findById(listingId).select(
            '_id name city state userRef viewCount imageUrls promotion'
        );
        if (!listing || !listing.userRef || !listing.promotion?.isPromoted) {
            return { notified: false, reason: 'not_promoted' };
        }

        const now = new Date();
        if (listing.promotion?.expiresAt && new Date(listing.promotion.expiresAt) <= now) {
            return { notified: false, reason: 'expired' };
        }

        const owner = await User.findById(listing.userRef).select('username email');
        if (!owner?.email) return { notified: false, reason: 'no_owner_email' };

        const views = Number(listing.viewCount || 0);
        const clicks = Number(listing.promotion?.clicks || 0);
        const impressions = Number(listing.promotion?.impressions || 0);
        const ctrPct = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : '0.0';
        const badgeLabel = listing.promotion?.badgeLabel || 'Spotlight';

        let alertPayload = null;

        // 1. Check Click Milestone (highest crossed un-notified milestone)
        if (triggerSource === 'click' || triggerSource === 'lead') {
            const notifiedClicks = new Set(listing.promotion?.notifiedClickMilestones || []);
            const crossedClicks = PROMOTED_CLICK_MILESTONES.filter((m) => clicks >= m && !notifiedClicks.has(m));
            if (crossedClicks.length > 0) {
                const highest = crossedClicks[crossedClicks.length - 1];
                // Atomically record milestone before sending to avoid duplicate emails under concurrent hits
                const updated = await Listing.findOneAndUpdate(
                    { _id: listing._id, 'promotion.notifiedClickMilestones': { $ne: highest } },
                    { $addToSet: { 'promotion.notifiedClickMilestones': { $each: crossedClicks } } },
                    { new: true }
                );
                if (updated) {
                    alertPayload = {
                        alertType: 'click_milestone',
                        headline: `🎯 ${highest} Unique Promoted Clicks Reached!`,
                        subheadline: `Your ${badgeLabel} boost on "${listing.name}" crossed ${highest} engaged clicks.`,
                        metricLabel: 'Unique Promoted Clicks',
                        metricValue: clicks,
                    };
                }
            }
        }

        // 2. Check View Milestone (if click milestone didn't already trigger in this hit)
        if (!alertPayload && triggerSource === 'view') {
            const notifiedViews = new Set(listing.promotion?.notifiedViewMilestones || []);
            const crossedViews = PROMOTED_VIEW_MILESTONES.filter((m) => views >= m && !notifiedViews.has(m));
            if (crossedViews.length > 0) {
                const highest = crossedViews[crossedViews.length - 1];
                const updated = await Listing.findOneAndUpdate(
                    { _id: listing._id, 'promotion.notifiedViewMilestones': { $ne: highest } },
                    { $addToSet: { 'promotion.notifiedViewMilestones': { $each: crossedViews } } },
                    { new: true }
                );
                if (updated) {
                    alertPayload = {
                        alertType: 'view_milestone',
                        headline: `📈 ${highest} Verified Views on Your Boosted Listing!`,
                        subheadline: `"${listing.name}" has reached ${views} unique views under ${badgeLabel}.`,
                        metricLabel: 'Verified Property Views',
                        metricValue: views,
                    };
                }
            }
        }

        // 3. Check 24h Peak Engagement Surge (at most once per 24 hours per property)
        const peakCooldownMs = 24 * 60 * 60 * 1000;
        const canSendPeak =
            !alertPayload &&
            (!listing.promotion?.peakAlertSentAt ||
                now.getTime() - new Date(listing.promotion.peakAlertSentAt).getTime() >= peakCooldownMs);

        let recentViews24h = 0;
        let recentClicks24h = 0;
        if (canSendPeak && (triggerSource === 'click' || triggerSource === 'view')) {
            const since24h = new Date(now.getTime() - peakCooldownMs);
            [recentViews24h, recentClicks24h] = await Promise.all([
                PropertyView.countDocuments({ propertyId: listing._id, createdAt: { $gte: since24h } }),
                PromotionEvent.countDocuments({ listingId: listing._id, eventType: 'click', createdAt: { $gte: since24h } }),
            ]);

            const isCtrPeak = impressions >= 20 && clicks >= 5 && Number(ctrPct) >= 20;
            const isVelocityPeak = recentClicks24h >= 5 || recentViews24h >= 15;

            if (isVelocityPeak || isCtrPeak) {
                const peakCutoff = new Date(now.getTime() - peakCooldownMs);
                const claimedPeak = await Listing.findOneAndUpdate(
                    {
                        _id: listing._id,
                        $or: [
                            { 'promotion.peakAlertSentAt': null },
                            { 'promotion.peakAlertSentAt': { $exists: false } },
                            { 'promotion.peakAlertSentAt': { $lte: peakCutoff } },
                        ],
                    },
                    { $set: { 'promotion.peakAlertSentAt': now } },
                    { new: true }
                );
                if (claimedPeak) {
                    alertPayload = {
                        alertType: 'peak_surge',
                        headline: isCtrPeak
                            ? `🔥 High CTR Peak (${ctrPct}%) on "${listing.name}"!`
                            : `🔥 Peak Visitor Surge on "${listing.name}"!`,
                        subheadline: `Strong momentum detected over the last 24 hours (${recentViews24h} views · ${recentClicks24h} clicks).`,
                        metricLabel: recentClicks24h >= 5 ? 'Clicks in Last 24h' : 'Views in Last 24h',
                        metricValue: recentClicks24h >= 5 ? recentClicks24h : recentViews24h,
                    };
                }
            }
        }

        if (!alertPayload) {
            return { notified: false };
        }

        const mailResult = await sendPromotedPropertyMilestoneEmail(
            owner.email,
            owner.username || 'Partner',
            {
                propertyId: listing._id,
                propertyName: listing.name,
                city: [listing.city, listing.state].filter(Boolean).join(', '),
                imageUrl: listing.imageUrls?.[0] || '',
                badgeLabel,
                views,
                clicks,
                impressions,
                ctrPct,
                recentViews24h,
                recentClicks24h,
                expiresAt: listing.promotion?.expiresAt || null,
                ...alertPayload,
            }
        );

        const notification = await Notification.create({
            userId: listing.userRef,
            type: 'platform_update',
            title: alertPayload.headline,
            message: `${alertPayload.subheadline} (${views} views · ${clicks} clicks · ${ctrPct}% CTR)`,
            listingId: listing._id,
        }).catch(() => null);

        const io = app?.get ? app.get('io') : null;
        if (notification && io) {
            io.to(listing.userRef.toString()).emit('notificationCreated', notification);
        }

        return { notified: Boolean(mailResult?.success), alertType: alertPayload.alertType };
    } catch (error) {
        console.warn('evaluateAndNotifyPromotedMilestones warning:', error?.message || error);
        return { notified: false, error: error.message };
    }
};
