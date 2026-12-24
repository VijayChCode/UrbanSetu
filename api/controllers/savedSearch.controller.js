import mongoose from 'mongoose';
import SavedSearch from '../models/savedSearch.model.js';
import Listing from '../models/listing.model.js';
import Notification from '../models/notification.model.js';
import User from '../models/user.model.js';
import { sendSearchAlertEmail } from '../utils/emailService.js';
import { escapeRegex } from '../utils/regex.js';

const MAX_SAVED_SEARCHES_PER_USER = 25;
const MAX_TRACKED_NOTIFIED_IDS = 200;

const sanitizeChannels = (raw) => {
  if (!raw || typeof raw !== 'object') return undefined;
  return {
    email: raw.email !== false,
    inApp: raw.inApp !== false
  };
};

const sanitizeQuietHours = (raw) => {
  if (!raw || typeof raw !== 'object') return undefined;
  const start = Number(raw.startHour);
  const end = Number(raw.endHour);
  return {
    enabled: Boolean(raw.enabled),
    startHour: Number.isInteger(start) && start >= 0 && start <= 23 ? start : 22,
    endHour: Number.isInteger(end) && end >= 0 && end <= 23 ? end : 8
  };
};

export const appendNotifiedListingIds = (existing = [], newIds = []) => {
  const seen = new Set(existing.map((id) => id.toString()));
  const merged = [...existing];
  for (const id of newIds) {
    const str = id.toString();
    if (!seen.has(str)) {
      seen.add(str);
      merged.push(id);
    }
  }
  return merged.slice(-MAX_TRACKED_NOTIFIED_IDS);
};

/**
 * Normalizes raw search criteria from query params or request body into schema shape.
 */
export const normalizeSearchCriteria = (raw = {}) => {
  const cleanStr = (val) => (typeof val === 'string' && val !== 'undefined' ? val.trim() : '');
  const toNumOrUndef = (val) => {
    if (val === undefined || val === null || val === '') return undefined;
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const toBool = (val) => val === true || val === 'true';

  const searchTerm = cleanStr(raw.searchTerm);
  const city = cleanStr(raw.city);
  const state = cleanStr(raw.state);
  const location = cleanStr(raw.location) || city || state || '';
  const type = ['sale', 'rent', 'all'].includes(raw.type) ? raw.type : 'all';

  return {
    searchTerm,
    location,
    city,
    state,
    type,
    minPrice: toNumOrUndef(raw.minPrice),
    maxPrice: toNumOrUndef(raw.maxPrice),
    bedrooms: toNumOrUndef(raw.bedrooms),
    bathrooms: toNumOrUndef(raw.bathrooms),
    parking: toBool(raw.parking),
    furnished: toBool(raw.furnished),
    offer: toBool(raw.offer),
    minArea: toNumOrUndef(raw.minArea),
    propertyType: cleanStr(raw.propertyType) || undefined
  };
};

/**
 * Checks whether at least one meaningful filter or keyword exists in criteria.
 */
const hasMeaningfulCriteria = (c) => Boolean(
  c.searchTerm ||
  c.location ||
  c.city ||
  c.state ||
  (c.type && c.type !== 'all') ||
  c.minPrice !== undefined ||
  c.maxPrice !== undefined ||
  c.bedrooms !== undefined ||
  c.bathrooms !== undefined ||
  c.parking ||
  c.furnished ||
  c.offer ||
  c.minArea !== undefined ||
  c.propertyType
);

/**
 * Builds a Listing Mongoose filter query from a SavedSearch criteria object.
 * Used both for live previews and automated email alerts.
 */
export const buildSavedSearchListingQuery = (criteria = {}, extraFilters = {}) => {
  const andConditions = [
    {
      $or: [
        { visibility: 'public' },
        { visibility: { $exists: false } }
      ]
    },
    {
      $or: [
        { availabilityStatus: 'available' },
        { availabilityStatus: { $exists: false } },
        { availabilityStatus: null }
      ]
    }
  ];

  if (extraFilters.since) {
    andConditions.push({ createdAt: { $gt: extraFilters.since } });
  }
  if (extraFilters.verifiedOnly) {
    andConditions.push({ isVerified: true });
  }
  if (extraFilters.listingId) {
    andConditions.push({ _id: extraFilters.listingId });
  }
  if (Array.isArray(extraFilters.excludeListingIds) && extraFilters.excludeListingIds.length > 0) {
    andConditions.push({ _id: { $nin: extraFilters.excludeListingIds } });
  }

  if (criteria.type && ['sale', 'rent'].includes(criteria.type)) {
    andConditions.push({ type: criteria.type });
  }

  if (criteria.searchTerm) {
    const escaped = escapeRegex(criteria.searchTerm);
    andConditions.push({
      $or: [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { address: { $regex: escaped, $options: 'i' } },
        { landmark: { $regex: escaped, $options: 'i' } },
        { city: { $regex: escaped, $options: 'i' } },
        { state: { $regex: escaped, $options: 'i' } }
      ]
    });
  }

  if (criteria.city) {
    andConditions.push({ city: { $regex: escapeRegex(criteria.city), $options: 'i' } });
  } else if (criteria.location && criteria.location !== criteria.state) {
    const locRegex = escapeRegex(criteria.location);
    andConditions.push({
      $or: [
        { city: { $regex: locRegex, $options: 'i' } },
        { landmark: { $regex: locRegex, $options: 'i' } },
        { address: { $regex: locRegex, $options: 'i' } },
        { state: { $regex: locRegex, $options: 'i' } }
      ]
    });
  }

  if (criteria.state) {
    andConditions.push({ state: { $regex: escapeRegex(criteria.state), $options: 'i' } });
  }

  if (criteria.minPrice !== undefined || criteria.maxPrice !== undefined) {
    const priceRange = {};
    if (criteria.minPrice !== undefined) priceRange.$gte = Number(criteria.minPrice);
    if (criteria.maxPrice !== undefined) priceRange.$lte = Number(criteria.maxPrice);

    // Match effective price (discountPrice when offer is active and > 0, else regularPrice)
    andConditions.push({
      $or: [
        { offer: true, discountPrice: { ...priceRange, $gt: 0 } },
        {
          $or: [{ offer: { $ne: true } }, { discountPrice: { $lte: 0 } }, { discountPrice: { $exists: false } }],
          regularPrice: priceRange
        }
      ]
    });
  }

  if (criteria.bedrooms !== undefined && criteria.bedrooms > 0) {
    andConditions.push({ bedrooms: { $gte: Number(criteria.bedrooms) } });
  }
  if (criteria.bathrooms !== undefined && criteria.bathrooms > 0) {
    andConditions.push({ bathrooms: { $gte: Number(criteria.bathrooms) } });
  }
  if (criteria.minArea !== undefined && criteria.minArea > 0) {
    andConditions.push({ area: { $gte: Number(criteria.minArea) } });
  }
  if (criteria.propertyType) {
    const typeRegex = escapeRegex(criteria.propertyType);
    andConditions.push({
      $or: [
        { name: { $regex: typeRegex, $options: 'i' } },
        { description: { $regex: typeRegex, $options: 'i' } }
      ]
    });
  }
  if (criteria.parking) andConditions.push({ parking: true });
  if (criteria.furnished) andConditions.push({ furnished: true });
  if (criteria.offer) andConditions.push({ offer: true });

  return andConditions.length > 0 ? { $and: andConditions } : {};
};

const generateDefaultSearchName = (c) => {
  const parts = [];
  if (c.bedrooms) parts.push(`${c.bedrooms} BHK`);
  if (c.type && c.type !== 'all') parts.push(c.type === 'rent' ? 'Rentals' : 'Homes for Sale');
  else parts.push('Properties');
  if (c.city || c.location || c.state) {
    parts.push(`in ${c.city || c.location || c.state}`);
  } else if (c.searchTerm) {
    parts.push(`matching "${c.searchTerm.slice(0, 24)}"`);
  }
  return parts.join(' ').slice(0, 80);
};

// GET /api/saved-searches
export const getSavedSearches = async (req, res, next) => {
  try {
    const searches = await SavedSearch.find({ userId: req.user.id })
      .sort({ isActive: -1, updatedAt: -1 })
      .lean();

    const enriched = await Promise.all(
      searches.map(async (search) => {
        const { notifiedListingIds = [], ...rest } = search;
        const sinceDate = search.lastAlertSentAt || search.createdAt;
        try {
          const baseQuery = buildSavedSearchListingQuery(search.criteria || {});
          const newQuery = buildSavedSearchListingQuery(search.criteria || {}, {
            verifiedOnly: true,
            since: sinceDate,
            excludeListingIds: notifiedListingIds
          });
          const [matchCount, newMatchCount] = await Promise.all([
            Listing.countDocuments(baseQuery),
            Listing.countDocuments(newQuery)
          ]);
          return {
            ...rest,
            channels: rest.channels || { email: true, inApp: true },
            quietHours: rest.quietHours || { enabled: false, startHour: 22, endHour: 8 },
            matchCount,
            newMatchCount,
            notifiedCount: notifiedListingIds.length
          };
        } catch {
          return {
            ...rest,
            channels: rest.channels || { email: true, inApp: true },
            quietHours: rest.quietHours || { enabled: false, startHour: 22, endHour: 8 },
            matchCount: search.lastMatchCount || 0,
            newMatchCount: 0,
            notifiedCount: notifiedListingIds.length
          };
        }
      })
    );

    res.status(200).json({
      success: true,
      savedSearches: enriched
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/saved-searches
export const createSavedSearch = async (req, res, next) => {
  try {
    const {
      name,
      criteria: rawCriteria,
      frequency = 'daily',
      isActive = true,
      channels: rawChannels,
      quietHours: rawQuietHours
    } = req.body;
    const criteria = normalizeSearchCriteria(rawCriteria);

    if (!hasMeaningfulCriteria(criteria)) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one search filter or keyword before saving a search.'
      });
    }

    const existingCount = await SavedSearch.countDocuments({ userId: req.user.id });
    if (existingCount >= MAX_SAVED_SEARCHES_PER_USER) {
      return res.status(400).json({
        success: false,
        message: `You can save up to ${MAX_SAVED_SEARCHES_PER_USER} searches. Please remove an older saved search first.`
      });
    }

    const allowedFrequencies = ['daily', 'weekly', 'instant'];
    const normalizedFrequency = allowedFrequencies.includes(frequency) ? frequency : 'daily';
    const resolvedName = (typeof name === 'string' && name.trim())
      ? name.trim().slice(0, 80)
      : generateDefaultSearchName(criteria);

    const channels = sanitizeChannels(rawChannels) || { email: true, inApp: true };
    const quietHours = sanitizeQuietHours(rawQuietHours) || { enabled: false, startHour: 22, endHour: 8 };

    const query = buildSavedSearchListingQuery(criteria);
    const matchCount = await Listing.countDocuments(query);

    const savedSearch = new SavedSearch({
      userId: req.user.id,
      name: resolvedName,
      criteria,
      frequency: normalizedFrequency,
      channels,
      quietHours,
      isActive: Boolean(isActive),
      lastMatchCount: matchCount
    });

    await savedSearch.save();

    const { notifiedListingIds = [], ...savedObj } = savedSearch.toObject();

    res.status(201).json({
      success: true,
      message: 'Search saved! Alerts will be sent when new matching properties arrive.',
      savedSearch: {
        ...savedObj,
        matchCount,
        newMatchCount: 0,
        notifiedCount: notifiedListingIds.length
      }
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/saved-searches/:id
export const updateSavedSearch = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid saved search ID' });
    }

    const savedSearch = await SavedSearch.findOne({ _id: id, userId: req.user.id });
    if (!savedSearch) {
      return res.status(404).json({ success: false, message: 'Saved search not found' });
    }

    const { name, frequency, isActive, criteria: rawCriteria, channels: rawChannels, quietHours: rawQuietHours } = req.body;

    if (typeof name === 'string' && name.trim()) {
      savedSearch.name = name.trim().slice(0, 80);
    }
    if (['daily', 'weekly', 'instant'].includes(frequency)) {
      savedSearch.frequency = frequency;
    }
    if (typeof isActive === 'boolean') {
      savedSearch.isActive = isActive;
    }
    if (rawCriteria && typeof rawCriteria === 'object') {
      const normalized = normalizeSearchCriteria(rawCriteria);
      if (hasMeaningfulCriteria(normalized)) {
        savedSearch.criteria = normalized;
      } else {
        return res.status(400).json({
          success: false,
          message: 'At least one search filter or keyword is required.'
        });
      }
    }
    const nextChannels = sanitizeChannels(rawChannels);
    if (nextChannels) {
      savedSearch.channels = nextChannels;
    }
    const nextQuietHours = sanitizeQuietHours(rawQuietHours);
    if (nextQuietHours) {
      savedSearch.quietHours = nextQuietHours;
    }

    const sinceDate = savedSearch.lastAlertSentAt || savedSearch.createdAt;
    const query = buildSavedSearchListingQuery(savedSearch.criteria);
    const newQuery = buildSavedSearchListingQuery(savedSearch.criteria, {
      verifiedOnly: true,
      since: sinceDate,
      excludeListingIds: savedSearch.notifiedListingIds || []
    });
    const [matchCount, newMatchCount] = await Promise.all([
      Listing.countDocuments(query),
      Listing.countDocuments(newQuery)
    ]);
    savedSearch.lastMatchCount = matchCount;

    await savedSearch.save();

    const { notifiedListingIds = [], ...savedObj } = savedSearch.toObject();

    res.status(200).json({
      success: true,
      message: 'Saved search updated successfully',
      savedSearch: {
        ...savedObj,
        channels: savedObj.channels || { email: true, inApp: true },
        quietHours: savedObj.quietHours || { enabled: false, startHour: 22, endHour: 8 },
        matchCount,
        newMatchCount,
        notifiedCount: notifiedListingIds.length
      }
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/saved-searches/:id
export const deleteSavedSearch = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid saved search ID' });
    }

    const deleted = await SavedSearch.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Saved search not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Saved search removed successfully'
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/saved-searches/:id/matches
export const getSavedSearchMatches = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid saved search ID' });
    }

    const savedSearch = await SavedSearch.findOne({ _id: id, userId: req.user.id }).lean();
    if (!savedSearch) {
      return res.status(404).json({ success: false, message: 'Saved search not found' });
    }

    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const onlyNew = req.query.onlyNew === 'true';
    const sortParam = req.query.sort || 'newest';

    const sortSpec = sortParam === 'price_asc'
      ? { regularPrice: 1, createdAt: -1 }
      : sortParam === 'price_desc'
        ? { regularPrice: -1, createdAt: -1 }
        : { createdAt: -1 };

    const extraFilters = onlyNew
      ? {
          verifiedOnly: true,
          since: savedSearch.lastAlertSentAt || savedSearch.createdAt,
          excludeListingIds: savedSearch.notifiedListingIds || []
        }
      : {};

    const query = buildSavedSearchListingQuery(savedSearch.criteria || {}, extraFilters);
    const allQuery = buildSavedSearchListingQuery(savedSearch.criteria || {});
    const newQuery = buildSavedSearchListingQuery(savedSearch.criteria || {}, {
      verifiedOnly: true,
      since: savedSearch.lastAlertSentAt || savedSearch.createdAt,
      excludeListingIds: savedSearch.notifiedListingIds || []
    });

    const [matches, total, newCount] = await Promise.all([
      Listing.find(query).sort(sortSpec).limit(limit).lean(),
      Listing.countDocuments(allQuery),
      Listing.countDocuments(newQuery)
    ]);

    res.status(200).json({
      success: true,
      matches,
      total,
      newCount
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/saved-searches/:id/check-now
export const checkSavedSearchNow = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid saved search ID' });
    }

    const savedSearch = await SavedSearch.findOne({ _id: id, userId: req.user.id });
    if (!savedSearch) {
      return res.status(404).json({ success: false, message: 'Saved search not found' });
    }

    const dispatchAlert = req.body?.dispatchAlert !== false;
    const sinceDate = savedSearch.lastAlertSentAt || savedSearch.createdAt;
    const newQuery = buildSavedSearchListingQuery(savedSearch.criteria || {}, {
      verifiedOnly: true,
      since: sinceDate,
      excludeListingIds: savedSearch.notifiedListingIds || []
    });
    const allQuery = buildSavedSearchListingQuery(savedSearch.criteria || {});

    const [newMatches, totalMatches] = await Promise.all([
      Listing.find(newQuery).sort({ createdAt: -1 }).limit(12).lean(),
      Listing.countDocuments(allQuery)
    ]);

    let sentEmail = false;
    let sentInApp = false;

    if (dispatchAlert && newMatches.length > 0) {
      const channels = savedSearch.channels || { email: true, inApp: true };
      const user = await User.findById(req.user.id).select('username email');

      if (channels.email !== false && user?.email) {
        const propData = newMatches.slice(0, 5).map((p) => ({
          _id: p._id,
          title: p.name,
          location: `${p.city}, ${p.state}`,
          price: p.offer && p.discountPrice > 0 ? p.discountPrice : p.regularPrice,
          regularPrice: p.regularPrice,
          offer: Boolean(p.offer),
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          area: p.area,
          isVerified: Boolean(p.isVerified),
          type: p.type,
          image: p.imageUrls?.[0]
        }));

        await sendSearchAlertEmail(user.email, user.username || 'User', savedSearch.criteria || {}, propData, {
          searchName: savedSearch.name,
          frequency: savedSearch.frequency,
          totalMatches: newMatches.length,
          triggerType: 'manual',
          savedSearchId: savedSearch._id.toString()
        });
        sentEmail = true;
      }

      if (channels.inApp !== false) {
        const topMatch = newMatches[0];
        const notification = await Notification.create({
          userId: req.user.id,
          type: 'saved_search_match',
          title: `${newMatches.length} New ${newMatches.length === 1 ? 'Match' : 'Matches'}: ${savedSearch.name}`,
          message: newMatches.length === 1
            ? `"${topMatch.name}" in ${topMatch.city} matches your saved search "${savedSearch.name}".`
            : `${newMatches.length} new verified properties including "${topMatch.name}" match "${savedSearch.name}".`,
          listingId: topMatch._id,
          meta: {
            savedSearchId: savedSearch._id,
            imageUrl: topMatch.imageUrls?.[0] || null,
            category: 'property_alert',
            actions: [{ title: '🔍 View Match', identifier: 'view_listing' }]
          }
        });
        const io = req.app.get('io');
        if (io) io.to(req.user.id.toString()).emit('notificationCreated', notification);
        sentInApp = true;
      }

      savedSearch.notifiedListingIds = appendNotifiedListingIds(
        savedSearch.notifiedListingIds || [],
        newMatches.map((m) => m._id)
      );
      savedSearch.lastAlertSentAt = new Date();
      savedSearch.lastAlertMatchCount = newMatches.length;
      savedSearch.alertsSentCount = (savedSearch.alertsSentCount || 0) + 1;
    }

    savedSearch.lastMatchCount = totalMatches;
    await savedSearch.save();

    const { notifiedListingIds = [], ...savedObj } = savedSearch.toObject();

    res.status(200).json({
      success: true,
      newMatchesCount: newMatches.length,
      totalMatches,
      sentEmail,
      sentInApp,
      matches: newMatches,
      savedSearch: {
        ...savedObj,
        matchCount: totalMatches,
        newMatchCount: sentEmail || sentInApp ? 0 : newMatches.length,
        notifiedCount: notifiedListingIds.length
      }
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/saved-searches/bulk-toggle
export const bulkToggleSavedSearches = async (req, res, next) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive boolean is required' });
    }

    const result = await SavedSearch.updateMany(
      { userId: req.user.id },
      { $set: { isActive } }
    );

    res.status(200).json({
      success: true,
      isActive,
      modifiedCount: result.modifiedCount ?? 0,
      message: isActive ? 'All saved search alerts enabled' : 'All saved search alerts paused'
    });
  } catch (error) {
    next(error);
  }
};
