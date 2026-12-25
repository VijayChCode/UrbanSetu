import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRateLimiter } from '../../middleware/rateLimiter.js';

describe('createRateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows requests up to maxAttempts and returns 429 error on excess', () => {
    const limiter = createRateLimiter(60_000, 3, 'Too many test requests');
    const req = { ip: '10.0.0.1', path: '/api/test-limit-1' };
    const res = {};
    const next = vi.fn();

    limiter(req, res, next);
    limiter(req, res, next);
    limiter(req, res, next);

    expect(next).toHaveBeenCalledTimes(3);
    expect(next).toHaveBeenNthCalledWith(1);
    expect(next).toHaveBeenNthCalledWith(2);
    expect(next).toHaveBeenNthCalledWith(3);

    limiter(req, res, next);
    expect(next).toHaveBeenCalledTimes(4);
    const errArg = next.mock.calls[3][0];
    expect(errArg).toBeInstanceOf(Error);
    expect(errArg.statusCode).toBe(429);
    expect(errArg.message).toBe('Too many test requests');
  });

  it('tracks counters independently across distinct paths and IPs', () => {
    const limiter = createRateLimiter(60_000, 1, 'Blocked');
    const next = vi.fn();

    limiter({ ip: '10.0.0.2', path: '/api/path-a' }, {}, next);
    limiter({ ip: '10.0.0.2', path: '/api/path-b' }, {}, next);
    limiter({ ip: '10.0.0.3', path: '/api/path-a' }, {}, next);

    expect(next).toHaveBeenCalledTimes(3);
    expect(next.mock.calls.every((call) => call.length === 0)).toBe(true);
  });

  it('resets the counter cleanly once the window expires', () => {
    const limiter = createRateLimiter(10_000, 1, 'Slow down');
    const req = { ip: '10.0.0.4', path: '/api/test-expiry' };
    const next = vi.fn();

    limiter(req, {}, next);
    limiter(req, {}, next);
    expect(next.mock.calls[1][0]?.statusCode).toBe(429);

    vi.advanceTimersByTime(10_001);
    limiter(req, {}, next);
    expect(next).toHaveBeenCalledTimes(3);
    expect(next.mock.calls[2]).toEqual([]);
  });
});
