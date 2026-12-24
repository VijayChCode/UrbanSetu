import React, { useEffect, useState, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaBookmark, FaBell, FaBellSlash, FaSearch, FaTrash, FaEdit,
  FaCheck, FaTimes, FaMapMarkerAlt, FaBed, FaBath, FaRupeeSign,
  FaPlay, FaEye, FaPlus, FaHome, FaSlidersH
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import { usePageTitle } from '../hooks/usePageTitle';
import { authenticatedFetch } from '../utils/auth';
import SavedSearchesSkeleton from '../components/skeletons/SavedSearchesSkeleton';
import ConfirmationModal from '../components/ConfirmationModal';
import ListingItem from '../components/ListingItem';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import ContactSupportWrapper from '../components/ContactSupportWrapper';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const formatPriceShort = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `₹${num.toLocaleString('en-IN')}`;
};

const buildSearchUrlFromCriteria = (criteria = {}, isAdmin = false) => {
  const params = new URLSearchParams();
  if (criteria.searchTerm) params.set('searchTerm', criteria.searchTerm);
  if (criteria.city) params.set('city', criteria.city);
  else if (criteria.location && criteria.location !== criteria.state) params.set('city', criteria.location);
  if (criteria.state) params.set('state', criteria.state);
  if (criteria.type) params.set('type', criteria.type);
  if (criteria.minPrice !== undefined && criteria.minPrice !== null && criteria.minPrice !== '') params.set('minPrice', criteria.minPrice);
  if (criteria.maxPrice !== undefined && criteria.maxPrice !== null && criteria.maxPrice !== '') params.set('maxPrice', criteria.maxPrice);
  if (criteria.bedrooms) params.set('bedrooms', criteria.bedrooms);
  if (criteria.bathrooms) params.set('bathrooms', criteria.bathrooms);
  if (criteria.parking) params.set('parking', 'true');
  if (criteria.furnished) params.set('furnished', 'true');
  if (criteria.offer) params.set('offer', 'true');
  const basePath = isAdmin ? '/admin/explore' : '/user/search';
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
};

export default function SavedSearches() {
  usePageTitle('Saved Searches & Alerts - UrbanSetu');
  const { currentUser } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';

  const [savedSearches, setSavedSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'paused'
  const [queryFilter, setQueryFilter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  // Live matches preview modal state
  const [previewSearch, setPreviewSearch] = useState(null);
  const [previewMatches, setPreviewMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Delete & Pause confirmation modals
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pauseTarget, setPauseTarget] = useState(null);

  const fetchSavedSearches = async () => {
    if (!currentUser?._id) return;
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches`);
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(Array.isArray(data.savedSearches) ? data.savedSearches : []);
      } else {
        toast.error(data.message || 'Failed to load saved searches');
      }
    } catch (error) {
      console.error('Error loading saved searches:', error);
      toast.error('Failed to load saved searches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedSearches();
  }, [currentUser?._id]);

  const handleToggleAlert = async (item) => {
    const nextIsActive = !item.isActive;
    const previousIsActive = item.isActive;

    setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, isActive: nextIsActive } : s));
    toast.success(nextIsActive ? 'Search alerts enabled' : 'Search alerts paused');
    setUpdatingId(item._id);

    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${item._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextIsActive })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(prev => prev.map(s => s._id === item._id ? data.savedSearch : s));
      } else {
        setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, isActive: previousIsActive } : s));
        toast.error(data.message || 'Failed to update alert status');
      }
    } catch {
      setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, isActive: previousIsActive } : s));
      toast.error('Failed to update alert status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleFrequencyChange = async (item, frequency) => {
    setUpdatingId(item._id);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${item._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frequency })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(prev => prev.map(s => s._id === item._id ? data.savedSearch : s));
        toast.success(`Alert frequency set to ${frequency}`);
      } else {
        toast.error(data.message || 'Failed to update frequency');
      }
    } catch {
      toast.error('Failed to update frequency');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveRename = async (item) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      toast.error('Search name cannot be empty');
      return;
    }

    const previousName = item.name || 'Saved Search';
    if (trimmed === (item.name || '').trim()) {
      setEditingId(null);
      setEditingName('');
      return;
    }

    // Close edit input immediately and apply optimistic name update while saving in background
    setEditingId(null);
    setEditingName('');
    setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, name: trimmed } : s));
    setUpdatingId(item._id);

    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${item._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(prev => prev.map(s => s._id === item._id ? data.savedSearch : s));
        toast.success('Saved search renamed');
      } else {
        setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, name: previousName } : s));
        toast.error(data.message || 'Failed to rename search');
      }
    } catch {
      setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, name: previousName } : s));
      toast.error('Failed to rename search');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const idToDelete = deleteTarget._id;
    setDeleteTarget(null);
    setUpdatingId(idToDelete);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${idToDelete}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(prev => prev.filter(s => s._id !== idToDelete));
        toast.success('Saved search deleted');
      } else {
        toast.error(data.message || 'Failed to delete saved search');
      }
    } catch {
      toast.error('Failed to delete saved search');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenPreview = async (item) => {
    setPreviewSearch(item);
    setPreviewMatches([]);
    setLoadingMatches(true);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${item._id}/matches?limit=12`);
      const data = await res.json();
      if (res.ok && data.success) {
        setPreviewMatches(Array.isArray(data.matches) ? data.matches : []);
      } else {
        toast.error(data.message || 'Failed to load matching properties');
      }
    } catch {
      toast.error('Failed to load matching properties');
    } finally {
      setLoadingMatches(false);
    }
  };

  const stats = useMemo(() => {
    const activeCount = savedSearches.filter(s => s.isActive).length;
    const totalMatches = savedSearches.reduce((acc, s) => acc + (s.matchCount || 0), 0);
    return {
      total: savedSearches.length,
      active: activeCount,
      paused: savedSearches.length - activeCount,
      totalMatches
    };
  }, [savedSearches]);

  const filteredSearches = useMemo(() => {
    return savedSearches.filter((item) => {
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'paused' && item.isActive) return false;
      if (!queryFilter.trim()) return true;
      const q = queryFilter.trim().toLowerCase();
      const c = item.criteria || {};
      return (
        (item.name || '').toLowerCase().includes(q) ||
        (c.searchTerm || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q) ||
        (c.state || '').toLowerCase().includes(q)
      );
    });
  }, [savedSearches, statusFilter, queryFilter]);

  if (loading) {
    return <SavedSearchesSkeleton />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 py-6 sm:py-10 px-3 sm:px-6 transition-colors duration-300">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 p-4 sm:p-6 lg:p-8 transition-colors">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
                <FaBookmark className="text-xl" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
                  Saved Searches &amp; Alerts
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  Re-run favorite property filters in one click or receive automated email alerts for new matches.
                </p>
              </div>
            </div>
            <Link
              to={isAdmin ? '/admin/explore' : '/user/search'}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-bold shadow-md transition-all shrink-0"
            >
              <FaPlus className="text-xs" />
              <span>Create New Search</span>
            </Link>
          </div>

          {/* Stats Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 my-6">
            <div className="rounded-xl p-4 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">Saved Searches</span>
              <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">{stats.total} <span className="text-xs font-normal text-gray-500">/ 25 max</span></div>
            </div>
            <div className="rounded-xl p-4 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/50">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Active Alerts</span>
              <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">{stats.active} <span className="text-xs font-normal text-gray-500">({stats.paused} paused)</span></div>
            </div>
            <div className="rounded-xl p-4 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Matching Properties</span>
              <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">{stats.totalMatches}</div>
            </div>
          </div>

          {/* Search & Status Filter Toolbar */}
          {savedSearches.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
              <div className="relative flex-1 max-w-md">
                <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input
                  type="text"
                  value={queryFilter}
                  onChange={(e) => setQueryFilter(e.target.value)}
                  placeholder="Filter saved searches by name, city, or keyword..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl self-start">
                {[
                  { id: 'all', label: `All (${stats.total})` },
                  { id: 'active', label: `Active (${stats.active})` },
                  { id: 'paused', label: `Paused (${stats.paused})` }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      statusFilter === tab.id
                        ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Empty State or List */}
          {savedSearches.length === 0 ? (
            <div className="text-center py-14 px-4 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/30">
              <div className="w-16 h-16 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
                <FaSlidersH className="text-2xl" />
              </div>
              <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-2">No Saved Searches Yet</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mb-6">
                Apply your preferred city, budget, bedrooms, or amenities on the Search page and click <strong>Save Search</strong> to get automatic email alerts when matching properties arrive.
              </p>
              <Link
                to={isAdmin ? '/admin/explore' : '/user/search'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md transition-colors"
              >
                <FaSearch /> Explore &amp; Save a Search
              </Link>
            </div>
          ) : filteredSearches.length === 0 ? (
            <div className="text-center py-12 rounded-2xl border border-gray-100 dark:border-gray-800">
              <p className="text-gray-500 dark:text-gray-400 text-sm">No saved searches match your current filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredSearches.map((item) => {
                const c = item.criteria || {};
                const searchUrl = buildSearchUrlFromCriteria(c, isAdmin);
                const isEditing = editingId === item._id;
                const isBusy = updatingId === item._id;

                return (
                  <div
                    key={item._id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between transition-all duration-200 ${
                      item.isActive
                        ? 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700/80 shadow-sm hover:shadow-md'
                        : 'bg-gray-50/70 dark:bg-gray-800/40 border-gray-200/70 dark:border-gray-800 opacity-85'
                    }`}
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex-1 min-w-0">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={80}
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(item);
                                  if (e.key === 'Escape') {
                                    setEditingId(null);
                                    setEditingName('');
                                  }
                                }}
                                autoFocus
                                className="flex-1 px-2.5 py-1 text-sm font-bold rounded-lg border border-blue-400 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none"
                              />
                              <button
                                onClick={() => handleSaveRename(item)}
                                disabled={isBusy}
                                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                title="Save Name"
                              >
                                <FaCheck className="text-xs" />
                              </button>
                              <button
                                onClick={() => { setEditingId(null); setEditingName(''); }}
                                className="p-1.5 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                                title="Cancel"
                              >
                                <FaTimes className="text-xs" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate">
                                {item.name || 'Saved Search'}
                              </h3>
                              {isBusy ? (
                                <UrbanSetuSpinner size="xs" />
                              ) : (
                                <button
                                  onClick={() => {
                                    setEditingId(item._id);
                                    setEditingName(item.name || '');
                                  }}
                                  className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 p-1 rounded"
                                  title="Rename search"
                                >
                                <FaEdit className="text-xs" />
                              </button>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Created {new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                            {item.lastAlertSentAt && (
                              <> · Last alert {new Date(item.lastAlertSentAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</>
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (item.isActive) {
                              setPauseTarget(item);
                            } else {
                              handleToggleAlert(item);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                            item.isActive
                              ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900/60'
                              : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                          }`}
                          title={item.isActive ? 'Pause alerts' : 'Resume alerts'}
                        >
                          {item.isActive ? <FaBell className="text-xs" /> : <FaBellSlash className="text-xs" />}
                          <span>{item.isActive ? 'Alerts On' : 'Paused'}</span>
                        </button>
                      </div>

                      {/* Criteria Pills */}
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {c.searchTerm && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800/50">
                            <FaSearch className="text-[10px]" /> &ldquo;{c.searchTerm}&rdquo;
                          </span>
                        )}
                        {(c.city || c.location || c.state) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-100 dark:border-red-800/50">
                            <FaMapMarkerAlt className="text-[10px]" /> {[c.city || c.location, c.state].filter((v, idx, arr) => v && arr.indexOf(v) === idx).join(', ')}
                          </span>
                        )}
                        {c.type && c.type !== 'all' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold uppercase bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800/50">
                            <FaHome className="text-[10px]" /> For {c.type}
                          </span>
                        )}
                        {(c.minPrice || c.maxPrice) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800/50">
                            <FaRupeeSign className="text-[10px]" />
                            {c.minPrice ? formatPriceShort(c.minPrice) : '0'} – {c.maxPrice ? formatPriceShort(c.maxPrice) : 'Any'}
                          </span>
                        )}
                        {c.bedrooms > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-800/50">
                            <FaBed className="text-[10px]" /> {c.bedrooms}+ BHK
                          </span>
                        )}
                        {c.bathrooms > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-800/50">
                            <FaBath className="text-[10px]" /> {c.bathrooms}+ Bath
                          </span>
                        )}
                        {c.parking && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">Parking</span>
                        )}
                        {c.furnished && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">Furnished</span>
                        )}
                        {c.offer && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300">Special Offer</span>
                        )}
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="pt-3.5 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
                          {item.matchCount ?? 0} match{(item.matchCount ?? 0) === 1 ? '' : 'es'}
                        </span>
                        <select
                          value={item.frequency || 'daily'}
                          disabled={isBusy}
                          onChange={(e) => handleFrequencyChange(item, e.target.value)}
                          aria-label="Alert frequency"
                          className="text-xs font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="instant">Instant</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs font-semibold transition-colors"
                          title="Preview matching properties"
                        >
                          <FaEye className="text-[11px]" /> Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(searchUrl)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                          title="Open in Search"
                        >
                          <FaPlay className="text-[10px]" /> Run
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setDeleteTarget(item)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          title="Delete saved search"
                        >
                          <FaTrash className="text-xs" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Live Match Preview Modal */}
      {previewSearch && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewSearch(null)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Matches for &ldquo;{previewSearch.name}&rdquo;
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Showing up to 12 newest available properties matching your saved criteria.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const url = buildSearchUrlFromCriteria(previewSearch.criteria, isAdmin);
                    setPreviewSearch(null);
                    navigate(url);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Open Full Search
                </button>
                <button
                  onClick={() => setPreviewSearch(null)}
                  className="p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  <FaTimes />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {loadingMatches ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <UrbanSetuSpinner size="md" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">Finding matching properties...</p>
                </div>
              ) : previewMatches.length === 0 ? (
                <div className="text-center py-12 text-gray-500 dark:text-gray-400 text-sm">
                  No currently available listings match this search yet. Keep alerts active to be notified as soon as one is posted!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {previewMatches.map((listing) => (
                    <ListingItem key={listing._id} listing={listing} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Saved Search"
        message={`Are you sure you want to delete "${deleteTarget?.name || 'this saved search'}"? You will stop receiving alerts for it.`}
        confirmText="Delete Search"
        cancelText="Cancel"
        isDestructive={true}
      />

      <ConfirmationModal
        isOpen={Boolean(pauseTarget)}
        onClose={() => setPauseTarget(null)}
        onConfirm={() => {
          if (pauseTarget) {
            handleToggleAlert(pauseTarget);
            setPauseTarget(null);
          }
        }}
        title="Pause Search Alerts"
        message={`Pause automated email alerts for "${pauseTarget?.name || 'this saved search'}"? You can resume alerts anytime.`}
        confirmText="Pause Alerts"
        cancelText="Keep Alerts On"
        confirmButtonColor="bg-amber-600 hover:bg-amber-700"
        headerIcon={FaBellSlash}
      />

      <ContactSupportWrapper />
    </div>
  );
}
