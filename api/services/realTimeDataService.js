import axios from 'axios';
import Listing from '../models/listing.model.js';

class RealTimeDataService {
  constructor() {
    this.apiKeys = {
      googlePlaces: process.env.GOOGLE_PLACES_API_KEY,
      mapbox: process.env.MAPBOX_ACCESS_TOKEN,
      openWeather: process.env.OPENWEATHER_API_KEY,
      foursquare: process.env.FOURSQUARE_API_KEY,
      // Add more API keys as needed
    };
    
    this.cache = new Map();
    this.cacheTimeout = 30 * 60 * 1000; // 30 minutes
    
    // Track disabled APIs to prevent repeated attempts
    this.disabledAPIs = new Set();
    
    // Pre-emptively disable Foursquare if we know it's problematic
    // This can be enabled if Foursquare API is consistently failing
    if (process.env.DISABLE_FOURSQUARE === 'true') {
      this.disabledAPIs.add('foursquare');
      console.log('Foursquare API: Pre-emptively disabled via environment variable');
    }
    
    // Disable Foursquare if no API key is available
    if (!this.apiKeys.foursquare || this.apiKeys.foursquare.trim() === '') {
      this.disabledAPIs.add('foursquare');
      console.log('Foursquare API: Disabled - No API key available');
    }
  }

  // Get cached data or fetch new data
  async getCachedData(key, fetchFunction) {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }
    
    const data = await fetchFunction();
    this.cache.set(key, { data, timestamp: Date.now() });
    return data;
  }

  // 1. Property Market Data
  async getPropertyMarketData(propertyId, location) {
    const cacheKey = `property_market_${propertyId}`;
    
    return await this.getCachedData(cacheKey, async () => {
      try {
        // Get similar properties from database
        const similarProperties = await Listing.find({
          city: location.city,
          type: location.type,
          bedrooms: location.bedrooms,
          _id: { $ne: propertyId }
        }).limit(10);

        // Calculate market metrics
        const prices = similarProperties.map(p => p.regularPrice);
        const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        
        // Price per sq ft analysis
        const pricePerSqft = similarProperties.map(p => ({
          price: p.regularPrice / (p.area || 1000),
          property: p
        }));

        return {
          averagePrice: avgPrice,
          minPrice,
          maxPrice,
          priceRange: maxPrice - minPrice,
          pricePerSqft: pricePerSqft,
          marketActivity: similarProperties.length,
          lastUpdated: new Date()
        };
      } catch (error) {
        console.error('Error fetching property market data:', error);
        return null;
      }
    });
  }

  // 2. Location Intelligence (Multi-source Live POIs + Transit Score + Walkability)
  async getLocationIntelligence(location, options = {}) {
    const forceRefresh = Boolean(options.forceRefresh);
    const coords = await this.resolveCoordinates(location);
    const hasValidCoords = coords.precision !== 'unresolved' && !(coords.lat === 0 && coords.lng === 0);
    const latKey = hasValidCoords ? coords.lat.toFixed(4) : 'nil';
    const lngKey = hasValidCoords ? coords.lng.toFixed(4) : 'nil';
    const cacheKey = `location_intel_v2_${location.city || 'NA'}_${location.district || 'NA'}_${latKey}_${lngKey}`;

    if (forceRefresh) {
      this.cache.delete(cacheKey);
    }

    return await this.getCachedData(cacheKey, async () => {
      try {
        const locWithCoords = {
          ...location,
          latitude: hasValidCoords ? coords.lat : null,
          longitude: hasValidCoords ? coords.lng : null,
          coordPrecision: coords.precision
        };

        // Run OSM Overpass unified query + existing provider enrichment in parallel when coordinates are valid
        const [overpassData, mapboxAndProviderAmenities, crimeData, schoolData, transportProviderData] = await Promise.all([
          hasValidCoords ? this.fetchOverpassPOIsAndTransit(coords.lat, coords.lng) : Promise.resolve(null),
          hasValidCoords ? this.getNearbyAmenities(locWithCoords) : Promise.resolve({}),
          this.getCrimeData(locWithCoords),
          hasValidCoords ? this.getSchoolData(locWithCoords) : Promise.resolve({ schools: [], averageRating: 0, totalSchools: 0 }),
          hasValidCoords ? this.getTransportData(locWithCoords) : Promise.resolve({ stations: [], connectivityScore: 0, totalStations: 0 })
        ]);

        const amenities = this.mergeCategorizedPOIs(overpassData?.amenities, mapboxAndProviderAmenities, coords.lat, coords.lng);
        const rawStations = this.deduplicatePOIs([
          ...(overpassData?.stations || []),
          ...(transportProviderData?.stations || [])
        ]).sort((a, b) => a.distance - b.distance);

        const rawAirports = this.deduplicatePOIs([
          ...(overpassData?.airports || []),
          ...(amenities.airport || [])
        ]).sort((a, b) => a.distance - b.distance);
        if (rawAirports.length > 0) {
          amenities.airport = rawAirports.slice(0, 3);
        }

        // Merge enriched school data into schools array if needed
        const mergedSchools = this.deduplicatePOIs([
          ...(amenities.school || []),
          ...(schoolData?.schools || [])
        ]).sort((a, b) => a.distance - b.distance);
        amenities.school = mergedSchools.slice(0, 12);

        const transitMetrics = this.calculateTransitScore(rawStations, amenities.airport || []);
        const walkability = this.calculateWalkabilityScore(amenities);

        const transportData = {
          stations: rawStations.slice(0, 12),
          airports: (amenities.airport || []).slice(0, 3),
          connectivityScore: transitMetrics.connectivityComponent,
          transitScore: transitMetrics.score,
          transitGrade: transitMetrics.grade,
          transitBreakdown: transitMetrics.breakdown,
          nearestStation: transitMetrics.nearestStation,
          nearestMetroOrRail: transitMetrics.nearestMetroOrRail,
          nearestBus: transitMetrics.nearestBus,
          nearestAirport: transitMetrics.nearestAirport,
          commuteEstimates: transitMetrics.commuteEstimates,
          totalStations: rawStations.length
        };

        const sourcesUsed = new Set();
        if (overpassData?.sourceUsed) sourcesUsed.add('OpenStreetMap Live');
        if (this.apiKeys.mapbox && hasValidCoords) sourcesUsed.add('Mapbox Places');
        if (this.apiKeys.googlePlaces && hasValidCoords) sourcesUsed.add('Google Places');

        const enrichedSchoolData = {
          schools: mergedSchools.slice(0, 10),
          averageRating: schoolData?.averageRating || (mergedSchools.length > 0 ? 4.2 : 0),
          totalSchools: mergedSchools.length
        };

        return {
          amenities,
          crimeData,
          schoolData: enrichedSchoolData,
          transportData,
          transitMetrics,
          walkability,
          resolvedCoordinates: hasValidCoords
            ? { lat: coords.lat, lng: coords.lng, precision: coords.precision, source: coords.source }
            : null,
          dataSource: sourcesUsed.size > 0 ? Array.from(sourcesUsed).join(' + ') : 'Unavailable',
          isLive: sourcesUsed.size > 0 && hasValidCoords,
          locationScore: this.calculateLocationScore(amenities, crimeData, enrichedSchoolData, transportData),
          lastUpdated: new Date()
        };
      } catch (error) {
        console.error('Error fetching location intelligence:', error);
        return null;
      }
    });
  }

  // Extract [lat, lng] from Google Maps / Mapbox / OpenStreetMap locationLink URLs
  parseCoordsFromLocationLink(url) {
    if (!url || typeof url !== 'string') return null;

    const isValid = (lat, lng) =>
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180 &&
      !(lat === 0 && lng === 0);

    const atMatch = url.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (atMatch) {
      const lat = parseFloat(atMatch[1]);
      const lng = parseFloat(atMatch[2]);
      if (isValid(lat, lng)) return { lat, lng };
    }

    const queryMatch = url.match(/[?&](?:q|ll|destination|query|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i);
    if (queryMatch) {
      const lat = parseFloat(queryMatch[1]);
      const lng = parseFloat(queryMatch[2]);
      if (isValid(lat, lng)) return { lat, lng };
    }

    const dataMatch = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (dataMatch) {
      const lat = parseFloat(dataMatch[1]);
      const lng = parseFloat(dataMatch[2]);
      if (isValid(lat, lng)) return { lat, lng };
    }

    const osmMatch = url.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
    if (osmMatch) {
      const lat = parseFloat(osmMatch[1]);
      const lng = parseFloat(osmMatch[2]);
      if (isValid(lat, lng)) return { lat, lng };
    }

    return null;
  }

  // Resolve coordinates from numeric lat/lng, locationLink, Mapbox Geocoding, or OSM Nominatim
  async resolveCoordinates(location = {}) {
    const hasCoords =
      typeof location.latitude === 'number' &&
      typeof location.longitude === 'number' &&
      !isNaN(location.latitude) &&
      !isNaN(location.longitude) &&
      !(location.latitude === 0 && location.longitude === 0);
    if (hasCoords) {
      return { lat: location.latitude, lng: location.longitude, precision: 'exact', source: 'stored_coords' };
    }

    const parsedLink = this.parseCoordsFromLocationLink(location.locationLink);
    if (parsedLink) {
      return { ...parsedLink, precision: 'exact', source: 'location_link' };
    }

    const queries = [
      [location.landmark, location.city, location.district, location.state, location.pincode].filter(Boolean).join(', ').trim(),
      [location.address, location.city, location.state].filter(Boolean).join(', ').trim(),
      [location.city, location.district, location.state].filter(Boolean).join(', ').trim(),
      [location.city || location.state].filter(Boolean).join(', ').trim()
    ].filter(Boolean);

    // Deduplicate query variants
    const uniqueQueries = [...new Set(queries)];

    if (this.apiKeys.mapbox) {
      for (let i = 0; i < uniqueQueries.length; i++) {
        try {
          const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(uniqueQueries[i])}.json`;
          const response = await axios.get(url, {
            params: {
              country: 'in',
              limit: 1,
              access_token: this.apiKeys.mapbox
            },
            timeout: 5000
          });
          const feature = response.data?.features?.[0];
          if (feature && Array.isArray(feature.center) && feature.center.length === 2) {
            return {
              lat: feature.center[1],
              lng: feature.center[0],
              precision: i === 0 && location.landmark ? 'locality' : 'city',
              source: 'mapbox_geocoding'
            };
          }
        } catch (err) {
          console.error('Error resolving coordinates via Mapbox:', err?.message || err);
        }
      }
    }

    // Fallback to OpenStreetMap Nominatim Geocoding (no API key required)
    for (let i = 0; i < uniqueQueries.length; i++) {
      try {
        const response = await axios.get('https://nominatim.openstreetmap.org/search', {
          params: {
            q: uniqueQueries[i],
            format: 'json',
            limit: 1
          },
          headers: {
            'User-Agent': 'UrbanSetu-RealEstate-Platform/1.0'
          },
          timeout: 5000
        });
        const top = Array.isArray(response.data) ? response.data[0] : null;
        if (top && top.lat && top.lon) {
          return {
            lat: parseFloat(top.lat),
            lng: parseFloat(top.lon),
            precision: i === 0 && location.landmark ? 'locality' : 'city',
            source: 'osm_nominatim'
          };
        }
      } catch (nomErr) {
        console.error('Error resolving coordinates via Nominatim:', nomErr?.message || nomErr);
      }
    }

    return { lat: 0, lng: 0, precision: 'unresolved', source: 'none' };
  }

  // Check if Foursquare API should be used
  isFoursquareAvailable() {
    const hasKey = this.apiKeys.foursquare && this.apiKeys.foursquare.trim() !== '';
    const notDisabled = !this.disabledAPIs.has('foursquare');
    
    if (!hasKey) {
      // Don't log this every time to reduce noise
      return false;
    }
    
    if (notDisabled) {
      console.log('Foursquare API: Available and enabled');
      return true;
    } else {
      console.log('Foursquare API: Disabled due to previous errors');
      return false;
    }
  }

  // Unified live OpenStreetMap Overpass query for real nearby POIs, transit stations & airports
  async fetchOverpassPOIsAndTransit(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      return null;
    }

    const query = `
      [out:json][timeout:10];
      (
        nwr(around:4500,${lat},${lng})["amenity"~"^(hospital|clinic|doctors|pharmacy|school|college|university|restaurant|cafe|fast_food|bank|atm|fuel|bus_station|marketplace)$"];
        nwr(around:4000,${lat},${lng})["shop"~"^(supermarket|mall|department_store|convenience)$"];
        nwr(around:3500,${lat},${lng})["leisure"~"^(park|garden|fitness_centre|sports_centre)$"];
        nwr(around:4500,${lat},${lng})["railway"~"^(station|halt|subway_entrance|tram_stop)$"];
        nwr(around:2500,${lat},${lng})["highway"="bus_stop"];
        nwr(around:3500,${lat},${lng})["public_transport"~"^(station|platform)$"];
        nwr(around:45000,${lat},${lng})["aeroway"="aerodrome"];
      );
      out center 120;
    `;

    const endpoints = [
      'https://overpass-api.de/api/interpreter',
      'https://overpass.kumi.systems/api/interpreter'
    ];

    let elements = null;
    for (const endpoint of endpoints) {
      try {
        const response = await axios.post(
          endpoint,
          `data=${encodeURIComponent(query)}`,
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'User-Agent': 'UrbanSetu-RealEstate-Platform/1.0'
            },
            timeout: 9000
          }
        );
        if (Array.isArray(response.data?.elements)) {
          elements = response.data.elements;
          break;
        }
      } catch (err) {
        console.warn(`Overpass endpoint ${endpoint} failed:`, err?.message || err);
      }
    }

    if (!elements) return null;

    const amenities = {
      restaurant: [],
      hospital: [],
      school: [],
      shopping_mall: [],
      park: [],
      gym: [],
      pharmacy: [],
      bank: [],
      gas_station: [],
      airport: []
    };
    const stations = [];
    const airports = [];

    for (const el of elements) {
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;

      const tags = el.tags || {};
      const name = (tags.name || tags['name:en'] || '').trim();
      if (!name) continue; // Only include real named POIs

      const distance = Number(this.calculateDistance(lat, lng, elLat, elLng).toFixed(2));
      const vicinity = [tags['addr:street'], tags['addr:suburb'] || tags['addr:city']].filter(Boolean).join(', ');
      const eta = this.estimateTravelTimes(distance);

      const baseItem = {
        name,
        lat: elLat,
        lng: elLng,
        distance,
        walkMinutes: eta.walkMinutes,
        driveMinutes: eta.driveMinutes,
        vicinity,
        source: 'osm_overpass'
      };

      // Airport check (up to 45 km)
      if (tags.aeroway === 'aerodrome') {
        if (distance <= 45) {
          airports.push({ ...baseItem, category: 'airport', subType: 'airport' });
        }
        continue;
      }

      // Transit station check (within 4.5 km)
      const isRailOrMetro = Boolean(
        tags.railway ||
        tags.station === 'subway' ||
        tags.subway === 'yes' ||
        /metro|rail|station|junction|terminal/i.test(name)
      );
      const isBus = Boolean(tags.highway === 'bus_stop' || tags.amenity === 'bus_station');

      if (tags.railway || tags.amenity === 'bus_station' || tags.highway === 'bus_stop' || tags.public_transport) {
        if (distance <= 4.5) {
          const mode = tags.station === 'subway' || tags.subway === 'yes' || /metro/i.test(name)
            ? 'metro'
            : tags.railway
              ? 'rail'
              : isBus
                ? 'bus'
                : isRailOrMetro
                  ? 'rail'
                  : 'transit';
          stations.push({ ...baseItem, mode, subType: mode, category: 'transit' });
        }
        continue;
      }

      if (distance > 5.0) continue;

      if (['restaurant', 'cafe', 'fast_food'].includes(tags.amenity)) {
        amenities.restaurant.push({ ...baseItem, category: 'restaurant', subType: tags.amenity });
      } else if (['hospital', 'clinic', 'doctors'].includes(tags.amenity)) {
        amenities.hospital.push({ ...baseItem, category: 'hospital', subType: tags.amenity });
      } else if (tags.amenity === 'pharmacy') {
        amenities.pharmacy.push({ ...baseItem, category: 'pharmacy', subType: 'pharmacy' });
      } else if (['school', 'college', 'university'].includes(tags.amenity)) {
        amenities.school.push({ ...baseItem, category: 'school', subType: tags.amenity });
      } else if (['mall', 'supermarket', 'department_store', 'convenience'].includes(tags.shop) || tags.amenity === 'marketplace') {
        amenities.shopping_mall.push({ ...baseItem, category: 'shopping_mall', subType: tags.shop || 'marketplace' });
      } else if (['park', 'garden'].includes(tags.leisure)) {
        amenities.park.push({ ...baseItem, category: 'park', subType: tags.leisure });
      } else if (['fitness_centre', 'sports_centre'].includes(tags.leisure)) {
        amenities.gym.push({ ...baseItem, category: 'gym', subType: tags.leisure });
      } else if (['bank', 'atm'].includes(tags.amenity)) {
        amenities.bank.push({ ...baseItem, category: 'bank', subType: tags.amenity });
      } else if (tags.amenity === 'fuel') {
        amenities.gas_station.push({ ...baseItem, category: 'gas_station', subType: 'fuel' });
      }
    }

    Object.keys(amenities).forEach((k) => {
      amenities[k] = this.deduplicatePOIs(amenities[k]).sort((a, b) => a.distance - b.distance).slice(0, 12);
    });
    if (airports.length > 0) {
      amenities.airport = this.deduplicatePOIs(airports).sort((a, b) => a.distance - b.distance).slice(0, 3);
    }

    return {
      amenities,
      stations: this.deduplicatePOIs(stations).sort((a, b) => a.distance - b.distance).slice(0, 15),
      airports: amenities.airport,
      sourceUsed: true
    };
  }

  estimateTravelTimes(distanceKm) {
    const dist = Number(distanceKm);
    if (!Number.isFinite(dist) || dist < 0) return { walkMinutes: null, driveMinutes: null };
    return {
      walkMinutes: Math.max(1, Math.round(dist * 12)), // ~5 km/h walk
      driveMinutes: Math.max(1, Math.round(dist * 2.4)) // ~25 km/h city speed
    };
  }

  deduplicatePOIs(list = []) {
    const seen = new Set();
    const out = [];
    for (const item of list) {
      if (!item || !item.name) continue;
      const key = item.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({
        ...item,
        distance: Number((Number(item.distance) || 0).toFixed(2)),
        walkMinutes: item.walkMinutes ?? this.estimateTravelTimes(item.distance).walkMinutes,
        driveMinutes: item.driveMinutes ?? this.estimateTravelTimes(item.distance).driveMinutes
      });
    }
    return out;
  }

  mergeCategorizedPOIs(primary = {}, secondary = {}, refLat = 0, refLng = 0) {
    const categories = ['restaurant', 'hospital', 'school', 'shopping_mall', 'park', 'gym', 'pharmacy', 'bank', 'gas_station', 'airport'];
    const merged = {};
    for (const cat of categories) {
      const a = Array.isArray(primary?.[cat]) ? primary[cat] : [];
      const b = Array.isArray(secondary?.[cat]) ? secondary[cat] : [];
      const maxKm = cat === 'airport' ? 60 : 6.0;
      const combined = this.deduplicatePOIs([...a, ...b]).filter((item) => item.distance <= maxKm);
      merged[cat] = combined.sort((x, y) => x.distance - y.distance).slice(0, 12);
    }
    return merged;
  }

  // Fallback helper for empty live POI state when providers are unreachable
  getMockAmenities() {
    return {
      restaurant: [],
      hospital: [],
      school: [],
      shopping_mall: [],
      park: [],
      gym: [],
      pharmacy: [],
      bank: [],
      gas_station: [],
      airport: []
    };
  }

  getMockSchoolData() {
    return {
      schools: [],
      averageRating: 0,
      totalSchools: 0
    };
  }

  getMockTransportData() {
    return {
      stations: [],
      connectivityScore: 0,
      totalStations: 0
    };
  }

  // 3. Nearby Amenities (Google Places API / Mapbox fallback)
  async getNearbyAmenities(location) {
    // Check if Foursquare API should be used
    const foursquareAvailable = this.isFoursquareAvailable();

    // Prefer Foursquare if available and valid
    if (foursquareAvailable) {
      try {
        const lat = location.latitude || 0;
        const lng = location.longitude || 0;
        const amenityQueries = [
          { key: 'restaurant', cat: '13065' }, // Food & Beverage
          { key: 'hospital', cat: '15014' },   // Hospital
          { key: 'school', cat: '12000' },     // Education
          { key: 'shopping_mall', cat: '17069' }, // Shopping Mall
          { key: 'park', cat: '16032' },       // Park
          { key: 'gym', cat: '18021' },        // Gym / Fitness
          { key: 'pharmacy', cat: '17069' },   // Retail (approx)
          { key: 'bank', cat: '11046' },       // Bank
          { key: 'gas_station', cat: '17067' }, // Gas Station
          { key: 'airport', cat: '19040' }     // Airport
        ];

        const amenities = {};
        let successCount = 0;
        
        for (const item of amenityQueries) {
          try {
            const url = 'https://api.foursquare.com/v3/places/search';
            const response = await axios.get(url, {
              headers: {
                'Authorization': this.apiKeys.foursquare,
                'Accept': 'application/json'
              },
              params: {
                ll: `${lat},${lng}`,
                radius: 2000,
                categories: item.cat,
                limit: 15
              },
              timeout: 5000 // 5 second timeout
            });

            amenities[item.key] = (response.data.results || []).map(place => ({
              name: place.name,
              rating: 0,
              distance: place.distance || this.calculateDistance(lat, lng, place.geocodes?.main?.latitude, place.geocodes?.main?.longitude),
              vicinity: place.location?.formatted_address || place.location?.address || ''
            }));
            successCount++;
          } catch (fsqErr) {
            // Disable Foursquare for any error (401, stream aborted, etc.)
            this.disabledAPIs.add('foursquare');
            this.apiKeys.foursquare = null;
            
            // Only log non-authentication errors to reduce noise
            if (fsqErr?.response?.status !== 401 && !fsqErr?.message?.includes('stream has been aborted')) {
              console.error(`FSQ fetch error for ${item.key}:`, fsqErr?.response?.status || fsqErr?.message);
            }
            break; // Stop trying Foursquare for this request
          }
        }

        // If Foursquare yielded any category, return it
        const anyData = Object.values(amenities).some(arr => Array.isArray(arr) && arr.length > 0);
        if (anyData && successCount > 0) return amenities;
      } catch (error) {
        console.error('Error fetching amenities from Foursquare:', error);
        // Disable Foursquare if there's a general error
        this.disabledAPIs.add('foursquare');
        this.apiKeys.foursquare = null;
      }
    }

    // Prefer Mapbox if available
    if (this.apiKeys.mapbox) {
      try {
        const lat = location.latitude || 0;
        const lng = location.longitude || 0;
        const amenityQueries = [
          { key: 'hospital', query: 'hospital' },
          { key: 'school', query: 'school' },
          { key: 'shopping_mall', query: 'shopping mall' },
          { key: 'restaurant', query: 'restaurant' },
          { key: 'gas_station', query: 'gas station' },
          { key: 'bank', query: 'bank' },
          { key: 'pharmacy', query: 'pharmacy' },
          { key: 'gym', query: 'gym' },
          { key: 'park', query: 'park' },
          { key: 'airport', query: 'airport' }
        ];

        const amenities = {};

        for (const item of amenityQueries) {
          try {
            const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(item.query)}.json`;
            const response = await axios.get(url, {
              params: {
                proximity: `${lng},${lat}`,
                types: 'poi',
                limit: 10,
                access_token: this.apiKeys.mapbox
              }
            });

            amenities[item.key] = (response.data.features || [])
              .map(place => {
                const pLat = place.center?.[1];
                const pLng = place.center?.[0];
                const dist = Number(this.calculateDistance(lat, lng, pLat, pLng).toFixed(2));
                const eta = this.estimateTravelTimes(dist);
                return {
                  name: place.text || place.place_name,
                  lat: pLat,
                  lng: pLng,
                  rating: 0,
                  distance: dist,
                  walkMinutes: eta.walkMinutes,
                  driveMinutes: eta.driveMinutes,
                  vicinity: place.properties && place.properties.address ? place.properties.address : (place.place_name || ''),
                  source: 'mapbox'
                };
              })
              .filter(p => p.distance <= (item.key === 'airport' ? 60 : 6));
          } catch (error) {
            console.error(`Error fetching ${item.key} amenities from Mapbox:`, error);
          }
        }

        return amenities;
      } catch (error) {
        console.error('Error fetching amenities from Mapbox:', error);
        // Fall through to Google or mock
      }
    }

    if (!this.apiKeys.googlePlaces) {
      return this.getMockAmenities();
    }

    try {
      const lat = location.latitude || 0;
      const lng = location.longitude || 0;
      const radius = 2000; // 2km radius

      const amenityTypes = [
        'hospital', 'school', 'shopping_mall', 'restaurant', 
        'gas_station', 'bank', 'pharmacy', 'gym', 'park', 'airport'
      ];

      const amenities = {};
      
      for (const type of amenityTypes) {
        try {
          const response = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
            params: {
              location: `${lat},${lng}`,
              radius: radius,
              type: type,
              key: this.apiKeys.googlePlaces
            }
          });

          amenities[type] = response.data.results.map(place => ({
            name: place.name,
            rating: place.rating || 0,
            distance: this.calculateDistance(lat, lng, place.geometry.location.lat, place.geometry.location.lng),
            vicinity: place.vicinity
          }));
        } catch (error) {
          console.error(`Error fetching ${type} amenities:`, error);
        }
      }

      return amenities;
    } catch (error) {
      console.error('Error fetching amenities:', error);
      return this.getMockAmenities();
    }
  }

  // 4. Crime Data (Mock implementation - replace with real API)
  async getCrimeData(location) {
    // In real implementation, use crime data APIs like:
    // - India: Crime data from state police websites
    // - US: FBI Crime Data API
    // - UK: Police.uk API
    
    return {
      crimeRate: 'Low', // Low, Medium, High
      safetyScore: 85, // 0-100
      commonCrimes: ['Petty theft', 'Traffic violations'],
      lastUpdated: new Date()
    };
  }

  // 5. School Data (Google Places API / Mapbox fallback)
  async getSchoolData(location) {
    // Try Foursquare Education category first (only if API key is valid and not disabled)
    if (this.isFoursquareAvailable()) {
      try {
        const lat = location.latitude || 0;
        const lng = location.longitude || 0;
        const url = 'https://api.foursquare.com/v3/places/search';
        const response = await axios.get(url, {
          headers: {
            'Authorization': this.apiKeys.foursquare,
            'Accept': 'application/json'
          },
          params: {
            ll: `${lat},${lng}`,
            radius: 5000,
            categories: '12000', // Education
            limit: 20
          },
          timeout: 5000
        });
        const features = response.data.results || [];
        const schools = features.map(school => ({
          name: school.name,
          rating: 0,
          distance: school.distance || this.calculateDistance(lat, lng, school.geocodes?.main?.latitude, school.geocodes?.main?.longitude),
          vicinity: school.location?.formatted_address || ''
        }));
        return {
          schools: schools.slice(0, 10),
          averageRating: 0,
          totalSchools: schools.length
        };
      } catch (err) {
        // Disable Foursquare for any error
        this.disabledAPIs.add('foursquare');
        this.apiKeys.foursquare = null;
        
        // Only log non-authentication errors to reduce noise
        if (err?.response?.status !== 401 && !err?.message?.includes('stream has been aborted')) {
          console.error('FSQ school fetch error:', err?.response?.status || err?.message);
        }
      }
    }

    // Prefer Mapbox if available
    if (this.apiKeys.mapbox) {
      try {
        const lat = location.latitude || 0;
        const lng = location.longitude || 0;
        const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent('school')}.json`;
        const response = await axios.get(url, {
          params: {
            proximity: `${lng},${lat}`,
            types: 'poi',
            limit: 15,
            access_token: this.apiKeys.mapbox
          }
        });

        const features = response.data.features || [];
        const schools = features
          .map(school => {
            const sLat = school.center?.[1];
            const sLng = school.center?.[0];
            const dist = Number(this.calculateDistance(lat, lng, sLat, sLng).toFixed(2));
            const eta = this.estimateTravelTimes(dist);
            return {
              name: school.text || school.place_name,
              lat: sLat,
              lng: sLng,
              rating: 0,
              distance: dist,
              walkMinutes: eta.walkMinutes,
              driveMinutes: eta.driveMinutes,
              vicinity: school.properties && school.properties.address ? school.properties.address : (school.place_name || ''),
              source: 'mapbox'
            };
          })
          .filter(s => s.distance <= 6);

        return {
          schools: schools.slice(0, 10),
          averageRating: schools.length ? (schools.reduce((sum, s) => sum + (s.rating || 0), 0) / schools.length) : 0,
          totalSchools: schools.length
        };
      } catch (error) {
        console.error('Error fetching school data from Mapbox:', error);
        // Fall through to Google or mock
      }
    }

    if (!this.apiKeys.googlePlaces) {
      return this.getMockSchoolData();
    }

    try {
      const lat = location.latitude || 0;
      const lng = location.longitude || 0;

      const response = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
        params: {
          location: `${lat},${lng}`,
          radius: 5000, // 5km radius
          type: 'school',
          key: this.apiKeys.googlePlaces
        }
      });

      const schools = response.data.results.map(school => ({
        name: school.name,
        rating: school.rating || 0,
        distance: this.calculateDistance(lat, lng, school.geometry.location.lat, school.geometry.location.lng),
        vicinity: school.vicinity
      }));

      return {
        schools: schools.slice(0, 10), // Top 10 schools
        averageRating: schools.reduce((sum, school) => sum + school.rating, 0) / schools.length,
        totalSchools: schools.length
      };
    } catch (error) {
      console.error('Error fetching school data:', error);
      return this.getMockSchoolData();
    }
  }

  // 6. Transport Data (Google Places API / Mapbox fallback)
  async getTransportData(location) {
    // Try Foursquare for transit stations (only if API key is valid and not disabled)
    if (this.isFoursquareAvailable()) {
      try {
        const lat = location.latitude || 0;
        const lng = location.longitude || 0;
        const queries = ['19046','19047','19048']; // Train, Bus, Metro categories (approx)
        let stationsCombined = [];
        let hasError = false;
        
        for (const cat of queries) {
          try {
            const url = 'https://api.foursquare.com/v3/places/search';
            const resp = await axios.get(url, {
              headers: {
                'Authorization': this.apiKeys.foursquare,
                'Accept': 'application/json'
              },
              params: {
                ll: `${lat},${lng}`,
                radius: 3000,
                categories: cat,
                limit: 10
              },
              timeout: 5000
            });
            const items = (resp.data.results || []).map(station => ({
              name: station.name,
              distance: station.distance || this.calculateDistance(lat, lng, station.geocodes?.main?.latitude, station.geocodes?.main?.longitude),
              vicinity: station.location?.formatted_address || ''
            }));
            stationsCombined = stationsCombined.concat(items);
          } catch (innerFsq) {
            // Disable Foursquare for any error and break
            this.disabledAPIs.add('foursquare');
            this.apiKeys.foursquare = null;
            hasError = true;
            
            // Only log non-authentication errors to reduce noise
            if (innerFsq?.response?.status !== 401 && !innerFsq?.message?.includes('stream has been aborted')) {
              console.error('FSQ transport fetch error:', innerFsq?.response?.status || innerFsq?.message);
            }
            break;
          }
        }
        
        // Only return data if no authentication error occurred
        if (!hasError) {
          const seen = new Set();
          const stations = stationsCombined.filter(s => {
            const key = `${s.name}|${s.vicinity}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          }).sort((a, b) => a.distance - b.distance);
          return {
            stations: stations.slice(0, 5),
            connectivityScore: this.calculateConnectivityScore(stations),
            totalStations: stations.length
          };
        }
      } catch (err) {
        // Disable Foursquare for any error
        this.disabledAPIs.add('foursquare');
        this.apiKeys.foursquare = null;
        
        // Only log non-authentication errors to reduce noise
        if (err?.response?.status !== 401 && !err?.message?.includes('stream has been aborted')) {
          console.error('Error fetching transport from Foursquare:', err?.response?.status || err?.message);
        }
      }
    }

    // Prefer Mapbox if available
    if (this.apiKeys.mapbox) {
      try {
        const lat = location.latitude || 0;
        const lng = location.longitude || 0;

        const queries = ['transit station', 'bus station', 'train station', 'metro station'];
        let stationsCombined = [];

        for (const q of queries) {
          try {
            const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json`;
            const response = await axios.get(url, {
              params: {
                proximity: `${lng},${lat}`,
                types: 'poi',
                limit: 8,
                access_token: this.apiKeys.mapbox
              }
            });

            const items = (response.data.features || [])
              .map(station => {
                const stLat = station.center?.[1];
                const stLng = station.center?.[0];
                const dist = Number(this.calculateDistance(lat, lng, stLat, stLng).toFixed(2));
                const eta = this.estimateTravelTimes(dist);
                const mode = q.includes('metro') ? 'metro' : q.includes('train') ? 'rail' : q.includes('bus') ? 'bus' : 'transit';
                return {
                  name: station.text || station.place_name,
                  lat: stLat,
                  lng: stLng,
                  mode,
                  subType: mode,
                  distance: dist,
                  walkMinutes: eta.walkMinutes,
                  driveMinutes: eta.driveMinutes,
                  vicinity: station.properties && station.properties.address ? station.properties.address : (station.place_name || ''),
                  source: 'mapbox'
                };
              })
              .filter(s => s.distance <= 6);

            stationsCombined = stationsCombined.concat(items);
          } catch (innerErr) {
            console.error(`Error fetching transport query "${q}" from Mapbox:`, innerErr);
          }
        }

        // De-duplicate by name + vicinity
        const seen = new Set();
        const stations = stationsCombined.filter(s => {
          const key = `${s.name}|${s.vicinity}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).sort((a, b) => a.distance - b.distance);

        return {
          stations: stations.slice(0, 5),
          connectivityScore: this.calculateConnectivityScore(stations),
          totalStations: stations.length
        };
      } catch (error) {
        console.error('Error fetching transport data from Mapbox:', error);
        // Fall through to Google or mock
      }
    }

    if (!this.apiKeys.googlePlaces) {
      return this.getMockTransportData();
    }

    try {
      const lat = location.latitude || 0;
      const lng = location.longitude || 0;

      const response = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', {
        params: {
          location: `${lat},${lng}`,
          radius: 3000, // 3km radius
          type: 'transit_station',
          key: this.apiKeys.googlePlaces
        }
      });

      const stations = response.data.results.map(station => ({
        name: station.name,
        distance: this.calculateDistance(lat, lng, station.geometry.location.lat, station.geometry.location.lng),
        vicinity: station.vicinity
      }));

      return {
        stations: stations.slice(0, 5), // Top 5 stations
        connectivityScore: this.calculateConnectivityScore(stations),
        totalStations: stations.length
      };
    } catch (error) {
      console.error('Error fetching transport data:', error);
      return this.getMockTransportData();
    }
  }

  // 7. Weather Data
  async getWeatherData(location) {
    if (!this.apiKeys.openWeather) {
      return this.getMockWeatherData();
    }

    try {
      // Ensure coordinates (resolve via Mapbox if needed)
      const coords = await this.resolveCoordinates(location);
      const lat = coords.lat || 0;
      const lng = coords.lng || 0;

      const response = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
        params: {
          lat: lat,
          lon: lng,
          appid: this.apiKeys.openWeather,
          units: 'metric'
        }
      });

      return {
        temperature: response.data.main.temp,
        humidity: response.data.main.humidity,
        description: response.data.weather[0].description,
        windSpeed: response.data.wind.speed,
        lastUpdated: new Date()
      };
    } catch (error) {
      console.error('Error fetching weather data:', error);
      return this.getMockWeatherData();
    }
  }

  // 8. Market Trends Analysis
  async getMarketTrends(location) {
    const cacheKey = `market_trends_${location.city}`;
    
    return await this.getCachedData(cacheKey, async () => {
      try {
        // Get historical data from database
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const historicalListings = await Listing.find({
          city: location.city,
          type: location.type,
          createdAt: { $gte: sixMonthsAgo }
        }).sort({ createdAt: 1 });

        // Calculate trends
        const monthlyData = this.calculateMonthlyTrends(historicalListings);
        const priceGrowth = this.calculatePriceGrowth(monthlyData);
        const demandTrends = this.calculateDemandTrends(historicalListings);

        return {
          monthlyData,
          priceGrowth,
          demandTrends,
          marketSentiment: this.calculateMarketSentiment(priceGrowth, demandTrends),
          lastUpdated: new Date()
        };
      } catch (error) {
        console.error('Error fetching market trends:', error);
        return null;
      }
    });
  }

  // 9. Investment Analysis
  async getInvestmentAnalysis(property, marketData, locationData) {
    try {
      const currentPrice = property.offer ? property.discountPrice : property.regularPrice;
      
      // Calculate ROI based on market data
      const roi = this.calculateROI(currentPrice, marketData, property);
      
      // Calculate appreciation potential
      const appreciation = this.calculateAppreciation(currentPrice, marketData, locationData);
      
      // Calculate risk score
      const riskScore = this.calculateRiskScore(property, marketData, locationData);
      
      // Calculate investment score
      const investmentScore = this.calculateInvestmentScore(roi, appreciation, riskScore);

      return {
        roi,
        appreciation,
        riskScore,
        investmentScore,
        recommendation: this.getInvestmentRecommendation(investmentScore),
        timeline: this.getInvestmentTimeline(roi, appreciation),
        lastUpdated: new Date()
      };
    } catch (error) {
      console.error('Error calculating investment analysis:', error);
      return null;
    }
  }

  // Helper Methods
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  calculateLocationScore(amenities, crimeData, schoolData, transportData) {
    let score = 0;

    // Amenities score (0-30)
    const amenityCount = Object.values(amenities || {}).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0);
    score += Math.min(amenityCount * 1.5, 30);

    // Crime score (0-25)
    score += (crimeData?.safetyScore || 75) * 0.25;

    // School score (0-25)
    score += Math.min(25, (schoolData?.averageRating || 4) * 5);

    // Transport score (0-20)
    const conn = transportData?.connectivityScore ?? 0;
    score += conn > 20 ? Math.min(20, conn * 0.2) : Math.min(20, conn);

    return Math.round(Math.min(score, 100));
  }

  // Normalized 0-20 component for calculateLocationScore (fixing km-vs-meters unit bug)
  calculateConnectivityScore(stations = []) {
    const metrics = this.calculateTransitScore(stations, []);
    return metrics.connectivityComponent;
  }

  // Comprehensive 0-100 Transit Score engine
  calculateTransitScore(stations = [], airports = []) {
    const validStations = (stations || []).filter(s => Number.isFinite(Number(s.distance)));
    const sorted = [...validStations].sort((a, b) => a.distance - b.distance);
    const nearestStation = sorted[0] || null;

    const railMetroStations = sorted.filter(s =>
      ['metro', 'rail'].includes(s.mode) || /metro|rail|station|junction|terminal/i.test(s.name || '')
    );
    const busStations = sorted.filter(s =>
      s.mode === 'bus' || /bus/i.test(s.name || '')
    );
    const nearestMetroOrRail = railMetroStations[0] || null;
    const nearestBus = busStations[0] || null;
    const nearestAirport = (airports || []).filter(a => Number.isFinite(Number(a.distance))).sort((a, b) => a.distance - b.distance)[0] || null;

    // 1. Proximity to nearest transit stop (max 40 pts)
    let proximityPts = 0;
    if (nearestStation) {
      const d = nearestStation.distance;
      if (d <= 0.3) proximityPts = 40;
      else if (d <= 0.6) proximityPts = 35;
      else if (d <= 1.0) proximityPts = 28;
      else if (d <= 2.0) proximityPts = 20;
      else if (d <= 3.5) proximityPts = 12;
      else if (d <= 6.0) proximityPts = 6;
    }

    // 2. Rapid transit (Metro / Rail) bonus (max 25 pts)
    let rapidTransitPts = 0;
    if (nearestMetroOrRail) {
      const d = nearestMetroOrRail.distance;
      if (d <= 1.0) rapidTransitPts = 25;
      else if (d <= 2.5) rapidTransitPts = 20;
      else if (d <= 4.5) rapidTransitPts = 13;
      else if (d <= 6.0) rapidTransitPts = 7;
    }

    // 3. Stop density within 2.5 km (max 20 pts)
    const nearbyStopCount = sorted.filter(s => s.distance <= 2.5).length;
    const densityPts = Math.min(20, nearbyStopCount * 3);

    // 4. Multi-modal diversity & airport reach (max 15 pts)
    let multimodalPts = 0;
    if (nearestBus && nearestBus.distance <= 3.0) multimodalPts += 5;
    if (nearestMetroOrRail && nearestMetroOrRail.distance <= 5.0) multimodalPts += 5;
    if (nearestAirport && nearestAirport.distance <= 45.0) multimodalPts += 5;

    const score = Math.max(0, Math.min(100, Math.round(proximityPts + rapidTransitPts + densityPts + multimodalPts)));

    let grade = 'Minimal Transit';
    if (score >= 85) grade = "Rider's Paradise";
    else if (score >= 70) grade = 'Excellent Transit';
    else if (score >= 50) grade = 'Good Transit';
    else if (score >= 30) grade = 'Some Transit';

    const commuteEstimates = {
      nearestStopWalk: nearestStation ? `${nearestStation.walkMinutes || Math.max(1, Math.round(nearestStation.distance * 12))} min walk` : 'N/A',
      metroOrRail: nearestMetroOrRail ? `${nearestMetroOrRail.driveMinutes || Math.max(2, Math.round(nearestMetroOrRail.distance * 2.4))} min drive (${nearestMetroOrRail.distance.toFixed(1)} km)` : 'Not within 6 km',
      busStop: nearestBus ? `${nearestBus.walkMinutes || Math.max(1, Math.round(nearestBus.distance * 12))} min walk (${nearestBus.distance.toFixed(1)} km)` : 'Not within 6 km',
      airport: nearestAirport ? `${nearestAirport.driveMinutes || Math.max(10, Math.round(nearestAirport.distance * 2))} min drive (${nearestAirport.distance.toFixed(0)} km)` : '45+ km away'
    };

    return {
      score,
      grade,
      connectivityComponent: Number(((score / 100) * 20).toFixed(1)),
      breakdown: {
        proximity: proximityPts,
        rapidTransit: rapidTransitPts,
        stopDensity: densityPts,
        multimodal: multimodalPts
      },
      nearbyStopCount,
      nearestStation,
      nearestMetroOrRail,
      nearestBus,
      nearestAirport,
      commuteEstimates
    };
  }

  // Daily Essentials & Walkability Score (0-100) based on live POI proximity across 6 lifestyle pillars
  calculateWalkabilityScore(amenities = {}) {
    const pillars = [
      { key: 'shopping_mall', label: 'Groceries & Shopping', maxPts: 20 },
      { key: 'hospital', label: 'Hospitals & Clinics', maxPts: 15 },
      { key: 'pharmacy', label: 'Pharmacies', maxPts: 15 },
      { key: 'school', label: 'Schools & Colleges', maxPts: 15 },
      { key: 'restaurant', label: 'Dining & Cafes', maxPts: 15 },
      { key: 'park', label: 'Parks & Fitness', maxPts: 10, altKey: 'gym' },
      { key: 'bank', label: 'Banks & ATMs', maxPts: 10 }
    ];

    let total = 0;
    const pillarScores = {};

    for (const p of pillars) {
      const list = [
        ...(Array.isArray(amenities[p.key]) ? amenities[p.key] : []),
        ...(p.altKey && Array.isArray(amenities[p.altKey]) ? amenities[p.altKey] : [])
      ].sort((a, b) => a.distance - b.distance);

      const nearest = list[0];
      let pts = 0;
      if (nearest) {
        if (nearest.distance <= 0.8) pts = p.maxPts;
        else if (nearest.distance <= 1.5) pts = Math.round(p.maxPts * 0.8);
        else if (nearest.distance <= 2.5) pts = Math.round(p.maxPts * 0.55);
        else if (nearest.distance <= 4.5) pts = Math.round(p.maxPts * 0.3);
      }
      total += pts;
      pillarScores[p.key] = {
        label: p.label,
        score: pts,
        maxPts: p.maxPts,
        nearestDistance: nearest ? nearest.distance : null,
        count: list.length
      };
    }

    const score = Math.max(0, Math.min(100, total));
    let label = 'Car-Dependent';
    if (score >= 85) label = "Walker's Paradise";
    else if (score >= 70) label = 'Very Walkable';
    else if (score >= 50) label = 'Somewhat Walkable';

    return { score, label, pillarScores };
  }

  calculateROI(currentPrice, marketData, property) {
    if (!marketData) return { annual: 8, monthly: 0.67 };
    
    const avgPrice = marketData.averagePrice;
    const priceRatio = currentPrice / avgPrice;
    
    // Base ROI calculation
    let baseROI = property.type === 'rent' ? 6 : 10;
    
    // Adjust based on price ratio
    if (priceRatio < 0.9) baseROI += 2; // Good deal
    else if (priceRatio > 1.1) baseROI -= 2; // Overpriced
    
    return {
      annual: baseROI,
      monthly: baseROI / 12,
      potential: baseROI + (Math.random() * 4 - 2) // Add some variation
    };
  }

  calculateAppreciation(currentPrice, marketData, locationData) {
    if (!marketData || !locationData) return { annual: 8, fiveYear: 0 };
    
    const baseAppreciation = 8;
    const locationBonus = locationData.locationScore / 10;
    const marketBonus = marketData.priceGrowth || 0;
    
    const annual = baseAppreciation + locationBonus + marketBonus;
    const fiveYear = Math.pow(1 + annual/100, 5) - 1;
    
    return {
      annual: Math.max(0, annual),
      fiveYear: fiveYear * 100,
      projectedValue: currentPrice * (1 + annual/100)
    };
  }

  calculateRiskScore(property, marketData, locationData) {
    let risk = 50; // Base risk
    
    // Location risk
    if (locationData && locationData.crimeData) {
      risk += locationData.crimeData.safetyScore > 80 ? -20 : 20;
    }
    
    // Market risk
    if (marketData && marketData.marketActivity < 5) {
      risk += 15; // Low market activity = higher risk
    }
    
    // Property risk
    if (property.bedrooms < 2) risk += 10; // Smaller properties = higher risk
    if (property.area < 1000) risk += 10; // Smaller area = higher risk
    
    return Math.max(0, Math.min(100, risk));
  }

  calculateInvestmentScore(roi, appreciation, riskScore) {
    const roiScore = roi.annual * 3; // Weight ROI heavily
    const appreciationScore = appreciation.annual * 2;
    const riskPenalty = riskScore * 0.5;
    
    return Math.max(0, Math.min(100, roiScore + appreciationScore - riskPenalty));
  }

  getInvestmentRecommendation(score) {
    if (score >= 80) return 'Excellent Investment';
    if (score >= 60) return 'Good Investment';
    if (score >= 40) return 'Fair Investment';
    return 'Consider Alternatives';
  }

  getInvestmentTimeline(roi, appreciation) {
    return {
      oneYear: {
        roi: roi.annual,
        appreciation: appreciation.annual,
        totalReturn: roi.annual + appreciation.annual
      },
      threeYear: {
        roi: roi.annual * 3,
        appreciation: Math.pow(1 + appreciation.annual/100, 3) - 1,
        totalReturn: (roi.annual * 3) + (Math.pow(1 + appreciation.annual/100, 3) - 1)
      },
      fiveYear: {
        roi: roi.annual * 5,
        appreciation: appreciation.fiveYear,
        totalReturn: (roi.annual * 5) + appreciation.fiveYear
      }
    };
  }

  // Legacy duplicate mock definitions removed — primary empty fallbacks defined above


  getMockWeatherData() {
    return {
      temperature: 25,
      humidity: 60,
      description: 'Partly cloudy',
      windSpeed: 10,
      lastUpdated: new Date()
    };
  }

  calculateMonthlyTrends(listings) {
    // Group listings by month and calculate average prices
    const monthlyData = {};
    
    listings.forEach(listing => {
      const month = new Date(listing.createdAt).toISOString().substring(0, 7);
      if (!monthlyData[month]) {
        monthlyData[month] = { prices: [], count: 0 };
      }
      monthlyData[month].prices.push(listing.regularPrice);
      monthlyData[month].count++;
    });

    // Calculate averages
    Object.keys(monthlyData).forEach(month => {
      const prices = monthlyData[month].prices;
      monthlyData[month].averagePrice = prices.reduce((a, b) => a + b, 0) / prices.length;
      monthlyData[month].minPrice = Math.min(...prices);
      monthlyData[month].maxPrice = Math.max(...prices);
    });

    return monthlyData;
  }

  calculatePriceGrowth(monthlyData) {
    const months = Object.keys(monthlyData).sort();
    if (months.length < 2) return 0;
    
    const firstMonth = monthlyData[months[0]].averagePrice;
    const lastMonth = monthlyData[months[months.length - 1]].averagePrice;
    
    return ((lastMonth - firstMonth) / firstMonth) * 100;
  }

  calculateDemandTrends(listings) {
    const monthlyCounts = {};
    
    listings.forEach(listing => {
      const month = new Date(listing.createdAt).toISOString().substring(0, 7);
      monthlyCounts[month] = (monthlyCounts[month] || 0) + 1;
    });

    return monthlyCounts;
  }

  calculateMarketSentiment(priceGrowth, demandTrends) {
    let sentiment = 'Neutral';
    
    if (priceGrowth > 5 && Object.values(demandTrends).some(count => count > 10)) {
      sentiment = 'Bullish';
    } else if (priceGrowth < -5 || Object.values(demandTrends).every(count => count < 5)) {
      sentiment = 'Bearish';
    }
    
    return sentiment;
  }

  // 8. Mapbox Route Planning
  async getRoutePlan(waypoints, profile = 'driving') {
    if (!this.apiKeys.mapbox) {
      return this.getMockRouteData();
    }

    try {
      const coordinates = waypoints.map(wp => `${wp.longitude},${wp.latitude}`).join(';');
      const url = `https://api.mapbox.com/directions/v5/mapbox/${profile}/${coordinates}`;
      
      const response = await axios.get(url, {
        params: {
          geometries: 'geojson',
          overview: 'full',
          steps: true,
          access_token: this.apiKeys.mapbox
        }
      });

      if (response.data.routes && response.data.routes.length > 0) {
        const route = response.data.routes[0];
        return {
          distance: route.distance / 1000, // Convert to km
          duration: route.duration / 60, // Convert to minutes
          geometry: route.geometry,
          legs: route.legs,
          waypoints: response.data.waypoints,
          success: true
        };
      } else {
        throw new Error('No routes found');
      }
    } catch (error) {
      console.error('Error fetching route from Mapbox:', error);
      return this.getMockRouteData();
    }
  }

  // Mock route data fallback
  getMockRouteData() {
    return {
      distance: Math.random() * 20 + 5, // 5-25 km
      duration: Math.random() * 60 + 15, // 15-75 minutes
      geometry: null,
      legs: [],
      waypoints: [],
      success: false,
      message: 'Using mock data - Mapbox API not configured'
    };
  }
}

export default new RealTimeDataService();
