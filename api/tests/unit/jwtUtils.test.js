import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  process.env.JWT_TOKEN = 'urbansetu-unit-test-jwt-secret-key-2026';
  process.env.NODE_ENV = 'test';
});

import {
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_MAX_AGE,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateTokenPair,
  setSessionIdCookie,
  setSecureCookies,
} from '../../utils/jwtUtils.js';

describe('jwtUtils', () => {
  const samplePayload = { id: '507f1f77bcf86cd799439011', sessionId: 'sess-abc-123' };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('generates and verifies an access token with issuer and audience', () => {
    const token = generateAccessToken(samplePayload);
    expect(typeof token).toBe('string');

    const decoded = verifyAccessToken(token);
    expect(decoded.id).toBe(samplePayload.id);
    expect(decoded.sessionId).toBe(samplePayload.sessionId);
    expect(decoded.iss).toBe('urbansetu');
    expect(decoded.aud).toBe('urbansetu-users');
  });

  it('generates and verifies a refresh token with refresh audience', () => {
    const token = generateRefreshToken(samplePayload);
    const decoded = verifyRefreshToken(token);
    expect(decoded.id).toBe(samplePayload.id);
    expect(decoded.sessionId).toBe(samplePayload.sessionId);
    expect(decoded.aud).toBe('urbansetu-refresh');
  });

  it('rejects refresh tokens passed to verifyAccessToken and tampered tokens', () => {
    const { accessToken, refreshToken } = generateTokenPair(samplePayload);
    expect(accessToken).not.toBe(refreshToken);
    expect(() => verifyAccessToken(refreshToken)).toThrow();
    expect(() => verifyRefreshToken(accessToken)).toThrow();
    expect(() => verifyAccessToken(`${accessToken}tampered`)).toThrow();
  });

  it('sets access_token, refresh_token, and session_id cookies with expected options', () => {
    const cookieMock = vi.fn();
    const res = { cookie: cookieMock };

    setSecureCookies(res, 'acc-tok', 'ref-tok', 'sess-99');

    expect(cookieMock).toHaveBeenCalledTimes(3);
    expect(cookieMock).toHaveBeenNthCalledWith(
      1,
      'access_token',
      'acc-tok',
      expect.objectContaining({
        httpOnly: true,
        maxAge: ACCESS_TOKEN_MAX_AGE,
        path: '/',
      })
    );
    expect(cookieMock).toHaveBeenNthCalledWith(
      2,
      'refresh_token',
      'ref-tok',
      expect.objectContaining({
        httpOnly: true,
        maxAge: REFRESH_TOKEN_MAX_AGE,
        path: '/',
      })
    );
    expect(cookieMock).toHaveBeenNthCalledWith(
      3,
      'session_id',
      'sess-99',
      expect.objectContaining({
        httpOnly: false,
        maxAge: REFRESH_TOKEN_MAX_AGE,
        path: '/',
      })
    );
  });

  it('does not set session_id cookie when sessionId is falsy', () => {
    const res = { cookie: vi.fn() };
    setSessionIdCookie(res, null);
    expect(res.cookie).not.toHaveBeenCalled();
  });
});
