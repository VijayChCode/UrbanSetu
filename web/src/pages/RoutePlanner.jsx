import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FaRoute, FaPlus, FaTrash, FaClock, FaMapMarkerAlt, FaCar, FaWalking, FaBicycle, FaBus, FaCog, FaDownload, FaShare, FaBookmark, FaHistory, FaFilter, FaSearch, FaLocationArrow, FaDirections, FaInfoCircle, FaTrafficLight, FaLayerGroup, FaArrowLeft, FaChevronLeft, FaChevronRight, FaChevronDown, FaChevronUp, FaPrint, FaCrosshairs, FaGripVertical, FaExclamationTriangle, FaTimes, FaRedo, FaShieldAlt, FaCheckCircle } from 'react-icons/fa';
import { toast } from 'react-toastify';
import mapboxgl from 'mapbox-gl';
import MapboxGeocoder from '@mapbox/mapbox-gl-geocoder';
import 'mapbox-gl/dist/mapbox-gl.css';
import '@mapbox/mapbox-gl-geocoder/dist/mapbox-gl-geocoder.css';
import '../styles/routePlannerSuggestions.css';

import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { updateUserSuccess } from '../redux/user/userSlice';
import { usePageTitle } from '../hooks/usePageTitle';
import { useHeader } from '../contexts/HeaderContext';
import { motion, AnimatePresence } from 'framer-motion';
import ConfirmationModal from '../components/ConfirmationModal';
import SocialSharePanel from '../components/SocialSharePanel';
import { authenticatedFetch } from '../utils/auth';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import { getStopPinColor } from '../utils/mapboxPropertyCoords';

const MAPBOX_ACCESS_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;

export default function RoutePlanner() {
  // Set page title
  usePageTitle("Advanced Route Planner - Navigation Tool");

  // Header context
  const { hideHeader, showHeader } = useHeader();
  const { currentUser } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Always hide global header on Route Planner page (full-viewport workspace)
  useEffect(() => {
    hideHeader();
    return () => showHeader();
  }, []);

  // State management
  const [stops, setStops] = useState([{ id: 'start-stop', address: '', coordinates: null }]);
  const [optimizing, setOptimizing] = useState(false);
  const [plan, setPlan] = useState([]);
  const [routeData, setRouteData] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState({ stopIndex: null, suggestionIndex: -1 });
  const [mapReady, setMapReady] = useState(false);
  const [map, setMap] = useState(null);
  const [mapError, setMapError] = useState(null);

  // Advanced features state
  const [travelMode, setTravelMode] = useState('driving');
  const [mapStyle, setMapStyle] = useState('streets');
  const [showTraffic, setShowTraffic] = useState(false);
  const [showSatellite, setShowSatellite] = useState(false);
  const [showMapStyles, setShowMapStyles] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [routeOptimization, setRouteOptimization] = useState(true);
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [avoidHighways, setAvoidHighways] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [routeHistory, setRouteHistory] = useState([]);
  const [showSettings, setShowSettings] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [routeStats, setRouteStats] = useState(null);
  const [alternatives, setAlternatives] = useState([]);
  const [selectedAlternative, setSelectedAlternative] = useState(0);
  const [isRouteSaved, setIsRouteSaved] = useState(false);
  const [isSavingRoute, setIsSavingRoute] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(null);
  const [hasRestoredFromUrl, setHasRestoredFromUrl] = useState(false);
  const [brandExpanded, setBrandExpanded] = useState(true);

  // Auto-hide branding layer after 10 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setBrandExpanded(false);
    }, 10000);
    return () => clearTimeout(timer);
  }, []);

  // Confirmation Modal State
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => { },
    isDestructive: false
  });

  // Location Access / Error Modal State
  const [locationModal, setLocationModal] = useState({
    isOpen: false,
    reason: 'settings_disabled', // 'settings_disabled' | 'permission_denied' | 'position_unavailable' | 'timeout' | 'unsupported' | 'fetch_failed'
    action: 'stop', // 'stop' | 'map'
    stopIndex: null
  });
  const [isEnablingLocation, setIsEnablingLocation] = useState(false);

  // Share Panel State
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [shareConfig, setShareConfig] = useState({
    url: '',
    title: '',
    description: ''
  });
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);

  const mapRef = useRef(null);
  const geocoderRefs = useRef([]);
  const markersRef = useRef([]);
  const routeSourcesRef = useRef([]);
  const currentLocationMarkerRef = useRef(null);
  const stopsRef = useRef(stops);
  const stopInputRefs = useRef([]);
  const pendingFocusStopRef = useRef(null);
  const useCurrentLocationRef = useRef(null);
  const [focusNewStopIndex, setFocusNewStopIndex] = useState(null);

  // Sync stops with ref to prevent stale closures in map click event handlers
  useEffect(() => {
    stopsRef.current = stops;
  }, [stops]);

  // Auto-focus new stop inputs on addition
  useEffect(() => {
    if (focusNewStopIndex !== null && stopInputRefs.current[focusNewStopIndex]) {
      stopInputRefs.current[focusNewStopIndex].focus();
      setFocusNewStopIndex(null);
    }
  }, [stops, focusNewStopIndex]);

  // Global event delegation for geocoding popup actions to avoid event duplication
  useEffect(() => {
    const handleGlobalClick = (e) => {
      const closeTarget = e.target.closest('.popup-close-btn');
      if (closeTarget) {
        e.preventDefault();
        e.stopPropagation();
        const popups = document.querySelectorAll('.mapboxgl-popup');
        popups.forEach(p => p.remove());
        return;
      }

      const useCurrStartBtn = e.target.closest('#btn-use-current-start');
      if (useCurrStartBtn) {
        e.preventDefault();
        e.stopPropagation();
        const popups = document.querySelectorAll('.mapboxgl-popup');
        popups.forEach(p => p.remove());
        if (typeof useCurrentLocationRef.current === 'function') {
          useCurrentLocationRef.current(0);
        }
        return;
      }

      const target = e.target.closest('#btn-set-start, #btn-set-start-click, #btn-add-stop, #btn-add-stop-click');
      if (!target) return;

      e.preventDefault();
      e.stopPropagation();

      const address = target.getAttribute('data-address');
      const coordinates = JSON.parse(target.getAttribute('data-coordinates'));

      if (target.id === 'btn-set-start' || target.id === 'btn-set-start-click') {
        if (isLocationAlreadyInStops(coordinates, 0)) {
          toast.info('This location is already added to your stops.');
        } else {
          updateStop(0, address, coordinates);
          toast.success('Location set as Start stop!');
        }
      } else if (target.id === 'btn-add-stop' || target.id === 'btn-add-stop-click') {
        if (isLocationAlreadyInStops(coordinates)) {
          toast.info('This location is already added to your stops.');
        } else {
          setStops(s => {
            if (s.length >= 10) {
              toast.warning('Maximum of 10 stops allowed.');
              return s;
            }
            if (s.length === 1 && !s[0].address) {
              return [{ address, coordinates }];
            }
            return [...s, { address, coordinates }];
          });
          toast.success('Location added as a stop!');
        }
      }

      // Close all open popups
      const popups = document.querySelectorAll('.mapboxgl-popup');
      popups.forEach(p => p.remove());
    };

    document.addEventListener('click', handleGlobalClick, true);
    return () => {
      document.removeEventListener('click', handleGlobalClick, true);
    };
  }, []);

  // Helper to check if a location is already in stops list (optionally excluding one row index)
  const isLocationAlreadyInStops = (coords, excludeIndex = null) => {
    if (!coords) return false;
    return stopsRef.current.some((stop, idx) => {
      if (excludeIndex !== null && idx === excludeIndex) return false;
      if (!stop.coordinates) return false;
      const latDiff = Math.abs(stop.coordinates[1] - coords[1]);
      const lngDiff = Math.abs(stop.coordinates[0] - coords[0]);
      return latDiff < 0.0001 && lngDiff < 0.0001; // extremely close coordinates
    });
  };

  // Helper to check whether a specific stop holds the user's current live location
  const isCoordsMatching = (a, b) => {
    if (!a || !b) return false;
    return Math.abs(a[1] - b[1]) < 0.0001 && Math.abs(a[0] - b[0]) < 0.0001;
  };

  // Unified helper to place pulsing user location marker with geocoded details popup
  const placeUserLocationMarker = async (coordinates, mapObj = null, options = {}) => {
    const activeMap = mapObj || map;
    if (!activeMap) return;

    const { openPopup = true, preResolvedAddress = null, forceAddedBadge = false } = options;
    const [longitude, latitude] = coordinates;

    // Close any previous map popups so the live location modal stands out cleanly
    document.querySelectorAll('.mapboxgl-popup').forEach(p => p.remove());

    let loadingPopup = null;
    let loadingToast = null;
    let address = preResolvedAddress || 'Current Location';

    if (!preResolvedAddress) {
      // Create premium loading spinner popup on the map for user location geocoding
      loadingPopup = new mapboxgl.Popup({ 
        offset: 10,
        closeButton: false,
        closeOnClick: true
      })
        .setLngLat(coordinates)
        .setHTML(`
          <div class="flex flex-col items-center justify-center p-4 min-w-[210px] bg-white dark:bg-gray-800 rounded-lg shadow-xl text-center border border-gray-100 dark:border-gray-700">
            <div class="premium-spinner mb-3"></div>
            <span class="text-xs font-bold text-gray-700 dark:text-gray-200 mb-2">Analyzing Coordinates...</span>
            <div class="flex flex-col gap-1.5 w-full items-center justify-center" id="loading-popup-steps">
              <span id="active-step-tag" class="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 rounded-md border border-blue-100 dark:border-blue-800/50 justify-center animate-pulse">
                <span class="animate-pulse">📍</span> Fetching Location...
              </span>
            </div>
          </div>
        `)
        .addTo(activeMap);

      // Sequential animative step loading (similar to PremiumLoader) - shows one active tag at a time
      let currentStep = 1;
      const stepInterval = setInterval(() => {
        const activeTag = document.getElementById('active-step-tag');
        if (!activeTag) {
          clearInterval(stepInterval);
          return;
        }

        if (currentStep === 1) {
          activeTag.className = "flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 rounded-md border border-indigo-100 dark:border-indigo-800/50 justify-center animate-pulse transition-all duration-300";
          activeTag.innerHTML = "🔍 Resolving Address details...";
          currentStep = 2;
        } else if (currentStep === 2) {
          activeTag.className = "flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 rounded-md border border-purple-100 dark:border-purple-800/50 justify-center animate-pulse transition-all duration-300";
          activeTag.innerHTML = "🛰️ Verifying Accuracy...";
          clearInterval(stepInterval);
        }
      }, 800);

      loadingToast = toast.loading('Resolving live location details...');
    }

    try {
      // Get reverse geocoded address for current location (if not already resolved)
      if (!preResolvedAddress) {
        try {
          const response = await fetch(
            `https://api.mapbox.com/geocoding/v5/mapbox.places/${longitude},${latitude}.json?access_token=${MAPBOX_ACCESS_TOKEN}&types=address,poi`
          );
          if (response.ok) {
            const data = await response.json();
            if (data.features && data.features.length > 0) {
              address = data.features[0].place_name;
            }
          }
        } catch (geocodingError) {
          console.warn('Reverse geocoding failed:', geocodingError);
        }
      }

      // Remove loading popup
      if (loadingPopup) loadingPopup.remove();

      // Center map on user location
      activeMap.flyTo({
        center: coordinates,
        zoom: 14,
        pitch: 45,
        essential: true
      });

      // Remove existing current location marker if any
      if (currentLocationMarkerRef.current) {
        currentLocationMarkerRef.current.remove();
      }

      // Create a custom pulsing element
      const el = document.createElement('div');
      el.className = 'user-location-pulse';
      el.style.width = '18px';
      el.style.height = '18px';
      el.style.borderRadius = '50%';
      el.style.backgroundColor = '#3b82f6';
      el.style.border = '3px solid white';
      el.style.boxShadow = '0 0 12px rgba(59, 130, 246, 0.8)';
      el.style.position = 'relative';
      el.style.cursor = 'pointer';

      // Check if start stop (index 0) has coordinates already set
      const currentStops = stopsRef.current;
      const isStartSet = currentStops.length > 0 && currentStops[0].coordinates !== null;
      const isAlreadyAdded = forceAddedBadge || isLocationAlreadyInStops(coordinates);
      const isLimitReached = currentStops.length >= 10;

      // Build popup HTML conditionally based on stops state
      let actionButtonsHtml = '';
      if (isAlreadyAdded) {
        actionButtonsHtml = `
          <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 text-center">
            <span class="inline-block px-2.5 py-1 text-[10px] font-semibold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 rounded-md border border-green-100 dark:border-green-800">
              ✓ Added to stops
            </span>
          </div>
        `;
      } else if (isLimitReached) {
        actionButtonsHtml = `
          <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 text-center">
            <span class="inline-block px-2.5 py-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 rounded-md border border-amber-100 dark:border-amber-800">
              ⚠️ Stops limit reached (10)
            </span>
          </div>
        `;
      } else {
        actionButtonsHtml = `
          <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 flex gap-2">
            ${!isStartSet ? `
              <button id="btn-set-start" data-address="${address}" data-coordinates="${JSON.stringify(coordinates)}" class="flex-1 py-1 px-2 text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors shadow-sm">
                Set as Start
              </button>
            ` : ''}
            <button id="btn-add-stop" data-address="${address}" data-coordinates="${JSON.stringify(coordinates)}" class="flex-1 py-1 px-2 text-[10px] font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded transition-colors">
              Add Stop
            </button>
          </div>
        `;
      }

      // Add popup with address, coordinates, and action buttons
      const popup = new mapboxgl.Popup({ 
        offset: 15,
        closeButton: false,
        closeOnClick: false
      })
        .setLngLat(coordinates)
        .setHTML(`
          <div class="p-3 min-w-[200px] text-gray-800 dark:text-white bg-white dark:bg-gray-800 rounded-lg shadow-xl relative">
            <button class="popup-close-btn absolute top-2.5 right-2.5 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1 hover:bg-gray-100 dark:hover:bg-gray-700/50 rounded-lg transition-colors duration-150 flex items-center justify-center" aria-label="Close popup">
              <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 352 512" height="10" width="10" xmlns="http://www.w3.org/2000/svg">
                <path d="M242.72 256l100.07-100.07c12.28-12.28 12.28-32.19 0-44.48l-22.24-22.24c-12.28-12.28-32.19-12.28-44.48 0L176 189.28 75.93 89.21c-12.28-12.28-32.19-12.28-44.48 0L9.21 111.45c-12.28 12.28-12.28 32.19 0 44.48L109.28 256 9.21 356.07c-12.28 12.28-12.28 32.19 0 44.48l22.24 22.24c12.28 12.28 32.19 12.28 44.48 0L176 322.72l100.07 100.07c12.28 12.28 32.19 12.28 44.48 0l22.24-22.24c12.28-12.28 12.28-32.19 0-44.48L242.72 256z"></path>
              </svg>
            </button>
            <span class="inline-block px-2 py-0.5 mb-1.5 text-[9px] font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/40 rounded-full">
              📍 Live Location
            </span>
            <h3 id="popup-address" class="font-bold text-xs truncate max-w-[220px]" title="${address}">${address}</h3>
            <p class="text-[9px] text-gray-400 dark:text-blue-200 mt-1 font-mono">${latitude.toFixed(5)}, ${longitude.toFixed(5)}</p>
            ${actionButtonsHtml}
          </div>
        `);

      // Dynamic popup state: stay pinned when explicitly opened, hover-toggle otherwise
      let isPinnedOpen = openPopup;
      let closeTimeout = null;
      el.style.cursor = 'pointer';

      el.addEventListener('mouseenter', () => {
        if (closeTimeout) clearTimeout(closeTimeout);
        if (!popup.isOpen()) {
          popup.once('open', () => {
            const popupEl = popup.getElement();
            if (popupEl) {
              popupEl.addEventListener('mouseenter', () => {
                if (closeTimeout) clearTimeout(closeTimeout);
              });
              popupEl.addEventListener('mouseleave', () => {
                if (!isPinnedOpen) {
                  closeTimeout = setTimeout(() => {
                    popup.remove();
                  }, 300);
                }
              });
            }
          });
          popup.addTo(activeMap);
        }
      });

      el.addEventListener('mouseleave', () => {
        if (!isPinnedOpen) {
          closeTimeout = setTimeout(() => {
            popup.remove();
          }, 300);
        }
      });

      // Click to keep open or toggle popup
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (closeTimeout) clearTimeout(closeTimeout);
        if (popup.isOpen()) {
          isPinnedOpen = false;
          popup.remove();
        } else {
          isPinnedOpen = true;
          popup.addTo(activeMap);
        }
      });

      // Create new marker
      const newMarker = new mapboxgl.Marker(el)
        .setLngLat(coordinates)
        .setPopup(popup)
        .addTo(activeMap);

      currentLocationMarkerRef.current = newMarker;

      // Immediately show the live location dark modal popup on the map
      if (openPopup) {
        popup.addTo(activeMap);
      }

      if (loadingToast) {
        toast.update(loadingToast, {
          render: 'Found your location!',
          type: 'success',
          isLoading: false,
          autoClose: 2000
        });
      }
    } catch (error) {
      console.error('Error placing user location marker:', error);
      if (loadingToast) toast.dismiss(loadingToast);
      if (!preResolvedAddress) openLocationModal('fetch_failed', { action: 'map' });
    }
  };

  // Close suggestions when clicking outside stop input containers
  useEffect(() => {
    const handleOutsideClick = (e) => {
      const isInside = e.target.closest('[data-stop-input-container="true"]');
      if (!isInside) {
        setPredictions(prev => prev.map(() => []));
        setActiveSuggestionIdx({ stopIndex: null, suggestionIndex: -1 });
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  // Map styles configuration
  const mapStyles = {
    streets: 'mapbox://styles/mapbox/streets-v12',
    outdoors: 'mapbox://styles/mapbox/outdoors-v12',
    light: 'mapbox://styles/mapbox/light-v11',
    dark: 'mapbox://styles/mapbox/dark-v11',
    satellite: 'mapbox://styles/mapbox/satellite-v9',
    satelliteStreets: 'mapbox://styles/mapbox/satellite-streets-v12'
  };

  // Travel modes configuration
  const travelModes = [
    { id: 'driving', name: 'Driving', icon: FaCar, color: '#3B82F6' },
    { id: 'walking', name: 'Walking', icon: FaWalking, color: '#10B981' },
    { id: 'cycling', name: 'Cycling', icon: FaBicycle, color: '#8B5CF6' },
    { id: 'driving-traffic', name: 'Traffic', icon: FaTrafficLight, color: '#F59E0B' }
  ];

  const addStop = () => {
    if (stops.length >= 10) {
      toast.warning('Maximum of 10 stops allowed.');
      return;
    }
    setStops(s => [...s, { id: Math.random().toString(36).substring(7), address: '', coordinates: null }]);
  };
  const removeStop = (i) => setStops(s => s.filter((_, idx) => idx !== i));
  const updateStop = (i, value, coordinates = null) => {
    if (coordinates && isLocationAlreadyInStops(coordinates, i)) {
      toast.info('This location is already added to your stops.');
      return;
    }
    setStops(s => s.map((st, idx) =>
      idx === i ? { ...st, address: value, coordinates } : st
    ));
  };

  // Drag & Drop Stop Reordering Handlers
  const [draggedIdx, setDraggedIdx] = useState(null);

  const handleDragStart = (e, index) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
    // Smooth drag visual opacity
    e.currentTarget.style.opacity = '0.4';
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIdx === null || draggedIdx === index) return;

    // Interactive Live Sorting: rearrange state on the fly
    const updated = [...stops];
    const [draggedItem] = updated.splice(draggedIdx, 1);
    updated.splice(index, 0, draggedItem);
    
    setDraggedIdx(index);
    setStops(updated);
  };

  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = '1';
    setDraggedIdx(null);

    // Auto-recalculate route on drop/drag end if route is already planned
    if (routeData) {
      optimize(stops);
    }
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    setDraggedIdx(null);
  };

  // Initialize Mapbox
  useEffect(() => {
    if (!MAPBOX_ACCESS_TOKEN) {
      console.warn('Mapbox access token not found. Please set VITE_MAPBOX_ACCESS_TOKEN in your environment variables.');
      setMapError('Mapbox access token not configured');
      return;
    }

    try {
      mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;
      setMapReady(true);
      setMapError(null);
    } catch (error) {
      console.error('Error setting Mapbox access token:', error);
      setMapError('Failed to initialize Mapbox');
    }
  }, []);

  // Initialize map with advanced features
  useEffect(() => {
    if (!mapReady || !mapRef.current || map) return;

    try {
      const mapInstance = new mapboxgl.Map({
        container: mapRef.current,
        style: mapStyles[mapStyle],
        center: [77.2090, 28.6139], // Delhi coordinates
        zoom: 11,
        attributionControl: true,
        maxZoom: 20,
        minZoom: 1
      });

      // Handle map load
      mapInstance.on('load', () => {
        console.log('Map loaded successfully');
        setMap(mapInstance);
        setMapError(null);

        // Add navigation controls
        mapInstance.addControl(new mapboxgl.NavigationControl({
          showCompass: true,
          showZoom: true,
          visualizePitch: true
        }), 'top-right');

        // Add geolocate control
        const geolocate = new mapboxgl.GeolocateControl({
          positionOptions: {
            enableHighAccuracy: true
          },
          trackUserLocation: true,
          showUserHeading: true,
          showAccuracyCircle: true,
          showUserLocation: true // Show native geolocate blue dot pinpointly
        });

        geolocate.on('geolocate', (e) => {
          const coordinates = [e.coords.longitude, e.coords.latitude];
          setCurrentLocation(coordinates);
          placeUserLocationMarker(coordinates, mapInstance);
        });

        geolocate.on('error', (error) => {
          console.error('Mapbox Geolocate error:', error);
          const reason = mapGeolocationErrorReason(error?.code);
          openLocationModal(reason, { action: 'map' });
        });

        mapInstance.addControl(geolocate, 'top-right');

        // Add scale control
        mapInstance.addControl(new mapboxgl.ScaleControl({
          maxWidth: 100,
          unit: 'metric'
        }), 'bottom-left');

        // Add fullscreen control
        mapInstance.addControl(new mapboxgl.FullscreenControl(), 'top-right');

        // Handle map click for dynamic location popup with latency loading
        mapInstance.on('click', async (e) => {
          // Ignore clicks on mapbox controls, sidebar overlays, or stop markers
          const isControlOrMarker = e.originalEvent.target.closest('.mapboxgl-ctrl, .custom-marker-container, .custom-marker-inner, .user-location-pulse');
          if (isControlOrMarker) return;

          const coordinates = [e.lngLat.lng, e.lngLat.lat];

          // Create a premium loading spinner popup
          const loadingPopup = new mapboxgl.Popup({ 
            offset: 10,
            closeButton: false,
            closeOnClick: true
          })
            .setLngLat(coordinates)
            .setHTML(`
              <div class="flex flex-col items-center justify-center p-4 min-w-[210px] bg-white dark:bg-gray-800 rounded-lg shadow-xl text-center border border-gray-100 dark:border-gray-700">
                <div class="premium-spinner mb-3"></div>
                <span class="text-xs font-bold text-gray-700 dark:text-gray-200 mb-2">Analyzing Coordinates...</span>
                <div class="flex flex-col gap-1.5 w-full items-center justify-center" id="click-popup-steps">
                  <span id="click-active-step-tag" class="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 rounded-md border border-blue-100 dark:border-blue-800/50 justify-center animate-pulse">
                    <span class="animate-pulse">📍</span> Fetching Location...
                  </span>
                </div>
              </div>
            `)
            .addTo(mapInstance);

          // Sequential animative step loading (similar to PremiumLoader) - shows one active tag at a time
          let clickStep = 1;
          const clickInterval = setInterval(() => {
            const activeTag = document.getElementById('click-active-step-tag');
            if (!activeTag) {
              clearInterval(clickInterval);
              return;
            }

            if (clickStep === 1) {
              // Change to step 2 (vanish previous and show next)
              activeTag.className = "flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 rounded-md border border-indigo-100 dark:border-indigo-800/50 justify-center animate-pulse transition-all duration-300";
              activeTag.innerHTML = "🔍 Resolving Address details...";
              clickStep = 2;
            } else if (clickStep === 2) {
              // Change to step 3 (vanish previous and show next)
              activeTag.className = "flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 rounded-md border border-purple-100 dark:border-purple-800/50 justify-center animate-pulse transition-all duration-300";
              activeTag.innerHTML = "🛰️ Verifying Accuracy...";
              clearInterval(clickInterval);
            }
          }, 800);

          let address = 'Selected Location';
          try {
            const response = await fetch(
              `https://api.mapbox.com/geocoding/v5/mapbox.places/${coordinates[0]},${coordinates[1]}.json?access_token=${MAPBOX_ACCESS_TOKEN}&types=address,poi`
            );
            if (response.ok) {
              const data = await response.json();
              if (data.features && data.features.length > 0) {
                address = data.features[0].place_name;
              }
            }
          } catch (geocodingError) {
            console.warn('Map click reverse geocoding failed:', geocodingError);
          }

          // Remove the loading popup
          loadingPopup.remove();

          // Check if start stop (index 0) has coordinates already set
          const currentStops = stopsRef.current;
          const isStartSet = currentStops.length > 0 && currentStops[0].coordinates !== null;
          const isAlreadyAdded = isLocationAlreadyInStops(coordinates);
          const isLimitReached = currentStops.length >= 10;

          // Build popup HTML conditionally based on stops state
          let actionButtonsHtml = '';
          if (isAlreadyAdded) {
            actionButtonsHtml = `
              <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 text-center">
                <span class="inline-block px-2.5 py-1 text-[10px] font-semibold text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 rounded-md border border-green-100 dark:border-green-800">
                  ✓ Added to stops
                </span>
              </div>
            `;
          } else if (isLimitReached) {
            actionButtonsHtml = `
              <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 text-center">
                <span class="inline-block px-2.5 py-1 text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 rounded-md border border-amber-100 dark:border-amber-800">
                  ⚠️ Stops limit reached (10)
                </span>
              </div>
            `;
          } else {
            actionButtonsHtml = `
              <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 flex gap-2">
                ${!isStartSet ? `
                  <button id="btn-set-start-click" data-address="${address}" data-coordinates="${JSON.stringify(coordinates)}" class="flex-1 py-1 px-2 text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors shadow-sm">
                    Set as Start
                  </button>
                ` : ''}
                <button id="btn-add-stop-click" data-address="${address}" data-coordinates="${JSON.stringify(coordinates)}" class="flex-1 py-1 px-2 text-[10px] font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded transition-colors">
                  Add Stop
                </button>
              </div>
            `;
          }

          // Create the resolved detail popup
          const clickPopup = new mapboxgl.Popup({ 
            offset: 10,
            closeButton: false,
            closeOnClick: true
          })
            .setLngLat(coordinates)
            .setHTML(`
              <div class="p-3 min-w-[200px] text-gray-800 dark:text-white bg-white dark:bg-gray-800 rounded-lg shadow-xl relative">
                <button class="popup-close-btn absolute top-2.5 right-2.5 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1 hover:bg-gray-100 dark:hover:bg-gray-700/50 rounded-lg transition-colors duration-150 flex items-center justify-center" aria-label="Close popup">
                  <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 352 512" height="10" width="10" xmlns="http://www.w3.org/2000/svg">
                    <path d="M242.72 256l100.07-100.07c12.28-12.28 12.28-32.19 0-44.48l-22.24-22.24c-12.28-12.28-32.19-12.28-44.48 0L176 189.28 75.93 89.21c-12.28-12.28-32.19-12.28-44.48 0L9.21 111.45c-12.28 12.28-12.28 32.19 0 44.48L109.28 256 9.21 356.07c-12.28 12.28-12.28 32.19 0 44.48l22.24 22.24c12.28 12.28 32.19 12.28 44.48 0L176 322.72l100.07 100.07c12.28 12.28 32.19 12.28 44.48 0l22.24-22.24c12.28-12.28 12.28-32.19 0-44.48L242.72 256z"></path>
                  </svg>
                </button>
                <span class="inline-block px-2 py-0.5 mb-1.5 text-[9px] font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/40 rounded-full">
                  📍 Map Location
                </span>
                <h3 id="popup-address" class="font-bold text-xs truncate max-w-[220px]" title="${address}">${address}</h3>
                <p class="text-[9px] text-gray-400 dark:text-blue-200 mt-1 font-mono">${coordinates[1].toFixed(5)}, ${coordinates[0].toFixed(5)}</p>
                ${actionButtonsHtml}
              </div>
            `);

          clickPopup.addTo(mapInstance);
        });
      });

      // Handle map errors
      mapInstance.on('error', (e) => {
        console.error('Map error:', e);
        setMapError('Map failed to load. Please check your internet connection.');
      });

      // Handle style load
      mapInstance.on('style.load', () => {
        console.log('Map style loaded successfully');
      });

      mapInstance.on('style.error', (e) => {
        console.error('Map style error:', e);
        setMapError('Map style failed to load');
      });

    } catch (error) {
      console.error('Error creating map:', error);
      setMapError('Failed to create map instance');
    }

    return () => {
      if (currentLocationMarkerRef.current) {
        currentLocationMarkerRef.current.remove();
        currentLocationMarkerRef.current = null;
      }
      if (map) {
        map.remove();
        setMap(null);
      }
    };
  }, [mapReady, mapStyle]);

  // Trigger map resize when sidebar state changes
  useEffect(() => {
    if (map) {
      // Resize immediately and periodically during transition
      const interval = setInterval(() => {
        map.resize();
      }, 50);

      // Final resize after transition completes
      const timeout = setTimeout(() => {
        clearInterval(interval);
        map.resize();
      }, 350);

      return () => {
        clearInterval(interval);
        clearTimeout(timeout);
      };
    }
  }, [map, isSidebarOpen]);

  // Clear all route sources and layers
  const clearRoutes = useCallback(() => {
    if (!map) return;

    // Clear main route
    try {
      if (map.getLayer('route-main')) {
        map.removeLayer('route-main');
      }
      if (map.getSource('route-main')) {
        map.removeSource('route-main');
      }
    } catch (error) {
      console.warn('Error removing main route:', error);
    }

    // Clear alternative routes
    routeSourcesRef.current.forEach((sourceId) => {
      try {
        if (map.getLayer(sourceId)) {
          map.removeLayer(sourceId);
        }
        if (map.getSource(sourceId)) {
          map.removeSource(sourceId);
        }
      } catch (error) {
        console.warn(`Error removing route ${sourceId}:`, error);
      }
    });
    routeSourcesRef.current = [];
  }, [map]);

  // Clear markers and their popups
  const clearMarkers = useCallback(() => {
    markersRef.current.forEach(marker => {
      if (marker) {
        const p = marker.getPopup?.();
        if (p && p.isOpen?.()) p.remove();
        marker.remove();
      }
    });
    markersRef.current = [];
  }, []);

  // Add markers for stops with enhanced styling and dark/light detail popup cards
  const addMarkers = useCallback(() => {
    if (!map) return;

    clearMarkers();

    const esc = (str = '') =>
      String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const pendingFocus = pendingFocusStopRef.current;

    stops.forEach((stop, index) => {
      if (stop.coordinates) {
        const isStart = index === 0;
        const isEnd = index === stops.length - 1;
        const needsStart = index > 0 && !stops[0]?.coordinates;
        const stopColor = getStopPinColor(index);

        // Create custom marker element (nested wrapper to prevent Mapbox coordinate displacement on scaling)
        const el = document.createElement('div');
        el.className = 'custom-marker-container';

        const innerEl = document.createElement('div');
        innerEl.className = 'custom-marker-inner';
        innerEl.style.cssText = `
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: ${stopColor};
          border: 3px solid white;
          box-shadow: 0 4px 10px rgba(0,0,0,0.35);
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: bold;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s ease-in-out;
        `;
        innerEl.textContent = index + 1;
        el.appendChild(innerEl);

        const roleLabel = isStart ? `Stop ${index + 1} · Start` : isEnd ? `Stop ${index + 1} · Destination` : `Stop ${index + 1}`;
        const safeAddr = esc(stop.address || 'Selected Location');

        const popup = new mapboxgl.Popup({
          offset: 25,
          closeButton: false,
          closeOnClick: false,
          maxWidth: '280px'
        })
          .setLngLat(stop.coordinates)
          .setHTML(`
            <div class="p-3 min-w-[215px] max-w-[260px] text-gray-800 dark:text-white bg-white dark:bg-gray-800 rounded-lg shadow-xl relative">
              <button class="popup-close-btn absolute top-2.5 right-2.5 text-gray-400 dark:text-gray-400 hover:text-gray-600 dark:hover:text-white p-1 hover:bg-gray-100 dark:hover:bg-gray-700/60 rounded-lg transition-colors duration-150 flex items-center justify-center" aria-label="Close popup">
                <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 352 512" height="10" width="10" xmlns="http://www.w3.org/2000/svg">
                  <path d="M242.72 256l100.07-100.07c12.28-12.28 12.28-32.19 0-44.48l-22.24-22.24c-12.28-12.28-32.19-12.28-44.48 0L176 189.28 75.93 89.21c-12.28-12.28-32.19-12.28-44.48 0L9.21 111.45c-12.28 12.28-12.28 32.19 0 44.48L109.28 256 9.21 356.07c-12.28 12.28-12.28 32.19 0 44.48l22.24 22.24c12.28 12.28 32.19 12.28 44.48 0L176 322.72l100.07 100.07c12.28 12.28 32.19 12.28 44.48 0l22.24-22.24c12.28-12.28 12.28-32.19 0-44.48L242.72 256z"></path>
                </svg>
              </button>
              <span class="inline-flex items-center gap-1.5 px-2 py-0.5 mb-1.5 text-[9px] font-bold rounded-full" style="background-color: ${stopColor}24; color: ${stopColor}; border: 1px solid ${stopColor}55;">
                <span class="w-1.5 h-1.5 rounded-full inline-block" style="background-color: ${stopColor};"></span>
                ${roleLabel}
              </span>
              <h3 class="font-bold text-xs leading-snug pr-5 line-clamp-2" title="${safeAddr}">${safeAddr}</h3>
              <p class="text-[10px] text-gray-400 dark:text-blue-200 mt-1 font-mono">${stop.coordinates[1].toFixed(5)}, ${stop.coordinates[0].toFixed(5)}</p>
              ${needsStart ? `
                <div class="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700">
                  <button id="btn-use-current-start" class="w-full py-1.5 px-2.5 text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors shadow-sm">
                    Use My Location as Start
                  </button>
                </div>
              ` : ''}
            </div>
          `);

        const marker = new mapboxgl.Marker(el)
          .setLngLat(stop.coordinates)
          .setPopup(popup)
          .addTo(map);

        let isPinnedOpen = false;

        // Dynamic Hover Scale & Details Popup Trigger
        innerEl.addEventListener('mouseenter', () => {
          innerEl.style.transform = 'scale(1.2)';
          innerEl.style.boxShadow = '0 6px 14px rgba(0,0,0,0.45)';
          if (!popup.isOpen()) popup.addTo(map);
        });

        innerEl.addEventListener('mouseleave', () => {
          innerEl.style.transform = 'scale(1)';
          innerEl.style.boxShadow = '0 4px 10px rgba(0,0,0,0.35)';
          if (!isPinnedOpen && popup.isOpen()) popup.remove();
        });

        // Click to fly map to stop coordinates & toggle pinned modal card
        innerEl.addEventListener('click', (e) => {
          e.stopPropagation();
          map.flyTo({
            center: stop.coordinates,
            zoom: 14,
            pitch: 30,
            essential: true
          });
          isPinnedOpen = !isPinnedOpen;
          if (isPinnedOpen) {
            popup.addTo(map);
          } else {
            popup.remove();
          }
        });

        // Focus & auto-open popup when arriving with a newly loaded destination/stop
        if (
          pendingFocus &&
          Array.isArray(pendingFocus.coordinates) &&
          Math.abs(pendingFocus.coordinates[0] - stop.coordinates[0]) < 0.0001 &&
          Math.abs(pendingFocus.coordinates[1] - stop.coordinates[1]) < 0.0001
        ) {
          pendingFocusStopRef.current = null;
          isPinnedOpen = true;
          map.flyTo({
            center: stop.coordinates,
            zoom: 14,
            pitch: 35,
            essential: true
          });
          if (pendingFocus.openPopup !== false) {
            popup.addTo(map);
          }
        }

        markersRef.current.push(marker);
      }
    });
  }, [map, stops, clearMarkers]);

  // Update markers cleanly whenever stops or map instance updates
  useEffect(() => {
    if (!map) return;
    addMarkers();
  }, [map, stops, addMarkers]);

  // Change map style
  const changeMapStyle = (style) => {
    if (map) {
      setMapStyle(style);
      map.setStyle(mapStyles[style]);
    }
  };

  // Toggle traffic layer
  const toggleTraffic = () => {
    if (!map) return;

    setShowTraffic(!showTraffic);

    if (!showTraffic) {
      // Add traffic layer
      map.addSource('traffic', {
        type: 'vector',
        url: 'mapbox://mapbox.mapbox-traffic-v1'
      });

      map.addLayer({
        id: 'traffic',
        type: 'line',
        source: 'traffic',
        'source-layer': 'traffic',
        paint: {
          'line-width': 2,
          'line-color': [
            'case',
            ['==', ['get', 'congestion'], 'low'], '#10b981',
            ['==', ['get', 'congestion'], 'moderate'], '#f59e0b',
            ['==', ['get', 'congestion'], 'heavy'], '#ef4444',
            ['==', ['get', 'congestion'], 'severe'], '#dc2626',
            '#6b7280'
          ]
        }
      });
    } else {
      // Remove traffic layer
      if (map.getLayer('traffic')) {
        map.removeLayer('traffic');
      }
      if (map.getSource('traffic')) {
        map.removeSource('traffic');
      }
    }
  };

  // Compute fallback plan
  const computePlanFallback = () => {
    const valid = stops.map(s => s.address.trim()).filter(Boolean);
    const now = new Date();
    return valid.map((addr, idx) => ({
      addr,
      eta: new Date(now.getTime() + idx * 20 * 60000)
    }));
  };

  // Enhanced route planning with alternatives
  const optimize = async (customStops = null) => {
    const activeStops = Array.isArray(customStops) ? customStops : stops;
    const validStops = activeStops.filter(s => s.address.trim() && s.coordinates);
    if (validStops.length < 2) {
      toast.error('Please add at least 2 valid addresses with coordinates');
      return;
    }

    if (!map || !map.isStyleLoaded()) {
      toast.error('Map is not ready. Please wait for the map to load.');
      return;
    }

    setOptimizing(true);
    setIsRouteSaved(false); // Reset saved status when planning new route
    try {
      // Prepare coordinates for Mapbox Directions API
      const coordinates = validStops.map(stop => stop.coordinates).join(';');

      // Build request parameters
      const params = new URLSearchParams({
        geometries: 'geojson',
        overview: 'full',
        steps: 'true',
        alternatives: showAlternatives ? 'true' : 'false',
        access_token: MAPBOX_ACCESS_TOKEN
      });

      if (avoidTolls) params.append('exclude', 'toll');
      if (avoidHighways) params.append('exclude', 'motorway');

      // Call Mapbox Directions API
      const response = await fetch(
        `https://api.mapbox.com/directions/v5/mapbox/${travelMode}/${coordinates}?${params}`
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (data.routes && data.routes.length > 0) {
        // Clear existing routes
        clearRoutes();

        // Process main route
        const mainRoute = data.routes[0];
        setRouteData(mainRoute);

        // Process alternatives if available
        if (data.routes.length > 1) {
          setAlternatives(data.routes.slice(1));
        } else {
          setAlternatives([]);
        }

        // Add main route to map
        const mainSourceId = 'route-main';
        routeSourcesRef.current.push(mainSourceId);

        map.addSource(mainSourceId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: mainRoute.geometry
          }
        });

        map.addLayer({
          id: 'route-main',
          type: 'line',
          source: mainSourceId,
          layout: {
            'line-join': 'round',
            'line-cap': 'round'
          },
          paint: {
            'line-color': '#3b82f6',
            'line-width': 5,
            'line-opacity': 0.8
          }
        });

        // Add alternative routes
        alternatives.forEach((altRoute, index) => {
          const altSourceId = `route-alt-${index}`;
          routeSourcesRef.current.push(altSourceId);

          map.addSource(altSourceId, {
            type: 'geojson',
            data: {
              type: 'Feature',
              properties: {},
              geometry: altRoute.geometry
            }
          });

          map.addLayer({
            id: `route-alt-${index}`,
            type: 'line',
            source: altSourceId,
            layout: {
              'line-join': 'round',
              'line-cap': 'round'
            },
            paint: {
              'line-color': '#6b7280',
              'line-width': 3,
              'line-opacity': 0.6,
              'line-dasharray': [2, 2]
            }
          });
        });

        // Calculate ETAs and route statistics
        const waypoints = data.waypoints || [];
        const now = Date.now();
        let cumulativeDuration = 0;

        const itinerary = validStops.map((stop, idx) => {
          if (idx > 0) {
            const legDuration = mainRoute.legs[idx - 1]?.duration * 1000 || 0;
            cumulativeDuration += legDuration;
          }

          return {
            addr: stop.address,
            eta: new Date(now + cumulativeDuration),
            coordinates: stop.coordinates
          };
        });

        setPlan(itinerary);

        // Set route statistics
        setRouteStats({
          distance: (mainRoute.distance / 1000).toFixed(2), // km
          duration: Math.round(mainRoute.duration / 60), // minutes
          fuelCost: calculateFuelCost(mainRoute.distance, travelMode),
          co2Emission: calculateCO2Emission(mainRoute.distance, travelMode)
        });

        // Fit map to route bounds
        if (mainRoute.geometry.coordinates.length > 0) {
          const bounds = mainRoute.geometry.coordinates.reduce((bounds, coord) => {
            return bounds.extend(coord);
          }, new mapboxgl.LngLatBounds(mainRoute.geometry.coordinates[0], mainRoute.geometry.coordinates[0]));

          map.fitBounds(bounds, {
            padding: 50
          });
        }

        // Save to route history
        const routeRecord = {
          id: Date.now(),
          stops: validStops,
          route: mainRoute,
          alternatives: alternatives,
          timestamp: new Date(),
          travelMode: travelMode
        };

        setRouteHistory(prev => [routeRecord, ...prev.slice(0, 9)]); // Keep last 10 routes

        if (hasRestoredFromUrl) {
          toast.success('Shared route loaded successfully!');
        } else {
          toast.success('Route planned successfully!');
        }
      } else {
        throw new Error('No routes found');
      }
    } catch (error) {
      console.error('Route planning failed:', error);
      if (hasRestoredFromUrl) {
        toast.error('Unable to calculate the shared route. The locations might be unreachable.');
        // Restore clean URL
        const newUrl = window.location.pathname;
        window.history.replaceState({}, '', newUrl);
      } else {
        toast.error('Route planning failed. Showing approximate itinerary.');
      }
      setPlan(computePlanFallback());
    } finally {
      setOptimizing(false);
    }
  };

  // Calculate fuel cost (rough estimate)
  const calculateFuelCost = (distance, mode) => {
    if (mode === 'driving' || mode === 'driving-traffic') {
      const fuelEfficiency = 12; // km per liter
      const fuelPrice = 100; // INR per liter
      return ((distance / 1000) / fuelEfficiency * fuelPrice).toFixed(2);
    }
    return 0;
  };

  // Calculate CO2 emission (rough estimate)
  const calculateCO2Emission = (distance, mode) => {
    if (mode === 'driving' || mode === 'driving-traffic') {
      const emissionRate = 120; // grams CO2 per km
      return ((distance / 1000) * emissionRate).toFixed(0);
    }
    return 0;
  };

  // Save route to backend
  const saveRoute = async () => {
    if (!routeData) {
      toast.error('No route to save');
      return;
    }

    const routeToSave = {
      name: `Route ${stops.filter(s => s.address).map(s => s.address.split(',')[0]).join(' → ')}`,
      stops: stops.filter(s => s.address && s.coordinates),
      route: routeData,
      travelMode: travelMode,
      timestamp: new Date()
    };

    setIsSavingRoute(true);
    try {
      const response = await authenticatedFetch(`${import.meta.env.VITE_API_BASE_URL}/api/route-planner/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(routeToSave)
      });

      if (response.ok) {
        const data = await response.json();
        // Optimistically add the route with local geometry to avoid re-fetching immediately
        const routeWithData = { ...data.route, route: routeData };
        setSavedRoutes(prev => [routeWithData, ...prev]);
        setIsRouteSaved(true);
        toast.success('Route saved successfully!');
      } else {
        throw new Error('Failed to save route');
      }
    } catch (error) {
      console.error('Error saving route:', error);
      toast.error('Failed to save route. Please try again.');
    } finally {
      setIsSavingRoute(false);
    }
  };

  // Load saved route (fetches full details if needed)
  const loadRoute = async (savedRoute) => {
    try {
      let routeGeometry = savedRoute.route;

      // If geometry is missing (from optimized list fetch), fetch full details
      if (!routeGeometry) {
        const loadingToast = toast.loading("Fetching route details...");
        try {
          const response = await authenticatedFetch(`${import.meta.env.VITE_API_BASE_URL}/api/route-planner/saved/${savedRoute._id}`);

          if (!response.ok) throw new Error("Failed to fetch details");

          const data = await response.json();
          if (data.success && data.route) {
            routeGeometry = data.route.route;
          } else {
            throw new Error("Invalid route data");
          }
        } catch (err) {
          toast.update(loadingToast, { render: "Failed to load route details", type: "error", isLoading: false, autoClose: 3000 });
          return;
        }
        toast.dismiss(loadingToast);
      }

      if (routeGeometry) {
        setStops(savedRoute.stops);
        setTravelMode(savedRoute.travelMode);
        setRouteData(routeGeometry);
        setIsRouteSaved(true);

        // Calculate Route Stats
        setRouteStats({
          distance: (routeGeometry.distance / 1000).toFixed(2), // km
          duration: Math.round(routeGeometry.duration / 60), // minutes
          fuelCost: calculateFuelCost(routeGeometry.distance, savedRoute.travelMode),
          co2Emission: calculateCO2Emission(routeGeometry.distance, savedRoute.travelMode)
        });

        // Reconstruct Itinerary/Plan
        const now = Date.now();
        let cumulativeDuration = 0;
        const itinerary = savedRoute.stops.map((stop, idx) => {
          if (idx > 0) {
            // Legs array length is stops.length - 1
            const legDuration = routeGeometry.legs && routeGeometry.legs[idx - 1] ? routeGeometry.legs[idx - 1].duration * 1000 : 0;
            cumulativeDuration += legDuration;
          }
          return {
            addr: stop.address,
            eta: new Date(now + cumulativeDuration),
            coordinates: stop.coordinates
          };
        });
        setPlan(itinerary);

        // Fit map bounds
        if (map && routeGeometry.geometry && routeGeometry.geometry.coordinates.length > 0) {
          try {
            const bounds = routeGeometry.geometry.coordinates.reduce((bounds, coord) => {
              return bounds.extend(coord);
            }, new mapboxgl.LngLatBounds(routeGeometry.geometry.coordinates[0], routeGeometry.geometry.coordinates[0]));

            map.fitBounds(bounds, {
              padding: 50
            });
          } catch (e) {
            console.warn("Could not fit bounds", e);
          }
        }

        toast.success('Route loaded successfully!');
      }
    } catch (error) {
      console.error("Load route error:", error);
      toast.error("Error loading route");
    }
  };

  // Fetch saved routes from backend
  const fetchSavedRoutes = async () => {
    try {
      const response = await authenticatedFetch(`${import.meta.env.VITE_API_BASE_URL}/api/route-planner/saved`);

      if (response.ok) {
        const data = await response.json();
        setSavedRoutes(data.routes || []);
      }
    } catch (error) {
      console.error('Error fetching saved routes:', error);
    }
  };

  // Delete a saved route
  const deleteSavedRoute = (routeId) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Saved Route',
      message: 'Are you sure you want to delete this route from your saved list? This action cannot be undone.',
      confirmText: 'Delete',
      isDestructive: true,
      onConfirm: async () => {
        try {
          const response = await authenticatedFetch(`${import.meta.env.VITE_API_BASE_URL}/api/route-planner/saved/${routeId}`, {
            method: 'DELETE'
          });

          if (response.ok) {
            setSavedRoutes(prev => prev.filter(route => route._id !== routeId));
            toast.success('Route deleted successfully!');
          } else {
            throw new Error('Failed to delete route');
          }
        } catch (error) {
          console.error('Error deleting route:', error);
          toast.error('Failed to delete route. Please try again.');
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // Delete all saved routes
  const deleteAllSavedRoutes = () => {
    if (savedRoutes.length === 0) {
      toast.info('No routes to delete');
      return;
    }

    setConfirmModal({
      isOpen: true,
      title: 'Delete All Saved Routes',
      message: `Are you sure you want to delete all ${savedRoutes.length} saved routes? This action cannot be undone.`,
      confirmText: 'Delete All',
      isDestructive: true,
      onConfirm: async () => {
        try {
          const deletePromises = savedRoutes.map(route =>
            authenticatedFetch(`${import.meta.env.VITE_API_BASE_URL}/api/route-planner/saved/${route._id}`, {
              method: 'DELETE'
            })
          );

          await Promise.all(deletePromises);
          setSavedRoutes([]);
          toast.success('All routes deleted successfully!');
        } catch (error) {
          console.error('Error deleting all routes:', error);
          toast.error('Failed to delete all routes. Please try again.');
        } finally {
          setConfirmModal(prev => ({ ...prev, isOpen: false }));
        }
      }
    });
  };

  // Export route as GPX
  const exportRoute = () => {
    if (!routeData) {
      toast.error('No route to export');
      return;
    }

    const gpxContent = generateGPX(routeData, stops);
    const blob = new Blob([gpxContent], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `route-${Date.now()}.gpx`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Route exported as GPX file!');
  };

  // Generate GPX content
  const generateGPX = (route, waypoints) => {
    const coordinates = route.geometry.coordinates;
    let gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="UrbanSetu Route Planner">
  <trk>
    <name>Route</name>
    <trkseg>`;

    coordinates.forEach(coord => {
      gpx += `
      <trkpt lat="${coord[1]}" lon="${coord[0]}"></trkpt>`;
    });

    gpx += `
    </trkseg>
  </trk>`;

    waypoints.forEach((waypoint, index) => {
      if (waypoint.coordinates) {
        gpx += `
  <wpt lat="${waypoint.coordinates[1]}" lon="${waypoint.coordinates[0]}">
    <name>Stop ${index + 1}</name>
    <desc>${waypoint.address}</desc>
  </wpt>`;
      }
    });

    gpx += `
</gpx>`;
    return gpx;
  };

  // Share route
  const shareRoute = async () => {
    if (!routeData) {
      toast.error('No route to share');
      return;
    }

    setIsGeneratingLink(true);

    const stopsList = stops.filter(s => s.address).map(s => s.address.split(',')[0]).join(' → ');
    const description = `Route Details: ${stopsList}.\nDistance: ${routeStats?.distance} km • Duration: ${routeStats?.duration} min.\nPlan your trip with UrbanSetu!`;

    // Encode route details into URL for deep linking
    const sharedData = {
      stops: stops.filter(s => s.address && s.coordinates),
      mode: travelMode,
      tolls: avoidTolls,
      highways: avoidHighways,
      opt: routeOptimization
    };

    try {
      const dataStr = JSON.stringify(sharedData);
      // Safe base64 encoding for unicode strings
      const encodedData = btoa(unescape(encodeURIComponent(dataStr)));

      const searchParams = new URLSearchParams(window.location.search);
      searchParams.set('routeData', encodedData);

      const shareUrl = `${window.location.origin}${window.location.pathname}?${searchParams.toString()}`;

      setShareConfig({
        url: shareUrl,
        title: 'Plan your route with UrbanSetu 🗺️',
        description: description
      });

      // Send automated email if user is logged in
      if (currentUser && currentUser.email) {
        try {
          const apiBase = import.meta.env.VITE_API_BASE_URL || '';
          const response = await authenticatedFetch(`${apiBase}/api/route-planner/share`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: `Route ${stops.filter(s => s.address).map(s => s.address.split(',')[0]).join(' → ')}`,
              stops: stops.filter(s => s.address).map(s => s.address),
              distance: routeStats?.distance || 0,
              duration: routeStats?.duration || 0,
              shareUrl: shareUrl
            })
          });

          if (response.ok) {
            toast.success('Route shared! An email with details has been sent to you.');
          } else {
            console.warn('Failed to send share email automatically');
          }
        } catch (emailErr) {
          console.error('Error triggering route share email:', emailErr);
        }
      }

      setShowSharePanel(true);
    } catch (err) {
      console.error('Error creating share link:', err);
      toast.error('Failed to generate shareable link');
    } finally {
      setIsGeneratingLink(false);
    }
  };

  // Fallback share method
  const fallbackShare = (shareData) => {
    navigator.clipboard.writeText(shareData.url).then(() => {
      toast.success('Route URL copied to clipboard!');
    }).catch(() => {
      toast.error('Unable to share route');
    });
  };

  // Handle address input with debounced geocoding
  const onChangeAddress = useCallback(async (i, value) => {
    updateStop(i, value);
    setActiveSuggestionIdx({ stopIndex: i, suggestionIndex: -1 });

    if (!value || value.length < 3) {
      setPredictions(prev => {
        const copy = [...prev];
        copy[i] = [];
        return copy;
      });
      return;
    }

    try {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(value)}.json?country=in&types=address,poi&limit=5&access_token=${MAPBOX_ACCESS_TOKEN}`
      );

      if (response.ok) {
        const data = await response.json();
        setPredictions(prev => {
          const copy = [...prev];
          copy[i] = data.features || [];
          return copy;
        });
      }
    } catch (error) {
      console.error('Geocoding error:', error);
    }
  }, []);

  const pickPrediction = (i, prediction) => {
    pendingFocusStopRef.current = { coordinates: prediction.center, openPopup: true };
    updateStop(i, prediction.place_name, prediction.center);
    setPredictions(prev => {
      const copy = [...prev];
      copy[i] = [];
      return copy;
    });
    setActiveSuggestionIdx({ stopIndex: null, suggestionIndex: -1 });
  };

  const addNewStopAndFocus = () => {
    if (stopsRef.current.length >= 10) {
      toast.warning('Maximum of 10 stops allowed.');
      return;
    }
    setStops(s => [...s, { id: Math.random().toString(36).substring(7), address: '', coordinates: null }]);
    setFocusNewStopIndex(stopsRef.current.length);
  };

  const handleKeyDown = (i, e) => {
    const preds = predictions[i] || [];

    if (e.key === 'ArrowDown') {
      if (preds.length === 0) return;
      e.preventDefault();
      setActiveSuggestionIdx(prev => {
        const nextIdx = prev.stopIndex === i ? Math.min(prev.suggestionIndex + 1, preds.length - 1) : 0;
        return { stopIndex: i, suggestionIndex: nextIdx };
      });
    } else if (e.key === 'ArrowUp') {
      if (preds.length === 0) return;
      e.preventDefault();
      setActiveSuggestionIdx(prev => {
        const nextIdx = prev.stopIndex === i ? Math.max(prev.suggestionIndex - 1, -1) : -1;
        return { stopIndex: i, suggestionIndex: nextIdx };
      });
    } else if (e.key === 'Enter') {
      const currentStop = stops[i];
      if (currentStop && currentStop.address.trim()) {
        e.preventDefault();

        // If suggestions are open and an item is highlighted, pick it.
        // If suggestions are open but nothing is highlighted, pick the first prediction.
        if (activeSuggestionIdx.stopIndex === i && preds.length > 0) {
          const highlightIdx = activeSuggestionIdx.suggestionIndex >= 0 ? activeSuggestionIdx.suggestionIndex : 0;
          pickPrediction(i, preds[highlightIdx]);
        }
        
        // Open the next stop and focus it
        setTimeout(() => {
          addNewStopAndFocus();
        }, 100);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setPredictions(prev => {
        const copy = [...prev];
        copy[i] = [];
        return copy;
      });
      setActiveSuggestionIdx({ stopIndex: null, suggestionIndex: -1 });
    }
  };

  const mapGeolocationErrorReason = (code) => {
    if (code === 1) return 'permission_denied';
    if (code === 2) return 'position_unavailable';
    if (code === 3) return 'timeout';
    return 'fetch_failed';
  };

  const openLocationModal = (reason, { action = 'stop', stopIndex = null } = {}) => {
    setLocationModal({
      isOpen: true,
      reason,
      action,
      stopIndex
    });
  };

  const applyStopPosition = async (index, position) => {
    const { latitude, longitude } = position.coords;
    const coordinates = [longitude, latitude];
    setCurrentLocation(coordinates);

    try {
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${longitude},${latitude}.json?access_token=${MAPBOX_ACCESS_TOKEN}&types=address,poi`
      );
      const data = await response.json();

      let address = 'Current Location';
      if (data.features && data.features.length > 0) {
        address = data.features[0].place_name;
      }

      if (isLocationAlreadyInStops(coordinates, index)) {
        toast.info('Your live location is already added to your stops.');
        placeUserLocationMarker(coordinates, map, {
          openPopup: true,
          preResolvedAddress: address,
          forceAddedBadge: true
        });
        return;
      }

      updateStop(index, address, coordinates);
      // Show live location pulsing pin AND immediately open its details modal on the map
      placeUserLocationMarker(coordinates, map, {
        openPopup: true,
        preResolvedAddress: address,
        forceAddedBadge: true
      });
      toast.success('Current location added successfully!', { autoClose: 3000 });
    } catch (geocodingError) {
      console.warn('Reverse geocoding failed:', geocodingError);
      if (isLocationAlreadyInStops(coordinates, index)) {
        toast.info('Your live location is already added to your stops.');
        placeUserLocationMarker(coordinates, map, {
          openPopup: true,
          preResolvedAddress: 'Current Location',
          forceAddedBadge: true
        });
        return;
      }
      updateStop(index, 'Current Location', coordinates);
      placeUserLocationMarker(coordinates, map, {
        openPopup: true,
        preResolvedAddress: 'Current Location',
        forceAddedBadge: true
      });
      toast.success('Current location added!', { autoClose: 3000 });
    }
  };

  const applyMapPosition = (position) => {
    const { latitude, longitude } = position.coords;
    const coordinates = [longitude, latitude];
    setCurrentLocation(coordinates);
    placeUserLocationMarker(coordinates);
  };

  const handleEnableLocationFromModal = async () => {
    if (!navigator.geolocation) {
      setLocationModal(prev => ({ ...prev, reason: 'unsupported' }));
      return;
    }

    setIsEnablingLocation(true);
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        });
      });

      localStorage.setItem('allowLocationAccess', 'true');

      if (currentUser?._id) {
        try {
          const res = await authenticatedFetch(`${import.meta.env.VITE_API_BASE_URL}/api/user/update/${currentUser._id}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ settings: { allowLocationAccess: true } })
          });
          const data = await res.json();
          if (res.ok && data?.updatedUser) {
            dispatch(updateUserSuccess(data.updatedUser));
          }
        } catch (syncErr) {
          console.warn('Failed to sync allowLocationAccess setting to profile:', syncErr);
        }
      }

      const targetAction = locationModal.action;
      const targetIndex = locationModal.stopIndex;
      setLocationModal(prev => ({ ...prev, isOpen: false }));

      if (targetAction === 'stop' && targetIndex !== null) {
        setLoadingLocation(targetIndex);
        try {
          await applyStopPosition(targetIndex, position);
        } finally {
          setLoadingLocation(null);
        }
      } else {
        applyMapPosition(position);
      }
    } catch (error) {
      console.error('Enable location error:', error);
      setLocationModal(prev => ({
        ...prev,
        reason: mapGeolocationErrorReason(error?.code)
      }));
    } finally {
      setIsEnablingLocation(false);
    }
  };

  const handleRetryLocationFromModal = async () => {
    const { action, stopIndex } = locationModal;
    setLocationModal(prev => ({ ...prev, isOpen: false }));
    if (action === 'stop' && stopIndex !== null) {
      await useCurrentLocation(stopIndex);
    } else {
      await showUserLocationOnMap();
    }
  };

  // Use current location
  const useCurrentLocation = async (index) => {
    // Check for location permission in settings
    const allowLocationAccess = localStorage.getItem('allowLocationAccess');
    if (allowLocationAccess !== 'true') {
      openLocationModal('settings_disabled', { action: 'stop', stopIndex: index });
      return;
    }

    if (!navigator.geolocation) {
      openLocationModal('unsupported', { action: 'stop', stopIndex: index });
      return;
    }

    // Set loading state for this specific button
    setLoadingLocation(index);

    // Show loading toast
    const loadingToast = toast.loading('Getting your current location...');

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 300000 // 5 minutes
          }
        );
      });

      toast.dismiss(loadingToast);
      await applyStopPosition(index, position);

    } catch (error) {
      toast.dismiss(loadingToast);
      openLocationModal(mapGeolocationErrorReason(error?.code), { action: 'stop', stopIndex: index });
    } finally {
      // Clear loading state
      setLoadingLocation(null);
    }
  };

  useCurrentLocationRef.current = useCurrentLocation;

  // Show user's current location on the map
  const showUserLocationOnMap = async () => {
    const allowLocationAccess = localStorage.getItem('allowLocationAccess');
    if (allowLocationAccess !== 'true') {
      openLocationModal('settings_disabled', { action: 'map' });
      return;
    }

    if (!navigator.geolocation) {
      openLocationModal('unsupported', { action: 'map' });
      return;
    }

    const loadingToast = toast.loading('Locating you...');

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 300000 // 5 minutes
          }
        );
      });

      toast.dismiss(loadingToast);
      applyMapPosition(position);

    } catch (error) {
      console.error('Error showing user location:', error);
      toast.dismiss(loadingToast);
      openLocationModal(mapGeolocationErrorReason(error?.code), { action: 'map' });
    }
  };

  // Fetch saved routes on component mount
  useEffect(() => {
    fetchSavedRoutes();
  }, []);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (showSettings || locationModal.isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    // Cleanup on unmount
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showSettings, locationModal.isOpen]);

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { duration: 0.5, staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: { y: 0, opacity: 1 }
  };

  // 5. Handle Deep Linking / Shared Routes & Listing Destination Params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encodedData = params.get('routeData');
    const destAddress = params.get('destAddress');
    const destLng = parseFloat(params.get('destLng'));
    const destLat = parseFloat(params.get('destLat'));

    if (!encodedData && destAddress && Number.isFinite(destLng) && Number.isFinite(destLat) && !hasRestoredFromUrl) {
      const destCoords = [destLng, destLat];
      pendingFocusStopRef.current = { coordinates: destCoords, openPopup: true };
      setStops([
        { id: 'start-stop', address: '', coordinates: null },
        { id: `dest-${Date.now()}`, address: destAddress, coordinates: destCoords }
      ]);
      setIsSidebarOpen(true);
      setHasRestoredFromUrl(true);
      toast.info(`Destination set to "${destAddress}". Pick a starting point to calculate your route.`, { autoClose: 3500 });
      return;
    }

    if (encodedData && !hasRestoredFromUrl) {
      try {
        const decodedStr = decodeURIComponent(escape(atob(encodedData)));
        const data = JSON.parse(decodedStr);

        if (data && data.stops && Array.isArray(data.stops) && data.stops.length >= 2) {
          setStops(data.stops);
          if (data.mode) setTravelMode(data.mode);
          if (data.tolls !== undefined) setAvoidTolls(data.tolls);
          if (data.highways !== undefined) setAvoidHighways(data.highways);
          if (data.opt !== undefined) setRouteOptimization(data.opt);

          setIsSidebarOpen(true);
          setHasRestoredFromUrl(true);
          // Using a loading toast that will be replaced by success toast in optimize()
          toast.info('Shared route found! Loading stops...', { autoClose: 2000 });
        } else {
          throw new Error('Invalid route data structure');
        }
      } catch (err) {
        console.error('Failed to parse shared route data:', err);
        setHasRestoredFromUrl(true); // Stop further attempts
        toast.error('The shared route link is invalid or has expired.');

        // Optionally clear the invalid param from URL
        const newUrl = window.location.pathname;
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, [hasRestoredFromUrl]);

  // 6. Auto-optimize if loaded from deep link once map is ready (only when 2+ valid stops exist)
  useEffect(() => {
    const validCount = stops.filter(s => s.address?.trim() && Array.isArray(s.coordinates)).length;
    if (hasRestoredFromUrl && map && mapReady && !routeData && !optimizing && validCount >= 2) {
      const timer = setTimeout(() => {
        optimize();
      }, 1000); // Small delay to ensure map and layers are stable
      return () => clearTimeout(timer);
    }
  }, [hasRestoredFromUrl, map, mapReady, routeData, optimizing, stops]);

  return (
    <>
      <style>{`
        @media print {
          header, nav, .main-header, .navbar { display: none !important; }
          body { -webkit-print-color-adjust: exact; }
        }
        /* Dynamic Mapbox Popup Styling for Dark & Light Mode */
        .mapboxgl-popup-content {
          background: #ffffff !important;
          color: #1f2937 !important;
          border-radius: 12px !important;
          padding: 0 !important;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1) !important;
          border: 1px solid rgba(229, 231, 235, 0.5) !important;
        }
        .mapboxgl-popup-tip {
          border-top-color: #ffffff !important;
          border-bottom-color: #ffffff !important;
        }
        
        /* Dark Theme overrides for Mapbox popups */
        .dark .mapboxgl-popup-content {
          background: #1f2937 !important; /* bg-gray-800 */
          color: #f9fafb !important;
          border: 1px solid rgba(75, 85, 99, 0.4) !important;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.5) !important;
        }
        
        /* Arrow tip pointing directions for dark mode */
        .dark .mapboxgl-popup-anchor-top .mapboxgl-popup-tip {
          border-bottom-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-bottom .mapboxgl-popup-tip {
          border-top-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-left .mapboxgl-popup-tip {
          border-right-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-right .mapboxgl-popup-tip {
          border-left-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-top-left .mapboxgl-popup-tip {
          border-bottom-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-top-right .mapboxgl-popup-tip {
          border-bottom-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-bottom-left .mapboxgl-popup-tip {
          border-top-color: #1f2937 !important;
        }
        .dark .mapboxgl-popup-anchor-bottom-right .mapboxgl-popup-tip {
          border-top-color: #1f2937 !important;
        }
        .user-location-pulse {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #3b82f6;
          border: 3px solid white;
          box-shadow: 0 0 12px rgba(59, 130, 246, 0.8);
          position: relative;
        }
        .premium-spinner {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 3px solid rgba(59, 130, 246, 0.2);
          border-top-color: #3b82f6;
          animation: spin-premium 0.8s infinite linear;
        }
        @keyframes spin-premium {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .user-location-pulse::after {
          content: '';
          position: absolute;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          border: 2px solid #3b82f6;
          top: -13px;
          left: -13px;
          animation: pulse-ring 1.8s infinite ease-out;
          opacity: 0;
        }
        @keyframes pulse-ring {
          0% {
            transform: scale(0.5);
            opacity: 0.8;
          }
          100% {
            transform: scale(1.3);
            opacity: 0;
          }
        }
      `}</style>
      <div className="flex flex-col lg:flex-row h-screen bg-gray-50 dark:bg-gray-900 overflow-hidden relative">

        {/* LEFT SIDEBAR - CONTROLS & RESULTS */}
        <div className={`lg:h-full bg-white dark:bg-gray-800 shadow-2xl z-20 flex flex-col order-2 lg:order-1 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 ease-in-out ${isSidebarOpen ? 'h-[50vh] w-full lg:w-[420px] opacity-100' : 'h-0 opacity-0 w-full lg:w-0 overflow-hidden border-0 pointer-events-none'}`}>
          <div className="w-full lg:min-w-[420px] h-full flex flex-col">
            {/* Header Section */}
            <div className="p-4 bg-gradient-to-r from-blue-700 to-purple-700 text-white shadow-md flex-shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.history.state && window.history.state.idx > 0) {
                        navigate(-1);
                      } else {
                        navigate(!currentUser ? '/' : (currentUser.role === 'admin' || currentUser.role === 'rootadmin') ? '/admin' : '/user');
                      }
                    }}
                    className="p-2 rounded-full bg-white/15 hover:bg-white/25 transition-colors backdrop-blur-sm flex items-center justify-center"
                    title="Go Back"
                    aria-label="Go Back"
                  >
                    <FaArrowLeft className="text-white text-sm" />
                  </button>
                  <div className="flex flex-col">
                    <h1 className="text-xl font-bold flex items-center gap-2">
                      <FaRoute className="text-yellow-300" />
                      <span>Route Planner</span>
                    </h1>
                    <span className="text-[10px] font-medium text-blue-200 mt-0.5 uppercase tracking-widest flex items-center gap-1">
                      <div className="w-1 h-1 bg-yellow-400 rounded-full animate-pulse"></div>
                      Powered by Sentinel v2.0
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors backdrop-blur-sm print:hidden"
                    title={isSidebarOpen ? "Collapse" : "Expand"}
                  >
                    <FaChevronLeft className="text-white text-sm hidden lg:block" />
                    {isSidebarOpen ? (
                      <FaChevronDown className="text-white text-sm lg:hidden" />
                    ) : (
                      <FaChevronUp className="text-white text-sm lg:hidden" />
                    )}
                  </button>
                  <button
                    onClick={() => setShowSettings(!showSettings)}
                    className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors backdrop-blur-sm"
                    title="Saved Routes & History"
                  >
                    <FaBookmark className="text-white text-sm" />
                  </button>

                </div>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 pb-24 space-y-6 custom-scrollbar">

              {/* 1. Travel Mode & Options */}
              <motion.div
                initial="hidden" animate="visible" variants={containerVariants}
                className="space-y-4 print:hidden"
              >
                {/* Travel Mode Tabs */}
                <div className="bg-gray-100 dark:bg-gray-700 p-1.5 rounded-xl flex gap-1">
                  {travelModes.map((mode) => {
                    const Icon = mode.icon;
                    const isActive = travelMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        onClick={() => setTravelMode(mode.id)}
                        className={`flex-1 py-2 rounded-lg text-xs sm:text-sm font-medium flex flex-col items-center gap-1 transition-all ${isActive
                          ? 'bg-white dark:bg-gray-600 text-blue-600 dark:text-blue-400 shadow-sm scale-100'
                          : 'text-gray-500 dark:text-gray-300 hover:text-gray-700 dark:hover:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-600'
                          }`}
                      >
                        <Icon className={isActive ? 'text-lg' : 'text-base'} />
                        <span className="hidden sm:inline">{mode.name.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Collapsible Options */}
                <div className="border border-gray-100 rounded-xl overflow-hidden">
                  <div
                    className="w-full flex items-center justify-between p-3 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  >
                    <button
                      onClick={() => setRouteOptimization(prev => !prev)}
                      className="text-sm font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-2"
                    >
                      <FaFilter className="text-blue-500" /> Route Preferences
                    </button>
                    <Link
                      to={currentUser && (currentUser.role === 'admin' || currentUser.role === 'rootadmin') ? "/admin/settings#privacy" : "/user/settings#privacy"}
                      className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-full transition-colors"
                      title="Privacy & Location Settings"
                    >
                      <FaCog className="text-gray-400 text-xs" />
                    </Link>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-900 grid grid-cols-2 gap-3">
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white dark:bg-gray-800 rounded border border-gray-100 dark:border-gray-700 hover:border-blue-200 transition-colors">
                      <input type="checkbox" checked={routeOptimization} onChange={(e) => setRouteOptimization(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">Optimize Stops</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white dark:bg-gray-800 rounded border border-gray-100 dark:border-gray-700 hover:border-blue-200 transition-colors">
                      <input type="checkbox" checked={avoidTolls} onChange={(e) => setAvoidTolls(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">Avoid Tolls</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white dark:bg-gray-800 rounded border border-gray-100 dark:border-gray-700 hover:border-blue-200 transition-colors">
                      <input type="checkbox" checked={avoidHighways} onChange={(e) => setAvoidHighways(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">Avoid Highways</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer p-2 bg-white dark:bg-gray-800 rounded border border-gray-100 dark:border-gray-700 hover:border-blue-200 transition-colors">
                      <input type="checkbox" checked={showAlternatives} onChange={(e) => setShowAlternatives(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500" />
                      <span className="text-xs text-gray-700 dark:text-gray-300">Alternatives</span>
                    </label>
                  </div>
                </div>
              </motion.div>

              {/* 2. Stops Input */}
              <motion.div variants={itemVariants} className="space-y-3 print:hidden">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider flex items-center gap-2">
                    <FaMapMarkerAlt className="text-red-500" /> Stops ({stops.length})
                  </h3>
                  <button
                    onClick={addStop}
                    disabled={stops.length >= 10}
                    className={`text-xs font-medium flex items-center gap-1 px-2 py-1 rounded transition-colors ${stops.length >= 10 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-blue-50 text-blue-600 hover:text-blue-800'}`}
                  >
                    <FaPlus /> Add Stop
                  </button>
                </div>

                <div className="space-y-3 relative">
                  {/* Connecting Line Visual */}
                  <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gray-200 dark:bg-gray-600 z-0"></div>

                  <AnimatePresence>
                    {stops.map((s, i) => (
                      <motion.div
                        key={s.id || `stop-${i}`}
                        layout
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className={`relative group ${draggedIdx === i ? 'opacity-40 scale-95 border-dashed border-blue-400 bg-blue-50/50 dark:bg-blue-900/10' : ''}`}
                        style={{ zIndex: 100 - i }}
                        draggable="true"
                        onDragStart={(e) => handleDragStart(e, i)}
                        onDragOver={(e) => handleDragOver(e, i)}
                        onDragEnd={handleDragEnd}
                        onDrop={(e) => handleDrop(e, i)}
                      >
                        <div className="flex gap-2 items-start w-full">
                          {/* Grab Handle & Marker Number */}
                          <div className="flex items-center gap-1 mt-1 flex-shrink-0">
                            <FaGripVertical className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 cursor-grab active:cursor-grabbing text-xs transition-colors" />
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm z-10 ring-2 ring-white"
                              style={{ backgroundColor: getStopPinColor(i) }}
                            >
                              {i + 1}
                            </div>
                          </div>

                          {/* Input Area */}
                          <div
                            className="flex-1 bg-white dark:bg-gray-700 p-2 rounded-lg border border-gray-200 dark:border-gray-600 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-400 transition-all flex gap-2 border-l-4"
                            style={{ borderLeftColor: getStopPinColor(i) }}
                          >
                            <div className="flex-1 relative" data-stop-input-container="true">
                              <input
                                ref={el => stopInputRefs.current[i] = el}
                                value={s.address}
                                onChange={e => onChangeAddress(i, e.target.value)}
                                onKeyDown={e => handleKeyDown(i, e)}
                                placeholder={i === 0 ? "Start Location" : `Destination ${i}`}
                                className="w-full text-sm outline-none bg-transparent dark:text-white placeholder-gray-400 dark:placeholder-gray-400"
                              />
                              {/* Suggestions Dropdown */}
                              {predictions[i] && predictions[i].length > 0 && (
                                <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-100 dark:border-gray-700 z-50 overflow-hidden">
                                  <div className="max-h-60 overflow-y-auto">
                                    {predictions[i].map((pred, idx) => {
                                      const isActive = activeSuggestionIdx.stopIndex === i && activeSuggestionIdx.suggestionIndex === idx;
                                      const parts = pred.place_name.split(', ');
                                      const primaryText = parts[0];
                                      const secondaryText = parts.slice(1).join(', ');
                                      return (
                                        <div
                                          key={idx}
                                          onMouseDown={() => pickPrediction(i, pred)}
                                          onMouseEnter={() => setActiveSuggestionIdx({ stopIndex: i, suggestionIndex: idx })}
                                          className={`p-2.5 flex items-start gap-2.5 cursor-pointer text-xs transition-colors border-b border-gray-100 dark:border-gray-700/60 last:border-0 ${
                                            isActive
                                              ? 'bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 font-semibold'
                                              : 'hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300'
                                          }`}
                                        >
                                          <FaMapMarkerAlt className={`text-xs mt-0.5 flex-shrink-0 ${isActive ? 'text-blue-500' : 'text-gray-400 dark:text-gray-500'}`} />
                                          <div className="flex-1 min-w-0">
                                            <div className={`font-semibold truncate ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-800 dark:text-gray-200'}`}>
                                              {primaryText}
                                            </div>
                                            {secondaryText && (
                                              <div className="text-[10px] text-gray-400 dark:text-gray-400 truncate mt-0.5">
                                                {secondaryText}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <div className="px-3 py-1.5 bg-gray-50 dark:bg-gray-700/40 text-[9px] text-gray-400 dark:text-gray-400 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
                                    <span>Suggestions</span>
                                    <span className="flex items-center gap-1 font-sans">
                                      Use <span className="px-1 py-0.5 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded shadow-sm text-[8px] font-mono">↑</span> <span className="px-1 py-0.5 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded shadow-sm text-[8px] font-mono">↓</span> and <span className="px-1 py-0.5 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded shadow-sm text-[8px] font-mono font-bold">Enter</span> to select
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>

                            {(() => {
                              const liveLocInStops = currentLocation && stops.some(st => isCoordsMatching(st.coordinates, currentLocation));
                              const isThisStopLive = currentLocation && isCoordsMatching(stops[i]?.coordinates, currentLocation);
                              const showCrosshair = !liveLocInStops;
                              const showActionsDivider = showCrosshair || isThisStopLive || stops.length > 1;
                              if (!showActionsDivider) return null;
                              return (
                                <div className="flex items-center gap-1 border-l pl-2 border-gray-100 dark:border-gray-600">
                                  {showCrosshair && (
                                    <button
                                      onClick={() => useCurrentLocation(i)}
                                      disabled={loadingLocation === i}
                                      className={`p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-400 transition-colors ${loadingLocation === i ? 'animate-pulse' : ''}`}
                                      title="Use Current Location"
                                    >
                                      <FaCrosshairs className="text-xs" />
                                    </button>
                                  )}
                                  {isThisStopLive && (
                                    <span
                                      className="p-1.5 rounded text-blue-500 dark:text-blue-400"
                                      title="Live location added here"
                                    >
                                      <FaCheckCircle className="text-xs" />
                                    </span>
                                  )}
                                  {stops.length > 1 && (
                                    <button
                                      onClick={() => removeStop(i)}
                                      className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                                      title="Remove Stop"
                                    >
                                      <FaTrash className="text-xs" />
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </motion.div>

              {/* 3. Action Button */}
              <motion.div variants={itemVariants} className="pt-2 print:hidden">
                <button
                  onClick={optimize}
                  disabled={optimizing || !map}
                  className="w-full py-3 bg-gray-900 hover:bg-black text-white rounded-lg font-bold shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-95 flex items-center justify-center gap-2"
                >
                  {optimizing ? (
                    <>
                      <UrbanSetuSpinner size="sm" isBright={true} />
                      Finding the best route...
                    </>
                  ) : (
                    <>
                      <FaDirections className="text-lg" /> Plan Route
                    </>
                  )}
                </button>
              </motion.div>

              {/* 4. Results Section (Conditional) */}
              <AnimatePresence>
                {routeData && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 pt-4 border-t border-gray-100 mt-4"
                  >
                    {/* Stats Cards */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-blue-50 dark:bg-blue-900/30 p-3 rounded-lg border border-blue-100 dark:border-blue-800">
                        <div className="text-blue-500 dark:text-blue-300 text-xs font-semibold uppercase">Total Distance</div>
                        <div className="text-xl font-bold text-gray-800 dark:text-white">{routeStats?.distance} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">km</span></div>
                      </div>
                      <div className="bg-purple-50 dark:bg-purple-900/30 p-3 rounded-lg border border-purple-100 dark:border-purple-800">
                        <div className="text-purple-500 dark:text-purple-300 text-xs font-semibold uppercase">Est. Duration</div>
                        <div className="text-xl font-bold text-gray-800 dark:text-white">{routeStats?.duration} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">min</span></div>
                      </div>
                    </div>

                    {/* Quick Actions Bar */}
                    <div className="grid grid-cols-2 gap-2 mt-4 print:hidden">
                      <button
                        onClick={saveRoute}
                        disabled={isRouteSaved || isSavingRoute}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-1 transition-colors ${isRouteSaved ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300'}`}
                      >
                        {isSavingRoute ? (
                          <>
                            <UrbanSetuSpinner size="sm" />
                            Saving...
                          </>
                        ) : isRouteSaved ? (
                          <>
                            <FaBookmark /> Saved
                          </>
                        ) : (
                          <>
                            <FaBookmark /> Save
                          </>
                        )}
                      </button>
                      <button 
                        onClick={shareRoute} 
                        disabled={isGeneratingLink}
                        className="flex-1 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                      >
                        {isGeneratingLink ? (
                          <>
                            <UrbanSetuSpinner size="sm" />
                            Generating link...
                          </>
                        ) : (
                          <>
                            <FaShare /> Share
                          </>
                        )}
                      </button>
                      <button onClick={exportRoute} className="flex-1 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium flex items-center justify-center gap-1 transition-colors">
                        <FaDownload /> GPX
                      </button>
                      <button onClick={() => window.print()} className="flex-1 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium flex items-center justify-center gap-1 transition-colors">
                        <FaPrint /> Print / PDF
                      </button>
                    </div>

                    {/* Itinerary */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
                      <div className="bg-gray-50 dark:bg-gray-900 px-4 py-2 border-b border-gray-100 dark:border-gray-700 font-semibold text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                        Trip Timeline
                      </div>
                      <div>
                        {plan.map((p, idx) => (
                          <div key={idx} className="flex group hover:bg-blue-50/50 dark:hover:bg-gray-700/50 transition-colors p-3 items-center gap-3 border-b border-gray-50 dark:border-gray-700 last:border-0 relative">
                            {idx !== plan.length - 1 && (
                              <div className="absolute left-[27px] top-8 bottom-[-8px] w-0.5 bg-gray-200 dark:bg-gray-600 group-hover:bg-blue-100 dark:group-hover:bg-gray-500 transition-colors"></div>
                            )}
                            <div
                              className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-600 shadow-sm flex items-center justify-center text-xs font-bold z-10 text-white group-hover:scale-110 transition-transform"
                              style={{ backgroundColor: getStopPinColor(idx) }}
                            >
                              {idx + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-gray-900 dark:text-white truncate">{p.addr}</div>
                              <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                <FaClock className="text-gray-300 dark:text-gray-500" /> {p.eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* CO2 & Fuel */}
                    <div className="bg-gray-900 rounded-lg p-3 text-white flex justify-around text-center">
                      <div>
                        <div className="text-gray-400 text-xs">Est. Fuel Cost</div>
                        <div className="font-bold text-lg">₹{routeStats?.fuelCost}</div>
                      </div>
                      <div className="w-px bg-gray-700"></div>
                      <div>
                        <div className="text-gray-400 text-xs">CO₂ Emission</div>
                        <div className="font-bold text-lg">{routeStats?.co2Emission}g</div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </div>
          </div>
        </div>

        {/* RIGHT/BOTTOM - MAP AREA */}
        <div className="flex-1 min-h-0 lg:h-full relative order-1 lg:order-2">
          {/* Map Container */}
          {MAPBOX_ACCESS_TOKEN ? (
            <div className="w-full h-full relative">
              <div ref={mapRef} className="w-full h-full" />

              {/* Advanced Co-Branding Map Overlay */}
              <div className="absolute bottom-4 right-0 z-20">
                <div
                  onClick={() => setBrandExpanded(!brandExpanded)}
                  className={`bg-white/95 dark:bg-gray-800/95 backdrop-blur-md px-4 py-2 border-y border-l border-gray-200 dark:border-gray-700 shadow-2xl flex items-center gap-3 transition-all duration-700 ease-in-out cursor-pointer group ${brandExpanded ? 'rounded-l-2xl translate-x-0' : 'rounded-l-xl translate-x-[calc(100%-12px)] hover:translate-x-[calc(100%-24px)]'}`}
                >
                  <div className={`flex flex-col items-end transition-all duration-500 ${brandExpanded ? 'opacity-100' : 'opacity-0 w-0 pointer-events-none'}`}>
                    <span className="text-[7px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-[0.2em] leading-none mb-1">Intelligence Layer</span>
                    <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest whitespace-nowrap">
                      Sentinel v2.0 Neural Layer
                    </span>
                  </div>
                  <div className={`w-px h-7 bg-gray-200 dark:bg-gray-700 transition-all duration-500 ${brandExpanded ? 'opacity-100' : 'opacity-0 w-0 pointer-events-none'}`}></div>
                  <div className={`flex flex-col items-start transition-all duration-500 ${brandExpanded ? 'opacity-70 group-hover:opacity-100' : 'opacity-0 w-0 pointer-events-none'}`}>
                    <span className="text-[7px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-[0.2em] leading-none mb-1">Spatial Engine</span>
                    <span className="text-[9px] text-gray-600 dark:text-gray-300 font-semibold tracking-wide whitespace-nowrap">
                      Powered by Mapbox
                    </span>
                  </div>

                  {/* Expand Indicator (Only when collapsed) */}
                  {!brandExpanded && (
                    <div className="flex items-center justify-center w-1 h-8 ml-[-12px]">
                      <div className="w-1.5 h-6 bg-gradient-to-b from-blue-500 to-purple-600 rounded-full animate-pulse shadow-[0_0_12px_rgba(59,130,246,0.6)]"></div>
                    </div>
                  )}
                </div>
              </div>

              {/* Floating Map Controls */}
              <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
                {!isSidebarOpen && (
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="w-10 h-10 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors hidden lg:flex items-center justify-center text-gray-600 dark:text-gray-300"
                    title="Open Sidebar"
                    aria-label="Open Sidebar"
                  >
                    <FaChevronRight size={18} />
                  </button>
                )}
                <button
                  onClick={() => setShowMapStyles(!showMapStyles)}
                  className="w-10 h-10 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center justify-center text-gray-600 dark:text-gray-300"
                  title="Change Map Style"
                >
                  <FaLayerGroup size={18} />
                </button>
              </div>

              {/* Mobile Bottom Panel Re-open Button */}
              {!isSidebarOpen && (
                <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 lg:hidden">
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-700 to-purple-700 hover:from-blue-600 hover:to-purple-600 text-white font-semibold text-sm rounded-full shadow-2xl border border-white/20 backdrop-blur-md transition-all active:scale-95 whitespace-nowrap"
                    title="Show Route Planner"
                    aria-label="Show Route Planner"
                  >
                    <FaChevronUp className="text-xs" />
                    <span>Route Planner</span>
                  </button>
                </div>
              )}

              {/* Error Overlay */}
              {mapError && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-20">
                  <div className="text-center p-6 bg-white rounded-xl shadow-2xl">
                    <FaRoute className="text-4xl text-red-500 mx-auto mb-3" />
                    <p className="text-red-600 font-medium mb-2">{mapError}</p>
                    <button onClick={() => { setMapError(null); setMapReady(false); setTimeout(() => setMapReady(true), 100); }} className="text-blue-600 hover:underline text-sm">Retry Connection</button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full h-full bg-gray-100 dark:bg-gray-900 flex items-center justify-center">
              <div className="text-center p-8">
                <FaRoute className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <h3 className="text-xl font-bold text-gray-700 dark:text-gray-200 mb-2">Map Unavailable</h3>
                <p className="text-gray-500 dark:text-gray-400">Please configure your Mapbox Access Token to view the map.</p>
              </div>
            </div>
          )}

          {/* Map Styles List */}
          <AnimatePresence>
            {showMapStyles && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                className="absolute top-16 left-4 z-20 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden flex flex-col min-w-[150px]"
              >
                {Object.entries(mapStyles).map(([key, value]) => (
                  <button
                    key={key}
                    onClick={() => {
                      changeMapStyle(key);
                      setShowMapStyles(false);
                    }}
                    className={`p-2 px-3 text-xs font-medium text-left hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${mapStyle === key ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border-l-2 border-blue-600' : 'text-gray-600 dark:text-gray-300'}`}
                    title={key}
                  >
                    {key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1')}
                  </button>
                ))}
                <button onClick={toggleTraffic} className={`p-2 px-3 text-xs font-medium text-left border-t border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${showTraffic ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30' : 'text-gray-600 dark:text-gray-300'}`}>
                  Traffic {showTraffic ? 'On' : 'Off'}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Saved Routes Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={(e) => { if (e.target === e.currentTarget) setShowSettings(false); }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col"
            >
              <div className="p-5 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-900">
                <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                  <FaBookmark className="text-blue-600" /> Saved Routes & History
                </h2>
                <button onClick={() => setShowSettings(false)} className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors text-gray-500 dark:text-gray-400">
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-8">
                {/* Saved Section */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-2"><div className="w-2 h-6 bg-blue-500 rounded-full"></div> Saved Routes</h3>
                    {savedRoutes.length > 0 && <button onClick={deleteAllSavedRoutes} className="text-xs text-red-600 hover:underline">Clear All</button>}
                  </div>
                  {savedRoutes.length > 0 ? (
                    <div className="grid gap-3">
                      {savedRoutes.map((route) => (
                        <div key={route._id || route.id} className="bg-white dark:bg-gray-700 border dark:border-gray-600 rounded-xl p-4 hover:shadow-md transition-shadow flex justify-between items-center group">
                          <div>
                            <div className="font-semibold text-gray-800 dark:text-white">{route.name}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-300 mt-1">{new Date(route.timestamp).toLocaleDateString()} • {route.travelMode}</div>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => { loadRoute(route); setShowSettings(false); }} className="px-3 py-1.5 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg text-sm font-medium hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors">Load</button>
                            <button onClick={() => deleteSavedRoute(route._id || route.id)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"><FaTrash /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 bg-gray-50 dark:bg-gray-900 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 text-gray-400">No saved routes used yet.</div>
                  )}
                </div>

                {/* History Section */}
                <div>
                  <h3 className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-2 mb-4"><div className="w-2 h-6 bg-orange-500 rounded-full"></div> Recent History</h3>
                  <div className="space-y-2">
                    {routeHistory.slice(0, 5).map((route) => (
                      <div key={route.id} className="flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors cursor-pointer border border-transparent hover:border-gray-100 dark:hover:border-gray-600" onClick={() => { loadRoute(route); setShowSettings(false); }}>
                        <div className="bg-orange-100 dark:bg-orange-900/30 p-2 rounded-lg text-orange-600 dark:text-orange-400"><FaHistory /></div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{route.stops.map(s => s.address.split(',')[0]).join(' → ')}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">{route.timestamp.toLocaleString()}</div>
                        </div>
                        <FaDirections className="text-gray-300 dark:text-gray-500" />
                      </div>
                    ))}
                    {routeHistory.length === 0 && <div className="text-sm text-gray-400 italic">No recent history available.</div>}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        isDestructive={confirmModal.isDestructive}
      />

      {/* Location Access / Error Modal */}
      <AnimatePresence>
        {locationModal.isOpen && (() => {
          const settingsPath = currentUser
            ? ((currentUser.role === 'admin' || currentUser.role === 'rootadmin') ? '/admin/settings#privacy' : '/user/settings#privacy')
            : null;
          const modalConfigMap = {
            settings_disabled: {
              title: 'Enable Location Access',
              description: 'Location access is currently turned off in your Privacy Settings. Enable it now to detect your current position automatically for Route Planner.',
              tip: 'You can revoke location access anytime in Settings > Privacy.',
              steps: null,
              iconWrap: 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400',
              IconComp: FaCrosshairs,
              canEnable: true,
              canRetry: false
            },
            permission_denied: {
              title: 'Browser Location Blocked',
              description: 'We could not access your live location because either browser permission is blocked or your device location service is turned off.',
              tip: null,
              steps: [
                { label: 'Browser Permission', text: 'Click the lock or site-settings icon in the address bar and set Location to "Allow".' },
                { label: 'Device Location / GPS', text: 'Make sure Location Services (GPS) is turned ON in your phone or computer settings (Android/iOS Quick Settings, Windows Settings, or macOS Privacy).' }
              ],
              iconWrap: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
              IconComp: FaShieldAlt,
              canEnable: false,
              canRetry: true
            },
            position_unavailable: {
              title: 'Unable to Fetch Location',
              description: 'Your device could not determine your location right now. GPS or network positioning may be turned off or unreachable.',
              tip: null,
              steps: [
                { label: 'Device Location / GPS', text: 'Turn ON Location Services / GPS in your device settings.' },
                { label: 'Network / Signal', text: 'Enable Wi-Fi or move to an open area for a stronger signal, then click Retry.' }
              ],
              iconWrap: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
              IconComp: FaExclamationTriangle,
              canEnable: false,
              canRetry: true
            },
            timeout: {
              title: 'Location Request Timed Out',
              description: 'Fetching your GPS coordinates took longer than expected.',
              tip: 'Ensure a stable signal or Wi-Fi connection and click Retry, or pick a location directly on the map.',
              iconWrap: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400',
              IconComp: FaClock,
              canEnable: false,
              canRetry: true
            },
            unsupported: {
              title: 'Location Not Supported',
              description: 'Geolocation is not supported in this browser or requires a secure (HTTPS) connection.',
              tip: 'You can still type an address in the stop search box or click any point on the map to add a stop.',
              iconWrap: 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300',
              IconComp: FaInfoCircle,
              canEnable: false,
              canRetry: false
            },
            fetch_failed: {
              title: 'Failed to Fetch Location',
              description: 'Something went wrong while retrieving your location details.',
              tip: 'Try again in a moment, or search for your address manually / click on the map.',
              iconWrap: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
              IconComp: FaExclamationTriangle,
              canEnable: false,
              canRetry: true
            }
          };
          const cfg = modalConfigMap[locationModal.reason] || modalConfigMap.fetch_failed;
          const ModalIcon = cfg.IconComp;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget && !isEnablingLocation) {
                  setLocationModal(prev => ({ ...prev, isOpen: false }));
                }
              }}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 w-full max-w-md overflow-hidden"
              >
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3.5">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.iconWrap}`}>
                        <ModalIcon className="text-xl" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-snug">
                          {cfg.title}
                        </h3>
                        <p className="text-[11px] font-medium text-gray-400 dark:text-gray-400 uppercase tracking-wider mt-0.5">
                          Route Planner Location
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isEnablingLocation}
                      onClick={() => setLocationModal(prev => ({ ...prev, isOpen: false }))}
                      className="p-1.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-40"
                      aria-label="Close modal"
                    >
                      <FaTimes className="text-sm" />
                    </button>
                  </div>

                  <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
                    {cfg.description}
                  </p>

                  {cfg.steps && cfg.steps.length > 0 && (
                    <div className="space-y-2.5 p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200/80 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-5">
                      {cfg.steps.map((step, idx) => (
                        <div key={idx} className="flex items-start gap-2.5">
                          <span className="w-4 h-4 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <div>
                            <span className="font-semibold text-gray-800 dark:text-gray-100">{step.label}: </span>
                            <span>{step.text}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {cfg.tip && (
                    <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200/80 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300 leading-relaxed mb-5">
                      <span className="font-semibold text-gray-800 dark:text-gray-100">Tip: </span>
                      {cfg.tip}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row-reverse gap-2.5">
                    {cfg.canEnable && (
                      <button
                        type="button"
                        disabled={isEnablingLocation}
                        onClick={handleEnableLocationFromModal}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-60"
                      >
                        {isEnablingLocation ? (
                          <>
                            <UrbanSetuSpinner size="xs" isBright={true} />
                            <span>Enabling...</span>
                          </>
                        ) : (
                          <>
                            <FaCrosshairs className="text-xs" />
                            <span>Enable Location</span>
                          </>
                        )}
                      </button>
                    )}

                    {cfg.canRetry && (
                      <button
                        type="button"
                        onClick={handleRetryLocationFromModal}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition-colors"
                      >
                        <FaRedo className="text-xs" />
                        <span>Retry Location</span>
                      </button>
                    )}

                    {settingsPath && (locationModal.reason === 'settings_disabled' || locationModal.reason === 'permission_denied') && (
                      <Link
                        to={settingsPath}
                        onClick={() => setLocationModal(prev => ({ ...prev, isOpen: false }))}
                        className="py-2.5 px-4 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors text-center"
                      >
                        <FaCog className="text-xs" />
                        <span>Privacy Settings</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      disabled={isEnablingLocation}
                      onClick={() => setLocationModal(prev => ({ ...prev, isOpen: false }))}
                      className="py-2.5 px-4 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium text-sm transition-colors disabled:opacity-50"
                    >
                      {cfg.canEnable || cfg.canRetry ? 'Cancel' : 'Enter Manually'}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
      <SocialSharePanel
        isOpen={showSharePanel}
        onClose={() => setShowSharePanel(false)}
        url={shareConfig.url}
        title={shareConfig.title}
        description={shareConfig.description}
      />
    </>
  );
}