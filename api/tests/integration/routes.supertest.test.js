import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.hoisted(() => {
  process.env.JWT_TOKEN = 'urbansetu-supertest-secret-key-2026';
  process.env.NODE_ENV = 'test';
});

import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const {
  mockUserFindById,
  mockUserFindOneAndUpdate,
  mockUserFindByIdAndUpdate,
  mockSavedSearchFind,
  mockSavedSearchCountDocuments,
  mockListingCountDocuments,
  mockSaveFn,
} = vi.hoisted(() => ({
  mockUserFindById: vi.fn(),
  mockUserFindOneAndUpdate: vi.fn().mockResolvedValue(null),
  mockUserFindByIdAndUpdate: vi.fn().mockResolvedValue(null),
  mockSavedSearchFind: vi.fn(),
  mockSavedSearchCountDocuments: vi.fn(),
  mockListingCountDocuments: vi.fn(),
  mockSaveFn: vi.fn(),
}));

vi.mock('../../models/user.model.js', () => ({
  default: {
    findById: mockUserFindById,
    findOneAndUpdate: mockUserFindOneAndUpdate,
    findByIdAndUpdate: mockUserFindByIdAndUpdate,
  },
}));

vi.mock('../../models/savedSearch.model.js', () => {
  function MockSavedSearch(doc) {
    this.doc = { _id: 'new-saved-id', ...doc, notifiedListingIds: [] };
    this.save = mockSaveFn.mockResolvedValue(this.doc);
    this.toObject = () => ({ ...this.doc });
  }
  MockSavedSearch.find = mockSavedSearchFind;
  MockSavedSearch.countDocuments = mockSavedSearchCountDocuments;
  return { default: MockSavedSearch };
});

vi.mock('../../models/listing.model.js', () => ({
  default: {
    countDocuments: mockListingCountDocuments,
    find: vi.fn(),
  },
}));

vi.mock('../../utils/emailService.js', () => ({ sendSearchAlertEmail: vi.fn() }));
vi.mock('../../controllers/notification.controller.js', () => ({ createNotification: vi.fn() }));

import savedSearchRouter from '../../routes/savedSearch.route.js';

const buildTestApp = () => {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/saved-searches', savedSearchRouter);
  app.use((err, req, res, _next) => {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Internal Server Error',
    });
  });
  return app;
};

describe('SavedSearch Express Router Integration (Supertest)', () => {
  const userId = '507f1f77bcf86cd799439011';
  const sessionId = 'active-session-01';
  let app;
  let validToken;

  beforeEach(() => {
    vi.clearAllMocks();
    app = buildTestApp();
    validToken = jwt.sign({ id: userId, sessionId }, process.env.JWT_TOKEN, { expiresIn: '1h' });
  });

  it('returns 401 when Authorization header and access_token cookie are absent', async () => {
    const res = await request(app).get('/api/saved-searches');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Access token not found/i);
  });

  it('returns 401 when sessionId in JWT has been revoked from user.activeSessions', async () => {
    mockUserFindById.mockResolvedValue({
      _id: userId,
      status: 'active',
      activeSessions: [{ sessionId: 'other-session' }],
    });

    const res = await request(app)
      .get('/api/saved-searches')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/Session invalid or revoked/i);
  });

  it('returns 403 when authenticated user account is suspended', async () => {
    mockUserFindById.mockResolvedValue({
      _id: userId,
      status: 'suspended',
      activeSessions: [{ sessionId }],
    });

    const res = await request(app)
      .get('/api/saved-searches')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/suspended/i);
  });

  it('returns 200 with enriched saved searches for an authenticated active user', async () => {
    mockUserFindById.mockResolvedValue({
      _id: userId,
      status: 'active',
      activeSessions: [{ sessionId }],
    });

    mockSavedSearchFind.mockReturnValue({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([
          {
            _id: 'ss-1',
            name: '2 BHK in Warangal',
            isActive: true,
            criteria: { city: 'Warangal', type: 'rent', bedrooms: 2 },
            notifiedListingIds: ['l-1'],
            createdAt: new Date('2026-12-20T00:00:00Z'),
          },
        ]),
      }),
    });
    mockListingCountDocuments.mockResolvedValueOnce(12).mockResolvedValueOnce(3);

    const res = await request(app)
      .get('/api/saved-searches')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.savedSearches).toHaveLength(1);
    expect(res.body.savedSearches[0]).toMatchObject({
      _id: 'ss-1',
      matchCount: 12,
      newMatchCount: 3,
      notifiedCount: 1,
    });
  });

  it('creates a new saved search on POST /api/saved-searches and returns 201', async () => {
    mockUserFindById.mockResolvedValue({
      _id: userId,
      status: 'active',
      activeSessions: [{ sessionId }],
    });
    mockSavedSearchCountDocuments.mockResolvedValue(1);
    mockListingCountDocuments.mockResolvedValue(5);

    const res = await request(app)
      .post('/api/saved-searches')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        criteria: { city: 'Hyderabad', type: 'sale', minPrice: 3000000 },
        frequency: 'daily',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.savedSearch.matchCount).toBe(5);
    expect(res.body.savedSearch.name).toContain('Hyderabad');
  });
});
