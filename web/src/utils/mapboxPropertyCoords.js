// Distinct high-contrast color palettes for property search pins and route stops
export const PROPERTY_PIN_PALETTE = [
  '#10b981', // Emerald
  '#3b82f6', // Blue
  '#f43f5e', // Rose
  '#8b5cf6', // Violet
  '#f97316', // Orange
  '#06b6d4', // Cyan
  '#ec4899', // Pink
  '#eab308', // Amber/Gold
  '#14b8a6', // Teal
  '#6366f1', // Indigo
  '#84cc16', // Lime
  '#e11d48', // Crimson
  '#0ea5e9', // Sky
  '#a855f7', // Purple
  '#ef4444', // Red
  '#22c55e'  // Green
];

export const getPropertyPinColor = (seed = '', index = 0) => {
  if (Number.isInteger(index) && index >= 0) {
    // Mix index & id hash so neighboring list items also get visually distinct hues
    let h = index * 7;
    const str = String(seed || '');
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) & 0x7fffffff;
    }
    return PROPERTY_PIN_PALETTE[Math.abs(h + index) % PROPERTY_PIN_PALETTE.length];
  }
  return PROPERTY_PIN_PALETTE[0];
};

export const STOP_PIN_PALETTE = [
  '#10b981', // Stop 1: Emerald Green
  '#ef4444', // Stop 2: Crimson Red
  '#3b82f6', // Stop 3: Royal Blue
  '#f59e0b', // Stop 4: Amber Gold
  '#8b5cf6', // Stop 5: Violet
  '#06b6d4', // Stop 6: Cyan
  '#f97316', // Stop 7: Vibrant Orange
  '#ec4899', // Stop 8: Hot Pink
  '#14b8a6', // Stop 9: Teal
  '#6366f1'  // Stop 10: Indigo
];

export const getStopPinColor = (index = 0) =>
  STOP_PIN_PALETTE[((index % STOP_PIN_PALETTE.length) + STOP_PIN_PALETTE.length) % STOP_PIN_PALETTE.length];

// Shared Mapbox geocoding, coordinate extraction, price formatting, and spatial geometry helpers

const geoCache = new Map();
const STORAGE_PREFIX = 'urbansetu_geo_v1_';

/**
 * Parses [lng, lat] coordinates from common Google Maps, Mapbox, or OpenStreetMap URLs.
 */
export const parseCoordsFromLocationLink = (url) => {
  if (!url || typeof url !== 'string') return null;

  // Match @lat,lng (Google Maps style: .../@17.3850,78.4867,15z)
  const atMatch = url.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (isValidLatLng(lat, lng)) return [lng, lat];
  }

  // Match q=lat,lng or ll=lat,lng or destination=lat,lng or query=lat,lng
  const queryMatch = url.match(/[?&](?:q|ll|destination|query|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i);
  if (queryMatch) {
    const lat = parseFloat(queryMatch[1]);
    const lng = parseFloat(queryMatch[2]);
    if (isValidLatLng(lat, lng)) return [lng, lat];
  }

  // Match !3dLAT!4dLNG (Google Maps embed / data param)
  const dataMatch = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (dataMatch) {
    const lat = parseFloat(dataMatch[1]);
    const lng = parseFloat(dataMatch[2]);
    if (isValidLatLng(lat, lng)) return [lng, lat];
  }

  // Match OpenStreetMap #map=zoom/lat/lng
  const osmMatch = url.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
  if (osmMatch) {
    const lat = parseFloat(osmMatch[1]);
    const lng = parseFloat(osmMatch[2]);
    if (isValidLatLng(lat, lng)) return [lng, lat];
  }

  return null;
};

const isValidLatLng = (lat, lng) =>
  Number.isFinite(lat) &&
  Number.isFinite(lng) &&
  lat >= -90 &&
  lat <= 90 &&
  lng >= -180 &&
  lng <= 180 &&
  !(lat === 0 && lng === 0);

/**
 * Deterministic hash offset so multiple listings falling back to the same city/district
 * don't stack on identical coordinates.
 */
const deterministicJitter = (seedStr = '', spreadDeg = 0.012) => {
  let hash1 = 0;
  let hash2 = 0;
  const s = String(seedStr || 'urbansetu');
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    hash1 = (hash1 * 31 + ch) & 0x7fffffff;
    hash2 = (hash2 * 37 + ch + i) & 0x7fffffff;
  }
  const dx = ((hash1 % 1000) / 1000 - 0.5) * 2 * spreadDeg;
  const dy = ((hash2 % 1000) / 1000 - 0.5) * 2 * spreadDeg;
  return [dx, dy];
};

/**
 * Geocodes a location string via Mapbox Geocoding API with in-memory & sessionStorage caching.
 */
export const geocodeLocationText = async (queryText, accessToken) => {
  const clean = (queryText || '').trim();
  if (!clean || !accessToken) return null;

  const cacheKey = clean.toLowerCase();
  if (geoCache.has(cacheKey)) {
    return geoCache.get(cacheKey);
  }

  try {
    const stored = sessionStorage.getItem(`${STORAGE_PREFIX}${cacheKey}`);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length === 2) {
        geoCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch {
    // Ignore storage quota or SSR errors
  }

  try {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(clean)}.json?country=in&limit=1&access_token=${accessToken}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const center = data?.features?.[0]?.center;
    if (Array.isArray(center) && center.length === 2) {
      geoCache.set(cacheKey, center);
      try {
        sessionStorage.setItem(`${STORAGE_PREFIX}${cacheKey}`, JSON.stringify(center));
      } catch {
        // ignore storage errors
      }
      return center;
    }
  } catch {
    return null;
  }

  return null;
};

/**
 * Resolves [lng, lat] for a listing while honoring UrbanSetu address privacy rules.
 * Unauthenticated views only resolve up to District/State (or generic region) with approximate precision.
 */
export const resolveListingCoordinates = async (listing, { isAuthenticated = false, accessToken = '' } = {}) => {
  if (!listing) return null;

  if (isAuthenticated) {
    // 1. Exact coordinates from locationLink if provided
    const parsed = parseCoordsFromLocationLink(listing.locationLink);
    if (parsed) {
      return { coords: parsed, precision: 'exact', label: 'Verified Map Coordinates' };
    }

    // 2. Geocode structured full address (landmark + city + district + state + pincode)
    const detailedParts = [
      listing.landmark,
      listing.city,
      listing.district,
      listing.state,
      listing.pincode
    ].filter(Boolean);

    if (detailedParts.length >= 2) {
      const detailedCoords = await geocodeLocationText(detailedParts.join(', '), accessToken);
      if (detailedCoords) {
        const [dx, dy] = deterministicJitter(listing._id, listing.landmark ? 0.0025 : 0.006);
        return {
          coords: [detailedCoords[0] + dx, detailedCoords[1] + dy],
          precision: listing.landmark ? 'locality' : 'city',
          label: listing.landmark ? `${listing.landmark}, ${listing.city || ''}` : `${listing.city || ''}, ${listing.state || ''}`
        };
      }
    }

    // 3. Fallback to legacy address string
    if (listing.address) {
      const legacyCoords = await geocodeLocationText(listing.address, accessToken);
      if (legacyCoords) {
        const [dx, dy] = deterministicJitter(listing._id, 0.003);
        return {
          coords: [legacyCoords[0] + dx, legacyCoords[1] + dy],
          precision: 'locality',
          label: listing.city || listing.address
        };
      }
    }
  }

  // Unauthenticated OR city/district/state fallback
  const regionQuery = isAuthenticated
    ? [listing.city, listing.district, listing.state].filter(Boolean).join(', ')
    : [listing.district || listing.city, listing.state].filter(Boolean).join(', ');

  if (!regionQuery) return null;

  const regionCoords = await geocodeLocationText(regionQuery, accessToken);
  if (!regionCoords) return null;

  const [dx, dy] = deterministicJitter(listing._id, isAuthenticated ? 0.012 : 0.025);
  return {
    coords: [regionCoords[0] + dx, regionCoords[1] + dy],
    precision: 'approximate',
    label: isAuthenticated ? regionQuery : `${listing.district || listing.state || 'Approximate Region'}`
  };
};

/**
 * Formats compact price label for map pins (e.g., ₹45L, ₹1.2Cr, ₹28K/mo).
 */
export const formatPricePin = (listing) => {
  if (!listing) return '₹—';
  const raw = listing.offer && listing.discountPrice > 0 ? listing.discountPrice : listing.regularPrice;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return '₹—';

  let short = '';
  if (num >= 10000000) short = `₹${(num / 10000000).toFixed(2).replace(/\.?0+$/, '')}Cr`;
  else if (num >= 100000) short = `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  else if (num >= 1000) short = `₹${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  else short = `₹${num}`;

  return listing.type === 'rent' ? `${short}/m` : short;
};

/**
 * Great-circle Haversine distance in kilometers between two [lng, lat] points.
 */
export const haversineDistanceKm = (coordA, coordB) => {
  if (!Array.isArray(coordA) || !Array.isArray(coordB)) return Infinity;
  const [lng1, lat1] = coordA;
  const [lng2, lat2] = coordB;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * Builds a GeoJSON Feature<Polygon> circle for radius visualization on Mapbox.
 */
export const createCirclePolygonGeoJSON = (center, radiusKm, steps = 64) => {
  const [lng, lat] = center;
  const coords = [];
  const distanceX = radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  const distanceY = radiusKm / 110.574;

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * (2 * Math.PI);
    const x = distanceX * Math.cos(theta);
    const y = distanceY * Math.sin(theta);
    coords.push([lng + x, lat + y]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [coords]
        },
        properties: {}
      }
    ]
  };
};

/**
 * Ray-casting point-in-polygon check for [lng, lat] inside an array of [lng, lat] vertices.
 */
export const isPointInPolygon = (point, vertices) => {
  if (!Array.isArray(point) || !Array.isArray(vertices) || vertices.length < 3) return false;
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [xi, yi] = vertices[i];
    const [xj, yj] = vertices[j];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};
