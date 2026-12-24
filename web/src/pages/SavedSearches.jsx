import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FaBookmark, FaBell, FaBellSlash, FaSearch, FaTrash, FaEdit,
  FaCheck, FaTimes, FaMapMarkerAlt, FaBed, FaBath, FaRupeeSign,
  FaPlay, FaEye, FaPlus, FaHome, FaSlidersH, FaEnvelope, FaBolt,
  FaSyncAlt, FaMoon, FaRulerCombined, FaPauseCircle, FaPlayCircle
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
  if (criteria.minArea) params.set('minArea', criteria.minArea);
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
  const location = useLocation();
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';

  const highlightedId = useMemo(() => {
    return new URLSearchParams(location.search).get('highlight') || '';
  }, [location.search]);
  const cardRefs = useRef({});

  const [savedSearches, setSavedSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'paused'
  const [sortBy, setSortBy] = useState('updated'); // 'updated' | 'matches' | 'new' | 'name'
  const [queryFilter, setQueryFilter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [checkingId, setCheckingId] = useState(null);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  // Live matches preview modal state
  const [previewSearch, setPreviewSearch] = useState(null);
  const [previewMatches, setPreviewMatches] = useState([]);
  const [previewTotalCount, setPreviewTotalCount] = useState(0);
  const [previewNewCount, setPreviewNewCount] = useState(0);
  const [previewTab, setPreviewTab] = useState('all'); // 'all' | 'new'
  const [previewSort, setPreviewSort] = useState('newest'); // 'newest' | 'price_asc' | 'price_desc'
  const [loadingMatches, setLoadingMatches] = useState(false);

  // Full Edit Filters & Alert Settings Modal state
  const [editModalItem, setEditModalItem] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [isSavingEditModal, setIsSavingEditModal] = useState(false);

  // Delete & Pause confirmation modals
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pauseTarget, setPauseTarget] = useState(null);
  const [bulkPauseConfirm, setBulkPauseConfirm] = useState(false);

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

  useEffect(() => {
    if (!loading && highlightedId && cardRefs.current[highlightedId]) {
      setTimeout(() => {
        cardRefs.current[highlightedId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
  }, [loading, highlightedId]);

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
    const previousFrequency = item.frequency || 'daily';
    if (previousFrequency === frequency) return;

    setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, frequency } : s));
    toast.success(`Alert frequency set to ${frequency}`);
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
      } else {
        setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, frequency: previousFrequency } : s));
        toast.error(data.message || 'Failed to update frequency');
      }
    } catch {
      setSavedSearches(prev => prev.map(s => s._id === item._id ? { ...s, frequency: previousFrequency } : s));
      toast.error('Failed to update frequency');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleBulkToggle = async (nextActive) => {
    setIsBulkUpdating(true);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/bulk-toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(prev => prev.map(s => ({ ...s, isActive: nextActive })));
        toast.success(data.message || (nextActive ? 'All alerts resumed' : 'All alerts paused'));
      } else {
        toast.error(data.message || 'Failed to update alerts');
      }
    } catch {
      toast.error('Failed to update alerts');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleCheckNow = async (item) => {
    setCheckingId(item._id);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${item._id}/check-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dispatchAlert: true })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.savedSearch) {
          setSavedSearches(prev => prev.map(s => s._id === item._id ? data.savedSearch : s));
        }
        if (data.newMatchesCount > 0) {
          const channelLabels = [];
          if (data.sentEmail) channelLabels.push('email');
          if (data.sentInApp) channelLabels.push('in-app notification');
          toast.success(
            `Found ${data.newMatchesCount} new match${data.newMatchesCount === 1 ? '' : 'es'}${channelLabels.length ? ` — sent via ${channelLabels.join(' & ')}` : ''}!`
          );
          setPreviewSearch(data.savedSearch || item);
          setPreviewTab('all');
          setPreviewSort('newest');
          setPreviewMatches(Array.isArray(data.matches) ? data.matches : []);
          setPreviewTotalCount(data.totalMatches ?? (Array.isArray(data.matches) ? data.matches.length : 0));
          setPreviewNewCount(data.newMatchesCount);
        } else {
          toast.info(`No brand-new unalerted verified properties yet (${data.totalMatches} total match${data.totalMatches === 1 ? '' : 'es'}).`);
        }
      } else {
        toast.error(data.message || 'Failed to check search');
      }
    } catch {
      toast.error('Failed to check search');
    } finally {
      setCheckingId(null);
    }
  };

  const openEditModal = (item) => {
    const c = item.criteria || {};
    const ch = item.channels || { email: true, inApp: true };
    const qh = item.quietHours || { enabled: false, startHour: 22, endHour: 8 };
    setEditModalItem(item);
    setEditForm({
      name: item.name || '',
      frequency: item.frequency || 'daily',
      channelEmail: ch.email !== false,
      channelInApp: ch.inApp !== false,
      quietEnabled: Boolean(qh.enabled),
      searchTerm: c.searchTerm || '',
      city: c.city || '',
      state: c.state || '',
      location: c.location || '',
      type: c.type || 'all',
      minPrice: c.minPrice ?? '',
      maxPrice: c.maxPrice ?? '',
      bedrooms: c.bedrooms ?? '',
      bathrooms: c.bathrooms ?? '',
      minArea: c.minArea ?? '',
      propertyType: c.propertyType || '',
      parking: Boolean(c.parking),
      furnished: Boolean(c.furnished),
      offer: Boolean(c.offer)
    });
  };

  const handleSaveEditModal = async (e) => {
    e.preventDefault();
    if (!editModalItem || !editForm) return;
    if (!editForm.channelEmail && !editForm.channelInApp) {
      toast.error('Select at least one notification channel.');
      return;
    }
    setIsSavingEditModal(true);
    try {
      const payload = {
        name: editForm.name.trim() || editModalItem.name,
        frequency: editForm.frequency,
        channels: {
          email: editForm.channelEmail,
          inApp: editForm.channelInApp
        },
        quietHours: {
          enabled: editForm.frequency === 'instant' && editForm.channelEmail && editForm.quietEnabled,
          startHour: 22,
          endHour: 8
        },
        criteria: {
          searchTerm: editForm.searchTerm.trim(),
          city: editForm.city.trim(),
          state: editForm.state.trim(),
          location: (editForm.city || editForm.state || editForm.location || '').trim(),
          type: editForm.type,
          minPrice: editForm.minPrice !== '' ? Number(editForm.minPrice) : undefined,
          maxPrice: editForm.maxPrice !== '' ? Number(editForm.maxPrice) : undefined,
          bedrooms: editForm.bedrooms !== '' ? Number(editForm.bedrooms) : undefined,
          bathrooms: editForm.bathrooms !== '' ? Number(editForm.bathrooms) : undefined,
          minArea: editForm.minArea !== '' ? Number(editForm.minArea) : undefined,
          propertyType: editForm.propertyType.trim() || undefined,
          parking: editForm.parking,
          furnished: editForm.furnished,
          offer: editForm.offer
        }
      };

      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${editModalItem._id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedSearches(prev => prev.map(s => s._id === editModalItem._id ? data.savedSearch : s));
        setEditModalItem(null);
        setEditForm(null);
        toast.success('Search filters & alert settings updated');
      } else {
        toast.error(data.message || 'Failed to update saved search');
      }
    } catch {
      toast.error('Failed to update saved search');
    } finally {
      setIsSavingEditModal(false);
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

  const fetchPreviewMatches = async (item, tab = previewTab, sort = previewSort) => {
    if (!item) return;
    setLoadingMatches(true);
    try {
      const params = new URLSearchParams({
        limit: '12',
        sort,
        onlyNew: tab === 'new' ? 'true' : 'false'
      });
      const res = await authenticatedFetch(`${API_BASE_URL}/api/saved-searches/${item._id}/matches?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setPreviewMatches(Array.isArray(data.matches) ? data.matches : []);
        setPreviewTotalCount(data.total ?? 0);
        setPreviewNewCount(data.newCount ?? 0);
      } else {
        toast.error(data.message || 'Failed to load matching properties');
      }
    } catch {
      toast.error('Failed to load matching properties');
    } finally {
      setLoadingMatches(false);
    }
  };

  const handleOpenPreview = async (item) => {
    const initialTab = (item.newMatchCount || 0) > 0 ? 'new' : 'all';
    setPreviewSearch(item);
    setPreviewTab(initialTab);
    setPreviewSort('newest');
    setPreviewMatches([]);
    setPreviewTotalCount(item.matchCount ?? 0);
    setPreviewNewCount(item.newMatchCount ?? 0);
    await fetchPreviewMatches(item, initialTab, 'newest');
  };

  const stats = useMemo(() => {
    const activeCount = savedSearches.filter(s => s.isActive).length;
    const totalMatches = savedSearches.reduce((acc, s) => acc + (s.matchCount || 0), 0);
    const totalNew = savedSearches.reduce((acc, s) => acc + (s.newMatchCount || 0), 0);
    const totalAlertsSent = savedSearches.reduce((acc, s) => acc + (s.alertsSentCount || 0), 0);
    return {
      total: savedSearches.length,
      active: activeCount,
      paused: savedSearches.length - activeCount,
      totalMatches,
      totalNew,
      totalAlertsSent
    };
  }, [savedSearches]);

  const filteredSearches = useMemo(() => {
    const filtered = savedSearches.filter((item) => {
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
        (c.state || '').toLowerCase().includes(q) ||
        (c.propertyType || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    if (sortBy === 'matches') {
      sorted.sort((a, b) => (b.matchCount || 0) - (a.matchCount || 0));
    } else if (sortBy === 'new') {
      sorted.sort((a, b) => (b.newMatchCount || 0) - (a.newMatchCount || 0));
    } else if (sortBy === 'name') {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else {
      sorted.sort((a, b) => Number(Boolean(b.isActive)) - Number(Boolean(a.isActive)) || new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
    }
    return sorted;
  }, [savedSearches, statusFilter, queryFilter, sortBy]);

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
              <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">
                {stats.active}{' '}
                <span className="text-xs font-normal text-gray-500">
                  ({stats.paused} paused{stats.totalAlertsSent > 0 ? ` · ${stats.totalAlertsSent} sent` : ''})
                </span>
              </div>
            </div>
            <div className="rounded-xl p-4 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Matching Properties</span>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-2xl font-extrabold text-gray-900 dark:text-white">{stats.totalMatches}</span>
                {stats.totalNew > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300">
                    +{stats.totalNew} new
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Search, Sort & Status Filter Toolbar */}
          {savedSearches.length > 0 && (
            <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between mb-6">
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
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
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

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort saved searches"
                  className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="updated">Sort: Active &amp; Recent</option>
                  <option value="new">Sort: New Matches First</option>
                  <option value="matches">Sort: Most Matches</option>
                  <option value="name">Sort: Name (A–Z)</option>
                </select>

                {savedSearches.length > 1 && (
                  stats.active > 0 ? (
                    <button
                      type="button"
                      disabled={isBulkUpdating}
                      onClick={() => setBulkPauseConfirm(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors disabled:opacity-50"
                      title="Pause all search alerts"
                    >
                      <FaPauseCircle className="text-xs" />
                      <span>Pause All</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBulkUpdating}
                      onClick={() => handleBulkToggle(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors disabled:opacity-50"
                      title="Resume all search alerts"
                    >
                      <FaPlayCircle className="text-xs" />
                      <span>Resume All</span>
                    </button>
                  )
                )}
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
                const ch = item.channels || { email: true, inApp: true };
                const qh = item.quietHours || { enabled: false };
                const searchUrl = buildSearchUrlFromCriteria(c, isAdmin);
                const isEditing = editingId === item._id;
                const isBusy = updatingId === item._id;
                const isChecking = checkingId === item._id;
                const isHighlighted = highlightedId && highlightedId === item._id;

                return (
                  <div
                    key={item._id}
                    ref={(el) => { if (el) cardRefs.current[item._id] = el; }}
                    className={`rounded-2xl border p-5 flex flex-col justify-between transition-all duration-200 ${
                      isHighlighted
                        ? 'ring-2 ring-blue-500 border-blue-400 bg-blue-50/40 dark:bg-blue-950/20 shadow-lg'
                        : item.isActive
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
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-lg font-bold text-gray-900 dark:text-white truncate max-w-[260px] sm:max-w-xs">
                                {item.name || 'Saved Search'}
                              </h3>
                              {(item.newMatchCount || 0) > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                  {item.newMatchCount} New
                                </span>
                              )}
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
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span>Created {new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            {item.lastAlertSentAt && (
                              <span>· Last alert {new Date(item.lastAlertSentAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                            )}
                            {(item.alertsSentCount || 0) > 0 && (
                              <span>· {item.alertsSentCount} sent</span>
                            )}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            {ch.email !== false && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 dark:bg-blue-900/25 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-800/40">
                                <FaEnvelope className="text-[9px]" /> Email
                              </span>
                            )}
                            {ch.inApp !== false && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-50 dark:bg-indigo-900/25 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800/40">
                                <FaBell className="text-[9px]" /> In-App
                              </span>
                            )}
                            {item.frequency === 'instant' && qh.enabled && ch.email !== false && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-purple-50 dark:bg-purple-900/25 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-800/40" title="Overnight instant emails held 10 PM – 8 AM IST">
                                <FaMoon className="text-[9px]" /> Quiet Hours
                              </span>
                            )}
                          </div>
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
                        {c.minArea > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border border-teal-100 dark:border-teal-800/50">
                            <FaRulerCombined className="text-[10px]" /> {Number(c.minArea).toLocaleString('en-IN')}+ sq.ft
                          </span>
                        )}
                        {c.propertyType && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 border border-violet-100 dark:border-violet-800/50">
                            {c.propertyType}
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
                          <option value="instant">⚡ Instant</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                        </select>
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy || isChecking}
                          onClick={() => handleCheckNow(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold transition-colors disabled:opacity-50"
                          title="Scan for new verified matches & send alert now"
                        >
                          <FaSyncAlt className={`text-[10px] ${isChecking ? 'animate-spin' : ''}`} />
                          <span>{isChecking ? 'Checking' : 'Check Now'}</span>
                        </button>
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
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                          title="Edit filters & alert settings"
                        >
                          <FaSlidersH className="text-xs" />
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
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Matches for &ldquo;{previewSearch.name}&rdquo;
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {previewTab === 'new'
                    ? `Showing unalerted verified properties (${previewNewCount} new)`
                    : `Showing up to 12 available properties (${previewTotalCount} total)`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTab('all');
                      fetchPreviewMatches(previewSearch, 'all', previewSort);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                      previewTab === 'all'
                        ? 'bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    All ({previewTotalCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTab('new');
                      fetchPreviewMatches(previewSearch, 'new', previewSort);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                      previewTab === 'new'
                        ? 'bg-white dark:bg-gray-700 text-purple-600 dark:text-purple-400 shadow-sm'
                        : 'text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    New ({previewNewCount})
                  </button>
                </div>

                <select
                  value={previewSort}
                  onChange={(e) => {
                    const nextSort = e.target.value;
                    setPreviewSort(nextSort);
                    fetchPreviewMatches(previewSearch, previewTab, nextSort);
                  }}
                  aria-label="Sort preview matches"
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none"
                >
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>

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
                  {previewTab === 'new'
                    ? 'No unseen verified properties since your last alert. Switch to All Matches or wait for new listings!'
                    : 'No currently available listings match this search yet. Keep alerts active to be notified as soon as one is posted!'}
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

      {/* Full Edit Search Filters & Alert Settings Modal */}
      {editModalItem && editForm && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isSavingEditModal && setEditModalItem(null)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-800 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <FaSlidersH />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white">Edit Filters &amp; Alert Settings</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Refine matching criteria, frequency, and delivery channels</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingEditModal}
                onClick={() => setEditModalItem(null)}
                className="p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaveEditModal} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Search Name
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Alert Frequency
                  </label>
                  <select
                    value={editForm.frequency}
                    onChange={(e) => setEditForm(prev => ({ ...prev, frequency: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  >
                    <option value="instant">⚡ Instant (Real-time)</option>
                    <option value="daily">📬 Daily Digest (7 PM IST)</option>
                    <option value="weekly">📅 Weekly Roundup</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Keyword
                  </label>
                  <input
                    type="text"
                    value={editForm.searchTerm}
                    onChange={(e) => setEditForm(prev => ({ ...prev, searchTerm: e.target.value }))}
                    placeholder="e.g., Gated, Villa"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={editForm.city}
                    onChange={(e) => setEditForm(prev => ({ ...prev, city: e.target.value }))}
                    placeholder="e.g., Bengaluru"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={editForm.state}
                    onChange={(e) => setEditForm(prev => ({ ...prev, state: e.target.value }))}
                    placeholder="e.g., Karnataka"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Listing Type
                  </label>
                  <select
                    value={editForm.type}
                    onChange={(e) => setEditForm(prev => ({ ...prev, type: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  >
                    <option value="all">All (Rent &amp; Sale)</option>
                    <option value="rent">For Rent</option>
                    <option value="sale">For Sale</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Min Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.minPrice}
                    onChange={(e) => setEditForm(prev => ({ ...prev, minPrice: e.target.value }))}
                    placeholder="Any"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Max Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.maxPrice}
                    onChange={(e) => setEditForm(prev => ({ ...prev, maxPrice: e.target.value }))}
                    placeholder="Any"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Min BHK
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={editForm.bedrooms}
                    onChange={(e) => setEditForm(prev => ({ ...prev, bedrooms: e.target.value }))}
                    placeholder="Any"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Min Baths
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={editForm.bathrooms}
                    onChange={(e) => setEditForm(prev => ({ ...prev, bathrooms: e.target.value }))}
                    placeholder="Any"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Min Area (sq.ft)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editForm.minArea}
                    onChange={(e) => setEditForm(prev => ({ ...prev, minArea: e.target.value }))}
                    placeholder="Any"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1">
                    Property Style
                  </label>
                  <input
                    type="text"
                    value={editForm.propertyType}
                    onChange={(e) => setEditForm(prev => ({ ...prev, propertyType: e.target.value }))}
                    placeholder="Apartment, Villa..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                {[
                  { key: 'parking', label: 'Parking Included' },
                  { key: 'furnished', label: 'Furnished' },
                  { key: 'offer', label: 'Special Offer Only' }
                ].map((opt) => (
                  <label key={opt.key} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm[opt.key]}
                      onChange={(e) => setEditForm(prev => ({ ...prev, [opt.key]: e.target.checked }))}
                      className="rounded text-blue-600"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-3">
                <span className="block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Delivery Channels &amp; Quiet Hours
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${editForm.channelEmail ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/25 text-blue-700 dark:text-blue-300' : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'}`}>
                    <input
                      type="checkbox"
                      checked={editForm.channelEmail}
                      onChange={(e) => setEditForm(prev => ({ ...prev, channelEmail: e.target.checked }))}
                      className="rounded text-blue-600"
                    />
                    <FaEnvelope className="text-xs" />
                    <span>Send Email Alerts</span>
                  </label>
                  <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${editForm.channelInApp ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/25 text-indigo-700 dark:text-indigo-300' : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'}`}>
                    <input
                      type="checkbox"
                      checked={editForm.channelInApp}
                      onChange={(e) => setEditForm(prev => ({ ...prev, channelInApp: e.target.checked }))}
                      className="rounded text-indigo-600"
                    />
                    <FaBell className="text-xs" />
                    <span>Send In-App &amp; Push Alerts</span>
                  </label>
                </div>

                {editForm.frequency === 'instant' && editForm.channelEmail && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-purple-50/70 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.quietEnabled}
                      onChange={(e) => setEditForm(prev => ({ ...prev, quietEnabled: e.target.checked }))}
                      className="mt-0.5 rounded text-purple-600"
                    />
                    <span className="text-xs text-gray-700 dark:text-gray-300">
                      <strong className="block text-purple-700 dark:text-purple-300">Night Quiet Hours (10 PM – 8 AM IST)</strong>
                      Hold overnight instant emails until the daily cycle while still notifying silently in-app.
                    </span>
                  </label>
                )}
              </div>

              <div className="flex gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  disabled={isSavingEditModal}
                  onClick={() => setEditModalItem(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEditModal}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md disabled:opacity-60"
                >
                  {isSavingEditModal ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>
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
        message={`Pause automated alerts for "${pauseTarget?.name || 'this saved search'}"? You can resume alerts anytime.`}
        confirmText="Pause Alerts"
        cancelText="Keep Alerts On"
        confirmButtonColor="bg-amber-600 hover:bg-amber-700"
        headerIcon={FaBellSlash}
      />

      <ConfirmationModal
        isOpen={bulkPauseConfirm}
        onClose={() => setBulkPauseConfirm(false)}
        onConfirm={() => {
          setBulkPauseConfirm(false);
          handleBulkToggle(false);
        }}
        title="Pause All Search Alerts"
        message={`Pause alerts across all ${stats.active} active saved searches? You can resume individual searches or click Resume All anytime.`}
        confirmText="Pause All Alerts"
        cancelText="Cancel"
        confirmButtonColor="bg-amber-600 hover:bg-amber-700"
        headerIcon={FaBellSlash}
      />

      <ContactSupportWrapper />
    </div>
  );
}
