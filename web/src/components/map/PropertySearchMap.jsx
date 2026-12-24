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
  getPropertyPinColor,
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

const GUEST_USAGE_STORAGE_KEY = 'urbansetu_public_map_preview_v1';
const GUEST_USAGE_RESET_MS = 24 * 60 * 60 * 1000; // 24 hours

const readGuestMapUsage = () => {
  try {
    const raw = localStorage.getItem(GUEST_USAGE_STORAGE_KEY);
    if (!raw) return { elapsedSeconds: 0, actionsUsed: 0, updatedAt: Date.now() };
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - (parsed.updatedAt || 0) > GUEST_USAGE_RESET_MS) {
      return { elapsedSeconds: 0, actionsUsed: 0, updatedAt: Date.now() };
    }
    return {
      elapsedSeconds: Number(parsed.elapsedSeconds) || 0,
      actionsUsed: Number(parsed.actionsUsed) || 0,
      updatedAt: Number(parsed.updatedAt) || Date.now()
    };
  } catch {
    return { elapsedSeconds: 0, actionsUsed: 0, updatedAt: Date.now() };
  }
};

const writeGuestMapUsage = (elapsedSeconds, actionsUsed) => {
  try {
    localStorage.setItem(
      GUEST_USAGE_STORAGE_KEY,
      JSON.stringify({ elapsedSeconds, actionsUsed, updatedAt: Date.now() })
    );
  } catch {
    // Ignore storage failures
  }
};

export default function PropertySearchMap({
  listings = [],
  isAuthenticated = false,
  isAdminContext = false,
  isDark = false,
  hoveredListingId = null,
  onHoverListing = () => {},
  onSpatialFilterChange = () => {},
  guestUsageLimit = null, // e.g. { maxSeconds: 30, maxActions: 6 } on PublicSearch
  onRequestGridView = null,
  heightClass = 'h-[540px] lg:h-[680px]'
}) {
  const navigate = useNavigate();
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const popupRef = useRef(null);
  const hoverPopupRef = useRef(null);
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

  // Guest preview restriction state (PublicSearch)
  const hasGuestLimit = !isAuthenticated && Boolean(guestUsageLimit?.maxSeconds || guestUsageLimit?.maxActions);
  const maxSeconds = guestUsageLimit?.maxSeconds || 30;
  const maxActions = guestUsageLimit?.maxActions || 6;
  const [guestUsage, setGuestUsage] = useState(() =>
    hasGuestLimit ? readGuestMapUsage() : { elapsedSeconds: 0, actionsUsed: 0 }
  );
  const isGuestLocked = hasGuestLimit && (
    guestUsage.elapsedSeconds >= maxSeconds || guestUsage.actionsUsed >= maxActions
  );
  const isGuestLockedRef = useRef(isGuestLocked);
  useEffect(() => {
    isGuestLockedRef.current = isGuestLocked;
  }, [isGuestLocked]);

  const recordGuestAction = useCallback(() => {
    if (!hasGuestLimit || isGuestLockedRef.current) return;
    setGuestUsage((prev) => {
      const nextActions = prev.actionsUsed + 1;
      writeGuestMapUsage(prev.elapsedSeconds, nextActions);
      return { ...prev, actionsUsed: nextActions };
    });
  }, [hasGuestLimit]);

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
    listings.forEach((listing, index) => {
      const entry = coordsByIdRef.current.get(listing._id);
      if (!entry?.coords) return;
      const pinColor = getPropertyPinColor(listing._id, index);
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
          pinColor,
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
              '#06b6d4',
              3,
              '#3b82f6',
              6,
              '#8b5cf6',
              12,
              '#ec4899'
            ],
            'circle-radius': ['step', ['get', 'point_count'], 20, 4, 24, 10, 28, 20, 32],
            'circle-stroke-width': 3,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.94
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
              '#fbbf24',
              ['coalesce', ['get', 'pinColor'], '#10b981']
            ],
            'circle-radius': ['case', ['==', ['get', 'hovered'], 1], 12, 9],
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
            'text-offset': [0, -1.7],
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
              ['coalesce', ['get', 'pinColor'], '#065f46']
            ],
            'text-halo-width': 2.5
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

    const showPropertyPopup = (feature, pinned = true) => {
      if (!feature) return;
      const coords = feature.geometry.coordinates.slice();
      const props = feature.properties || {};
      const detailPath = getListingPath(props.id);
      const pinColor = props.pinColor || '#2563eb';

      if (!pinned) {
        if (popupRef.current?.isOpen()) return;
        const hoverHtml = `
          <div class="p-2.5 min-w-[190px] max-w-[235px] text-gray-800 dark:text-white rounded-lg">
            <div class="flex items-center gap-1.5 mb-1">
              <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background-color: ${escapeHtml(pinColor)};"></span>
              <span class="text-[10px] font-bold uppercase tracking-wide opacity-75">
                ${props.listingType === 'rent' ? 'For Rent' : 'For Sale'} · ${escapeHtml(props.priceLabel)}
              </span>
            </div>
            <div class="font-bold text-xs leading-snug line-clamp-2">${escapeHtml(props.name)}</div>
            <div class="text-[10px] opacity-70 mt-1 truncate">📍 ${escapeHtml(props.addressLabel)}</div>
          </div>
        `;
        if (hoverPopupRef.current) hoverPopupRef.current.remove();
        hoverPopupRef.current = new mapboxgl.Popup({ offset: 14, closeButton: false, closeOnClick: false, maxWidth: '250px' })
          .setLngLat(coords)
          .setHTML(hoverHtml)
          .addTo(instance);
        return;
      }

      if (hoverPopupRef.current) {
        hoverPopupRef.current.remove();
        hoverPopupRef.current = null;
      }

      const html = `
        <div class="w-60 overflow-hidden rounded-xl font-sans">
          ${props.image ? `<img src="${escapeHtml(props.image)}" alt="${escapeHtml(props.name)}" class="w-full h-28 object-cover rounded-t-lg mb-2" />` : ''}
          <div class="px-1">
            <div class="flex items-center justify-between gap-1 mb-1">
              <span class="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded" style="background-color: ${escapeHtml(pinColor)}22; color: ${escapeHtml(pinColor)};">
                <span class="w-2 h-2 rounded-full inline-block" style="background-color: ${escapeHtml(pinColor)};"></span>
                ${props.listingType === 'rent' ? 'For Rent' : 'For Sale'}
              </span>
              ${props.isVerified ? '<span class="text-[10px] font-bold text-emerald-500">✓ Verified</span>' : ''}
            </div>
            <div class="font-bold text-sm leading-snug mb-1 line-clamp-2">${escapeHtml(props.name)}</div>
            <div class="text-xs opacity-75 mb-1.5 line-clamp-1">📍 ${escapeHtml(props.addressLabel)}</div>
            <div class="flex items-center justify-between pt-1.5 border-t border-gray-200 dark:border-gray-700">
              <span class="font-extrabold text-sm" style="color: ${escapeHtml(pinColor)};">${escapeHtml(props.priceLabel)}</span>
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
    };

    const showClusterPopup = (clusterFeature, pinned = true) => {
      if (!clusterFeature) return;
      const clusterId = clusterFeature.properties?.cluster_id;
      const pointCount = clusterFeature.properties?.point_count || 0;
      const coords = clusterFeature.geometry.coordinates.slice();
      const source = instance.getSource('urbansetu-properties');
      if (!source || clusterId === undefined) return;

      const maxLeaves = pinned ? 12 : 5;
      source.getClusterLeaves(clusterId, maxLeaves, 0, (err, leaves = []) => {
        if (err || !leaves.length) return;
        const rowsHtml = leaves
          .map((leaf) => {
            const p = leaf.properties || {};
            const col = p.pinColor || '#3b82f6';
            const navPath = getListingPath(p.id);
            if (pinned) {
              return `
                <button type="button" data-listing-nav="${escapeHtml(navPath)}" class="w-full text-left flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700/70 transition-colors cursor-pointer">
                  <span class="flex items-center gap-2 min-w-0">
                    <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${escapeHtml(col)};"></span>
                    <span class="text-xs font-semibold truncate">${escapeHtml(p.name)}</span>
                  </span>
                  <span class="text-[11px] font-bold shrink-0" style="color: ${escapeHtml(col)};">${escapeHtml(p.priceLabel)}</span>
                </button>
              `;
            }
            return `
              <div class="flex items-center justify-between gap-2 py-0.5">
                <span class="flex items-center gap-1.5 min-w-0">
                  <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${escapeHtml(col)};"></span>
                  <span class="text-[11px] font-medium truncate">${escapeHtml(p.name)}</span>
                </span>
                <span class="text-[10px] font-bold shrink-0 opacity-85">${escapeHtml(p.priceLabel)}</span>
              </div>
            `;
          })
          .join('');

        const extraCount = pointCount - leaves.length;
        const html = `
          <div class="p-2.5 min-w-[230px] max-w-[280px] text-gray-800 dark:text-white rounded-xl font-sans">
            <div class="flex items-center justify-between gap-2 mb-2 pr-4">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
                📍 ${pointCount} Properties Here
              </span>
            </div>
            <div class="space-y-1 ${pinned ? 'max-h-48 overflow-y-auto pr-0.5' : ''}">
              ${rowsHtml}
            </div>
            ${extraCount > 0 ? `<div class="text-[10px] opacity-70 mt-1 text-center">+${extraCount} more properties</div>` : ''}
            ${pinned ? `
              <button type="button" data-cluster-zoom="1" class="mt-2.5 w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors">
                Zoom Into Area →
              </button>
            ` : '<div class="text-[10px] text-blue-500 dark:text-blue-400 font-semibold mt-1.5 text-center">Click circle to browse or zoom</div>'}
          </div>
        `;

        if (!pinned) {
          if (popupRef.current?.isOpen()) return;
          if (hoverPopupRef.current) hoverPopupRef.current.remove();
          hoverPopupRef.current = new mapboxgl.Popup({ offset: 18, closeButton: false, closeOnClick: false, maxWidth: '290px' })
            .setLngLat(coords)
            .setHTML(html)
            .addTo(instance);
          return;
        }

        if (hoverPopupRef.current) {
          hoverPopupRef.current.remove();
          hoverPopupRef.current = null;
        }
        if (popupRef.current) popupRef.current.remove();
        const popup = new mapboxgl.Popup({ offset: 18, closeButton: true, maxWidth: '300px' })
          .setLngLat(coords)
          .setHTML(html)
          .addTo(instance);
        popupRef.current = popup;

        const el = popup.getElement();
        el?.querySelectorAll('[data-listing-nav]').forEach((btn) => {
          btn.addEventListener('click', () => {
            navigateRef.current(btn.getAttribute('data-listing-nav'));
          });
        });
        const zoomBtn = el?.querySelector('[data-cluster-zoom]');
        if (zoomBtn) {
          zoomBtn.addEventListener('click', () => {
            source.getClusterExpansionZoom(clusterId, (zErr, zoom) => {
              if (zErr) return;
              popup.remove();
              instance.easeTo({ center: coords, zoom: Math.min((zoom || 10) + 0.5, 16) });
            });
          });
        }
      });
    };

    // Cluster click & hover (supports clicking both circle & number text)
    ['urbansetu-clusters', 'urbansetu-cluster-count'].forEach((layerId) => {
      instance.on('click', layerId, (e) => {
        if (isGuestLockedRef.current || modeRef.current.drawMode || modeRef.current.pickingRadiusCenter) return;
        const features = instance.queryRenderedFeatures(e.point, { layers: ['urbansetu-clusters'] });
        if (features.length) {
          recordGuestAction();
          showClusterPopup(features[0], true);
        }
      });

      instance.on('mouseenter', layerId, (e) => {
        instance.getCanvas().style.cursor = 'pointer';
        if (isGuestLockedRef.current || modeRef.current.drawMode || modeRef.current.pickingRadiusCenter) return;
        const features = instance.queryRenderedFeatures(e.point, { layers: ['urbansetu-clusters'] });
        if (features.length) showClusterPopup(features[0], false);
      });

      instance.on('mouseleave', layerId, () => {
        instance.getCanvas().style.cursor = modeRef.current.drawMode || modeRef.current.pickingRadiusCenter ? 'crosshair' : '';
        if (hoverPopupRef.current) {
          hoverPopupRef.current.remove();
          hoverPopupRef.current = null;
        }
      });
    });

    // Unclustered property pin & label click + hover
    ['urbansetu-unclustered-pin', 'urbansetu-unclustered-label'].forEach((layerId) => {
      instance.on('click', layerId, (e) => {
        if (isGuestLockedRef.current || modeRef.current.drawMode || modeRef.current.pickingRadiusCenter) return;
        const features = instance.queryRenderedFeatures(e.point, { layers: ['urbansetu-unclustered-pin', 'urbansetu-unclustered-label'] });
        if (features.length) {
          recordGuestAction();
          showPropertyPopup(features[0], true);
        }
      });

      instance.on('mouseenter', layerId, (e) => {
        instance.getCanvas().style.cursor = 'pointer';
        const features = instance.queryRenderedFeatures(e.point, { layers: ['urbansetu-unclustered-pin', 'urbansetu-unclustered-label'] });
        const feat = features[0];
        const id = feat?.properties?.id;
        if (id) onHoverListing(id);
        if (feat && !modeRef.current.drawMode && !modeRef.current.pickingRadiusCenter) {
          showPropertyPopup(feat, false);
        }
      });

      instance.on('mouseleave', layerId, () => {
        instance.getCanvas().style.cursor = modeRef.current.drawMode || modeRef.current.pickingRadiusCenter ? 'crosshair' : '';
        onHoverListing(null);
        if (hoverPopupRef.current) {
          hoverPopupRef.current.remove();
          hoverPopupRef.current = null;
        }
      });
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
      if (hoverPopupRef.current) hoverPopupRef.current.remove();
      if (popupRef.current) popupRef.current.remove();
      instance.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-evaluate bounds filter & track guest pan/zoom usage
  const skipInitialMoveRef = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const handleMove = (e) => {
      if (filterByBounds) recomputeSpatialFilter();
      if (e?.originalEvent && hasGuestLimit && !isGuestLockedRef.current) {
        if (skipInitialMoveRef.current) {
          skipInitialMoveRef.current = false;
        } else {
          recordGuestAction();
        }
      }
    };
    map.on('moveend', handleMove);
    return () => {
      map.off('moveend', handleMove);
    };
  }, [filterByBounds, recomputeSpatialFilter, hasGuestLimit, recordGuestAction]);

  // Countdown active preview seconds for unauthenticated public users
  useEffect(() => {
    if (!hasGuestLimit || isGuestLocked) return;
    const interval = setInterval(() => {
      if (document.hidden) return;
      setGuestUsage((prev) => {
        const nextSeconds = prev.elapsedSeconds + 1;
        writeGuestMapUsage(nextSeconds, prev.actionsUsed);
        return { ...prev, elapsedSeconds: nextSeconds };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [hasGuestLimit, isGuestLocked]);

  // Disable map interaction & dismiss popups immediately when guest preview limit is reached
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (isGuestLocked) {
      if (popupRef.current) popupRef.current.remove();
      if (hoverPopupRef.current) hoverPopupRef.current.remove();
      setDrawMode(false);
      setPickingRadiusCenter(false);
      map.scrollZoom?.disable();
      map.boxZoom?.disable();
      map.dragRotate?.disable();
      map.dragPan?.disable();
      map.keyboard?.disable();
      map.doubleClickZoom?.disable();
      map.touchZoomRotate?.disable();
    } else {
      map.scrollZoom?.enable();
      map.boxZoom?.enable();
      map.dragRotate?.enable();
      map.dragPan?.enable();
      map.keyboard?.enable();
      map.doubleClickZoom?.enable();
      map.touchZoomRotate?.enable();
    }
  }, [isGuestLocked, mapLoaded]);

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

      {/* Map Canvas (blurred + non-interactive when guest limit reached) */}
      <div
        ref={mapContainerRef}
        className={`w-full h-full transition-all duration-500 ${
          isGuestLocked ? 'blur-md scale-[1.02] pointer-events-none select-none opacity-80' : ''
        }`}
      />

      {/* Top Interactive Map Controls Bar */}
      <div className={`absolute top-3 left-3 right-14 z-10 flex flex-wrap items-center gap-2 pointer-events-none ${isGuestLocked ? 'opacity-20 blur-sm' : ''}`}>
        {/* Map Bounds Filter Toggle */}
        <button
          type="button"
          disabled={isGuestLocked}
          onClick={() => {
            recordGuestAction();
            setFilterByBounds((v) => !v);
          }}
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
            onChange={(e) => {
              recordGuestAction();
              handleUseMapCenterForRadius(Number(e.target.value));
            }}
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
              recordGuestAction();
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
              recordGuestAction();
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
      <div className={`absolute bottom-3 right-3 z-10 flex items-center gap-2 ${isGuestLocked ? 'opacity-20 blur-sm pointer-events-none' : ''}`}>
        <button
          type="button"
          onClick={() => {
            recordGuestAction();
            handleFitAll();
          }}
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
              onClick={() => {
                recordGuestAction();
                setMapStyleKey(s.id);
              }}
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
      <div className={`absolute bottom-3 left-28 sm:left-32 z-10 pointer-events-none hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-gray-900/85 backdrop-blur-md border border-gray-200 dark:border-gray-700 shadow text-[11px] font-semibold text-gray-700 dark:text-gray-300 ${isGuestLocked ? 'opacity-0' : ''}`}>
        {resolvingCoords ? (
          <span>Locating {listings.length} properties on map...</span>
        ) : (
          <>
            <span>{resolvedCount} pinned</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
              <span>Color-coded pins</span>
            </span>
            {!isAuthenticated && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Lock className="w-3 h-3" /> Approx. region
              </span>
            )}
            {hasGuestLimit && !isGuestLocked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 font-bold">
                Preview: {Math.max(0, maxSeconds - guestUsage.elapsedSeconds)}s · {Math.max(0, maxActions - guestUsage.actionsUsed)} moves
              </span>
            )}
          </>
        )}
      </div>

      {/* Mobile Guest Preview Timer Pill */}
      {hasGuestLimit && !isGuestLocked && (
        <div className="sm:hidden absolute bottom-12 left-3 z-10 pointer-events-none px-2.5 py-1 rounded-full bg-white/95 dark:bg-gray-900/90 border border-blue-200 dark:border-blue-800 shadow text-[10px] font-bold text-blue-600 dark:text-blue-300">
          Preview: {Math.max(0, maxSeconds - guestUsage.elapsedSeconds)}s · {Math.max(0, maxActions - guestUsage.actionsUsed)} moves
        </div>
      )}

      {/* Guest Map Preview Blur Gate Overlay */}
      {isGuestLocked && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-2xl p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white mb-1.5">
              Sign In to Continue Exploring the Map
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-5">
              Your free guest map preview limit has ended. Sign in to unlock unlimited interactive map exploration, exact property pins, draw-area search, and radius filters.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => navigateRef.current('/sign-in?redirect=/user/search')}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-bold shadow-md transition-all"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => navigateRef.current('/sign-up')}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-bold transition-all"
              >
                Create Account
              </button>
            </div>
            {typeof onRequestGridView === 'function' && (
              <button
                type="button"
                onClick={onRequestGridView}
                className="mt-3 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Continue browsing in Grid View
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
