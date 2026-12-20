import crypto from 'crypto';
import User from '../models/user.model.js';

/**
 * Generates a URL-safe random token unique per user/year for Flashback links.
 */
export const generateYearInReviewToken = () => crypto.randomBytes(9).toString('base64url'); // 12 URL-safe chars

/**
 * Reads a stored token for a specific year from either a Mongoose Map or plain object.
 */
export const readYearInReviewToken = (user, year) => {
    if (!user?.yearInReviewTokens) return null;
    const yearStr = String(year);
    const val =
        user.yearInReviewTokens instanceof Map
            ? user.yearInReviewTokens.get(yearStr)
            : user.yearInReviewTokens[yearStr];
    return typeof val === 'string' && val.trim() ? val.trim() : null;
};

/**
 * Atomically retrieves an existing token or creates & persists a new one for (userId, year).
 * Safe against concurrent requests returning different tokens.
 */
export const getOrCreateYearInReviewToken = async (userId, year) => {
    if (!userId || !year) return null;
    const yearStr = String(year);
    const fieldPath = `yearInReviewTokens.${yearStr}`;

    const existingUser = await User.findById(userId).select('yearInReviewTokens').lean();
    if (!existingUser) return null;

    const existingToken = readYearInReviewToken(existingUser, yearStr);
    if (existingToken) return existingToken;

    const candidate = generateYearInReviewToken();
    const updated = await User.findOneAndUpdate(
        {
            _id: userId,
            $or: [
                { [fieldPath]: { $exists: false } },
                { [fieldPath]: null },
                { [fieldPath]: '' }
            ]
        },
        { $set: { [fieldPath]: candidate } },
        { new: true, projection: { yearInReviewTokens: 1 } }
    ).lean();

    if (updated) {
        return readYearInReviewToken(updated, yearStr) || candidate;
    }

    // Another concurrent request created the token first — re-read and return it
    const refreshed = await User.findById(userId).select('yearInReviewTokens').lean();
    return readYearInReviewToken(refreshed, yearStr) || candidate;
};

/**
 * Builds the frontend Flashback route for a user or admin.
 */
export const buildYearInReviewRoute = (year, token, isAdmin = false) => {
    const prefix = isAdmin ? '/admin/year' : '/user/year';
    const safeToken = token ? encodeURIComponent(String(token)) : '';
    return safeToken ? `${prefix}/${year}/${safeToken}` : `${prefix}/${year}`;
};
