import jwt from 'jsonwebtoken';

// JWT configuration
const JWT_SECRET = process.env.JWT_TOKEN;
const ACCESS_TOKEN_EXPIRY = process.env.JWT_ACCESS_EXPIRE || '1d'; // Default 1 day instead of 15m for better socket stability
const REFRESH_TOKEN_EXPIRY = process.env.JWT_REFRESH_EXPIRE || '90d'; // Default 90 days — long-lived credential for silent renewal

export const ACCESS_TOKEN_MAX_AGE = 24 * 60 * 60 * 1000; // 1 day in ms
export const REFRESH_TOKEN_MAX_AGE = 90 * 24 * 60 * 60 * 1000; // 90 days in ms — matches refresh token JWT expiry

// Generate access token (short-lived)
export const generateAccessToken = (payload) => {
    // Payload should include: { id: userId, sessionId: sessionId }
    return jwt.sign(payload, JWT_SECRET, {
        expiresIn: ACCESS_TOKEN_EXPIRY,
        issuer: 'urbansetu',
        audience: 'urbansetu-users'
    });
};

// Generate refresh token (long-lived)
export const generateRefreshToken = (payload) => {
    // Payload should include: { id: userId, sessionId: sessionId }
    return jwt.sign(payload, JWT_SECRET, {
        expiresIn: REFRESH_TOKEN_EXPIRY,
        issuer: 'urbansetu',
        audience: 'urbansetu-refresh'
    });
};

// Verify access token
export const verifyAccessToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET, {
            issuer: 'urbansetu',
            audience: 'urbansetu-users'
        });
    } catch (error) {
        throw error;
    }
};

// Verify refresh token
export const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET, {
            issuer: 'urbansetu',
            audience: 'urbansetu-refresh'
        });
    } catch (error) {
        throw error;
    }
};

// Generate both tokens
export const generateTokenPair = (payload) => {
    return {
        accessToken: generateAccessToken(payload),
        refreshToken: generateRefreshToken(payload)
    };
};

// Set readable session_id cookie aligned with refresh token lifetime (90 days)
export const setSessionIdCookie = (res, sessionId) => {
    if (!sessionId) return;
    const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER;
    res.cookie('session_id', sessionId, {
        httpOnly: false,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        maxAge: REFRESH_TOKEN_MAX_AGE,
        path: '/'
    });
};

// Set secure cookies
export const setSecureCookies = (res, accessToken, refreshToken, sessionId = null) => {
    const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER;
    const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax', // Lax for dev (HTTP), None for prod (HTTPS)
        path: '/'
    };

    // Set access token cookie (matching ACCESS_TOKEN_EXPIRY)
    res.cookie('access_token', accessToken, {
        ...cookieOptions,
        maxAge: ACCESS_TOKEN_MAX_AGE
    });

    // Set refresh token cookie (long-lived)
    res.cookie('refresh_token', refreshToken, {
        ...cookieOptions,
        maxAge: REFRESH_TOKEN_MAX_AGE
    });

    if (sessionId) {
        setSessionIdCookie(res, sessionId);
    }
};

// Clear all auth cookies
export const clearAuthCookies = (res) => {
    const isProduction = process.env.NODE_ENV === 'production' || process.env.RENDER;
    const cookieOptions = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax', // Lax for dev (HTTP), None for prod (HTTPS)
        path: '/'
    };

    res.clearCookie('access_token', cookieOptions);
    res.clearCookie('refresh_token', cookieOptions);
    res.clearCookie('session_id', {
        httpOnly: false,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        path: '/'
    });
};
