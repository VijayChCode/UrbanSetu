import { describe, it, expect, vi } from 'vitest';

vi.mock('../../models/listing.model.js', () => ({ default: {} }));

import realTimeDataService from '../../services/realTimeDataService.js';

describe('RealTimeDataService POI & Transit Scoring', () => {
  it('computes accurate Haversine distance and travel ETAs', () => {
    // Hyderabad to Warangal (~130-145 km straight line)
    const dist = realTimeDataService.calculateDistance(17.385, 78.4867, 17.9689, 79.5941);
    expect(dist).toBeGreaterThan(125);
    expect(dist).toBeLessThan(145);

    expect(realTimeDataService.calculateDistance(17.385, 78.4867, 17.385, 78.4867)).toBe(0);

    const eta = realTimeDataService.estimateTravelTimes(2.0);
    expect(eta.walkMinutes).toBeGreaterThan(15);
    expect(eta.driveMinutes).toBeGreaterThan(0);
    expect(eta.driveMinutes).toBeLessThan(eta.walkMinutes);
  });

  it('computes Rider\'s Paradise Transit Score for dense multi-modal transit access', () => {
    const stations = [
      { name: 'Central Metro Station', mode: 'metro', distance: 0.25, walkMinutes: 3 },
      { name: 'Main Bus Terminal', mode: 'bus', distance: 0.4, walkMinutes: 5 },
      { name: 'City Rail Junction', mode: 'rail', distance: 1.4, driveMinutes: 4 },
      { name: 'Ring Road Bus Stop', mode: 'bus', distance: 1.8 },
      { name: 'Tech Park Metro', mode: 'metro', distance: 2.1 },
      { name: 'Sector 4 Stop', mode: 'bus', distance: 2.2 },
      { name: 'Hospital Gate Stop', mode: 'bus', distance: 2.4 },
    ];
    const airports = [{ name: 'International Airport', distance: 28 }];

    const transit = realTimeDataService.calculateTransitScore(stations, airports);

    expect(transit.score).toBeGreaterThanOrEqual(90);
    expect(transit.score).toBeLessThanOrEqual(100);
    expect(transit.grade).toBe("Rider's Paradise");
    expect(transit.connectivityComponent).toBeGreaterThanOrEqual(18);
    expect(transit.nearestMetroOrRail?.name).toBe('Central Metro Station');
    expect(transit.commuteEstimates.busStop).toContain('min walk');
  });

  it('returns Minimal Transit when no stations exist nearby', () => {
    const transit = realTimeDataService.calculateTransitScore([], []);
    expect(transit.score).toBe(0);
    expect(transit.grade).toBe('Minimal Transit');
    expect(transit.commuteEstimates.nearestStopWalk).toBe('N/A');
  });

  it('computes 0-100 Walkability Score across daily essential pillars', () => {
    const walkableAmenities = {
      shopping_mall: [{ name: 'Fresh Mart', distance: 0.4 }],
      hospital: [{ name: 'City Care Hospital', distance: 0.6 }],
      pharmacy: [{ name: 'Apollo Pharmacy', distance: 0.3 }],
      school: [{ name: 'Public School', distance: 0.7 }],
      restaurant: [{ name: 'Bistro Cafe', distance: 0.5 }],
      park: [{ name: 'Central Park', distance: 0.6 }],
      bank: [{ name: 'SBI Branch', distance: 0.7 }],
    };

    const walk = realTimeDataService.calculateWalkabilityScore(walkableAmenities);
    expect(walk.score).toBe(100);
    expect(walk.label).toBe("Walker's Paradise");

    const emptyWalk = realTimeDataService.calculateWalkabilityScore({});
    expect(emptyWalk.score).toBe(0);
    expect(emptyWalk.label).toBe('Car-Dependent');
  });

  it('bounds calculateLocationScore between 0 and 100 regardless of transport unit scale', () => {
    const score = realTimeDataService.calculateLocationScore(
      { school: [{}, {}], hospital: [{}] },
      { safetyScore: 80 },
      { averageRating: 4.5 },
      { connectivityScore: 18 }
    );
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});
