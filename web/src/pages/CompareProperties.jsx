import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  FaBalanceScale, FaCalculator, FaCheckCircle, FaFilePdf, FaHome,
  FaMapMarkerAlt, FaPlus, FaSearch, FaStar, FaTimes, FaTrash, FaChartLine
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

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export default function CompareProperties() {
  usePageTitle('Compare Properties & Rent vs Buy Analysis | UrbanSetu');
  const dispatch = useDispatch();
  const { items: properties = [] } = useSelector((state) => state.compare || {});
  const { currentUser } = useSelector((state) => state.user || {});
  const isAuthenticated = Boolean(currentUser);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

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
  }, [properties.length]);

  // Debounced quick add search
  useEffect(() => {
    if (!searchOpen) return;
    const t = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const q = searchQuery.trim();
        const url = q
          ? `${API_BASE_URL}/api/listing/get?searchTerm=${encodeURIComponent(q)}&limit=8&visibility=public`
          : `${API_BASE_URL}/api/listing/get?limit=6&visibility=public`;
        const res = await authenticatedFetch(url, { autoRedirect: false });
        if (res.ok) {
          const data = await res.json();
          const ids = new Set(properties.map((p) => p._id));
          setSearchResults((Array.isArray(data) ? data : []).filter((item) => !ids.has(item._id)));
        }
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [searchOpen, searchQuery, properties]);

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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-900 py-8 px-4 sm:px-6 lg:px-8 transition-colors">
      <SEO
        title="Property Comparison & Rent vs Buy Analysis | UrbanSetu"
        description="Compare verified UrbanSetu properties side-by-side with live EMI math, Rent vs Buy break-even projections, and downloadable PDF reports."
      />

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Hero Bar */}
        <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-white/15 backdrop-blur-md rounded-2xl shrink-0">
              <FaBalanceScale className="text-2xl sm:text-3xl" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Property Comparison Hub</h1>
              <p className="text-indigo-100 text-sm mt-1">
                Side-by-side specs, amenities, Rent-vs-Buy wealth math &amp; downloadable PDF report ({properties.length}/{MAX_COMPARE_ITEMS} selected)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {properties.length < MAX_COMPARE_ITEMS && (
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                className="px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 font-bold text-sm shadow-sm inline-flex items-center gap-2 transition-colors"
              >
                <FaPlus /> Add Property
              </button>
            )}
            <button
              type="button"
              disabled={properties.length === 0}
              onClick={handleExportPdf}
              className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-50 text-white font-bold text-sm shadow-sm inline-flex items-center gap-2 transition-colors"
            >
              <FaFilePdf /> Export PDF
            </button>
            {properties.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  dispatch(clearCompare());
                  toast.info('Compare tray cleared');
                }}
                className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm inline-flex items-center gap-1.5 transition-colors"
              >
                <FaTrash /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Inline Property Picker Drawer */}
        {searchOpen && (
          <div className="bg-white dark:bg-gray-800 border border-indigo-200 dark:border-gray-700 rounded-2xl p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search properties by title, city, or locality to add..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-sm text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200"
              >
                <FaTimes />
              </button>
            </div>

            {searchLoading ? (
              <p className="text-xs text-gray-500 dark:text-gray-400 py-2">Searching properties...</p>
            ) : searchResults.length === 0 ? (
              <p className="text-xs text-gray-500 dark:text-gray-400 py-2">No matching properties available to add.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {searchResults.map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-gray-100 dark:border-gray-700 bg-slate-50 dark:bg-gray-900/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                        <AdvancedImage src={item.imageUrls?.[0]} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 dark:text-white truncate">{item.name}</p>
                        <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                          {formatINRCompact(getEffectivePrice(item))}{item.type === 'rent' ? '/mo' : ''} · {item.city}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch(addToCompare(item));
                        toast.success(`Added ${item.name} to Compare`);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Comparison Table */}
        {properties.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 p-10 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FaBalanceScale className="text-2xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-white">Your Compare Tray Is Empty</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
              Click the balance-scale Compare button on any listing card or use &ldquo;+ Add Property&rdquo; above to evaluate up to 4 homes side by side.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                <FaPlus /> Pick Properties Now
              </button>
              <Link
                to={searchBasePath}
                className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Browse Search Results
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-sm min-w-[760px] border-collapse">
                <colgroup>
                  <col style={{ width: '180px' }} />
                  {properties.map((property) => (
                    <col
                      key={`col-${property._id}`}
                      style={{ width: `calc((100% - 180px) / ${properties.length})` }}
                    />
                  ))}
                </colgroup>
                <thead>
                  <tr className="bg-slate-50 dark:bg-gray-900/80 border-b border-gray-200 dark:border-gray-700">
                    <th className="p-4 text-left text-xs font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 sticky left-0 bg-slate-50 dark:bg-gray-900 z-10">
                      Specification
                    </th>
                    {properties.map((property) => (
                      <th key={property._id} className="p-4 text-left align-top">
                        <div className="relative w-full h-44 sm:h-48 rounded-xl overflow-hidden mb-3 border border-gray-100 dark:border-gray-700">
                          <AdvancedImage
                            src={property.imageUrls?.[0]}
                            alt={property.name}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => dispatch(removeFromCompare(property._id))}
                            className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 text-gray-700 hover:bg-red-500 hover:text-white shadow transition-colors"
                            aria-label={`Remove ${property.name}`}
                          >
                            <FaTimes size={11} />
                          </button>
                        </div>
                        <Link
                          to={`${listingBasePath}/${property._id}`}
                          className="font-bold text-gray-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-1"
                        >
                          {property.name}
                        </Link>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            property.type === 'rent'
                              ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300'
                              : 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300'
                          }`}>
                            {property.type === 'rent' ? 'For Rent' : 'For Sale'}
                          </span>
                          {property.isVerified && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                              <FaCheckCircle size={9} /> Verified
                            </span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Price
                    </td>
                    {properties.map((p) => {
                      const eff = getEffectivePrice(p);
                      const isBest = lowestEffectivePrice !== null && eff === lowestEffectivePrice && properties.length > 1;
                      return (
                        <td key={p._id} className={`p-4 ${isBest ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''}`}>
                          <p className="text-lg font-extrabold text-gray-900 dark:text-white">
                            ₹{eff.toLocaleString('en-IN')}{p.type === 'rent' ? <span className="text-xs font-normal text-gray-500">/mo</span> : ''}
                          </p>
                          {p.offer && p.discountPrice > 0 && p.regularPrice > p.discountPrice && (
                            <p className="text-xs text-gray-400 line-through">₹{Number(p.regularPrice).toLocaleString('en-IN')}</p>
                          )}
                          {isBest && (
                            <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                              Lowest Price
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Est. EMI (20y @8.5%)
                    </td>
                    {properties.map((p) => {
                      if (p.type === 'rent') {
                        return <td key={p._id} className="p-4 text-xs text-gray-500 dark:text-gray-400">Rental listing</td>;
                      }
                      const emi = calculateMonthlyEMI(getEffectivePrice(p) * 0.8, 8.5, 20);
                      return (
                        <td key={p._id} className="p-4 font-semibold text-indigo-600 dark:text-indigo-400">
                          ₹{emi.toLocaleString('en-IN')}/mo
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Price / Sq.Ft.
                    </td>
                    {properties.map((p) => {
                      const ppsf = getPricePerSqFt(p);
                      const isBest = bestPricePerSqft !== null && ppsf === bestPricePerSqft && properties.length > 1;
                      return (
                        <td key={p._id} className={`p-4 ${isBest ? 'bg-emerald-50/50 dark:bg-emerald-950/20 font-bold text-emerald-700 dark:text-emerald-300' : 'text-gray-700 dark:text-gray-300'}`}>
                          {ppsf ? `₹${ppsf.toLocaleString('en-IN')}/sq.ft` : '—'}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Config &amp; Area
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-gray-700 dark:text-gray-300">
                        <span className="font-semibold">{p.bedrooms || '-'} BHK · {p.bathrooms || '-'} Bath</span>
                        {p.area ? <span className="block text-xs text-gray-500 mt-0.5">{p.area} sq.ft</span> : null}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Location
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-xs text-gray-600 dark:text-gray-300">
                        <div className="flex items-start gap-1.5">
                          <FaMapMarkerAlt className="text-red-500 mt-0.5 shrink-0" />
                          <span>
                            {maskAddress(
                              p.propertyNumber || p.city
                                ? { propertyNumber: p.propertyNumber, landmark: p.landmark, city: p.city, district: p.district, state: p.state, pincode: p.pincode }
                                : p.address,
                              isAuthenticated
                            ) || p.city || 'India'}
                          </span>
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Rating &amp; Amenities
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 space-y-2">
                        <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
                          <FaStar /> {(p.averageRating || 0).toFixed(1)}
                          <span className="text-gray-400 font-normal">({p.reviewCount || 0} reviews)</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {[
                            p.furnished && 'Furnished',
                            p.parking && 'Parking',
                            p.lift && 'Lift',
                            p.powerBackup && 'Power Backup',
                            p.security && 'Security',
                            p.gym && 'Gym',
                          ].filter(Boolean).map((tag) => (
                            <span key={tag} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-gray-700 text-[10px] font-semibold text-gray-700 dark:text-gray-200">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-4 font-bold text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10">
                      Explore
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4">
                        <Link
                          to={`${listingBasePath}/${p._id}`}
                          className="inline-flex items-center justify-center w-full px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                        >
                          <FaHome className="mr-1.5" /> View Listing
                        </Link>
                      </td>
                    ))}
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
    </div>
  );
}
