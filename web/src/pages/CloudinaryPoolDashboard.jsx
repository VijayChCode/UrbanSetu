import React, { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaCloud, FaSync, FaCheckCircle, FaTimesCircle, FaExclamationTriangle,
  FaArrowLeft, FaDatabase, FaChartBar, FaToggleOn, FaToggleOff,
  FaServer, FaClock, FaUpload, FaHdd, FaBolt, FaEye,
  FaHistory, FaChevronDown, FaChevronUp, FaCalendarAlt,
  FaSearch, FaSortAmountDown, FaFilter, FaPercentage,
  FaShieldAlt, FaMapMarkerAlt, FaDesktop, FaUser
} from 'react-icons/fa';
import { authenticatedFetch } from '../utils/auth';
import { usePageTitle } from '../hooks/usePageTitle';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from '../components/skeletons/PageSkeletonPrimitives';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const CLOUDINARY_POOL_STAGES = [
  'Connecting to multi-account Cloudinary pool...',
  'Reading storage credits, bandwidth & upload quotas...',
  'Aggregating monthly utilization metrics...',
];

// ─── Skeleton Components ─────────────────────────────────────────
const SkeletonPulse = ({ className = '' }) => (
  <Shimmer className={`rounded-lg ${className}`} />
);

const StatCardSkeleton = () => (
  <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-5 border border-gray-100 dark:border-gray-700">
    <div className="flex items-center justify-between mb-3">
      <SkeletonPulse className="h-4 w-24" />
      <SkeletonPulse className="h-9 w-9 rounded-xl" />
    </div>
    <SkeletonPulse className="h-8 w-16 mb-2" />
    <SkeletonPulse className="h-3 w-32" />
  </div>
);

const AccountCardSkeleton = () => (
  <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border border-gray-100 dark:border-gray-700">
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-3">
        <SkeletonPulse className="h-11 w-11 rounded-xl" />
        <div>
          <SkeletonPulse className="h-4 w-32 mb-2" />
          <SkeletonPulse className="h-3 w-20" />
        </div>
      </div>
      <SkeletonPulse className="h-6 w-20 rounded-full" />
    </div>
    <SkeletonPulse className="h-3 w-full rounded-full mb-4" />
    <div className="grid grid-cols-3 gap-3">
      <SkeletonPulse className="h-16 rounded-xl" />
      <SkeletonPulse className="h-16 rounded-xl" />
      <SkeletonPulse className="h-16 rounded-xl" />
    </div>
  </div>
);

// ─── Helper Components ───────────────────────────────────────────
const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

const formatTimeAgo = (date) => {
  if (!date) return 'Never';
  const now = new Date();
  const diff = Math.floor((now - new Date(date)) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

const CreditBar = ({ used, limit, percent }) => {
  const getBarColor = (p) => {
    if (p >= 90) return 'bg-red-500';
    if (p >= 75) return 'bg-orange-500';
    if (p >= 50) return 'bg-yellow-500';
    return 'bg-emerald-500';
  };

  return (
    <div className="w-full">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-gray-500 dark:text-gray-400">
          {typeof used === 'number' ? used.toFixed(1) : '0'} / {typeof limit === 'number' ? limit : '25'} credits
        </span>
        <span className={`font-semibold ${percent >= 90 ? 'text-red-500' : percent >= 75 ? 'text-orange-500' : 'text-emerald-500'}`}>
          {typeof percent === 'number' ? percent.toFixed(1) : '0'}%
        </span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${getBarColor(percent || 0)}`}
          style={{ width: `${Math.min(percent || 0, 100)}%` }}
        />
      </div>
    </div>
  );
};

// ─── Confirmation Modal ──────────────────────────────────────────
function ConfirmModal({ isOpen, title, message, confirmText, cancelText = 'Cancel', type = 'danger', onConfirm, onCancel }) {
  if (!isOpen) return null;

  const typeStyles = {
    danger: {
      icon: '⚠️',
      btn: 'bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white',
      border: 'border-red-200 dark:border-red-800',
      bg: 'bg-red-50 dark:bg-red-900/20',
    },
    warning: {
      icon: '🔄',
      btn: 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white',
      border: 'border-orange-200 dark:border-orange-800',
      bg: 'bg-orange-50 dark:bg-orange-900/20',
    },
    info: {
      icon: '✅',
      btn: 'bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white',
      border: 'border-emerald-200 dark:border-emerald-800',
      bg: 'bg-emerald-50 dark:bg-emerald-900/20',
    },
  };

  const style = typeStyles[type] || typeStyles.danger;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onCancel}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      {/* Modal */}
      <div
        className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 max-w-md w-full p-6 transform transition-all animate-[fadeIn_0.2s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`w-12 h-12 rounded-full ${style.bg} ${style.border} border flex items-center justify-center text-2xl mb-4 mx-auto`}>
          {style.icon}
        </div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white text-center mb-2">{title}</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6 leading-relaxed">{message}</p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-all"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-medium transition-all shadow-md hover:shadow-lg ${style.btn}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────
export default function CloudinaryPoolDashboard() {
  usePageTitle("Cloudinary Pool Dashboard - Infrastructure Monitor");

  const { currentUser } = useSelector((state) => state.user);
  const navigate = useNavigate();

  const [poolData, setPoolData] = useState(null);
  const [uploadSecurity, setUploadSecurity] = useState(null);
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchingRealUsage, setFetchingRealUsage] = useState(false);
  const [fetchingSingleAccount, setFetchingSingleAccount] = useState(null);
  const [togglingAccount, setTogglingAccount] = useState(null);
  const [resettingCounters, setResettingCounters] = useState(false);

  // Filter & Search state
  const [filterTab, setFilterTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('index');

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false, title: '', message: '', confirmText: '', type: 'danger', onConfirm: () => {},
  });
  const closeModal = () => setConfirmModal(prev => ({ ...prev, isOpen: false }));

  // Access guard
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'rootadmin') {
      toast.error('Access denied. Root admin only.');
      navigate('/admin/settings');
    }
  }, [currentUser, navigate]);

  // Fetch pool status
  const fetchPoolStatus = useCallback(async () => {
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/cloudinary/pool-status`);
      const data = await res.json();
      if (data.success) {
        setPoolData(data);
      } else {
        toast.error('Failed to fetch pool status');
      }
    } catch (err) {
      console.error('Error fetching pool status:', err);
      toast.error('Error fetching pool status');
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch upload rate limiting & abuse protection overview
  const fetchUploadSecurity = useCallback(async () => {
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/cloudinary/upload-security`);
      const data = await res.json();
      if (data.success) {
        setUploadSecurity(data);
      }
    } catch (err) {
      console.error('Error fetching upload security overview:', err);
    }
  }, []);

  useEffect(() => {
    fetchPoolStatus();
    fetchUploadSecurity();
  }, [fetchPoolStatus, fetchUploadSecurity]);

  // ─── Filtered & Sorted Accounts ────────────────────────────
  const filteredAccounts = React.useMemo(() => {
    if (!poolData?.accounts) return [];
    let list = [...poolData.accounts];

    // Filter by tab
    switch (filterTab) {
      case 'active':
        list = list.filter(a => a.isEnabled);
        break;
      case 'disabled':
        list = list.filter(a => !a.isEnabled);
        break;
      case 'nearLimit':
        list = list.filter(a => a.realCreditsUsedPercent >= 75);
        break;
      case 'errors':
        list = list.filter(a => a.failureCount > 0 || a.realUsageFetchError);
        break;
      default:
        break;
    }

    // Search by cloud name
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(a =>
        a.cloudName?.toLowerCase().includes(q) ||
        String(a.accountIndex).includes(q)
      );
    }

    // Sort
    switch (sortBy) {
      case 'creditsRemaining':
        list.sort((a, b) => (b.creditsRemaining ?? 0) - (a.creditsRemaining ?? 0));
        break;
      case 'smartHeavy':
        list.sort((a, b) => (b.smartHeavyScore ?? -1) - (a.smartHeavyScore ?? -1));
        break;
      case 'credits':
        list.sort((a, b) => (b.realCreditsUsedPercent || 0) - (a.realCreditsUsedPercent || 0));
        break;
      case 'uploads':
        list.sort((a, b) => b.monthlyUploadCount - a.monthlyUploadCount);
        break;
      case 'failures':
        list.sort((a, b) => b.failureCount - a.failureCount);
        break;
      case 'index':
      default:
        list.sort((a, b) => a.accountIndex - b.accountIndex);
        break;
    }

    return list;
  }, [poolData, filterTab, searchQuery, sortBy]);

  // ─── Additional Computed Stats ─────────────────────────────
  const extraStats = React.useMemo(() => {
    if (!poolData?.accounts || poolData.accounts.length === 0) return null;
    const accounts = poolData.accounts;
    const withRealData = accounts.filter(a => a.realUsageLastFetchedAt);
    const avgCredits = withRealData.length > 0
      ? withRealData.reduce((sum, a) => sum + (a.realCreditsUsedPercent || 0), 0) / withRealData.length
      : 0;
    const totalStorage = accounts.reduce((sum, a) => sum + (a.realStorageUsed || 0), 0);
    const nearLimit = accounts.filter(a => a.realCreditsUsedPercent >= 75).length;
    const totalFailures = accounts.reduce((sum, a) => sum + a.failureCount, 0);
    const totalCreditsRemaining = accounts
      .filter(a => a.isEnabled)
      .reduce((sum, a) => sum + (typeof a.creditsRemaining === 'number' ? a.creditsRemaining : 0), 0);

    return { avgCredits, totalStorage, nearLimit, totalFailures, totalCreditsRemaining };
  }, [poolData]);

  const FILTER_TABS = [
    { key: 'all', label: 'All', icon: FaServer },
    { key: 'active', label: 'Active', icon: FaCheckCircle },
    { key: 'disabled', label: 'Disabled', icon: FaTimesCircle },
    { key: 'nearLimit', label: 'Near Limit', icon: FaExclamationTriangle },
    { key: 'errors', label: 'Errors', icon: FaBolt },
  ];

  // Fetch real usage for ALL accounts
  const handleFetchAllRealUsage = async () => {
    setFetchingRealUsage(true);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/cloudinary/fetch-real-usage`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        await fetchPoolStatus(); // Refresh data
      } else {
        toast.error(data.message || 'Failed to fetch real usage');
      }
    } catch (err) {
      console.error('Error fetching real usage:', err);
      toast.error('Error fetching real usage from Cloudinary');
    } finally {
      setFetchingRealUsage(false);
    }
  };

  // Fetch real usage for a SINGLE account
  const handleFetchSingleUsage = async (accountIndex) => {
    setFetchingSingleAccount(accountIndex);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/cloudinary/${accountIndex}/fetch-usage`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Updated usage for account ${accountIndex}`);
        await fetchPoolStatus();
      } else {
        toast.error(data.message || 'Failed to fetch usage');
      }
    } catch (err) {
      toast.error('Error fetching account usage');
    } finally {
      setFetchingSingleAccount(null);
    }
  };

  // Toggle account enabled/disabled (with confirmation)
  const handleToggleAccount = (accountIndex, currentEnabled) => {
    const account = poolData?.accounts?.find(a => a.accountIndex === accountIndex);
    const cloudName = account?.cloudName || `Account #${accountIndex}`;

    setConfirmModal({
      isOpen: true,
      title: currentEnabled ? 'Disable Account?' : 'Enable Account?',
      message: currentEnabled
        ? `This will remove "${cloudName}" from the upload rotation pool. No new uploads will use this account. Existing uploaded files will still be accessible.`
        : `This will add "${cloudName}" back to the upload rotation pool. New uploads may be routed to this account.`,
      confirmText: currentEnabled ? 'Yes, Disable' : 'Yes, Enable',
      type: currentEnabled ? 'danger' : 'info',
      onConfirm: async () => {
        closeModal();
        setTogglingAccount(accountIndex);
        try {
          const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/cloudinary/${accountIndex}/toggle`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              enabled: !currentEnabled,
              note: `Manually ${!currentEnabled ? 'enabled' : 'disabled'} by ${currentUser.username}`,
            }),
          });
          const data = await res.json();
          if (data.success) {
            toast.success(data.message);
            await fetchPoolStatus();
          } else {
            toast.error(data.message);
          }
        } catch (err) {
          toast.error('Error toggling account');
        } finally {
          setTogglingAccount(null);
        }
      },
    });
  };

  // Reset monthly counters (with confirmation)
  const handleResetMonthly = () => {
    setConfirmModal({
      isOpen: true,
      title: 'Reset Monthly Counters?',
      message: 'This will archive current month stats to history, reset all monthly upload counters to zero, and re-enable any auto-disabled accounts. This action cannot be undone.',
      confirmText: 'Yes, Reset All',
      type: 'warning',
      onConfirm: async () => {
        closeModal();
        setResettingCounters(true);
        try {
          const res = await authenticatedFetch(`${API_BASE_URL}/api/admin/cloudinary/reset-monthly`, {
            method: 'POST',
          });
          const data = await res.json();
          if (data.success) {
            toast.success(data.message);
            await fetchPoolStatus();
          } else {
            toast.error(data.message);
          }
        } catch (err) {
          toast.error('Error resetting counters');
        } finally {
          setResettingCounters(false);
        }
      },
    });
  };

  if (currentUser?.role !== 'rootadmin') return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-purple-50/20 dark:from-gray-900 dark:via-gray-900 dark:to-gray-900 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">

        {/* ─── Header ─────────────────────────────────────────── */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/admin/settings')}
            className="flex items-center text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors mb-4 group"
          >
            <FaArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
            Back to Settings
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl shadow-lg">
                  <FaCloud className="w-6 h-6 text-white" />
                </div>
                Cloudinary Pool Dashboard
              </h1>
              <p className="text-gray-500 dark:text-gray-400 mt-1">
                Smart dynamic media-aware cloud mapping & usage monitoring
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleFetchAllRealUsage}
                disabled={fetchingRealUsage}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all duration-300 shadow-md hover:shadow-lg transform hover:scale-105 ${
                  fetchingRealUsage
                    ? 'bg-blue-600/80 cursor-not-allowed text-white'
                    : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white'
                }`}
              >
                {fetchingRealUsage ? (
                  <UrbanSetuSpinner size="xs" isBright={true} />
                ) : (
                  <FaSync className="w-3.5 h-3.5" />
                )}
                {fetchingRealUsage ? 'Fetching...' : 'Check All Accounts'}
              </button>

              <button
                onClick={handleResetMonthly}
                disabled={resettingCounters}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-all duration-300 shadow-md hover:shadow-lg transform hover:scale-105 ${
                  resettingCounters
                    ? 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed text-gray-500'
                    : 'bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white'
                }`}
              >
                <FaDatabase className={`w-3.5 h-3.5 ${resettingCounters ? 'animate-pulse' : ''}`} />
                {resettingCounters ? 'Resetting...' : 'Reset Monthly'}
              </button>

              <button
                onClick={() => {
                  fetchPoolStatus();
                  fetchUploadSecurity();
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all shadow-md"
              >
                <FaEye className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {/* ─── Summary Cards ──────────────────────────────────── */}
        {loading ? (
          <>
            <SkeletonStyles />
            <SkeletonStatusBanner
              stages={CLOUDINARY_POOL_STAGES}
              theme="blue"
              label="Media Pool"
              subtitle="Cloud storage cluster health"
              compact={true}
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
              {[...Array(6)].map((_, i) => <StatCardSkeleton key={i} />)}
            </div>
          </>
        ) : poolData?.summary ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            <StatCard
              title="Total Accounts"
              value={poolData.summary.totalAccounts}
              icon={FaServer}
              color="blue"
            />
            <StatCard
              title="Enabled"
              value={poolData.summary.enabledAccounts}
              icon={FaCheckCircle}
              color="emerald"
            />
            <StatCard
              title="Disabled"
              value={poolData.summary.disabledAccounts}
              icon={FaTimesCircle}
              color="red"
            />
            <StatCard
              title="Uploads (Month)"
              value={poolData.summary.totalUploadsThisMonth}
              icon={FaUpload}
              color="purple"
            />
            <StatCard
              title="Uploads (All)"
              value={poolData.summary.totalUploadsAllTime}
              icon={FaChartBar}
              color="indigo"
            />
            <StatCard
              title="Bandwidth (Month)"
              value={formatBytes(poolData.summary.totalBytesThisMonth)}
              icon={FaHdd}
              color="teal"
              isText
            />
          </div>
        ) : null}

        {/* ─── Extra Stats Row (Real Usage) ────────────────────── */}
        {!loading && extraStats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-8">
            <StatCard
              title="Credits Remaining"
              value={extraStats.totalCreditsRemaining.toFixed(1)}
              icon={FaCloud}
              color="emerald"
              isText
            />
            <StatCard
              title="Avg Credits Used"
              value={`${extraStats.avgCredits.toFixed(1)}%`}
              icon={FaPercentage}
              color="purple"
              isText
            />
            <StatCard
              title="Total Storage"
              value={formatBytes(extraStats.totalStorage)}
              icon={FaHdd}
              color="blue"
              isText
            />
            <StatCard
              title="Near Limit (75%+)"
              value={extraStats.nearLimit}
              icon={FaExclamationTriangle}
              color={extraStats.nearLimit > 0 ? 'red' : 'emerald'}
            />
            <StatCard
              title="Total Failures"
              value={extraStats.totalFailures}
              icon={FaBolt}
              color={extraStats.totalFailures > 0 ? 'red' : 'emerald'}
            />
          </div>
        )}

        {/* ─── Upload Rate Limiting & Abuse Protection ─────────── */}
        {!loading && uploadSecurity && (
          <div className="mb-8 bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSecurityPanel(prev => !prev)}
              className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  uploadSecurity.stats?.blockedLast24h > 0
                    ? 'bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400'
                    : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                }`}>
                  <FaShieldAlt className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    Upload Rate Limiting & Abuse Protection
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                      {uploadSecurity.windowMinutes || 15}m Window
                    </span>
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Dual IP + User quota guard across media, video signatures, and direct-upload controls
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  uploadSecurity.stats?.blockedLast24h > 0
                    ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                    : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                }`}>
                  {uploadSecurity.stats?.blockedLast24h || 0} blocked (24h)
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                  {uploadSecurity.stats?.uniqueBlockedIPs24h || 0} flagged IPs
                </span>
                {showSecurityPanel ? (
                  <FaChevronUp className="text-gray-400 w-3.5 h-3.5" />
                ) : (
                  <FaChevronDown className="text-gray-400 w-3.5 h-3.5" />
                )}
              </div>
            </button>

            {showSecurityPanel && (
              <div className="border-t border-gray-100 dark:border-gray-700 p-5 space-y-5">
                {/* 24h KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-100 dark:border-gray-600/50">
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">Allowed (24h)</p>
                    <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                      {uploadSecurity.stats?.allowedLast24h || 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-100 dark:border-gray-600/50">
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">Blocked (24h)</p>
                    <p className={`text-xl font-bold mt-1 ${
                      uploadSecurity.stats?.blockedLast24h > 0 ? 'text-red-600 dark:text-red-400' : 'text-gray-800 dark:text-gray-200'
                    }`}>
                      {uploadSecurity.stats?.blockedLast24h || 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-100 dark:border-gray-600/50">
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">Flagged IPs (24h)</p>
                    <p className={`text-xl font-bold mt-1 ${
                      uploadSecurity.stats?.uniqueBlockedIPs24h > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-800 dark:text-gray-200'
                    }`}>
                      {uploadSecurity.stats?.uniqueBlockedIPs24h || 0}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-700/40 border border-gray-100 dark:border-gray-600/50">
                    <p className="text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">Active IPs ({uploadSecurity.windowMinutes || 15}m)</p>
                    <p className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                      {uploadSecurity.stats?.activeHotspots15m || 0}
                    </p>
                  </div>
                </div>

                {/* Configured Quotas */}
                {uploadSecurity.limits && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2.5">
                      Active {uploadSecurity.windowMinutes || 15}-Minute Quotas (Root Admin Bypassed)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {Object.entries(uploadSecurity.limits).map(([bucketKey, cfg]) => (
                        <div
                          key={bucketKey}
                          className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40"
                        >
                          <p className="text-sm font-bold text-gray-900 dark:text-white mb-2">
                            {cfg.label || bucketKey}
                          </p>
                          <div className="space-y-1 text-xs text-gray-600 dark:text-gray-300">
                            {['public', 'user', 'admin'].map((roleKey) => {
                              const r = cfg[roleKey];
                              if (!r) return null;
                              return (
                                <div key={roleKey} className="flex justify-between gap-2">
                                  <span className="capitalize text-gray-500 dark:text-gray-400">{roleKey}</span>
                                  <span className="font-semibold">
                                    {r.maxFiles} {bucketKey === 'control' ? 'reqs' : 'files'}
                                    {r.maxBytes > 0 ? ` / ${formatBytes(r.maxBytes)}` : ''}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Active Hotspots (Last 15 min) */}
                {uploadSecurity.activeHotspots?.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2.5">
                      Active Uploaders (Last {uploadSecurity.windowMinutes || 15}m)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {uploadSecurity.activeHotspots.map((spot, idx) => (
                        <div
                          key={`${spot.ip}-${spot.bucket}-${idx}`}
                          className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/40"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-mono text-xs font-bold text-gray-900 dark:text-white">{spot.ip}</span>
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                              {spot.bucket}
                            </span>
                          </div>
                          <div className="text-[11px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center gap-x-3 gap-y-0.5 mb-2">
                            <span className="flex items-center gap-1"><FaUser className="w-2.5 h-2.5" />{spot.username} ({spot.role})</span>
                            <span className="flex items-center gap-1"><FaMapMarkerAlt className="w-2.5 h-2.5" />{spot.location}</span>
                          </div>
                          <div className="flex justify-between text-[11px] font-medium text-gray-700 dark:text-gray-300 mb-1">
                            <span>{spot.files} {spot.bucket === 'control' ? 'reqs' : 'files'}{spot.bytes > 0 ? ` • ${formatBytes(spot.bytes)}` : ''}</span>
                            <span>{spot.unlimited ? 'Unlimited' : `${spot.utilizationPct}%`}</span>
                          </div>
                          {!spot.unlimited && (
                            <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  spot.utilizationPct >= 90
                                    ? 'bg-red-500'
                                    : spot.utilizationPct >= 65
                                      ? 'bg-amber-500'
                                      : 'bg-blue-500'
                                }`}
                                style={{ width: `${Math.min(100, spot.utilizationPct)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recent Blocked Attempts Table */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2.5">
                    Recent Blocked Attempts (Last 24h)
                  </h3>
                  {uploadSecurity.recentBlocked?.length > 0 ? (
                    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                          <tr>
                            <th className="px-3 py-2.5 font-semibold">IP & Location</th>
                            <th className="px-3 py-2.5 font-semibold">User / Role</th>
                            <th className="px-3 py-2.5 font-semibold">Device</th>
                            <th className="px-3 py-2.5 font-semibold">Bucket / Endpoint</th>
                            <th className="px-3 py-2.5 font-semibold">Reason</th>
                            <th className="px-3 py-2.5 font-semibold">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-700 bg-white dark:bg-gray-800/50">
                          {uploadSecurity.recentBlocked.map((evt, idx) => (
                            <tr key={evt._id || idx} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                              <td className="px-3 py-2.5">
                                <div className="font-mono font-semibold text-gray-900 dark:text-white">{evt.ip}</div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                  <FaMapMarkerAlt className="w-2.5 h-2.5" />
                                  {evt.location || 'Unknown'}
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-medium text-gray-900 dark:text-white">{evt.username || 'Anonymous'}</div>
                                <div className="text-[11px] text-gray-500 dark:text-gray-400 capitalize">{evt.role}</div>
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                                <div className="flex items-center gap-1.5">
                                  <FaDesktop className="w-3 h-3 text-gray-400 shrink-0" />
                                  <span className="truncate max-w-[180px]" title={evt.device}>{evt.device || 'Unknown'}</span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 mb-0.5">
                                  {evt.bucket}
                                </span>
                                <div className="font-mono text-[10px] text-gray-500 dark:text-gray-400">{evt.endpoint}</div>
                              </td>
                              <td className="px-3 py-2.5 text-red-600 dark:text-red-400 font-medium">
                                {evt.reason || 'limit_exceeded'}
                              </td>
                              <td className="px-3 py-2.5 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                                {formatTimeAgo(evt.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 text-center text-xs text-gray-500 dark:text-gray-400">
                      No upload requests were blocked in the last 24 hours.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── Fetching Real Usage Overlay ─────────────────────── */}
        {fetchingRealUsage && (
          <div className="mb-6 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex items-center gap-4 backdrop-blur-sm shadow-md transition-all">
            <UrbanSetuSpinner size="md" isBright={true} />
            <div>
              <p className="font-semibold text-blue-900 dark:text-blue-200 text-sm sm:text-base">
                Fetching real usage from Cloudinary API...
              </p>
              <p className="text-xs sm:text-sm text-blue-700 dark:text-blue-400">
                Checking credit usage, bandwidth, and storage for all accounts. This may take a moment.
              </p>
            </div>
          </div>
        )}

        {/* ─── Filter Tabs + Search + Sort ─────────────────────── */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700 p-4 mb-6">
          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-2 mb-4">
            {FILTER_TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = filterTab === tab.key;
              const count = tab.key === 'all'
                ? poolData?.accounts?.length || 0
                : tab.key === 'active'
                  ? poolData?.accounts?.filter(a => a.isEnabled).length || 0
                  : tab.key === 'disabled'
                    ? poolData?.accounts?.filter(a => !a.isEnabled).length || 0
                    : tab.key === 'nearLimit'
                      ? poolData?.accounts?.filter(a => a.realCreditsUsedPercent >= 75).length || 0
                      : poolData?.accounts?.filter(a => a.failureCount > 0 || a.realUsageFetchError).length || 0;
              return (
                <button
                  key={tab.key}
                  onClick={() => setFilterTab(tab.key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 shadow-sm'
                      : 'bg-gray-50 dark:bg-gray-700/50 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {tab.label}
                  <span className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-blue-200 dark:bg-blue-800 text-blue-800 dark:text-blue-200'
                      : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + Sort Row */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 w-3.5 h-3.5" />
              <input
                type="text"
                placeholder="Search by cloud name or account index..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="flex items-center gap-2">
              <FaSortAmountDown className="text-gray-400 w-3.5 h-3.5" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="index">Sort by Index</option>
                <option value="creditsRemaining">Sort by Credits Remaining</option>
                <option value="smartHeavy">Sort by Heavy Media Priority</option>
                <option value="credits">Sort by Credits Used</option>
                <option value="uploads">Sort by Monthly Uploads</option>
                <option value="failures">Sort by Failures</option>
              </select>
            </div>
          </div>
        </div>

        {/* ─── Account Cards ──────────────────────────────────── */}
        <div className="mb-4">
          <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <FaDatabase className="text-blue-500" />
            Account Details
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Showing {filteredAccounts.length} of {poolData?.accounts?.length || 0} account(s)
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[...Array(4)].map((_, i) => <AccountCardSkeleton key={i} />)}
          </div>
        ) : filteredAccounts.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredAccounts.map((account) => (
              <AccountCard
                key={account.accountIndex}
                account={account}
                onToggle={handleToggleAccount}
                onFetchUsage={handleFetchSingleUsage}
                isToggling={togglingAccount === account.accountIndex}
                isFetchingUsage={fetchingSingleAccount === account.accountIndex}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            {poolData?.accounts?.length > 0 ? (
              <>
                <FaFilter className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-500 dark:text-gray-400 mb-2">
                  No accounts match your filters
                </h3>
                <p className="text-gray-400 dark:text-gray-500 mb-4">
                  Try changing the filter or search query
                </p>
                <button
                  onClick={() => { setFilterTab('all'); setSearchQuery(''); setSortBy('index'); }}
                  className="px-4 py-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg text-sm font-medium hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                >
                  Clear Filters
                </button>
              </>
            ) : (
              <>
                <FaCloud className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-500 dark:text-gray-400 mb-2">
                  No Cloudinary Accounts Found
                </h3>
                <p className="text-gray-400 dark:text-gray-500 max-w-md mx-auto">
                  Add CLOUDINARY_POOL_0_CLOUD_NAME, CLOUDINARY_POOL_0_API_KEY, and CLOUDINARY_POOL_0_API_SECRET
                  environment variables to configure the pool.
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* ─── Confirmation Modal ─────────────────────────────── */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        type={confirmModal.type}
        onConfirm={confirmModal.onConfirm}
        onCancel={closeModal}
      />
    </div>
  );
}

// ─── Stat Card Component ─────────────────────────────────────────
function StatCard({ title, value, icon: Icon, color, isText = false }) {
  const colorMap = {
    blue: 'from-blue-500 to-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30',
    emerald: 'from-emerald-500 to-emerald-600 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30',
    red: 'from-red-500 to-red-600 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30',
    purple: 'from-purple-500 to-purple-600 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30',
    indigo: 'from-indigo-500 to-indigo-600 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30',
    teal: 'from-teal-500 to-teal-600 text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/30',
  };

  const colors = colorMap[color] || colorMap.blue;
  const [bg, textColor, iconBg] = [
    colors.split(' ').slice(0, 2).join(' '),
    colors.split(' ').slice(2, 4).join(' '),
    colors.split(' ').slice(4).join(' '),
  ];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-5 border border-gray-100 dark:border-gray-700 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-lg ${iconBg}`}>
          <Icon className={`w-4 h-4 ${textColor}`} />
        </div>
      </div>
      <p className={`text-2xl font-bold text-gray-900 dark:text-white ${isText ? 'text-lg' : ''}`}>
        {value}
      </p>
    </div>
  );
}

// ─── Account Card Component ──────────────────────────────────────
function AccountCard({ account, onToggle, onFetchUsage, isToggling, isFetchingUsage }) {
  const [showHistory, setShowHistory] = useState(false);
  const hasRealData = !!account.realUsageLastFetchedAt;
  const isNearLimit = account.realCreditsUsedPercent >= 75;
  const isOverLimit = account.realCreditsUsedPercent >= 90;
  const historyList = account.monthlyHistory || [];

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg border transition-all duration-300 hover:shadow-xl ${
      !account.isEnabled
        ? 'border-red-200 dark:border-red-800/50 opacity-75'
        : isOverLimit
          ? 'border-red-300 dark:border-red-700'
          : isNearLimit
            ? 'border-orange-200 dark:border-orange-800/50'
            : 'border-gray-100 dark:border-gray-700'
    }`}>
      {/* Header */}
      <div className="p-5 pb-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ${
              !account.isEnabled
                ? 'bg-gray-400 dark:bg-gray-600'
                : account.isFallback || account.accountIndex === -1
                  ? 'bg-gradient-to-br from-amber-500 to-orange-600'
                  : isOverLimit
                    ? 'bg-gradient-to-br from-red-500 to-red-600'
                    : isNearLimit
                      ? 'bg-gradient-to-br from-orange-500 to-orange-600'
                      : 'bg-gradient-to-br from-blue-500 to-purple-600'
            }`}>
              {account.isFallback || account.accountIndex === -1 ? 'F' : account.accountIndex}
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">
                {account.cloudName}
              </h3>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                {account.isFallback || account.accountIndex === -1
                  ? '⭐ Fallback Account'
                  : `Account #${account.accountIndex}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {account.isEnabled && account.routingTier && account.routingTier !== 'disabled' && (
              <span
                title={`Smart scores — Heavy/Video: ${account.smartHeavyScore ?? '--'}% (#${account.smartHeavyRank ?? '-'}) | Light/Image: ${account.smartLightScore ?? '--'}% (#${account.smartLightRank ?? '-'})`}
                className={`px-2 py-1 rounded-full text-[11px] font-semibold ${
                  account.routingTier === 'heavy_priority'
                    ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300'
                    : account.routingTier === 'balanced'
                      ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                      : account.routingTier === 'light_only'
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                }`}
              >
                {account.routingTier === 'heavy_priority'
                  ? '⚡ Heavy / Video Priority'
                  : account.routingTier === 'balanced'
                    ? '⚖️ Balanced Media'
                    : account.routingTier === 'light_only'
                      ? '🪶 Light Media Only'
                      : '⚠️ Critical Reserve'}
              </span>
            )}
            {/* Status badge */}
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              !account.isEnabled
                ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
            }`}>
              {account.isEnabled ? '● Active' : '○ Disabled'}
            </span>
          </div>
        </div>

        {/* Credit Usage Bar */}
        {hasRealData ? (
          <>
            <CreditBar
              used={account.realCreditsUsed}
              limit={account.realCreditsLimit}
              percent={account.realCreditsUsedPercent}
            />
            <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400 mt-1.5">
              <span>
                Remaining:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {typeof account.creditsRemaining === 'number' ? account.creditsRemaining.toFixed(1) : '—'} cr
                </strong>
              </span>
              {account.isEnabled && account.smartHeavyScore !== null && (
                <span>
                  Smart Fit: <strong>Heavy #{account.smartHeavyRank} ({account.smartHeavyScore}%)</strong> · <strong>Light #{account.smartLightRank} ({account.smartLightScore}%)</strong>
                </span>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-gray-500 py-1">
            <FaClock className="w-3 h-3" />
            No real usage data yet — click "Check" to fetch from Cloudinary
          </div>
        )}
      </div>

      {/* Stats Grid */}
      <div className="p-5 pt-4">
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Month Uploads</p>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{account.monthlyUploadCount}</p>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">All-Time Uploads</p>
            <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{account.uploadCount}</p>
          </div>
          <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3 text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Failures</p>
            <p className={`text-lg font-bold ${account.failureCount > 0 ? 'text-red-500' : 'text-gray-900 dark:text-white'}`}>
              {account.failureCount}
            </p>
          </div>
        </div>

        {/* Real Usage Details (if available) */}
        {hasRealData && (
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2.5">
              <p className="text-[10px] text-blue-500 dark:text-blue-400 font-medium uppercase tracking-wider">Bandwidth (Month)</p>
              <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">
                {formatBytes(account.realBandwidthUsed)}
                {account.realBandwidthLimit > 0 && (
                  <span className="text-[10px] text-blue-400 dark:text-blue-500 ml-1">
                    / {formatBytes(account.realBandwidthLimit)}
                  </span>
                )}
              </p>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-2.5">
              <p className="text-[10px] text-purple-500 dark:text-purple-400 font-medium uppercase tracking-wider">Storage (Total)</p>
              <p className="text-sm font-semibold text-purple-800 dark:text-purple-200">
                {formatBytes(account.realStorageUsed)}
                {account.realStorageLimit > 0 && (
                  <span className="text-[10px] text-purple-400 dark:text-purple-500 ml-1">
                    / {formatBytes(account.realStorageLimit)}
                  </span>
                )}
              </p>
            </div>
          </div>
        )}

        {/* Meta info */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400 dark:text-gray-500 mb-4">
          <span className="flex items-center gap-1">
            <FaUpload className="w-2.5 h-2.5" />
            Last Upload: {formatTimeAgo(account.lastUploadAt)}
          </span>
          <span className="flex items-center gap-1">
            <FaHdd className="w-2.5 h-2.5" />
            All-Time Data: {formatBytes(account.totalBytesUploaded)}
          </span>
          {hasRealData && (
            <span className="flex items-center gap-1">
              <FaSync className="w-2.5 h-2.5" />
              Checked: {formatTimeAgo(account.realUsageLastFetchedAt)}
            </span>
          )}
          {account.realUsageFetchError && (
            <span className="flex items-center gap-1 text-red-400">
              <FaExclamationTriangle className="w-2.5 h-2.5" />
              Fetch error: {account.realUsageFetchError}
            </span>
          )}
        </div>

        {/* Monthly History Collapsible Toggle */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-700/40 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-300 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <FaHistory className="text-blue-500" />
              Monthly History Records ({historyList.length})
            </span>
            {showHistory ? <FaChevronUp className="w-3 h-3" /> : <FaChevronDown className="w-3 h-3" />}
          </button>

          {showHistory && (
            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-900/40 border border-gray-100 dark:border-gray-700/50 rounded-lg">
              {historyList.length === 0 ? (
                <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-2">
                  No past months archived yet. Records will be saved automatically upon each monthly reset.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {historyList.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-white dark:bg-gray-800 rounded border border-gray-100 dark:border-gray-700 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400">
                          <FaCalendarAlt className="w-2.5 h-2.5" />
                          {item.month}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-gray-600 dark:text-gray-300">
                        <span><strong>{item.uploadCount}</strong> uploads</span>
                        <span><strong>{formatBytes(item.bytesUploaded)}</strong></span>
                        {typeof item.realCreditsUsed === 'number' && item.realCreditsUsed > 0 && (
                          <span className="text-purple-600 dark:text-purple-400">
                            {item.realCreditsUsed.toFixed(1)} credits
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Last failure message */}
        {account.lastFailureMessage && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-2.5 mb-4">
            <p className="text-xs text-red-600 dark:text-red-300">
              <FaExclamationTriangle className="inline w-3 h-3 mr-1" />
              Last failure: {account.lastFailureMessage}
            </p>
            {account.lastFailureAt && (
              <p className="text-[10px] text-red-400 dark:text-red-500 mt-0.5">
                {formatTimeAgo(account.lastFailureAt)}
              </p>
            )}
          </div>
        )}

        {/* Notes */}
        {account.notes && (
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-2.5 mb-4">
            <p className="text-xs text-yellow-700 dark:text-yellow-300">
              📝 {account.notes}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
          <button
            onClick={() => onFetchUsage(account.accountIndex)}
            disabled={isFetchingUsage}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isFetchingUsage
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 cursor-not-allowed border border-blue-200 dark:border-blue-800'
                : 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50'
            }`}
          >
            {isFetchingUsage ? (
              <UrbanSetuSpinner size="xs" isBright={true} />
            ) : (
              <FaSync className="w-3 h-3" />
            )}
            {isFetchingUsage ? 'Checking...' : 'Check Status'}
          </button>

          <button
            onClick={() => onToggle(account.accountIndex, account.isEnabled)}
            disabled={isToggling}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isToggling
                ? 'bg-gray-100 dark:bg-gray-700 text-gray-400 cursor-not-allowed'
                : account.isEnabled
                  ? 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50'
                  : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
            }`}
          >
            {isToggling ? (
              <FaBolt className="w-3 h-3 animate-pulse" />
            ) : account.isEnabled ? (
              <FaToggleOff className="w-3 h-3" />
            ) : (
              <FaToggleOn className="w-3 h-3" />
            )}
            {isToggling ? 'Updating...' : account.isEnabled ? 'Disable' : 'Enable'}
          </button>
        </div>
      </div>
    </div>
  );
}
