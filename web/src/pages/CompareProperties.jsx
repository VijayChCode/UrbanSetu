import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  FaBalanceScale, FaBolt, FaBuilding, FaCalculator, FaChair, FaChartLine,
  FaCheckCircle, FaDumbbell, FaExpand, FaFilePdf, FaHome, FaMapMarkerAlt,
  FaParking, FaPlus, FaSearch, FaShareAlt, FaShieldAlt, FaStar, FaTag,
  FaTimes, FaTrash, FaWifi
} from 'react-icons/fa';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import { toast } from 'react-toastify';
import {
  addToCompare, clearCompare, hydrateCompareItems, MAX_COMPARE_ITEMS, removeFromCompare
} from '../redux/compare/compareSlice';
import {
  calculateMonthlyEMI, calculateRentVsBuy, exportComparisonToPdf, formatINRCompact,
  getEffectivePrice, getPricePerSqFt
} from '../utils/compareFinance';
import { maskAddress } from '../utils/addressMasking';
import { authenticatedFetch } from '../utils/auth';
import { usePageTitle } from '../hooks/usePageTitle';
import SEO from '../components/SEO';
import AdvancedImage from '../components/AdvancedImage';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import SocialSharePanel from '../components/SocialSharePanel';
import ConfirmationModal from '../components/ConfirmationModal';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=60';
const QUICK_SEARCH_TAGS = ['Ocean Breeze', '3 BHK', 'Downtown', 'Villa', 'Under 50k'];

const formatBhkLabel = (property) => {
  if (property?.bhk) {
    return String(property.bhk).toLowerCase().includes('bhk')
      ? property.bhk
      : `${property.bhk} BHK`;
  }
  if (property?.bedrooms) return `${property.bedrooms} BHK`;
  return 'Property';
};

export default function CompareProperties() {
  usePageTitle('Compare Properties & Rent vs Buy Analysis | UrbanSetu');
  const dispatch = useDispatch();
  const { items: properties = [] } = useSelector((state) => state.compare || {});
  const { currentUser } = useSelector((state) => state.user || {});
  const isAuthenticated = Boolean(currentUser);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [comparisonRecommendations, setComparisonRecommendations] = useState([]);
  const [comparisonRecsLoading, setComparisonRecsLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [shareProperty, setShareProperty] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Sync freshest listing metadata when opening /compare
  useEffect(() => {
    if (!properties.length) return;
    let active = true;
    (async () => {
      try {
        const fetched = await Promise.all(
          properties.map(async (p) => {
            try {
              const res = await authenticatedFetch(`${API_BASE_URL}/api/listing/get/${p._id}`, { autoRedirect: false });
              if (res.ok) return await res.json();
            } catch {
              return null;
            }
            return null;
          })
        );
        if (active) {
          const valid = fetched.filter((x) => x && x._id);
          if (valid.length) dispatch(hydrateCompareItems(valid));
        }
      } catch {
        // non-fatal hydration
      }
    })();
    return () => {
      active = false;
    };
  }, [properties.length, dispatch]);

  // Debounced property search inside Add Properties modal
  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    let active = true;
    const t = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await authenticatedFetch(
          `${API_BASE_URL}/api/listing/get?searchTerm=${encodeURIComponent(q)}&limit=10&forSuggestion=true`,
          { autoRedirect: false }
        );
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data) ? data : []);
        } else {
          setSearchResults([]);
        }
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [searchOpen, searchQuery]);

  // Intelligent Recommendations for You engine (mirrors Listing.jsx AI + attribute similarity scoring)
  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    const fetchSmartRecs = async () => {
      const isFirstLoad = comparisonRecommendations.length === 0;
      setComparisonRecsLoading(isFirstLoad ? true : 'refreshing');
      try {
        const excludeIds = new Set(properties.map((p) => p._id));
        const cities = [...new Set(properties.map((p) => p.city).filter(Boolean))];
        const types = [...new Set(properties.map((p) => p.type).filter(Boolean))];
        const bhks = properties.map((p) => Number(p.bedrooms || parseInt(p.bhk, 10) || 0)).filter((n) => n > 0);
        const prices = properties.map((p) => getEffectivePrice(p)).filter((n) => n > 0);
        const furnishedCount = properties.filter((p) => p.furnished).length;
        const isMostlyFurnished = properties.length > 0 && furnishedCount > properties.length / 2;

        const minBhk = bhks.length ? Math.max(1, Math.min(...bhks) - 1) : 1;
        const maxBhk = bhks.length ? Math.max(...bhks) + 1 : 6;
        const avgPrice = prices.length ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
        const minPrice = prices.length ? Math.max(0, Math.round(Math.min(...prices) * 0.7)) : 0;
        const maxPrice = prices.length ? Math.round(Math.max(...prices) * 1.3) : 0;

        let recs = [];

        // Strategy 1: AI Vector Search when authenticated and at least 1 property is selected
        if (currentUser && properties.length > 0) {
          try {
            const dominantCity = cities[0] || '';
            const dominantType = types.length === 1 ? types[0] : 'residential';
            const avgBhk = bhks.length ? Math.round(bhks.reduce((a, b) => a + b, 0) / bhks.length) : 2;
            const aiQuery = `A ${avgBhk} BHK ${dominantType} property in ${dominantCity}${cities.length > 1 ? ` or ${cities.slice(1).join(', ')}` : ''} with ${isMostlyFurnished ? 'furnished' : 'semi-furnished or unfurnished'} interior around ₹${avgPrice.toLocaleString('en-IN')} budget`;
            const aiRes = await authenticatedFetch(
              `${API_BASE_URL}/api/listing/ai-search?query=${encodeURIComponent(aiQuery)}&limit=12`,
              { autoRedirect: false }
            );
            if (aiRes.ok) {
              const aiData = await aiRes.json();
              if (aiData.success && Array.isArray(aiData.data) && aiData.data.length > 0) {
                recs = aiData.data.filter((p) => !excludeIds.has(p._id));
              }
            }
          } catch (_) {}
        }

        // Strategy 2: Classic API filtered search fallback
        if (recs.length < 6) {
          try {
            const params = new URLSearchParams();
            params.set('limit', '12');
            params.set('forSuggestion', 'true');
            if (types.length === 1) params.set('type', types[0]);
            if (cities[0]) params.set('city', cities[0]);
            if (minPrice > 0) params.set('minPrice', String(minPrice));
            if (maxPrice > 0 && maxPrice < Number.MAX_SAFE_INTEGER) params.set('maxPrice', String(maxPrice));

            const classicRes = await authenticatedFetch(
              `${API_BASE_URL}/api/listing/get?${params.toString()}`,
              { autoRedirect: false }
            );
            if (classicRes.ok) {
              const classicData = await classicRes.json();
              const existingIds = new Set(recs.map((r) => r._id));
              for (const prop of (Array.isArray(classicData) ? classicData : [])) {
                if (!excludeIds.has(prop._id) && !existingIds.has(prop._id)) {
                  recs.push(prop);
                  existingIds.add(prop._id);
                }
              }
            }
          } catch (_) {}
        }

        // Strategy 3: General top suggestions if still fewer than 6
        if (recs.length < 6) {
          try {
            const broadRes = await authenticatedFetch(
              `${API_BASE_URL}/api/listing/get?limit=10&forSuggestion=true`,
              { autoRedirect: false }
            );
            if (broadRes.ok) {
              const broadData = await broadRes.json();
              const existingIds = new Set(recs.map((r) => r._id));
              for (const prop of (Array.isArray(broadData) ? broadData : [])) {
                if (!excludeIds.has(prop._id) && !existingIds.has(prop._id)) {
                  recs.push(prop);
                  existingIds.add(prop._id);
                }
              }
            }
          } catch (_) {}
        }

        // Relevance scoring matching Listing.jsx
        const scored = recs.map((rec) => {
          let score = 0;
          if (cities.some((c) => c.toLowerCase() === rec.city?.toLowerCase())) score += 30;
          if (types.includes(rec.type)) score += 25;
          const recBhk = Number(rec.bedrooms || parseInt(rec.bhk, 10) || 0);
          if (bhks.length && recBhk >= minBhk && recBhk <= maxBhk) score += 20;
          const recPrice = getEffectivePrice(rec);
          if (prices.length && recPrice >= minPrice && recPrice <= maxPrice) score += 15;
          if (properties.length > 0 && isMostlyFurnished === Boolean(rec.furnished)) score += 5;
          if (rec.isVerified) score += 3;
          if (Number(rec.averageRating) >= 4) score += 2;
          return { ...rec, _relevanceScore: score };
        });

        scored.sort((a, b) => b._relevanceScore - a._relevanceScore);
        if (active) {
          setComparisonRecommendations(scored.slice(0, 6));
        }
      } catch {
        if (active) setComparisonRecommendations([]);
      } finally {
        if (active) setComparisonRecsLoading(false);
      }
    };

    fetchSmartRecs();
    return () => {
      active = false;
    };
  }, [searchOpen, properties.length, currentUser]);

  // Close Add Properties modal on Escape
  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  // Rent-vs-Buy financial inputs seeded smartly from compared listings
  const saleAnchor = useMemo(() => properties.find((p) => p.type !== 'rent') || null, [properties]);
  const rentAnchor = useMemo(() => properties.find((p) => p.type === 'rent') || null, [properties]);

  const [rvbInputs, setRvbInputs] = useState({
    propertyPrice: 6500000,
    downPaymentPct: 20,
    loanRatePct: 8.5,
    tenureYears: 20,
    annualAppreciationPct: 6.5,
    estimatedMonthlyRent: 24000,
    annualRentEscalationPct: 5,
    annualMaintenancePct: 0.8,
    closingCostPct: 6,
    horizonYears: 10,
  });

  useEffect(() => {
    setRvbInputs((prev) => {
      const nextPrice = saleAnchor ? getEffectivePrice(saleAnchor) : prev.propertyPrice;
      const nextRent = rentAnchor
        ? getEffectivePrice(rentAnchor)
        : saleAnchor
          ? Math.max(8000, Math.round((getEffectivePrice(saleAnchor) * 0.0035) / 500) * 500)
          : prev.estimatedMonthlyRent;
      return {
        ...prev,
        propertyPrice: nextPrice || prev.propertyPrice,
        estimatedMonthlyRent: nextRent || prev.estimatedMonthlyRent,
      };
    });
  }, [saleAnchor?._id, rentAnchor?._id]);

  const rvbSummary = useMemo(() => calculateRentVsBuy(rvbInputs), [rvbInputs]);

  const lowestEffectivePrice = useMemo(() => {
    const prices = properties.map((p) => getEffectivePrice(p)).filter((n) => n > 0);
    return prices.length ? Math.min(...prices) : null;
  }, [properties]);

  const bestPricePerSqft = useMemo(() => {
    const vals = properties.map((p) => getPricePerSqFt(p)).filter((n) => Number.isFinite(n) && n > 0);
    return vals.length ? Math.min(...vals) : null;
  }, [properties]);

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';
  const listingBasePath = isAdmin ? '/admin/listing' : '/user/listing';
  const searchBasePath = isAdmin ? '/admin/explore' : '/user/search';

  const handleAddProperty = (property) => {
    if (!property || !property._id) return;
    if (properties.some((p) => p._id === property._id)) {
      toast.info(`${property.name} is already in your comparison list.`);
      return;
    }
    if (properties.length >= MAX_COMPARE_ITEMS) {
      toast.error(`Maximum ${MAX_COMPARE_ITEMS} properties can be compared at once. Remove one to add another.`);
      return;
    }
    dispatch(addToCompare(property));
    toast.success(`Added ${property.name} to Compare`);
  };

  const handleRemoveProperty = (property) => {
    dispatch(removeFromCompare(property._id));
    toast.info(`Removed ${property.name} from Compare`);
  };

  const handleExportPdf = () => {
    try {
      exportComparisonToPdf({
        properties,
        rentVsBuySummary: rvbSummary,
        isAuthenticated,
      });
      toast.success('Comparison & Rent-vs-Buy PDF downloaded!');
    } catch (err) {
      toast.error(err?.message || 'Failed to generate PDF');
    }
  };

  const openAddModal = () => {
    setSearchOpen(true);
  };

  const closeAddModal = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-900 py-8 px-4 sm:px-6 lg:px-8 transition-colors">
      <SEO
        title="Property Comparison & Rent vs Buy Analysis | UrbanSetu"
        description="Compare verified UrbanSetu properties side-by-side with live EMI math, Rent vs Buy break-even projections, and downloadable PDF reports."
      />

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Hero Bar (aligned with Listing.jsx Compare Properties header) */}
        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 rounded-2xl p-5 sm:p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="p-2.5 sm:p-3 bg-white/20 backdrop-blur-md rounded-xl shadow-inner shrink-0">
              <FaChartLine className="text-2xl sm:text-3xl" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight">Compare Properties</h1>
              <p className="text-indigo-100 text-xs sm:text-sm font-medium mt-1 opacity-95">
                {properties.length > 0
                  ? `Analyzing ${properties.length} properties side-by-side · Rent-vs-Buy wealth math & PDF report`
                  : 'Side-by-side specs, amenities, Rent-vs-Buy wealth math & downloadable PDF report'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-white/20 backdrop-blur-md rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold border border-white/15">
              {properties.length}/{MAX_COMPARE_ITEMS} Selected
            </div>
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 font-bold text-xs sm:text-sm shadow-sm inline-flex items-center gap-2 transition-colors"
            >
              {properties.length < MAX_COMPARE_ITEMS ? <><FaPlus /> Add Properties</> : <><FaSearch /> Manage Selection</>}
            </button>
            <button
              type="button"
              disabled={properties.length === 0}
              onClick={handleExportPdf}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-sm inline-flex items-center gap-2 transition-colors"
            >
              <FaFilePdf /> Export PDF
            </button>
            {properties.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors"
              >
                <FaTrash /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Comparison Table */}
        {properties.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 p-10 text-center space-y-4 shadow-sm">
            <div className="w-16 h-16 mx-auto rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FaBalanceScale className="text-2xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-white">No Properties Selected</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
              Add up to {MAX_COMPARE_ITEMS} properties to compare their prices, size, amenities, ratings, and Rent-vs-Buy financials side by side.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={openAddModal}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-lg hover:shadow-indigo-500/30 transition-all"
              >
                <FaSearch /> Find Properties
              </button>
              <Link
                to={searchBasePath}
                className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Browse Search Results
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-sm min-w-[900px] border-collapse">
                <colgroup>
                  <col style={{ width: '180px' }} />
                  {[...Array(MAX_COMPARE_ITEMS)].map((_, slotIdx) => (
                    <col
                      key={`col-slot-${slotIdx}`}
                      style={{ width: `calc((100% - 180px) / ${MAX_COMPARE_ITEMS})` }}
                    />
                  ))}
                </colgroup>
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-700">
                    <th className="p-4 text-left text-xs font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 sticky left-0 bg-slate-50 dark:bg-gray-900 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] border-r border-gray-100 dark:border-gray-700">
                      Feature
                    </th>
                    {properties.map((property) => {
                      const discountPct = property.offer && property.regularPrice > property.discountPrice
                        ? Math.round(((property.regularPrice - property.discountPrice) / property.regularPrice) * 100)
                        : 0;
                      return (
                        <th key={property._id} className="p-4 text-left align-top hover:bg-gray-50/60 dark:hover:bg-gray-800/60 transition-colors group">
                          <div className="space-y-3">
                            <div className="relative aspect-video rounded-xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700">
                              <AdvancedImage
                                src={property.imageUrls?.[0] || FALLBACK_IMAGE}
                                alt={property.name}
                                className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500"
                              />
                              {discountPct > 0 && (
                                <div className="absolute top-2 left-2 bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-md font-bold shadow-sm">
                                  -{discountPct}%
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveProperty(property)}
                                className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 dark:bg-gray-700/90 text-gray-600 dark:text-gray-300 hover:bg-red-500 hover:text-white shadow transition-all"
                                title="Remove from Compare"
                                aria-label={`Remove ${property.name}`}
                              >
                                <FaTimes size={11} />
                              </button>
                            </div>
                            <div>
                              <Link
                                to={`${listingBasePath}/${property._id}`}
                                className="block font-bold text-gray-900 dark:text-white text-sm sm:text-base hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors line-clamp-1 mb-1.5"
                                title={property.name}
                              >
                                {property.name}
                              </Link>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {property.isVerified && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                                    <FaCheckCircle size={9} /> Verified
                                  </span>
                                )}
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  property.type === 'rent'
                                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                                    : 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                                }`}>
                                  {property.type === 'rent' ? 'Rent' : 'Sale'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, emptyIdx) => (
                      <th key={`empty-slot-${emptyIdx}`} className="p-4 align-middle bg-gray-50/30 dark:bg-gray-800/30">
                        <div className="border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl min-h-[168px] flex flex-col items-center justify-center gap-2 p-4 text-gray-400">
                          <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-full">
                            <FaHome className="text-xl opacity-40" />
                          </div>
                          <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Add Property</span>
                          <button
                            type="button"
                            onClick={openAddModal}
                            className="px-3 py-1.5 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg text-xs font-semibold transition-all shadow-sm"
                          >
                            + Add
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {/* Price Row */}
                  <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/40 transition-colors">
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      <div className="flex items-center gap-2"><FaTag className="text-indigo-500" /> Price</div>
                    </td>
                    {properties.map((p) => {
                      const eff = getEffectivePrice(p);
                      const isBest = lowestEffectivePrice !== null && eff === lowestEffectivePrice && properties.length > 1;
                      const discountPct = p.offer && p.discountPrice > 0 && p.regularPrice > p.discountPrice
                        ? Math.round(((p.regularPrice - p.discountPrice) / p.regularPrice) * 100)
                        : 0;
                      return (
                        <td key={p._id} className={`p-4 align-top ${isBest ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : ''}`}>
                          <p className="text-lg font-extrabold text-gray-900 dark:text-white">
                            ₹{eff.toLocaleString('en-IN')}{p.type === 'rent' ? <span className="text-xs font-normal text-gray-500">/mo</span> : ''}
                          </p>
                          {discountPct > 0 && (
                            <p className="text-xs text-gray-400 line-through">₹{Number(p.regularPrice).toLocaleString('en-IN')}</p>
                          )}
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {isBest && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                                ⭐ Best Value
                              </span>
                            )}
                            {discountPct > 0 && (
                              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                {discountPct}% OFF
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-price-${i}`} className="bg-gray-50/10" />)}
                  </tr>

                  {/* Est. EMI Row */}
                  <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/40 transition-colors">
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      <div className="flex items-center gap-2"><FaCalculator className="text-violet-500" /> Est. EMI</div>
                    </td>
                    {properties.map((p) => {
                      if (p.type === 'rent') {
                        return <td key={p._id} className="p-4 align-top text-xs text-gray-500 dark:text-gray-400">Rental listing</td>;
                      }
                      const emi = calculateMonthlyEMI(getEffectivePrice(p) * 0.8, 8.5, 20);
                      return (
                        <td key={p._id} className="p-4 align-top">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">₹{emi.toLocaleString('en-IN')}/mo</span>
                          <span className="block text-[11px] text-gray-400 mt-0.5">20 yrs @ 8.5% (80% LTV)</span>
                        </td>
                      );
                    })}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-emi-${i}`} className="bg-gray-50/10" />)}
                  </tr>

                  {/* Price per Sq.Ft */}
                  <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/40 transition-colors">
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      Price / Sq.Ft.
                    </td>
                    {properties.map((p) => {
                      const ppsf = getPricePerSqFt(p);
                      const isBest = bestPricePerSqft !== null && ppsf === bestPricePerSqft && properties.length > 1;
                      return (
                        <td key={p._id} className={`p-4 align-top ${isBest ? 'bg-emerald-50/40 dark:bg-emerald-950/20 font-bold text-emerald-700 dark:text-emerald-300' : 'text-gray-700 dark:text-gray-300'}`}>
                          {ppsf ? `₹${ppsf.toLocaleString('en-IN')}/sq.ft` : '—'}
                        </td>
                      );
                    })}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-ppsf-${i}`} className="bg-gray-50/10" />)}
                  </tr>

                  {/* Location & Size Row */}
                  <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/40 transition-colors">
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      <div className="flex items-center gap-2"><FaMapMarkerAlt className="text-red-500" /> Location &amp; Size</div>
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 align-top text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                        <div className="space-y-1.5">
                          <p className="flex items-start gap-1.5">
                            <FaMapMarkerAlt className="text-red-400 mt-0.5 shrink-0" />
                            <span>
                              {maskAddress(
                                p.propertyNumber || p.city
                                  ? { propertyNumber: p.propertyNumber, landmark: p.landmark, city: p.city, district: p.district, state: p.state, pincode: p.pincode }
                                  : p.address,
                                isAuthenticated
                              ) || p.city || 'India'}
                            </span>
                          </p>
                          <p className="text-xs">
                            <span className="font-semibold text-gray-800 dark:text-gray-200">Config:</span> {formatBhkLabel(p)} · {p.bathrooms || '-'} Bath
                          </p>
                          <p className="text-xs">
                            <span className="font-semibold text-gray-800 dark:text-gray-200">Area:</span> {p.area ? `${p.area} sq.ft` : 'N/A'}
                          </p>
                        </div>
                      </td>
                    ))}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-loc-${i}`} className="bg-gray-50/10" />)}
                  </tr>

                  {/* Amenities Row */}
                  <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/40 transition-colors">
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      <div className="flex items-center gap-2"><FaCheckCircle className="text-green-500" /> Amenities</div>
                    </td>
                    {properties.map((p) => {
                      const amenities = [
                        { icon: <FaParking />, label: 'Parking', value: p.parking },
                        { icon: <FaChair />, label: 'Furnished', value: p.furnished },
                        { icon: <FaWifi />, label: 'WiFi', value: p.wifi },
                        { icon: <FaBolt />, label: 'Power Backup', value: p.powerBackup },
                        { icon: <FaBuilding />, label: 'Lift', value: p.lift },
                        { icon: <FaDumbbell />, label: 'Gym', value: p.gym },
                        { icon: <FaShieldAlt />, label: 'Security', value: p.security },
                      ].filter((a) => a.value);

                      return (
                        <td key={p._id} className="p-4 align-top">
                          <div className="flex flex-wrap gap-1.5">
                            {amenities.length > 0 ? amenities.map((a) => (
                              <span
                                key={a.label}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200 text-[11px] font-semibold rounded-md border border-gray-200 dark:border-gray-600"
                              >
                                {a.icon} {a.label}
                              </span>
                            )) : <span className="text-xs text-gray-400 italic">No key amenities listed</span>}
                          </div>
                        </td>
                      );
                    })}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-am-${i}`} className="bg-gray-50/10" />)}
                  </tr>

                  {/* Ratings Row */}
                  <tr className="hover:bg-gray-50/50 dark:hover:bg-gray-900/40 transition-colors">
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      <div className="flex items-center gap-2"><FaStar className="text-yellow-400" /> Ratings</div>
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 align-top text-sm">
                        <div className="flex items-center gap-1.5 mb-1">
                          <div className="flex text-yellow-400 text-sm">
                            {[...Array(5)].map((_, idx) => (
                              <FaStar
                                key={idx}
                                className={idx < Math.round(p.averageRating || 0) ? 'fill-current' : 'text-gray-200 dark:text-gray-700'}
                              />
                            ))}
                          </div>
                          <span className="font-bold text-gray-700 dark:text-gray-200">{(p.averageRating || 0).toFixed(1)}</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{p.reviewCount || 0} reviews</p>
                      </td>
                    ))}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-rat-${i}`} className="bg-gray-50/10" />)}
                  </tr>

                  {/* Action Row */}
                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.05)] border-r border-gray-100 dark:border-gray-700">
                      Action
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 align-top space-y-2">
                        <Link
                          to={`${listingBasePath}/${p._id}`}
                          className="inline-flex items-center justify-center w-full px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold transition-all shadow-sm"
                        >
                          <FaHome className="mr-1.5" /> View Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => setShareProperty(p)}
                          className="inline-flex items-center justify-center w-full px-4 py-2 rounded-xl bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 hover:border-indigo-400 text-gray-700 dark:text-gray-200 hover:text-indigo-600 dark:hover:text-indigo-300 text-xs sm:text-sm font-semibold transition-all"
                        >
                          <FaShareAlt className="mr-1.5" /> Share
                        </button>
                      </td>
                    ))}
                    {[...Array(Math.max(0, MAX_COMPARE_ITEMS - properties.length))].map((_, i) => <td key={`empty-act-${i}`} className="bg-gray-50/10" />)}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Rent vs Buy Financial Math Analyzer */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-100 dark:border-gray-700 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                <FaCalculator className="text-xl" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-gray-900 dark:text-white">Rent vs Buy Financial Break-Even Analyzer</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Models EMI outflow, down payment, maintenance &amp; equity appreciation against escalating rent.
                </p>
              </div>
            </div>
            <div className={`px-4 py-2 rounded-xl text-sm font-extrabold border ${
              rvbSummary.verdict.includes('Buying')
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : rvbSummary.verdict.includes('Renting')
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                  : 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
            }`}>
              {rvbSummary.verdict} {rvbSummary.breakEvenYear ? `· Break-Even Year ${rvbSummary.breakEvenYear}` : `· Break-Even > ${rvbSummary.horizonYears} yrs`}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sliders / Numeric Inputs */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
              {[
                { key: 'propertyPrice', label: 'Property Price (₹)', step: 100000, min: 500000 },
                { key: 'estimatedMonthlyRent', label: 'Comparable Rent / mo (₹)', step: 1000, min: 2000 },
                { key: 'downPaymentPct', label: 'Down Payment (%)', step: 5, min: 5, max: 80 },
                { key: 'loanRatePct', label: 'Loan Interest (% p.a.)', step: 0.25, min: 5, max: 16 },
                { key: 'tenureYears', label: 'Loan Tenure (Years)', step: 1, min: 5, max: 30 },
                { key: 'annualAppreciationPct', label: 'Home Appreciation (% / yr)', step: 0.5, min: 0, max: 15 },
                { key: 'annualRentEscalationPct', label: 'Rent Escalation (% / yr)', step: 0.5, min: 0, max: 15 },
                { key: 'horizonYears', label: 'Holding Horizon (Years)', step: 1, min: 3, max: 25 },
              ].map((field) => (
                <div key={field.key}>
                  <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">{field.label}</label>
                  <input
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={rvbInputs[field.key]}
                    onChange={(e) => setRvbInputs((prev) => ({ ...prev, [field.key]: Number(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-900 text-sm font-semibold text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              ))}
            </div>

            {/* Summary KPIs & Chart */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700">
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Est. Monthly EMI</p>
                  <p className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {formatINRCompact(rvbSummary.monthlyEMI)}/mo
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700">
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Net Buy Cost ({rvbSummary.horizonYears}y)</p>
                  <p className="text-base font-extrabold text-gray-900 dark:text-white mt-0.5">
                    {formatINRCompact(rvbSummary.buyNetCost)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700">
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Cumulative Rent ({rvbSummary.horizonYears}y)</p>
                  <p className="text-base font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                    {formatINRCompact(rvbSummary.rentNetCost)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-700">
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">Net Advantage</p>
                  <p className={`text-base font-extrabold mt-0.5 ${rvbSummary.netAdvantage >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {rvbSummary.netAdvantage >= 0 ? '+' : ''}{formatINRCompact(rvbSummary.netAdvantage)}
                  </p>
                </div>
              </div>

              <div className="h-56 w-full bg-slate-50/70 dark:bg-gray-900/40 rounded-xl p-3 border border-gray-100 dark:border-gray-700">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={rvbSummary.yearlyBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                    <XAxis dataKey="year" tickFormatter={(v) => `Yr ${v}`} tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11 }} width={70} />
                    <Tooltip
                      formatter={(val, name) => [`₹${Number(val).toLocaleString('en-IN')}`, name]}
                      labelFormatter={(yr) => `Year ${yr}`}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area
                      type="monotone"
                      dataKey="cumulativeRent"
                      name="Cumulative Rent"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.18}
                    />
                    <Area
                      type="monotone"
                      dataKey="buyNetCost"
                      name="Net Cost of Buying"
                      stroke="#4f46e5"
                      fill="#4f46e5"
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add Properties Modal (Parity with Listing.jsx) */}
      {searchOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-2 animate-fade-in"
          onClick={closeAddModal}
        >
          <div
            className="bg-white dark:bg-gray-800 rounded-2xl max-w-5xl w-full mx-2 sm:mx-4 h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-gray-100 dark:border-gray-700"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Gradient Header */}
            <div className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-4 sm:p-5 shadow-lg z-20 sticky top-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 sm:p-2.5 bg-white/20 backdrop-blur-md rounded-xl shadow-inner">
                    <FaSearch className="text-xl sm:text-2xl" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-2xl font-bold tracking-tight">Add Properties</h2>
                    <p className="text-indigo-100 text-xs sm:text-sm font-medium opacity-90">
                      Search and select properties to compare
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="bg-white/20 backdrop-blur-md rounded-lg px-3 py-1 text-xs sm:text-sm font-semibold border border-white/10">
                    {properties.length}/{MAX_COMPARE_ITEMS} Selected
                  </div>
                  <button
                    type="button"
                    onClick={closeAddModal}
                    className="p-2 hover:bg-white/20 rounded-lg transition-colors active:scale-95"
                    aria-label="Close Add Properties Modal"
                  >
                    <FaTimes className="text-xl" />
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto bg-gray-50/50 dark:bg-gray-900 custom-scrollbar">
              <div className="p-4 sm:p-8 max-w-5xl mx-auto w-full space-y-6">
                {/* Search Input */}
                <div className="relative z-10">
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <FaSearch className="text-gray-400 group-focus-within:text-indigo-500 transition-colors" />
                    </div>
                    <input
                      type="text"
                      placeholder="Search by name, location, type, BHK..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-11 pr-12 py-4 border-2 border-gray-200 dark:border-gray-700 rounded-xl sm:rounded-2xl focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/50 focus:border-indigo-500 focus:outline-none transition-all text-base sm:text-lg shadow-sm placeholder-gray-400 bg-white dark:bg-gray-800 dark:text-white"
                      autoFocus
                    />
                    {searchLoading && (
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        <UrbanSetuSpinner size="sm" isBright={true} />
                      </div>
                    )}
                    {searchQuery && !searchLoading && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        aria-label="Clear search query"
                      >
                        <FaTimes />
                      </button>
                    )}
                  </div>

                  {/* Quick Suggestions */}
                  {!searchQuery.trim() && (
                    <div className="mt-4 flex flex-wrap gap-2 justify-center sm:justify-start">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide mr-2 py-1">
                        Try Search:
                      </span>
                      {QUICK_SEARCH_TAGS.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSearchQuery(tag)}
                          className="px-3 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-500 text-gray-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-full text-xs font-medium transition-all shadow-sm"
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {properties.length >= MAX_COMPARE_ITEMS && (
                  <div className="px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-900/25 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-200 text-xs sm:text-sm font-medium flex items-center justify-between gap-3">
                    <span>
                      Maximum {MAX_COMPARE_ITEMS} properties selected. Remove a selected property below or from the comparison table to add a new one.
                    </span>
                  </div>
                )}

                {/* Results Grid (shown when user searches) */}
                {searchQuery.trim() ? (
                  searchResults.length > 0 ? (
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <h3 className="text-base sm:text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
                          <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 min-w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold">
                            {searchResults.length}
                          </span>
                          Results Found
                        </h3>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          for &ldquo;{searchQuery}&rdquo;
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        {searchResults.map((property) => {
                          const isAlreadyAdded = properties.some((p) => p._id === property._id);
                          const atLimit = properties.length >= MAX_COMPARE_ITEMS;
                          const canAdd = !isAlreadyAdded && !atLimit;
                          const effPrice = getEffectivePrice(property);
                          const discountPct = property.offer && property.regularPrice > property.discountPrice
                            ? Math.round(((property.regularPrice - property.discountPrice) / property.regularPrice) * 100)
                            : 0;

                          return (
                            <div
                              key={property._id}
                              className={`bg-white dark:bg-gray-800 border rounded-2xl p-4 sm:p-5 transition-all duration-300 relative overflow-hidden group ${
                                isAlreadyAdded
                                  ? 'border-indigo-300 dark:border-indigo-600 bg-indigo-50/30 dark:bg-indigo-950/20'
                                  : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300 hover:shadow-xl'
                              }`}
                            >
                              <div className="flex gap-4 sm:gap-5">
                                <div className="relative w-24 sm:w-32 aspect-square flex-shrink-0">
                                  <AdvancedImage
                                    src={property.imageUrls?.[0] || FALLBACK_IMAGE}
                                    alt={property.name}
                                    className="w-full h-full object-cover rounded-xl shadow-md transform group-hover:scale-105 transition-transform duration-500"
                                  />
                                  {discountPct > 0 && (
                                    <div className="absolute top-2 left-2 bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-md font-bold shadow-sm">
                                      -{discountPct}%
                                    </div>
                                  )}
                                  <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] px-1.5 py-0.5 rounded backdrop-blur-sm">
                                    <FaStar className="inline text-yellow-400 mr-0.5" />
                                    {Number.isFinite(Number(property.averageRating)) ? Number(property.averageRating).toFixed(1) : '0.0'}
                                  </div>
                                </div>

                                <div className="flex-1 min-w-0 flex flex-col justify-between">
                                  <div>
                                    <div className="flex items-start justify-between gap-2 mb-1">
                                      <h3
                                        className="font-bold text-gray-900 dark:text-white text-base sm:text-lg line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
                                        title={property.name}
                                      >
                                        {property.name}
                                      </h3>
                                      {property.isVerified && (
                                        <FaCheckCircle className="text-green-500 flex-shrink-0 mt-1" title="Verified" />
                                      )}
                                    </div>

                                    <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm mb-3 flex items-center gap-1 truncate">
                                      <FaMapMarkerAlt className="text-gray-400 shrink-0" />
                                      <span className="truncate">
                                        {[property.city, property.state].filter(Boolean).join(', ') || 'India'}
                                      </span>
                                    </p>

                                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                                      <span className={`px-2.5 py-1 text-xs rounded-lg font-bold ${
                                        property.type === 'rent'
                                          ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800'
                                          : 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-100 dark:border-green-800'
                                      }`}>
                                        {property.type === 'rent' ? 'Rent' : 'Sale'}
                                      </span>
                                      <span className="px-2.5 py-1 text-xs bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-300 border border-gray-100 dark:border-gray-600 rounded-lg font-medium">
                                        {formatBhkLabel(property)}
                                      </span>
                                      {property.furnished && (
                                        <span className="px-2.5 py-1 text-xs bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border border-orange-100 dark:border-orange-800 rounded-lg font-medium hidden sm:inline-block">
                                          Furnished
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-end justify-between gap-2 mt-2">
                                    <div>
                                      <div className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors">
                                        ₹{effPrice.toLocaleString('en-IN')}
                                        {property.type === 'rent' && <span className="text-xs text-gray-500 font-normal">/mo</span>}
                                      </div>
                                      {discountPct > 0 && (
                                        <div className="text-[11px] text-gray-400 line-through">
                                          ₹{Number(property.regularPrice).toLocaleString('en-IN')}
                                        </div>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-2">
                                      <Link
                                        to={`${listingBasePath}/${property._id}`}
                                        className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                                        title="View Details"
                                      >
                                        <FaExpand />
                                      </Link>
                                      {isAlreadyAdded ? (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveProperty(property)}
                                          className="px-3.5 py-2 text-xs sm:text-sm rounded-xl font-bold transition-all bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-900/40 dark:hover:text-red-300 flex items-center gap-1.5"
                                          title="Click to remove from comparison"
                                        >
                                          <FaCheckCircle /> Added
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => handleAddProperty(property)}
                                          aria-disabled={!canAdd}
                                          className={`px-4 py-2 text-xs sm:text-sm rounded-xl font-bold transition-all shadow-sm ${
                                            canAdd
                                              ? 'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95'
                                              : 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                                          }`}
                                          title={canAdd ? `Add ${property.name} to compare` : `Maximum ${MAX_COMPARE_ITEMS} properties selected`}
                                        >
                                          {canAdd ? 'Add' : 'Limit 4/4'}
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : searchLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-3 text-gray-500 dark:text-gray-400">
                      <UrbanSetuSpinner size="md" isBright={true} />
                      <p className="text-sm font-medium">Searching properties...</p>
                    </div>
                  ) : (
                    <div className="text-center py-12 flex flex-col items-center justify-center">
                      <div className="bg-gray-100 dark:bg-gray-800 rounded-2xl p-6 mb-4 border border-gray-200 dark:border-gray-700">
                        <FaSearch className="text-4xl text-gray-400" />
                      </div>
                      <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-2">No Matching Properties</h3>
                      <p className="text-gray-500 dark:text-gray-400 mb-6 max-w-xs mx-auto text-sm">
                        We couldn&apos;t find any properties matching &ldquo;{searchQuery}&rdquo;. Try different keywords.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline text-sm"
                      >
                        Clear Search
                      </button>
                    </div>
                  )
                ) : null}

                {/* Smart Comparison Recommendations - Context-aware based on added properties (Parity with Listing.jsx) */}
                {(comparisonRecsLoading || comparisonRecommendations.length > 0) && (
                  <div className={searchQuery.trim() ? 'pt-6 border-t border-gray-200 dark:border-gray-700' : ''}>
                    <div className="flex items-center justify-between mb-5">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-gradient-to-br from-indigo-100 to-purple-100 dark:from-indigo-900/40 dark:to-purple-900/40 text-indigo-600 dark:text-indigo-400 rounded-xl shadow-sm">
                          <FaChartLine className="text-lg" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-800 dark:text-white">Recommendations for You</h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {properties.length > 0
                              ? `Based on ${properties.length} selected ${properties.length === 1 ? 'property' : 'properties'}`
                              : 'Top verified properties to start comparing'}
                          </p>
                        </div>
                      </div>
                      <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 rounded-full border border-indigo-100 dark:border-indigo-800">
                        <div className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Smart Match</span>
                      </div>
                    </div>

                    {comparisonRecsLoading === true ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[...Array(3)].map((_, i) => (
                          <div key={`rec-skel-${i}`} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 animate-pulse">
                            <div className="flex gap-3">
                              <div className="w-16 h-16 bg-gray-200 dark:bg-gray-700 rounded-lg" />
                              <div className="flex-1 space-y-2">
                                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
                                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                                <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {comparisonRecommendations.map((property) => {
                          const isAlreadyAdded = properties.some((p) => p._id === property._id);
                          const atLimit = properties.length >= MAX_COMPARE_ITEMS;
                          const canAdd = !isAlreadyAdded && !atLimit;
                          const matchesCity = properties.some((p) => p.city?.toLowerCase() === property.city?.toLowerCase());
                          const matchesType = properties.some((p) => p.type === property.type);
                          const effPrice = getEffectivePrice(property);

                          return (
                            <div
                              key={property._id}
                              className={`bg-white dark:bg-gray-800 border rounded-xl p-4 hover:shadow-lg transition-all duration-300 group ${
                                matchesCity && matchesType
                                  ? 'border-indigo-200 dark:border-indigo-700 hover:border-indigo-400'
                                  : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
                              }`}
                            >
                              <div className="flex gap-3">
                                <div className="relative w-16 h-16 flex-shrink-0">
                                  <AdvancedImage
                                    src={property.imageUrls?.[0] || FALLBACK_IMAGE}
                                    alt={property.name}
                                    className="w-full h-full object-cover rounded-lg shadow-sm group-hover:scale-105 transition-transform duration-300"
                                  />
                                  {matchesCity && matchesType && (
                                    <div
                                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center shadow-sm"
                                      title="Strong match"
                                    >
                                      <FaStar className="text-white text-[8px]" />
                                    </div>
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-bold text-gray-800 dark:text-white text-sm line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                      {property.name}
                                    </h4>
                                    {property.isVerified && (
                                      <span className="px-1.5 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-[9px] font-semibold flex items-center gap-0.5 whitespace-nowrap">
                                        <FaCheckCircle className="text-[9px]" /> Verified
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-gray-500 dark:text-gray-400 text-xs mb-2 flex items-center gap-1 truncate">
                                    <FaMapMarkerAlt className="text-[9px] text-gray-400 shrink-0" />
                                    <span className="truncate">{[property.city, property.state].filter(Boolean).join(', ') || 'India'}</span>
                                  </p>

                                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                                    <span className={`px-2 py-0.5 text-[10px] rounded-full font-bold ${
                                      property.type === 'rent'
                                        ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                                        : 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                    }`}>
                                      {property.type}
                                    </span>
                                    <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
                                      {formatBhkLabel(property)}
                                    </span>
                                    {property.furnished && (
                                      <span className="text-[10px] text-orange-600 dark:text-orange-400 font-medium">Furnished</span>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between gap-2">
                                    <div>
                                      <p className="font-bold text-green-600 dark:text-green-400 text-sm">
                                        ₹{effPrice.toLocaleString('en-IN')}
                                        {property.type === 'rent' && <span className="text-[10px] text-gray-500 font-normal">/mo</span>}
                                      </p>
                                      {property.offer && property.regularPrice > property.discountPrice && (
                                        <p className="text-[10px] text-gray-400 line-through">
                                          ₹{Number(property.regularPrice).toLocaleString('en-IN')}
                                        </p>
                                      )}
                                    </div>

                                    {isAlreadyAdded ? (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveProperty(property)}
                                        className="px-3 py-1.5 text-xs rounded-lg font-bold transition-all bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-red-100 hover:text-red-700"
                                      >
                                        <span className="flex items-center gap-1"><FaCheckCircle className="text-[10px]" /> Added</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleAddProperty(property)}
                                        aria-disabled={!canAdd}
                                        className={`px-3 py-1.5 text-xs rounded-lg font-bold transition-all shadow-sm ${
                                          canAdd
                                            ? 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md active:scale-95'
                                            : 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                                        }`}
                                      >
                                        {canAdd ? '+ Add' : 'Max'}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Selected Properties Summary Bar */}
                <div className="bg-gradient-to-r from-gray-50 to-blue-50 dark:from-gray-800 dark:to-indigo-950/30 rounded-xl p-4 sm:p-5 border border-gray-200 dark:border-gray-700">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-gray-800 dark:text-gray-100">
                        {properties.length} of {MAX_COMPARE_ITEMS} properties selected
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {properties.length >= 2
                          ? 'Ready to compare! Click a chip × to swap a slot.'
                          : 'Select at least 2 properties for full side-by-side insights.'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {properties.length > 0 && (
                        <div className="flex items-center gap-2">
                          {properties.map((property, index) => (
                            <div key={property._id} className="relative group/chip">
                              <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border-2 border-indigo-400 dark:border-indigo-500 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-200 overflow-hidden relative">
                                {property.imageUrls?.[0] && (
                                  <img
                                    src={property.imageUrls[0]}
                                    alt={property.name}
                                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                                  />
                                )}
                                <span className="relative z-10">{index + 1}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveProperty(property)}
                                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] flex items-center justify-center shadow hover:bg-rose-600"
                                title={`Remove ${property.name}`}
                                aria-label={`Remove ${property.name}`}
                              >
                                <FaTimes />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={closeAddModal}
                        className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Clearing All */}
      <ConfirmationModal
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={() => {
          dispatch(clearCompare());
          toast.info('Compare tray cleared');
        }}
        title="Clear Comparison List?"
        message="This will remove all currently selected properties from your comparison tray."
        confirmText="Clear All"
        isDestructive={true}
      />

      {/* Social Share Panel */}
      {shareProperty && (
        <SocialSharePanel
          isOpen={Boolean(shareProperty)}
          onClose={() => setShareProperty(null)}
          url={`${window.location.origin}/listing/${shareProperty._id}`}
          title={shareProperty.name}
          description={`Check out ${shareProperty.name} (${formatBhkLabel(shareProperty)}) on UrbanSetu!`}
        />
      )}
    </div>
  );
}
