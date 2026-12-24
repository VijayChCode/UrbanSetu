import mongoose from 'mongoose';
import SavedSearch from '../models/savedSearch.model.js';
import Listing from '../models/listing.model.js';
import { escapeRegex } from '../utils/regex.js';

const MAX_SAVED_SEARCHES_PER_USER = 25;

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
    andConditions.push({ regularPrice: priceRange });
  }

  if (criteria.bedrooms !== undefined && criteria.bedrooms > 0) {
    andConditions.push({ bedrooms: { $gte: Number(criteria.bedrooms) } });
  }
  if (criteria.bathrooms !== undefined && criteria.bathrooms > 0) {
    andConditions.push({ bathrooms: { $gte: Number(criteria.bathrooms) } });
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
        try {
          const query = buildSavedSearchListingQuery(search.criteria || {});
          const matchCount = await Listing.countDocuments(query);
          return { ...search, matchCount };
        } catch {
          return { ...search, matchCount: search.lastMatchCount || 0 };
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
    const { name, criteria: rawCriteria, frequency = 'daily', isActive = true } = req.body;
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

    const query = buildSavedSearchListingQuery(criteria);
    const matchCount = await Listing.countDocuments(query);

    const savedSearch = new SavedSearch({
      userId: req.user.id,
      name: resolvedName,
      criteria,
      frequency: normalizedFrequency,
      isActive: Boolean(isActive),
      lastMatchCount: matchCount
    });

    await savedSearch.save();

    res.status(201).json({
      success: true,
      message: 'Search saved! Alerts will be sent when new matching properties arrive.',
      savedSearch: {
        ...savedSearch.toObject(),
        matchCount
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

    const { name, frequency, isActive, criteria: rawCriteria } = req.body;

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
      }
    }

    const query = buildSavedSearchListingQuery(savedSearch.criteria);
    const matchCount = await Listing.countDocuments(query);
    savedSearch.lastMatchCount = matchCount;

    await savedSearch.save();

    res.status(200).json({
      success: true,
      message: 'Saved search updated successfully',
      savedSearch: {
        ...savedSearch.toObject(),
        matchCount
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
    const query = buildSavedSearchListingQuery(savedSearch.criteria || {});

    const [matches, total] = await Promise.all([
      Listing.find(query).sort({ createdAt: -1 }).limit(limit).lean(),
      Listing.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      matches,
      total
    });
  } catch (error) {
    next(error);
  }
};
