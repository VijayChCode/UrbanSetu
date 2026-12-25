import React, { useState } from 'react';
import {
  FaSubway, FaWalking, FaBus, FaPlane, FaUtensils, FaHospital,
  FaSchool, FaShoppingCart, FaPills, FaTree, FaUniversity, FaSyncAlt,
  FaMapMarkerAlt, FaChevronDown, FaChevronUp, FaCompass, FaClock
} from 'react-icons/fa';
import UrbanSetuSpinner from '../UrbanSetuSpinner';

const CATEGORY_CONFIG = [
  { key: 'transit', label: 'Transit Stations', mapKey: 'transit', icon: FaSubway, badgeBg: 'bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300', barColor: 'bg-purple-500' },
  { key: 'school', label: 'Schools & Colleges', mapKey: 'school', icon: FaSchool, badgeBg: 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300', barColor: 'bg-blue-500' },
  { key: 'hospital', label: 'Hospitals & Clinics', mapKey: 'hospital', icon: FaHospital, badgeBg: 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-300', barColor: 'bg-red-500' },
  { key: 'shopping_mall', label: 'Shopping & Groceries', mapKey: 'shopping', icon: FaShoppingCart, badgeBg: 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300', barColor: 'bg-emerald-500' },
  { key: 'restaurant', label: 'Dining & Cafes', mapKey: 'restaurant', icon: FaUtensils, badgeBg: 'bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300', barColor: 'bg-amber-500' },
  { key: 'pharmacy', label: 'Pharmacies', mapKey: 'pharmacy', icon: FaPills, badgeBg: 'bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-300', barColor: 'bg-teal-500' },
  { key: 'park', label: 'Parks & Fitness', mapKey: 'park', icon: FaTree, badgeBg: 'bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-300', barColor: 'bg-green-500' },
  { key: 'bank', label: 'Banks & ATMs', mapKey: 'bank', icon: FaUniversity, badgeBg: 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300', barColor: 'bg-indigo-500' },
  { key: 'airport', label: 'Airports', mapKey: 'airport', icon: FaPlane, badgeBg: 'bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-300', barColor: 'bg-sky-500' }
];

const getScoreTheme = (score = 0) => {
  if (score >= 80) return { text: 'text-emerald-600 dark:text-emerald-400', ring: 'border-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/30', bar: 'bg-emerald-500' };
  if (score >= 60) return { text: 'text-blue-600 dark:text-blue-400', ring: 'border-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/30', bar: 'bg-blue-500' };
  if (score >= 40) return { text: 'text-amber-600 dark:text-amber-400', ring: 'border-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/30', bar: 'bg-amber-500' };
  return { text: 'text-gray-600 dark:text-gray-400', ring: 'border-gray-400', bg: 'bg-gray-50 dark:bg-gray-800/50', bar: 'bg-gray-400' };
};

export default function TransitScoreCard({
  locationData,
  loading = false,
  error = null,
  onRefresh = null,
  onFocusMapCategory = null
}) {
  const [expandedCat, setExpandedCat] = useState('transit');

  const amenities = locationData?.amenities || {};
  const transportData = locationData?.transportData || {};
  const transitMetrics = locationData?.transitMetrics || {};
  const walkability = locationData?.walkability || {};

  const transitScore = transitMetrics.score ?? transportData.transitScore ?? 0;
  const transitGrade = transitMetrics.grade || transportData.transitGrade || 'Evaluating Transit';
  const walkScore = walkability.score ?? 0;
  const walkLabel = walkability.label || 'Evaluating Walkability';

  const transitTheme = getScoreTheme(transitScore);
  const walkTheme = getScoreTheme(walkScore);

  const getItemsForCategory = (key) => {
    if (key === 'transit') return Array.isArray(transportData.stations) ? transportData.stations : [];
    if (key === 'park') {
      return [
        ...(Array.isArray(amenities.park) ? amenities.park : []),
        ...(Array.isArray(amenities.gym) ? amenities.gym : [])
      ].sort((a, b) => (a.distance || 99) - (b.distance || 99));
    }
    if (key === 'shopping_mall') {
      return [
        ...(Array.isArray(amenities.shopping_mall) ? amenities.shopping_mall : []),
        ...(Array.isArray(amenities.mall) ? amenities.mall : [])
      ].sort((a, b) => (a.distance || 99) - (b.distance || 99));
    }
    return Array.isArray(amenities[key]) ? amenities[key] : [];
  };

  if (loading && !locationData) {
    return (
      <div className="p-6 bg-white dark:bg-gray-800 shadow-md rounded-xl border border-gray-100 dark:border-gray-700 mb-6">
        <div className="flex flex-col sm:flex-row items-center justify-center py-8 gap-3">
          <UrbanSetuSpinner size="md" />
          <div className="text-center sm:text-left">
            <p className="text-sm font-bold text-gray-800 dark:text-white">Fetching Live POIs &amp; Transit Score...</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Querying OpenStreetMap &amp; Mapbox spatial telemetry around this property.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 bg-white dark:bg-gray-800 shadow-md rounded-xl border border-gray-100 dark:border-gray-700 mb-6 space-y-6 transition-colors">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-gray-700">
        <div>
          <h4 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <FaMapMarkerAlt className="text-emerald-500" />
            <span>Live Nearby POIs &amp; Transit Score</span>
            {locationData?.isLive && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
              </span>
            )}
          </h4>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {locationData?.dataSource && locationData.dataSource !== 'Unavailable'
              ? `Powered by ${locationData.dataSource}${locationData?.resolvedCoordinates?.precision ? ` · ${locationData.resolvedCoordinates.precision} coordinates` : ''}`
              : 'Real-time spatial accessibility, transit stops, and essential amenities.'}
          </p>
        </div>

        {typeof onRefresh === 'function' && (
          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 transition-colors disabled:opacity-50"
          >
            <FaSyncAlt className={loading ? 'animate-spin' : ''} />
            <span>{loading ? 'Refreshing...' : 'Refresh Live Data'}</span>
          </button>
        )}
      </div>

      {error && !locationData && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
          Live POI lookup temporarily unavailable ({error}). Use Refresh Live Data to retry.
        </div>
      )}

      {/* Score Cards: Transit Score + Walkability + Key Commute Anchors */}
      {locationData && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Transit Score Card */}
          <div className={`lg:col-span-4 rounded-2xl p-4 border ${transitTheme.bg} border-gray-200/70 dark:border-gray-700 flex items-center gap-4`}>
            <div className={`w-16 h-16 rounded-2xl border-4 ${transitTheme.ring} bg-white dark:bg-gray-900 flex flex-col items-center justify-center shrink-0 shadow-sm`}>
              <span className={`text-2xl font-black leading-none ${transitTheme.text}`}>{transitScore}</span>
              <span className="text-[9px] font-bold text-gray-400 uppercase mt-0.5">/ 100</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <FaSubway className="text-purple-500" />
                <span>Transit Score</span>
              </div>
              <div className={`text-base font-extrabold ${transitTheme.text} truncate`}>{transitGrade}</div>
              <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">
                {transitMetrics.nearbyStopCount ?? 0} transit stops within 2.5 km
              </p>
            </div>
          </div>

          {/* Walkability & Daily Essentials Score */}
          <div className={`lg:col-span-4 rounded-2xl p-4 border ${walkTheme.bg} border-gray-200/70 dark:border-gray-700 flex items-center gap-4`}>
            <div className={`w-16 h-16 rounded-2xl border-4 ${walkTheme.ring} bg-white dark:bg-gray-900 flex flex-col items-center justify-center shrink-0 shadow-sm`}>
              <span className={`text-2xl font-black leading-none ${walkTheme.text}`}>{walkScore}</span>
              <span className="text-[9px] font-bold text-gray-400 uppercase mt-0.5">/ 100</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <FaWalking className="text-emerald-500" />
                <span>Daily Walkability</span>
              </div>
              <div className={`text-base font-extrabold ${walkTheme.text} truncate`}>{walkLabel}</div>
              <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">
                Overall Locality Rating: <strong>{locationData.locationScore ?? 0}/100</strong>
              </p>
            </div>
          </div>

          {/* Commute Snapshots */}
          <div className="lg:col-span-4 rounded-2xl p-4 bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700 flex flex-col justify-center space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 dark:text-gray-400 inline-flex items-center gap-1.5">
                <FaWalking className="text-emerald-500" /> Nearest Stop
              </span>
              <span className="font-bold text-gray-800 dark:text-white truncate max-w-[170px]" title={transitMetrics.nearestStation?.name || ''}>
                {transitMetrics.nearestStation
                  ? `${transitMetrics.nearestStation.name} (${transitMetrics.nearestStation.distance} km)`
                  : 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 dark:text-gray-400 inline-flex items-center gap-1.5">
                <FaSubway className="text-purple-500" /> Metro / Rail
              </span>
              <span className="font-bold text-gray-800 dark:text-white truncate max-w-[170px]">
                {transitMetrics.commuteEstimates?.metroOrRail || 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 dark:text-gray-400 inline-flex items-center gap-1.5">
                <FaBus className="text-blue-500" /> Bus Access
              </span>
              <span className="font-bold text-gray-800 dark:text-white truncate max-w-[170px]">
                {transitMetrics.commuteEstimates?.busStop || 'N/A'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Score Pillar Breakdown Strip */}
      {transitMetrics?.breakdown && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'Stop Proximity', val: transitMetrics.breakdown.proximity, max: 40 },
            { label: 'Metro / Rail', val: transitMetrics.breakdown.rapidTransit, max: 25 },
            { label: 'Stop Density', val: transitMetrics.breakdown.stopDensity, max: 20 },
            { label: 'Multi-Modal Reach', val: transitMetrics.breakdown.multimodal, max: 15 }
          ].map((b) => (
            <div key={b.label} className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/40 border border-gray-100 dark:border-gray-700/70">
              <div className="flex items-center justify-between text-[11px] font-semibold text-gray-600 dark:text-gray-300 mb-1">
                <span>{b.label}</span>
                <span className="font-bold text-gray-900 dark:text-white">{b.val}/{b.max}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                  style={{ width: `${Math.min(100, Math.round((b.val / b.max) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Categorized Live POIs Grid with Expandable Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {CATEGORY_CONFIG.map((cat) => {
          const Icon = cat.icon;
          const items = getItemsForCategory(cat.key);
          const nearest = items[0] || null;
          const isExpanded = expandedCat === cat.key;

          return (
            <div
              key={cat.key}
              className={`rounded-xl border transition-all ${
                isExpanded
                  ? 'border-blue-300 dark:border-blue-700 bg-blue-50/30 dark:bg-blue-950/20 shadow-sm'
                  : 'border-gray-200/80 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-700/40 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandedCat(isExpanded ? null : cat.key)}
                className="w-full p-3.5 flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cat.badgeBg}`}>
                    <Icon className="text-sm" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-gray-800 dark:text-white truncate">{cat.label}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {items.length > 0 ? `${items.length} nearby` : 'None found nearby'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      {nearest ? `${Number(nearest.distance).toFixed(1)} km` : '—'}
                    </span>
                    {nearest?.walkMinutes && nearest.distance <= 3 && (
                      <p className="text-[10px] text-gray-500 dark:text-gray-400">{nearest.walkMinutes} min walk</p>
                    )}
                  </div>
                  {isExpanded ? <FaChevronUp className="text-xs text-gray-400" /> : <FaChevronDown className="text-xs text-gray-400" />}
                </div>
              </button>

              {isExpanded && (
                <div className="px-3.5 pb-3.5 pt-1 border-t border-gray-200/70 dark:border-gray-700/80 space-y-2">
                  {items.length === 0 ? (
                    <p className="text-xs text-gray-500 dark:text-gray-400 py-1">
                      No {cat.label.toLowerCase()} indexed within search radius.
                    </p>
                  ) : (
                    <>
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                        {items.slice(0, 6).map((poi, idx) => (
                          <div key={`${poi.name}-${idx}`} className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-gray-800 px-2.5 py-1.5 rounded-lg border border-gray-100 dark:border-gray-700">
                            <div className="min-w-0">
                              <p className="font-semibold text-gray-800 dark:text-gray-200 truncate">{poi.name}</p>
                              {(poi.mode || poi.subType) && (
                                <span className="text-[10px] uppercase tracking-wider text-gray-400">{poi.mode || poi.subType}</span>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">{Number(poi.distance).toFixed(1)} km</span>
                              <div className="text-[10px] text-gray-400 flex items-center justify-end gap-1">
                                <FaClock className="text-[8px]" />
                                {poi.distance <= 1.8 ? `${poi.walkMinutes || Math.max(1, Math.round(poi.distance * 12))}m walk` : `${poi.driveMinutes || Math.max(1, Math.round(poi.distance * 2.4))}m drive`}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      {typeof onFocusMapCategory === 'function' && (
                        <button
                          type="button"
                          onClick={() => onFocusMapCategory(cat.mapKey)}
                          className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <FaCompass className="text-[11px]" />
                          <span>Plot {cat.label} on Map</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
