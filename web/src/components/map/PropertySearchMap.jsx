import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  Layers, Crosshair, PenTool, Trash2, Compass, Check,
  Sliders, MapPin, Lock, Sparkles, Maximize2, Undo2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  resolveListingCoordinates,
  formatPricePin,
  haversineDistanceKm,
  createCirclePolygonGeoJSON,
  isPointInPolygon
} from '../../utils/mapboxPropertyCoords';
import { maskAddress } from '../../utils/addressMasking';

const MAPBOX_ACCESS_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

const MAP_STYLES = {
  streets: 'mapbox://styles/mapbox/streets-v12',
  satellite: 'mapbox://styles/mapbox/satellite-streets-v12',
  dark: 'mapbox://styles/mapbox/dark-v11'
};

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function PropertySearchMap({
  listings = [],
  isAuthenticated = false,
  isAdminContext = false,
  isDark = false,
  hoveredListingId = null,
  onHoverListing = () => {},
  onSpatialFilterChange = () => {},
  heightClass = 'h-[540px] lg:h-[680px]'
}) {
  const navigate = useNavigate();
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const popupRef = useRef(null);
  const coordsByIdRef = useRef(new Map());

  const [mapStyleKey, setMapStyleKey] = useState(isDark ? 'dark' : 'streets');
  const [mapLoaded, setMapLoaded] = useState(false);
  const [resolvingCoords, setResolvingCoords] = useState(false);
  const [resolvedCount, setResolvedCount] = useState(0);

  // Spatial filter states
  const [filterByBounds, setFilterByBounds] = useState(false);
  const [radiusKm, setRadiusKm] = useState(0); // 0 = disabled, otherwise 2/5/10/25
  const [radiusCenter, setRadiusCenter] = useState(null); // [lng, lat]
  const [pickingRadiusCenter, setPickingRadiusCenter] = useState(false);

  const [drawMode, setDrawMode] = useState(false);
  const [drawVertices, setDrawVertices] = useState([]); // Array<[lng, lat]>
  const [activePolygon, setActivePolygon] = useState(null); // Array<[lng, lat]>

  // Keep refs of interaction modes for map click handlers without rebinding
  const modeRef = useRef({ pickingRadiusCenter: false, drawMode: false, radiusKm: 0 });
  useEffect(() => {
    modeRef.current = { pickingRadiusCenter, drawMode, radiusKm };
  }, [pickingRadiusCenter, drawMode, radiusKm]);

  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // Sync map style default when theme changes unless user selected satellite
  useEffect(() => {
    setMapStyleKey((prev) => {
      if (prev === 'satellite') return prev;
      return isDark ? 'dark' : 'streets';
    });
  }, [isDark]);

  // Helper to build listing detail URL matching page context
  const getListingPath = useCallback(
    (id) => {
      if (isAdminContext) return `/admin/listing/${id}`;
      if (isAuthenticated) return `/user/listing/${id}`;
      return `/listing/${id}`;
    },
    [isAdminContext, isAuthenticated]
  );

  const buildGeoJSON = useCallback(() => {
    const features = [];
    listings.forEach((listing) => {
      const entry = coordsByIdRef.current.get(listing._id);
      if (!entry?.coords) return;
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: entry.coords
        },
        properties: {
          id: listing._id,
          name: listing.name || 'Property',
          priceLabel: formatPricePin(listing),
          listingType: listing.type || 'sale',
          isVerified: Boolean(listing.isVerified),
          isOffer: Boolean(listing.offer),
          hovered: hoveredListingId === listing._id ? 1 : 0,
          bedrooms: listing.bedrooms || 0,
          bathrooms: listing.bathrooms || 0,
          image: listing.imageUrls?.[0] || '',
          addressLabel: maskAddress(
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
            isAuthenticated
          )
        }
      });
    });
    return { type: 'FeatureCollection', features };
  }, [listings, hoveredListingId, isAuthenticated]);

  const buildDrawOverlayGeoJSON = useCallback(() => {
    const pts = activePolygon || drawVertices;
    const features = [];
    if (Array.isArray(pts) && pts.length > 0) {
      pts.forEach((coord, idx) => {
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: coord },
          properties: { index: idx }
        });
      });
      if (pts.length === 2) {
        features.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: pts },
          properties: {}
        });
      }
      if (pts.length >= 3) {
        const ring = [...pts, pts[0]];
        features.push({
          type: 'Feature',
          geometry: { type: 'Polygon', coordinates: [ring] },
          properties: {}
        });
      }
    }
    return { type: 'FeatureCollection', features };
  }, [activePolygon, drawVertices]);

  // Add or refresh all GeoJSON sources and Mapbox layers cleanly after initial load or setStyle
  const ensureMapLayers = useCallback(
    (map) => {
      if (!map) return;

      if (!map.getSource('urbansetu-properties')) {
        map.addSource('urbansetu-properties', {
          type: 'geojson',
          data: buildGeoJSON(),
          cluster: true,
          clusterMaxZoom: 13,
          clusterRadius: 48
        });
      }

      if (!map.getLayer('urbansetu-clusters')) {
        map.addLayer({
          id: 'urbansetu-clusters',
          type: 'circle',
          source: 'urbansetu-properties',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': [
              'step',
              ['get', 'point_count'],
              '#2563eb',
              6,
              '#4f46e5',
              15,
              '#7c3aed'
            ],
            'circle-radius': ['step', ['get', 'point_count'], 19, 6, 24, 15, 29],
            'circle-stroke-width': 3,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.92
          }
        });
      }

      if (!map.getLayer('urbansetu-cluster-count')) {
        map.addLayer({
          id: 'urbansetu-cluster-count',
          type: 'symbol',
          source: 'urbansetu-properties',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['DIN Offc Pro Bold', 'Arial Unicode MS Bold'],
            'text-size': 13
          },
          paint: {
            'text-color': '#ffffff'
          }
        });
      }

      if (!map.getLayer('urbansetu-unclustered-pin')) {
        map.addLayer({
          id: 'urbansetu-unclustered-pin',
          type: 'circle',
          source: 'urbansetu-properties',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': [
              'case',
              ['==', ['get', 'hovered'], 1],
              '#f59e0b',
              ['==', ['get', 'listingType'], 'rent'],
              '#7c3aed',
              '#059669'
            ],
            'circle-radius': ['case', ['==', ['get', 'hovered'], 1], 11, 8],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff'
          }
        });
      }

      if (!map.getLayer('urbansetu-unclustered-label')) {
        map.addLayer({
          id: 'urbansetu-unclustered-label',
          type: 'symbol',
          source: 'urbansetu-properties',
          filter: ['!', ['has', 'point_count']],
          layout: {
            'text-field': ['get', 'priceLabel'],
            'text-font': ['DIN Offc Pro Bold', 'Arial Unicode MS Bold'],
            'text-size': 11,
            'text-offset': [0, -1.65],
            'text-anchor': 'bottom',
            'text-allow-overlap': false,
            'text-padding': 4
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': [
              'case',
              ['==', ['get', 'hovered'], 1],
              '#d97706',
              ['==', ['get', 'listingType'], 'rent'],
              '#5b21b6',
              '#065f46'
            ],
            'text-halo-width': 2.2
          }
        });
      }

      if (!map.getSource('urbansetu-radius')) {
        map.addSource('urbansetu-radius', {
          type: 'geojson',
          data: radiusCenter && radiusKm > 0 ? createCirclePolygonGeoJSON(radiusCenter, radiusKm) : EMPTY_FC
        });
      }
      if (!map.getLayer('urbansetu-radius-fill')) {
        map.addLayer({
          id: 'urbansetu-radius-fill',
          type: 'fill',
          source: 'urbansetu-radius',
          paint: {
            'fill-color': '#3b82f6',
            'fill-opacity': 0.12
          }
        });
      }
      if (!map.getLayer('urbansetu-radius-outline')) {
        map.addLayer({
          id: 'urbansetu-radius-outline',
          type: 'line',
          source: 'urbansetu-radius',
          paint: {
            'line-color': '#2563eb',
            'line-width': 2,
            'line-dasharray': [2, 2]
          }
        });
      }

      if (!map.getSource('urbansetu-draw')) {
        map.addSource('urbansetu-draw', {
          type: 'geojson',
          data: buildDrawOverlayGeoJSON()
        });
      }
      if (!map.getLayer('urbansetu-draw-fill')) {
        map.addLayer({
          id: 'urbansetu-draw-fill',
          type: 'fill',
          source: 'urbansetu-draw',
          filter: ['==', '$type', 'Polygon'],
          paint: {
            'fill-color': '#6366f1',
            'fill-opacity': 0.18
          }
        });
      }
      if (!map.getLayer('urbansetu-draw-line')) {
        map.addLayer({
          id: 'urbansetu-draw-line',
          type: 'line',
          source: 'urbansetu-draw',
          paint: {
            'line-color': '#4f46e5',
            'line-width': 2.5,
            'line-dasharray': [3, 2]
          }
        });
      }
      if (!map.getLayer('urbansetu-draw-points')) {
        map.addLayer({
          id: 'urbansetu-draw-points',
          type: 'circle',
          source: 'urbansetu-draw',
          filter: ['==', '$type', 'Point'],
          paint: {
            'circle-radius': 5.5,
            'circle-color': '#ffffff',
            'circle-stroke-color': '#4f46e5',
            'circle-stroke-width': 2.5
          }
        });
      }
    },
    [buildGeoJSON, buildDrawOverlayGeoJSON, radiusCenter, radiusKm]
  );

  // Compute filtered listing IDs whenever spatial filters change
  const recomputeSpatialFilter = useCallback(() => {
    const map = mapRef.current;
    const hasBoundsFilter = filterByBounds && map;
    const hasRadiusFilter = radiusKm > 0 && Array.isArray(radiusCenter);
    const hasPolygonFilter = Array.isArray(activePolygon) && activePolygon.length >= 3;

    if (!hasBoundsFilter && !hasRadiusFilter && !hasPolygonFilter) {
      onSpatialFilterChange(null, { bounds: false, radiusKm: 0, polygon: false });
      return;
    }

    const bounds = hasBoundsFilter ? map.getBounds() : null;
    const matchedIds = new Set();

    listings.forEach((listing) => {
      const entry = coordsByIdRef.current.get(listing._id);
      if (!entry?.coords) return;
      const [lng, lat] = entry.coords;

      if (bounds && !bounds.contains([lng, lat])) return;
      if (hasRadiusFilter && haversineDistanceKm(radiusCenter, [lng, lat]) > radiusKm) return;
      if (hasPolygonFilter && !isPointInPolygon([lng, lat], activePolygon)) return;

      matchedIds.add(listing._id);
    });

    onSpatialFilterChange(matchedIds, {
      bounds: hasBoundsFilter,
      radiusKm: hasRadiusFilter ? radiusKm : 0,
      polygon: hasPolygonFilter
    });
  }, [filterByBounds, radiusKm, radiusCenter, activePolygon, listings, onSpatialFilterChange]);

  // Initialize Mapbox map instance once
  useEffect(() => {
    if (!MAPBOX_ACCESS_TOKEN || !mapContainerRef.current || mapRef.current) return;

    mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;
    const instance = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: MAP_STYLES[mapStyleKey] || MAP_STYLES.streets,
      center: [78.9629, 20.5937], // India center fallback
      zoom: 4.5,
      attributionControl: true
    });

    instance.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'top-right');
    instance.addControl(new mapboxgl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');

    instance.on('load', () => {
      ensureMapLayers(instance);
      setMapLoaded(true);
    });

    instance.on('style.load', () => {
      ensureMapLayers(instance);
    });

    // Cluster expansion click
    instance.on('click', 'urbansetu-clusters', (e) => {
      if (modeRef.current.drawMode || modeRef.current.pickingRadiusCenter) return;
      const features = instance.queryRenderedFeatures(e.point, { layers: ['urbansetu-clusters'] });
      if (!features.length) return;
      const clusterId = features[0].properties.cluster_id;
      const source = instance.getSource('urbansetu-properties');
      source?.getClusterExpansionZoom(clusterId, (err, zoom) => {
        if (err) return;
        instance.easeTo({ center: features[0].geometry.coordinates, zoom: Math.min(zoom + 0.5, 16) });
      });
    });

    // Unclustered property click -> open rich interactive card popup
    instance.on('click', 'urbansetu-unclustered-pin', (e) => {
      if (modeRef.current.drawMode || modeRef.current.pickingRadiusCenter) return;
      const feature = e.features?.[0];
      if (!feature) return;

      const coords = feature.geometry.coordinates.slice();
      const props = feature.properties || {};
      const detailPath = getListingPath(props.id);

      const html = `
        <div class="w-60 overflow-hidden rounded-xl font-sans">
          ${props.image ? `<img src="${escapeHtml(props.image)}" alt="${escapeHtml(props.name)}" class="w-full h-28 object-cover rounded-t-lg mb-2" />` : ''}
          <div class="px-1">
            <div class="flex items-center justify-between gap-1 mb-1">
              <span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${props.listingType === 'rent' ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-700'}">
                ${props.listingType === 'rent' ? 'For Rent' : 'For Sale'}
              </span>
              ${props.isVerified ? '<span class="text-[10px] font-bold text-emerald-600">✓ Verified</span>' : ''}
            </div>
            <div class="font-bold text-sm leading-snug mb-1 line-clamp-1">${escapeHtml(props.name)}</div>
            <div class="text-xs opacity-75 mb-1.5 line-clamp-1">📍 ${escapeHtml(props.addressLabel)}</div>
            <div class="flex items-center justify-between pt-1.5 border-t border-gray-200 dark:border-gray-700">
              <span class="font-extrabold text-blue-600 dark:text-blue-400 text-sm">${escapeHtml(props.priceLabel)}</span>
              <span class="text-[11px] opacity-80">${props.bedrooms || 0} BHK · ${props.bathrooms || 0} Bath</span>
            </div>
            <button data-listing-nav="${escapeHtml(detailPath)}" class="mt-2.5 w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold text-center cursor-pointer transition-colors">
              View Property →
            </button>
          </div>
        </div>
      `;

      if (popupRef.current) popupRef.current.remove();
      const popup = new mapboxgl.Popup({ offset: 14, closeButton: true, maxWidth: '280px' })
        .setLngLat(coords)
        .setHTML(html)
        .addTo(instance);

      popupRef.current = popup;
      const el = popup.getElement();
      const btn = el?.querySelector('[data-listing-nav]');
      if (btn) {
        btn.addEventListener('click', () => {
          navigateRef.current(btn.getAttribute('data-listing-nav'));
        });
      }
    });

    instance.on('mouseenter', 'urbansetu-clusters', () => {
      instance.getCanvas().style.cursor = 'pointer';
    });
    instance.on('mouseleave', 'urbansetu-clusters', () => {
      instance.getCanvas().style.cursor = modeRef.current.drawMode || modeRef.current.pickingRadiusCenter ? 'crosshair' : '';
    });

    instance.on('mouseenter', 'urbansetu-unclustered-pin', (e) => {
      instance.getCanvas().style.cursor = 'pointer';
      const id = e.features?.[0]?.properties?.id;
      if (id) onHoverListing(id);
    });
    instance.on('mouseleave', 'urbansetu-unclustered-pin', () => {
      instance.getCanvas().style.cursor = modeRef.current.drawMode || modeRef.current.pickingRadiusCenter ? 'crosshair' : '';
      onHoverListing(null);
    });

    // Map click handler for Radius Center selection & Draw Polygon vertices
    instance.on('click', (e) => {
      const lngLat = [e.lngLat.lng, e.lngLat.lat];
      if (modeRef.current.pickingRadiusCenter) {
        setRadiusCenter(lngLat);
        setPickingRadiusCenter(false);
        if (modeRef.current.radiusKm === 0) setRadiusKm(5);
        return;
      }
      if (modeRef.current.drawMode) {
        setDrawVertices((prev) => [...prev, lngLat]);
      }
    });

    mapRef.current = instance;

    // Auto-resize when split/full container shifts dimensions
    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.resize();
      }
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      if (popupRef.current) popupRef.current.remove();
      instance.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-evaluate bounds filter when map viewport changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleMove = () => {
      if (filterByBounds) recomputeSpatialFilter();
    };
    map.on('moveend', handleMove);
    return () => {
      map.off('moveend', handleMove);
    };
  }, [filterByBounds, recomputeSpatialFilter]);

  // Switch map style smoothly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const nextUrl = MAP_STYLES[mapStyleKey];
    if (nextUrl) {
      map.setStyle(nextUrl);
    }
  }, [mapStyleKey]);

  // Update map cursor for draw/radius modes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = drawMode || pickingRadiusCenter ? 'crosshair' : '';
  }, [drawMode, pickingRadiusCenter]);

  // Batch-resolve listing coordinates whenever listings or auth state changes
  useEffect(() => {
    if (!MAPBOX_ACCESS_TOKEN) return;
    let cancelled = false;

    const runResolve = async () => {
      setResolvingCoords(true);
      const batchSize = 6;
      for (let i = 0; i < listings.length; i += batchSize) {
        if (cancelled) return;
        const slice = listings.slice(i, i + batchSize);
        await Promise.all(
          slice.map(async (listing) => {
            if (!listing?._id) return;
            const resolved = await resolveListingCoordinates(listing, {
              isAuthenticated,
              accessToken: MAPBOX_ACCESS_TOKEN
            });
            if (resolved?.coords) {
              coordsByIdRef.current.set(listing._id, resolved);
            }
          })
        );
      }

      if (cancelled) return;
      const validPoints = listings
        .map((l) => coordsByIdRef.current.get(l._id)?.coords)
        .filter(Boolean);
      setResolvedCount(validPoints.length);
      setResolvingCoords(false);

      const map = mapRef.current;
      if (map) {
        const src = map.getSource('urbansetu-properties');
        if (src) src.setData(buildGeoJSON());

        if (validPoints.length > 0 && !filterByBounds && !activePolygon && radiusKm === 0) {
          const bounds = new mapboxgl.LngLatBounds();
          validPoints.forEach((pt) => bounds.extend(pt));
          map.fitBounds(bounds, {
            padding: 60,
            maxZoom: isAuthenticated ? 13.5 : 10,
            duration: 600
          });
        }
      }
      recomputeSpatialFilter();
    };

    runResolve();
    return () => {
      cancelled = true;
    };
  }, [listings, isAuthenticated]);

  // Push GeoJSON updates cleanly on hover / listing change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const src = map.getSource('urbansetu-properties');
    if (src) src.setData(buildGeoJSON());
  }, [mapLoaded, hoveredListingId, buildGeoJSON]);

  // Push radius overlay GeoJSON + recompute spatial filter
  useEffect(() => {
    const map = mapRef.current;
    if (map && mapLoaded) {
      const src = map.getSource('urbansetu-radius');
      if (src) {
        src.setData(
          radiusCenter && radiusKm > 0
            ? createCirclePolygonGeoJSON(radiusCenter, radiusKm)
            : EMPTY_FC
        );
      }
    }
    recomputeSpatialFilter();
  }, [radiusCenter, radiusKm, mapLoaded, recomputeSpatialFilter]);

  // Push draw polygon GeoJSON + recompute spatial filter
  useEffect(() => {
    const map = mapRef.current;
    if (map && mapLoaded) {
      const src = map.getSource('urbansetu-draw');
      if (src) src.setData(buildDrawOverlayGeoJSON());
    }
    recomputeSpatialFilter();
  }, [drawVertices, activePolygon, mapLoaded, buildDrawOverlayGeoJSON, recomputeSpatialFilter]);

  useEffect(() => {
    recomputeSpatialFilter();
  }, [filterByBounds, recomputeSpatialFilter]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts = listings.map((l) => coordsByIdRef.current.get(l._id)?.coords).filter(Boolean);
    if (!pts.length) return;
    const bounds = new mapboxgl.LngLatBounds();
    pts.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, { padding: 60, maxZoom: isAuthenticated ? 14 : 10.5, duration: 700 });
  };

  const handleUseMapCenterForRadius = (km) => {
    setRadiusKm(km);
    if (km === 0) {
      setRadiusCenter(null);
      setPickingRadiusCenter(false);
      return;
    }
    if (!radiusCenter && mapRef.current) {
      const center = mapRef.current.getCenter();
      setRadiusCenter([center.lng, center.lat]);
    }
  };

  const handleFinishPolygon = () => {
    if (drawVertices.length < 3) return;
    setActivePolygon(drawVertices);
    setDrawMode(false);
  };

  const handleClearSpatialFilters = () => {
    setFilterByBounds(false);
    setRadiusKm(0);
    setRadiusCenter(null);
    setPickingRadiusCenter(false);
    setDrawMode(false);
    setDrawVertices([]);
    setActivePolygon(null);
  };

  const hasAnySpatialFilter = filterByBounds || radiusKm > 0 || Boolean(activePolygon);

  if (!MAPBOX_ACCESS_TOKEN) {
    return (
      <div className={`${heightClass} rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 flex flex-col items-center justify-center p-6 text-center`}>
        <MapPin className="w-10 h-10 text-blue-500 mb-3 opacity-80" />
        <h3 className="font-bold text-gray-800 dark:text-white mb-1">Interactive Map Unavailable</h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm">
          Please configure <code>VITE_MAPBOX_ACCESS_TOKEN</code> in your frontend environment to enable clustered map search.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative ${heightClass} w-full rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 shadow-lg bg-gray-100 dark:bg-gray-900`}>
      <style>{`
        .mapboxgl-popup-content {
          background: #ffffff !important;
          color: #111827 !important;
          border-radius: 14px !important;
          padding: 10px !important;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.25) !important;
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

      {/* Map Canvas */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Top Interactive Map Controls Bar */}
      <div className="absolute top-3 left-3 right-14 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
        {/* Map Bounds Filter Toggle */}
        <button
          type="button"
          onClick={() => setFilterByBounds((v) => !v)}
          className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-md backdrop-blur-md border transition-all ${
            filterByBounds
              ? 'bg-blue-600 text-white border-blue-500'
              : 'bg-white/95 dark:bg-gray-900/90 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:bg-white'
          }`}
          title="Restrict listing results to current visible map viewport"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>{filterByBounds ? 'Bounds Filter: ON' : 'Search This Area'}</span>
        </button>

        {/* Radius Selector + Pick Center */}
        <div className="pointer-events-auto inline-flex items-center gap-1 bg-white/95 dark:bg-gray-900/90 backdrop-blur-md rounded-xl px-2 py-1 shadow-md border border-gray-200 dark:border-gray-700">
          <Crosshair className={`w-3.5 h-3.5 ${radiusKm > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400'}`} />
          <select
            value={radiusKm}
            onChange={(e) => handleUseMapCenterForRadius(Number(e.target.value))}
            aria-label="Radius filter distance"
            className="bg-transparent text-xs font-bold text-gray-700 dark:text-gray-200 focus:outline-none cursor-pointer"
          >
            <option value={0} className="bg-white dark:bg-gray-800">Radius: Off</option>
            <option value={2} className="bg-white dark:bg-gray-800">Within 2 km</option>
            <option value={5} className="bg-white dark:bg-gray-800">Within 5 km</option>
            <option value={10} className="bg-white dark:bg-gray-800">Within 10 km</option>
            <option value={25} className="bg-white dark:bg-gray-800">Within 25 km</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setDrawMode(false);
              setPickingRadiusCenter((v) => !v);
            }}
            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-colors ${
              pickingRadiusCenter
                ? 'bg-amber-500 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/30'
            }`}
            title="Click anywhere on map to move radius center"
          >
            {pickingRadiusCenter ? 'Tap Map…' : 'Set Center'}
          </button>
        </div>

        {/* Draw Area Polygon Controls */}
        {!drawMode && !activePolygon && (
          <button
            type="button"
            onClick={() => {
              setPickingRadiusCenter(false);
              setDrawVertices([]);
              setDrawMode(true);
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/95 dark:bg-gray-900/90 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 shadow-md backdrop-blur-md hover:border-indigo-400 transition-all"
            title="Click vertices on the map to draw a custom search zone"
          >
            <PenTool className="w-3.5 h-3.5 text-indigo-500" />
            <span>Draw Area</span>
          </button>
        )}

        {drawMode && (
          <div className="pointer-events-auto inline-flex items-center gap-1.5 bg-indigo-600 text-white px-2.5 py-1 rounded-xl shadow-lg text-xs font-bold">
            <span>Tap points ({drawVertices.length})</span>
            {drawVertices.length > 0 && (
              <button
                type="button"
                onClick={() => setDrawVertices((p) => p.slice(0, -1))}
                className="p-1 rounded bg-white/20 hover:bg-white/30"
                title="Undo last point"
              >
                <Undo2 className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              disabled={drawVertices.length < 3}
              onClick={handleFinishPolygon}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-white"
            >
              <Check className="w-3 h-3" /> Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawMode(false);
                setDrawVertices([]);
              }}
              className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30"
            >
              Cancel
            </button>
          </div>
        )}

        {activePolygon && !drawMode && (
          <button
            type="button"
            onClick={() => {
              setActivePolygon(null);
              setDrawVertices([]);
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white shadow-md hover:bg-indigo-700"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Drawn Area</span>
          </button>
        )}

        {hasAnySpatialFilter && (
          <button
            type="button"
            onClick={handleClearSpatialFilters}
            className="pointer-events-auto px-2.5 py-1.5 rounded-xl text-xs font-bold bg-red-500/95 text-white shadow-md hover:bg-red-600"
          >
            Reset Map Filters
          </button>
        )}
      </div>

      {/* Bottom Right Style Switcher & Fit Button */}
      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={handleFitAll}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white/95 dark:bg-gray-900/90 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 shadow-md backdrop-blur-md hover:bg-white"
          title="Zoom map to fit visible results"
        >
          <Maximize2 className="w-3.5 h-3.5 text-blue-500" />
          <span className="hidden sm:inline">Fit All</span>
        </button>

        <div className="flex items-center bg-white/95 dark:bg-gray-900/90 backdrop-blur-md p-1 rounded-xl border border-gray-200 dark:border-gray-700 shadow-md">
          {[
            { id: 'streets', label: 'Map' },
            { id: 'satellite', label: 'Satellite' },
            { id: 'dark', label: 'Dark' }
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setMapStyleKey(s.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                mapStyleKey === s.id
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Center Status / Legend Pill */}
      <div className="absolute bottom-3 left-28 sm:left-32 z-10 pointer-events-none hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-gray-900/85 backdrop-blur-md border border-gray-200 dark:border-gray-700 shadow text-[11px] font-semibold text-gray-700 dark:text-gray-300">
        {resolvingCoords ? (
          <span>Locating {listings.length} properties on map...</span>
        ) : (
          <>
            <span>{resolvedCount} pinned</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Sale</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-600 inline-block" /> Rent</span>
            {!isAuthenticated && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Lock className="w-3 h-3" /> Approx. region
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
