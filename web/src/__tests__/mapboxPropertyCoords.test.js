import { describe, it, expect } from 'vitest';
import {
  parseCoordsFromLocationLink,
  formatPricePin,
  haversineDistanceKm,
  createCirclePolygonGeoJSON,
  isPointInPolygon,
  getPropertyPinColor,
  getStopPinColor,
} from '../utils/mapboxPropertyCoords.js';

describe('mapboxPropertyCoords utilities', () => {
  it('parses [lng, lat] from Google Maps, embed, and OSM URLs', () => {
    expect(parseCoordsFromLocationLink('https://www.google.com/maps/@17.3850,78.4867,15z')).toEqual([78.4867, 17.385]);
    expect(parseCoordsFromLocationLink('https://maps.google.com/?q=17.9689,79.5941')).toEqual([79.5941, 17.9689]);
    expect(parseCoordsFromLocationLink('https://www.google.com/maps/place/!3d17.4412!4d78.3915')).toEqual([78.3915, 17.4412]);
    expect(parseCoordsFromLocationLink('https://www.openstreetmap.org/#map=16/17.45/78.38')).toEqual([78.38, 17.45]);
    expect(parseCoordsFromLocationLink('')).toBeNull();
    expect(parseCoordsFromLocationLink('https://maps.google.com/?q=0,0')).toBeNull();
  });

  it('formats compact Indian price labels for sale and rent pins including active offers', () => {
    expect(formatPricePin({ type: 'sale', regularPrice: 12500000 })).toBe('₹1.25Cr');
    expect(formatPricePin({ type: 'sale', regularPrice: 6500000 })).toBe('₹65L');
    expect(formatPricePin({ type: 'rent', regularPrice: 28000 })).toBe('₹28K/m');
    expect(formatPricePin({ type: 'rent', offer: true, regularPrice: 32000, discountPrice: 25000 })).toBe('₹25K/m');
    expect(formatPricePin(null)).toBe('₹—');
  });

  it('computes Haversine distance accurately in kilometers', () => {
    const dist = haversineDistanceKm([78.4867, 17.385], [79.5941, 17.9689]);
    expect(dist).toBeGreaterThan(125);
    expect(dist).toBeLessThan(145);
    expect(haversineDistanceKm([78.4, 17.3], [78.4, 17.3])).toBe(0);
  });

  it('builds valid radius circle GeoJSON and evaluates point-in-polygon checks', () => {
    const circle = createCirclePolygonGeoJSON([78.4867, 17.385], 2, 16);
    expect(circle.type).toBe('FeatureCollection');
    const ring = circle.features[0].geometry.coordinates[0];
    expect(ring).toHaveLength(17);
    expect(ring[0]).toEqual(ring[ring.length - 1]);

    const square = [
      [78.0, 17.0],
      [79.0, 17.0],
      [79.0, 18.0],
      [78.0, 18.0],
    ];
    expect(isPointInPolygon([78.5, 17.5], square)).toBe(true);
    expect(isPointInPolygon([79.5, 17.5], square)).toBe(false);
    expect(isPointInPolygon([78.5, 17.5], [[78.0, 17.0]])).toBe(false);
  });

  it('returns deterministic colors from pin and stop palettes', () => {
    const c1 = getPropertyPinColor('listing-1', 0);
    const c2 = getPropertyPinColor('listing-1', 0);
    expect(c1).toBe(c2);
    expect(c1).toMatch(/^#/);

    expect(getStopPinColor(0)).toBe('#10b981');
    expect(getStopPinColor(-1)).toMatch(/^#/);
  });
});
