import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockSavedSearchConstructor, mockListingCountDocuments } = vi.hoisted(() => {
  const countDocuments = vi.fn();
  const saveFn = vi.fn();
  const toObjectFn = vi.fn();

  function MockSavedSearch(doc) {
    this.doc = { _id: 'saved-123', ...doc, notifiedListingIds: doc.notifiedListingIds || [] };
    this.save = saveFn.mockResolvedValue(this.doc);
    this.toObject = toObjectFn.mockImplementation(() => ({ ...this.doc }));
  }
  MockSavedSearch.countDocuments = countDocuments;
  MockSavedSearch.find = vi.fn();

  return {
    mockSavedSearchConstructor: MockSavedSearch,
    mockListingCountDocuments: vi.fn(),
  };
});

vi.mock('../../models/savedSearch.model.js', () => ({
  default: mockSavedSearchConstructor,
}));

vi.mock('../../models/listing.model.js', () => ({
  default: {
    countDocuments: mockListingCountDocuments,
    find: vi.fn(),
  },
}));

vi.mock('../../models/user.model.js', () => ({ default: {} }));
vi.mock('../../utils/emailService.js', () => ({ sendSearchAlertEmail: vi.fn() }));
vi.mock('../../controllers/notification.controller.js', () => ({ createNotification: vi.fn() }));

import {
  normalizeSearchCriteria,
  appendNotifiedListingIds,
  buildSavedSearchListingQuery,
  createSavedSearch,
} from '../../controllers/savedSearch.controller.js';

describe('savedSearch.controller', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes raw criteria fields and sanitizes invalid values', () => {
    const normalized = normalizeSearchCriteria({
      searchTerm: '  Gated Villa ',
      city: ' Warangal ',
      type: 'invalid-type',
      minPrice: '15000',
      maxPrice: '-50',
      bedrooms: '3',
      parking: 'true',
      furnished: false,
      offer: true,
    });

    expect(normalized).toEqual({
      searchTerm: 'Gated Villa',
      location: 'Warangal',
      city: 'Warangal',
      state: '',
      type: 'all',
      minPrice: 15000,
      maxPrice: undefined,
      bedrooms: 3,
      bathrooms: undefined,
      parking: true,
      furnished: false,
      offer: true,
      minArea: undefined,
      propertyType: undefined,
    });
  });

  it('deduplicates and caps notified listing IDs at 200 entries', () => {
    const initial = Array.from({ length: 198 }, (_, i) => `id-${i}`);
    const appended = appendNotifiedListingIds(initial, ['id-10', 'id-198', 'id-199', 'id-200', 'id-201']);

    expect(appended).toHaveLength(200);
    expect(appended[0]).toBe('id-2');
    expect(appended[appended.length - 1]).toBe('id-201');
  });

  it('builds a MongoDB query honoring public visibility, availability, type, bedrooms, and offer pricing', () => {
    const query = buildSavedSearchListingQuery({
      type: 'rent',
      city: 'Hyderabad',
      minPrice: 10000,
      maxPrice: 30000,
      bedrooms: 2,
      furnished: true,
    });

    expect(Array.isArray(query.$and)).toBe(true);
    expect(query.$and).toContainEqual({ type: 'rent' });
    expect(query.$and).toContainEqual({ bedrooms: { $gte: 2 } });
    expect(query.$and).toContainEqual({ furnished: true });
    expect(query.$and.some((cond) => Array.isArray(cond.$or) && cond.$or.some((b) => b.offer === true))).toBe(true);
  });

  it('rejects createSavedSearch with 400 when no meaningful filter is provided', async () => {
    const req = { user: { id: 'u1' }, body: { criteria: { type: 'all' } } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await createSavedSearch(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false })
    );
  });

  it('enforces the 25-saved-search limit per user', async () => {
    mockSavedSearchConstructor.countDocuments.mockResolvedValue(25);
    const req = { user: { id: 'u1' }, body: { criteria: { city: 'Warangal', type: 'rent' } } };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await createSavedSearch(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toMatch(/25/);
  });

  it('creates a saved search with auto-generated name and returns 201', async () => {
    mockSavedSearchConstructor.countDocuments.mockResolvedValue(2);
    mockListingCountDocuments.mockResolvedValue(6);

    const req = {
      user: { id: 'u1' },
      body: {
        criteria: { city: 'Warangal', type: 'rent', bedrooms: 2 },
        frequency: 'instant',
      },
    };
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();

    await createSavedSearch(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        savedSearch: expect.objectContaining({
          name: '2 BHK Rentals in Warangal',
          frequency: 'instant',
          matchCount: 6,
        }),
      })
    );
  });
});
