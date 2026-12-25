import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  FaMapMarkerAlt, FaRoute, FaLock, FaSchool, FaHospital,
  FaUtensils, FaShoppingCart, FaSubway, FaExternalLinkAlt,
  FaTree, FaPills
} from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import {
  resolveListingCoordinates,
  createCirclePolygonGeoJSON,
  haversineDistanceKm,
  formatPricePin
} from '../../utils/mapboxPropertyCoords';
import { maskAddress } from '../../utils/addressMasking';

const MAPBOX_ACCESS_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

const MAP_STYLES = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  dark: 'mapbox://styles/mapbox/dark-v11'
};

const POI_CATEGORIES = [
  { id: 'transit', label: 'Transit', query: 'metro station bus stand', backendKey: 'transit', icon: FaSubway, color: '#7c3aed' },
  { id: 'school', label: 'Schools', query: 'school', backendKey: 'school', icon: FaSchool, color: '#2563eb' },
  { id: 'hospital', label: 'Hospitals', query: 'hospital', backendKey: 'hospital', icon: FaHospital, color: '#dc2626' },
  { id: 'restaurant', label: 'Dining', query: 'restaurant cafe', backendKey: 'restaurant', icon: FaUtensils, color: '#d97706' },
  { id: 'shopping', label: 'Shopping', query: 'supermarket mall', backendKey: 'shopping_mall', icon: FaShoppingCart, color: '#059669' },
  { id: 'park', label: 'Parks', query: 'park', backendKey: 'park', icon: FaTree, color: '#16a34a' },
  { id: 'pharmacy', label: 'Pharmacy', query: 'pharmacy', backendKey: 'pharmacy', icon: FaPills, color: '#0d9488' }
];

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function ListingLocationMap({
  listing,
  isAuthenticated = false,
  isAdminContext = false,
  locationData = null,
  externalPoiCategory = null
}) {
  const navigate = useNavigate();
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const propertyMarkerRef = useRef(null);
  const poiMarkersRef = useRef([]);

  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [mapStyleKey, setMapStyleKey] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'streets'
  );
  const [mapLoaded, setMapLoaded] = useState(false);
  const [resolved, setResolved] = useState(null);
  const [resolving, setResolving] = useState(true);
  const [radiusKm, setRadiusKm] = useState(isAuthenticated ? 2 : 3);
  const [activePoiCategory, setActivePoiCategory] = useState(null);
  const [pois, setPois] = useState([]);
  const [loadingPois, setLoadingPois] = useState(false);

  // Sync dark mode observer
  useEffect(() => {
    const obs = new MutationObserver(() => {
      const dark = document.documentElement.classList.contains('dark');
      setIsDark(dark);
      setMapStyleKey((prev) => (prev === 'satellite' ? prev : dark ? 'dark' : 'streets'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  // Resolve property coordinates honoring authentication rules
  useEffect(() => {
    if (!listing || !MAPBOX_ACCESS_TOKEN) {
      setResolving(false);
      return;
    }
    let cancelled = false;
    setResolving(true);

    resolveListingCoordinates(listing, {
      isAuthenticated,
      accessToken: MAPBOX_ACCESS_TOKEN
    }).then((result) => {
      if (cancelled) return;
      setResolved(result);
      setResolving(false);
    });

    return () => {
      cancelled = true;
    };
  }, [listing?._id, listing?.locationLink, listing?.city, listing?.state, isAuthenticated]);

  const drawRadiusLayer = (map, center, km) => {
    if (!map || !center) return;
    const geo = km > 0 ? createCirclePolygonGeoJSON(center, km) : EMPTY_FC;
    const src = map.getSource('listing-radius-zone');
    if (src) {
      src.setData(geo);
    } else {
      map.addSource('listing-radius-zone', { type: 'geojson', data: geo });
      map.addLayer({
        id: 'listing-radius-fill',
        type: 'fill',
        source: 'listing-radius-zone',
        paint: {
          'fill-color': isAuthenticated ? '#3b82f6' : '#f59e0b',
          'fill-opacity': isAuthenticated ? 0.1 : 0.18
        }
      });
      map.addLayer({
        id: 'listing-radius-line',
        type: 'line',
        source: 'listing-radius-zone',
        paint: {
          'line-color': isAuthenticated ? '#2563eb' : '#d97706',
          'line-width': 2,
          'line-dasharray': [2, 2]
        }
      });
    }
  };

  // Initialize Mapbox instance
  useEffect(() => {
    if (!MAPBOX_ACCESS_TOKEN || !mapContainerRef.current || !resolved?.coords || mapRef.current) return;

    mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;
    const initialZoom = !isAuthenticated ? 11.5 : resolved.precision === 'exact' ? 15 : 13.5;

    const instance = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: MAP_STYLES[mapStyleKey] || MAP_STYLES.streets,
      center: resolved.coords,
      zoom: initialZoom,
      attributionControl: true
    });

    instance.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'top-right');
    instance.addControl(new mapboxgl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');

    instance.on('load', () => {
      drawRadiusLayer(instance, resolved.coords, isAuthenticated ? radiusKm : 3);
      setMapLoaded(true);
    });

    instance.on('style.load', () => {
      drawRadiusLayer(instance, resolved.coords, isAuthenticated ? radiusKm : 3);
    });

    // Drop exact property marker ONLY for authenticated users
    if (isAuthenticated) {
      const addressText = maskAddress(
        listing.propertyNumber || listing.city
          ? {
              propertyNumber: listing.propertyNumber,
              landmark: listing.landmark,
              city: listing.city,
              district: listing.district,
              state: listing.state,
              pincode: listing.pincode
            }
          : listing.address,
        true
      );

      const popup = new mapboxgl.Popup({ offset: 20, maxWidth: '280px' }).setHTML(`
        <div class="font-sans p-2.5 pr-6 text-gray-900 dark:text-gray-100">
          <div class="font-bold text-sm leading-snug mb-1 text-gray-900 dark:text-white">${escapeHtml(listing.name)}</div>
          <div class="text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-1.5">📍 ${escapeHtml(addressText)}</div>
          <div class="text-xs font-extrabold text-blue-600 dark:text-blue-400 pt-1 border-t border-gray-100 dark:border-gray-700">${escapeHtml(formatPricePin(listing))}</div>
        </div>
      `);

      const el = document.createElement('div');
      el.className = 'w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white border-2 border-white shadow-xl flex items-center justify-center cursor-pointer hover:scale-110 transition-transform';
      el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>';

      const marker = new mapboxgl.Marker(el)
        .setLngLat(resolved.coords)
        .setPopup(popup)
        .addTo(instance);
      propertyMarkerRef.current = marker;
    }

    const resizeObs = new ResizeObserver(() => {
      if (mapRef.current) mapRef.current.resize();
    });
    resizeObs.observe(mapContainerRef.current);

    mapRef.current = instance;

    return () => {
      resizeObs.disconnect();
      poiMarkersRef.current.forEach((m) => m.remove());
      poiMarkersRef.current = [];
      if (propertyMarkerRef.current) propertyMarkerRef.current.remove();
      instance.remove();
      mapRef.current = null;
      setMapLoaded(false);
    };
  }, [resolved?.coords?.[0], resolved?.coords?.[1], isAuthenticated]);

  // Update map style
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const url = MAP_STYLES[mapStyleKey];
    if (url) map.setStyle(url);
  }, [mapStyleKey]);

  // Update radius zone when changed
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded || !resolved?.coords) return;
    drawRadiusLayer(map, resolved.coords, isAuthenticated ? radiusKm : 3);
  }, [radiusKm, mapLoaded, resolved?.coords, isAuthenticated]);

  // Fetch & plot POIs prioritizing verified live backend OSM/provider coords, falling back to Mapbox Places
  const handleSelectPoiCategory = async (category, forceOpen = false) => {
    if (!isAuthenticated || !resolved?.coords || !MAPBOX_ACCESS_TOKEN) return;

    if (!forceOpen && activePoiCategory === category.id) {
      setActivePoiCategory(null);
      setPois([]);
      poiMarkersRef.current.forEach((m) => m.remove());
      poiMarkersRef.current = [];
      return;
    }

    setActivePoiCategory(category.id);
    setLoadingPois(true);
    poiMarkersRef.current.forEach((m) => m.remove());
    poiMarkersRef.current = [];

    const plotPoisOnMap = (items) => {
      setPois(items);
      const map = mapRef.current;
      if (map && items.length > 0) {
        const bounds = new mapboxgl.LngLatBounds();
        bounds.extend(resolved.coords);

        items.forEach((poi) => {
          bounds.extend(poi.coords);
          const el = document.createElement('div');
          el.style.backgroundColor = category.color;
          el.className = 'w-6 h-6 rounded-full text-white border-2 border-white shadow-md flex items-center justify-center text-[10px] font-bold cursor-pointer';
          el.textContent = category.label[0];

          const popup = new mapboxgl.Popup({ offset: 12, maxWidth: '230px' }).setHTML(`
            <div class="font-sans text-xs p-2 pr-5 text-gray-900 dark:text-gray-100">
              <div class="font-bold text-gray-900 dark:text-white leading-snug">${escapeHtml(poi.name)}</div>
              <div class="text-gray-600 dark:text-gray-300 mt-0.5 font-medium">${escapeHtml(poi.distanceKm.toFixed(1))} km away</div>
            </div>
          `);

          const m = new mapboxgl.Marker(el).setLngLat(poi.coords).setPopup(popup).addTo(map);
          poiMarkersRef.current.push(m);
        });

        map.fitBounds(bounds, { padding: 55, maxZoom: 15, duration: 600 });
      }
    };

    try {
      // 1. Try pre-fetched live Overpass + provider POIs from locationData first
      const backendArr = category.backendKey === 'transit'
        ? locationData?.transportData?.stations
        : locationData?.amenities?.[category.backendKey];

      const liveItemsWithCoords = Array.isArray(backendArr)
        ? backendArr
            .filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lng))
            .slice(0, 8)
            .map((p, idx) => ({
              id: `${category.id}-${idx}-${p.name}`,
              name: p.name,
              fullAddress: p.vicinity || p.name,
              coords: [p.lng, p.lat],
              distanceKm: Number.isFinite(Number(p.distance))
                ? Number(p.distance)
                : haversineDistanceKm(resolved.coords, [p.lng, p.lat])
            }))
            .sort((a, b) => a.distanceKm - b.distanceKm)
        : [];

      if (liveItemsWithCoords.length > 0) {
        plotPoisOnMap(liveItemsWithCoords);
        setLoadingPois(false);
        return;
      }

      // 2. Fallback to live Mapbox Places search centered at resolved coordinates
      const [lng, lat] = resolved.coords;
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(category.query)}.json?proximity=${lng},${lat}&country=in&types=poi&limit=6&access_token=${MAPBOX_ACCESS_TOKEN}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('POI lookup failed');
      const data = await res.json();
      const features = Array.isArray(data.features) ? data.features : [];

      const mapped = features
        .filter((f) => Array.isArray(f.center) && f.center.length === 2)
        .map((f) => ({
          id: f.id,
          name: f.text || f.place_name,
          fullAddress: f.place_name,
          coords: f.center,
          distanceKm: haversineDistanceKm(resolved.coords, f.center)
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm);

      plotPoisOnMap(mapped);
    } catch {
      setPois([]);
    } finally {
      setLoadingPois(false);
    }
  };

  useEffect(() => {
    if (!externalPoiCategory?.key || !mapLoaded || !resolved?.coords || !isAuthenticated) return;
    const cat = POI_CATEGORIES.find((c) => c.id === externalPoiCategory.key || c.backendKey === externalPoiCategory.key);
    if (cat) {
      handleSelectPoiCategory(cat, true);
    }
  }, [externalPoiCategory?.nonce, mapLoaded, resolved?.coords?.[0], isAuthenticated]);

  const handleOpenRoutePlanner = () => {
    const base = isAdminContext ? '/admin/route-planner' : '/user/route-planner';
    if (!resolved?.coords) {
      navigate(base);
      return;
    }
    const label = [listing.name, listing.city, listing.state].filter(Boolean).join(', ');
    const params = new URLSearchParams({
      destAddress: label,
      destLng: String(resolved.coords[0]),
      destLat: String(resolved.coords[1])
    });
    navigate(`${base}?${params.toString()}`);
  };

  if (!MAPBOX_ACCESS_TOKEN) {
    return null;
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md border border-gray-100 dark:border-gray-700 overflow-hidden mb-6 transition-colors">
      <style>{`
        .mapboxgl-popup-content {
          background: #ffffff !important;
          color: #111827 !important;
          border-radius: 14px !important;
          padding: 4px !important;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.25) !important;
          border: 1px solid #e5e7eb !important;
        }
        .mapboxgl-popup-close-button {
          color: #4b5563 !important;
          font-size: 16px !important;
          padding: 4px 8px !important;
        }
        .mapboxgl-popup-tip {
          border-top-color: #ffffff !important;
          border-bottom-color: #ffffff !important;
        }
        .dark .mapboxgl-popup-content {
          background: #1f2937 !important;
          color: #f9fafb !important;
          border: 1px solid #374151 !important;
        }
        .dark .mapboxgl-popup-close-button {
          color: #d1d5db !important;
        }
        .dark .mapboxgl-popup-tip {
          border-top-color: #1f2937 !important;
          border-bottom-color: #1f2937 !important;
        }
      `}</style>
      <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <FaMapMarkerAlt className="text-red-500" />
            <span>Property Location &amp; Neighborhood Map</span>
            {resolved?.precision === 'exact' && isAuthenticated && (
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                Exact Pin
              </span>
            )}
            {!isAuthenticated && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                <FaLock className="text-[9px]" /> Approximate Area
              </span>
            )}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {isAuthenticated
              ? 'Explore nearby essentials, toggle neighborhood radius, or launch turn-by-turn route planning.'
              : 'Approximate district/area preview shown. Sign in to view exact street location and nearby places.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAuthenticated && (
            <button
              type="button"
              onClick={handleOpenRoutePlanner}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FaRoute />
              <span>Plan Route Here</span>
            </button>
          )}
          {isAuthenticated && listing?.locationLink && (
            <a
              href={listing.locationLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 text-xs font-semibold transition-colors"
            >
              <FaExternalLinkAlt className="text-[10px]" />
              <span>External Map</span>
            </a>
          )}
        </div>
      </div>

      {/* Controls Strip */}
      <div className="px-5 py-2.5 bg-gray-50/80 dark:bg-gray-900/40 border-b border-gray-100 dark:border-gray-700 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {isAuthenticated && POI_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = activePoiCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectPoiCategory(cat)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:border-blue-400'
                }`}
              >
                <Icon className="text-[11px]" />
                <span>{cat.label}</span>
              </button>
            );
          })}
          {isAuthenticated && (
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              aria-label="Neighborhood radius overlay"
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none"
            >
              <option value={0}>Radius Ring: Off</option>
              <option value={1}>1 km Radius</option>
              <option value={2}>2 km Radius</option>
              <option value={5}>5 km Radius</option>
            </select>
          )}
        </div>

        <div className="flex items-center bg-white dark:bg-gray-800 p-0.5 rounded-lg border border-gray-200 dark:border-gray-700">
          {[
            { id: 'streets', label: 'Streets' },
            { id: 'satellite', label: 'Satellite' },
            { id: 'dark', label: 'Dark' }
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setMapStyleKey(st.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                mapStyleKey === st.id
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Map Viewport */}
      <div className="relative h-[320px] sm:h-[380px] w-full bg-gray-100 dark:bg-gray-900">
        {resolving ? (
          <div className="h-full w-full flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
            Loading property map...
          </div>
        ) : !resolved?.coords ? (
          <div className="h-full w-full flex items-center justify-center text-sm text-gray-500 dark:text-gray-400 px-4 text-center">
            Location coordinates unavailable for this property address.
          </div>
        ) : (
          <div ref={mapContainerRef} className="w-full h-full" />
        )}
      </div>

      {/* Nearby POIs Results List (when a POI category is selected) */}
      {isAuthenticated && activePoiCategory && (
        <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-100 dark:border-gray-700">
          {loadingPois ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">Searching nearby places...</p>
          ) : pois.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">No nearby results returned for this category.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {pois.map((poi) => (
                <button
                  key={poi.id}
                  type="button"
                  onClick={() => mapRef.current?.flyTo({ center: poi.coords, zoom: 15 })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-200 hover:border-blue-400 transition-colors"
                >
                  <span className="font-semibold truncate max-w-[180px]">{poi.name}</span>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    {poi.distanceKm.toFixed(1)} km
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
