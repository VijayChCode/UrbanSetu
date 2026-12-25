import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FaStar, FaUser, FaHome, FaSearch, FaTimes, FaCheckCircle, FaClock, FaSync, FaFileAlt, FaMapMarkerAlt } from 'react-icons/fa';
import { usePageTitle } from '../hooks/usePageTitle';
import RatingForm from '../components/ratings/RatingForm';
import RatingDisplay from '../components/ratings/RatingDisplay';
import UserRentalRatingsSkeleton from '../components/skeletons/UserRentalRatingsSkeleton';
import { authenticatedFetch } from '../utils/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  return entity._id?.toString() || entity.id?.toString() || null;
};

const formatListingAddress = (listing) => {
  if (!listing) return '';
  if (listing.address && listing.address.trim()) return listing.address.trim();
  const parts = [
    listing.propertyNumber,
    listing.landmark,
    listing.city,
    listing.district,
    listing.state,
    listing.pincode
  ].filter((part) => typeof part === 'string' && part.trim());
  return parts.join(', ');
};

const formatRent = (amount) => {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return `₹${numeric.toLocaleString('en-IN')}/month`;
};

export default function RentalRatings() {
  usePageTitle("Rental Ratings - UrbanSetu");

  const { currentUser } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();

  const [ratings, setRatings] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contractsLoaded, setContractsLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);
  const [showRatingForm, setShowRatingForm] = useState(false);
  const [ratingRole, setRatingRole] = useState(null); // 'tenant' or 'landlord'
  const [showRatingDisplay, setShowRatingDisplay] = useState(false);
  const [selectedRating, setSelectedRating] = useState(null);
  const handledDeepLinkRef = useRef('');
  const [filters, setFilters] = useState({
    role: 'all', // 'all', 'tenant', 'landlord'
    status: 'all', // 'all', 'pending_action', 'partial', 'complete'
    search: ''
  });

  const currentUserId = getEntityId(currentUser);

  const buildEnrichedContract = useCallback((ratingOrContract, fallbackContract = null) => {
    const isRating = Boolean(ratingOrContract && (ratingOrContract.ratingId || ratingOrContract.tenantToLandlordRating || ratingOrContract.landlordToTenantRating));
    const ratingObj = isRating ? ratingOrContract : null;
    const rawContract = isRating
      ? (ratingObj.contractId && typeof ratingObj.contractId === 'object' ? ratingObj.contractId : {})
      : (ratingOrContract && typeof ratingOrContract === 'object' ? ratingOrContract : {});

    const targetId = getEntityId(rawContract) || getEntityId(fallbackContract) || (isRating ? getEntityId(ratingObj.contractId) : null);
    const matchedFromList = targetId
      ? contracts.find(c => getEntityId(c) === targetId || c.contractId === targetId)
      : null;

    const fallbackObj = fallbackContract && typeof fallbackContract === 'object' ? fallbackContract : {};

    const listingObj = {
      ...(matchedFromList?.listingId && typeof matchedFromList.listingId === 'object' ? matchedFromList.listingId : {}),
      ...(fallbackObj.listingId && typeof fallbackObj.listingId === 'object' ? fallbackObj.listingId : {}),
      ...(rawContract.listingId && typeof rawContract.listingId === 'object' ? rawContract.listingId : {})
    };

    return {
      ...(matchedFromList || {}),
      ...fallbackObj,
      ...rawContract,
      _id: targetId,
      contractId: rawContract.contractId || fallbackObj.contractId || matchedFromList?.contractId,
      lockedRentAmount: rawContract.lockedRentAmount ?? fallbackObj.lockedRentAmount ?? matchedFromList?.lockedRentAmount,
      listingId: Object.keys(listingObj).length > 0 ? listingObj : (rawContract.listingId || fallbackObj.listingId || matchedFromList?.listingId),
      tenantId: (ratingObj?.tenantId && typeof ratingObj.tenantId === 'object' ? ratingObj.tenantId : null) ||
        (matchedFromList?.tenantId && typeof matchedFromList.tenantId === 'object' ? matchedFromList.tenantId : null) ||
        rawContract.tenantId || fallbackObj.tenantId,
      landlordId: (ratingObj?.landlordId && typeof ratingObj.landlordId === 'object' ? ratingObj.landlordId : null) ||
        (matchedFromList?.landlordId && typeof matchedFromList.landlordId === 'object' ? matchedFromList.landlordId : null) ||
        rawContract.landlordId || fallbackObj.landlordId
    };
  }, [contracts]);

  const fetchRatings = useCallback(async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }
      // Fetch all ratings, apply filters client-side
      const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/ratings`);
      const data = await res.json();
      if (res.ok && data.success) {
        const fetchedRatings = data.ratings || [];
        setRatings(fetchedRatings);
        return fetchedRatings;
      } else {
        toast.error(data.message || 'Failed to fetch ratings');
      }
    } catch (error) {
      console.error('Error fetching ratings:', error);
      toast.error('Failed to load ratings');
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
    return null;
  }, []);

  const fetchContracts = useCallback(async () => {
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/contracts?status=active,expired`);
      const data = await res.json();
      if (res.ok && data.success) {
        const fetchedContracts = data.contracts || [];
        setContracts(fetchedContracts);
        return fetchedContracts;
      }
    } catch (error) {
      console.error('Error fetching contracts:', error);
    } finally {
      setContractsLoaded(true);
    }
    return null;
  }, []);

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      await Promise.all([fetchRatings(false), fetchContracts()]);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!currentUser) {
      navigate('/sign-in');
      return;
    }
    fetchRatings(true);
    fetchContracts();
  }, [currentUserId, navigate, fetchRatings, fetchContracts]);

  const clearDeepLinkParams = useCallback(() => {
    if (location.search) {
      navigate('/user/rental-ratings', { replace: true });
    }
  }, [location.search, navigate]);

  // Handle URL parameters - auto-open rating form or display modal (never allow re-rating)
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const contractIdParam = searchParams.get('contractId');
    const roleParam = searchParams.get('role');

    if (!contractIdParam) {
      handledDeepLinkRef.current = '';
      return;
    }

    if (!currentUserId || loading || !contractsLoaded) return;

    const deepLinkKey = `${contractIdParam}|${roleParam || ''}`;
    if (handledDeepLinkRef.current === deepLinkKey) return;

    const existingRating = ratings.find(r =>
      getEntityId(r.contractId) === contractIdParam ||
      r.contractId?.contractId === contractIdParam
    );

    const matchedContract = contracts.find(c =>
      getEntityId(c) === contractIdParam ||
      c.contractId === contractIdParam
    );

    const openForContract = (contractObj, ratingObj) => {
      const enriched = ratingObj ? buildEnrichedContract(ratingObj, contractObj) : buildEnrichedContract(contractObj);
      const isTenant = getEntityId(enriched.tenantId) === currentUserId;
      const isLandlord = getEntityId(enriched.landlordId) === currentUserId;
      const resolvedRole = (roleParam === 'tenant' || roleParam === 'landlord')
        ? roleParam
        : (isTenant ? 'tenant' : isLandlord ? 'landlord' : null);

      const alreadyRated = resolvedRole === 'tenant'
        ? Boolean(ratingObj?.tenantToLandlordRating?.overallRating)
        : resolvedRole === 'landlord'
          ? Boolean(ratingObj?.landlordToTenantRating?.overallRating)
          : false;

      handledDeepLinkRef.current = deepLinkKey;

      if (ratingObj && (alreadyRated || ratingObj.bothRated || !resolvedRole)) {
        if (alreadyRated) {
          toast.info('You have already submitted your rating for this contract.');
        }
        setSelectedRating(ratingObj);
        setSelectedContract(enriched);
        setShowRatingDisplay(true);
        setShowRatingForm(false);
        return;
      }

      if (resolvedRole && ((resolvedRole === 'tenant' && isTenant) || (resolvedRole === 'landlord' && isLandlord))) {
        setSelectedContract(enriched);
        setRatingRole(resolvedRole);
        setShowRatingForm(true);
        setShowRatingDisplay(false);
        const newUrl = `/user/rental-ratings?contractId=${encodeURIComponent(contractIdParam)}&role=${resolvedRole}`;
        window.history.replaceState({}, '', newUrl);
        return;
      }

      if (ratingObj) {
        setSelectedRating(ratingObj);
        setSelectedContract(enriched);
        setShowRatingDisplay(true);
        setShowRatingForm(false);
      } else {
        toast.error('You are not authorized to rate this contract.');
        navigate('/user/rental-ratings', { replace: true });
      }
    };

    if (matchedContract || existingRating) {
      openForContract(matchedContract || null, existingRating || null);
      return;
    }

    // Fallback: fetch contract AND its existing rating directly if not in loaded lists
    handledDeepLinkRef.current = deepLinkKey;
    fetchContractById(contractIdParam, roleParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search, contracts, ratings, loading, contractsLoaded, currentUserId]);

  // Fetch contract and existing rating by ID if not in the list
  const fetchContractById = async (contractId, role) => {
    try {
      let foundContract = null;
      const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/contracts/${encodeURIComponent(contractId)}`);
      const data = await res.json();

      if (res.ok && data.success && data.contract) {
        foundContract = data.contract;
      } else {
        const contractsRes = await authenticatedFetch(`${API_BASE_URL}/api/rental/contracts?status=active,expired`);
        const contractsData = await contractsRes.json();
        if (contractsData.success && contractsData.contracts) {
          foundContract = contractsData.contracts.find(c =>
            getEntityId(c) === contractId || c.contractId === contractId
          );
        }
      }

      if (foundContract) {
        const isTenant = getEntityId(foundContract.tenantId) === currentUserId;
        const isLandlord = getEntityId(foundContract.landlordId) === currentUserId;
        const resolvedRole = (role === 'tenant' || role === 'landlord')
          ? role
          : (isTenant ? 'tenant' : isLandlord ? 'landlord' : null);

        // Always verify existing rating on the server before opening the form
        let existingRating = null;
        try {
          const ratingRes = await authenticatedFetch(`${API_BASE_URL}/api/rental/ratings/${foundContract._id}`);
          const ratingData = await ratingRes.json();
          if (ratingRes.ok && ratingData.success && ratingData.rating) {
            existingRating = ratingData.rating;
          }
        } catch (ratingErr) {
          console.error('Error checking existing rating:', ratingErr);
        }

        const alreadyRated = resolvedRole === 'tenant'
          ? Boolean(existingRating?.tenantToLandlordRating?.overallRating)
          : resolvedRole === 'landlord'
            ? Boolean(existingRating?.landlordToTenantRating?.overallRating)
            : false;

        if (existingRating && (alreadyRated || existingRating.bothRated || !resolvedRole)) {
          if (alreadyRated) {
            toast.info('You have already submitted your rating for this contract.');
          }
          setSelectedRating(existingRating);
          setSelectedContract(buildEnrichedContract(existingRating, foundContract));
          setShowRatingDisplay(true);
          setShowRatingForm(false);
          return;
        }

        if (resolvedRole && ((resolvedRole === 'tenant' && isTenant) || (resolvedRole === 'landlord' && isLandlord))) {
          setSelectedContract(foundContract);
          setRatingRole(resolvedRole);
          setShowRatingForm(true);
          return;
        }
      }

      toast.error('Contract not found');
      navigate('/user/rental-ratings', { replace: true });
    } catch (error) {
      console.error('Error fetching contract:', error);
      toast.error('Failed to load contract');
      navigate('/user/rental-ratings', { replace: true });
    }
  };

  const handleSubmitRating = (contract, role, ratingObj = null) => {
    const existing = ratingObj || ratings.find(r =>
      getEntityId(r.contractId) === getEntityId(contract) ||
      (contract?.contractId && r.contractId?.contractId === contract.contractId)
    );
    const alreadyRated = role === 'tenant'
      ? Boolean(existing?.tenantToLandlordRating?.overallRating)
      : role === 'landlord'
        ? Boolean(existing?.landlordToTenantRating?.overallRating)
        : false;

    const enriched = existing ? buildEnrichedContract(existing, contract) : buildEnrichedContract(contract);
    if (alreadyRated && existing) {
      toast.info('You have already submitted your rating for this contract.');
      setSelectedRating(existing);
      setSelectedContract(enriched);
      setShowRatingForm(false);
      setShowRatingDisplay(true);
      return;
    }

    setSelectedContract(enriched);
    setRatingRole(role);
    setShowRatingDisplay(false);
    setShowRatingForm(true);
  };

  const handleViewRating = async (contractOrRating) => {
    const isRating = Boolean(contractOrRating && (contractOrRating.ratingId || contractOrRating.tenantToLandlordRating || contractOrRating.landlordToTenantRating));
    const ratingObj = isRating ? contractOrRating : null;
    const contractId = isRating ? getEntityId(contractOrRating.contractId) : getEntityId(contractOrRating);

    if (!contractId) {
      toast.error('Contract details not available');
      return;
    }

    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/ratings/${contractId}`);
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.rating) {
          const enriched = buildEnrichedContract(data.rating, isRating ? ratingObj.contractId : contractOrRating);
          setSelectedRating(data.rating);
          setSelectedContract(enriched);
          setShowRatingDisplay(true);
        } else {
          toast.info('No rating found for this contract');
        }
      } else {
        toast.error(data.message || 'Failed to fetch rating');
      }
    } catch (error) {
      console.error('Error fetching rating:', error);
      toast.error('Failed to fetch rating');
    }
  };

  const handleRatingSubmitted = async () => {
    setShowRatingForm(false);
    setSelectedContract(null);
    setRatingRole(null);
    navigate('/user/rental-ratings', { replace: true });
    await Promise.all([fetchRatings(false), fetchContracts()]);
  };

  const handleRateFromModal = (contractObj, role) => {
    setShowRatingDisplay(false);
    setRatingRole(role);
    setSelectedContract(buildEnrichedContract(selectedRating || contractObj, contractObj));
    setSelectedRating(null);
    setShowRatingForm(true);
  };

  const getUserRatingState = (rating) => {
    const tenantUserId = getEntityId(rating.tenantId) || getEntityId(rating.contractId?.tenantId);
    const landlordUserId = getEntityId(rating.landlordId) || getEntityId(rating.contractId?.landlordId);
    const isTenant = Boolean(currentUserId && tenantUserId && currentUserId === tenantUserId);
    const isLandlord = Boolean(currentUserId && landlordUserId && currentUserId === landlordUserId);
    const tenantRated = Boolean(rating.tenantToLandlordRating?.overallRating);
    const landlordRated = Boolean(rating.landlordToTenantRating?.overallRating);
    const canRateAsTenant = isTenant && !tenantRated;
    const canRateAsLandlord = isLandlord && !landlordRated;
    return {
      isTenant,
      isLandlord,
      tenantRated,
      landlordRated,
      canRateAsTenant,
      canRateAsLandlord,
      needsAction: canRateAsTenant || canRateAsLandlord
    };
  };

  const availableContracts = contracts.filter(contract => {
    const existingRating = ratings.find(r =>
      getEntityId(r.contractId) === getEntityId(contract)
    );
    if (!existingRating) return true;

    const isTenant = getEntityId(contract.tenantId) === currentUserId;
    const isLandlord = getEntityId(contract.landlordId) === currentUserId;

    if (isTenant && !existingRating.tenantToLandlordRating?.overallRating) return true;
    if (isLandlord && !existingRating.landlordToTenantRating?.overallRating) return true;
    return false;
  });

  const filteredRatings = ratings.filter(rating => {
    const { isTenant, isLandlord, needsAction } = getUserRatingState(rating);

    // Filter by user's role in the contract
    if (filters.role === 'tenant' && !isTenant) return false;
    if (filters.role === 'landlord' && !isLandlord) return false;

    // Filter by completion status
    if (filters.status === 'complete' && !rating.bothRated) return false;
    if (filters.status === 'partial' && rating.bothRated) return false;
    if (filters.status === 'pending_action' && !needsAction) return false;

    // Filter by search
    const searchLower = filters.search.trim().toLowerCase();
    if (!searchLower) return true;

    return (
      rating.contractId?.contractId?.toLowerCase().includes(searchLower) ||
      rating.contractId?.listingId?.name?.toLowerCase().includes(searchLower) ||
      formatListingAddress(rating.contractId?.listingId).toLowerCase().includes(searchLower) ||
      rating.tenantId?.username?.toLowerCase().includes(searchLower) ||
      rating.tenantId?.email?.toLowerCase().includes(searchLower) ||
      rating.landlordId?.username?.toLowerCase().includes(searchLower) ||
      rating.landlordId?.email?.toLowerCase().includes(searchLower) ||
      rating.ratingId?.toLowerCase().includes(searchLower)
    );
  });

  const stats = {
    total: ratings.length,
    complete: ratings.filter(r => r.bothRated).length,
    partial: ratings.filter(r => !r.bothRated).length,
    pendingAction: ratings.filter(r => getUserRatingState(r).needsAction).length
  };

  const renderStarRating = (ratingValue) => {
    const fullStars = Math.floor(ratingValue);
    const hasHalfStar = ratingValue % 1 >= 0.5;

    return (
      <div className="flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <FaStar
            key={i}
            className={i < fullStars ? 'text-yellow-400 fill-current' : i === fullStars && hasHalfStar ? 'text-yellow-400 fill-current opacity-50' : 'text-gray-300 dark:text-gray-600'}
          />
        ))}
        <span className="ml-2 text-sm text-gray-600 dark:text-gray-300">{ratingValue.toFixed(1)}</span>
      </div>
    );
  };

  if (loading) {
    return <UserRentalRatingsSkeleton />;
  }

  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen py-10 px-4 md:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-800 dark:text-white flex items-center gap-3">
                <FaStar className="text-yellow-600" />
                Rental Ratings
              </h1>
              <p className="text-gray-600 dark:text-gray-300 mt-2">Rate your rental experience and view ratings</p>
            </div>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2 transition-all self-start md:self-auto shadow min-w-[120px]"
            >
              <FaSync className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="relative">
              <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search ratings, contracts, users..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="w-full pl-10 pr-4 py-2 border dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>
            <select
              value={filters.role}
              onChange={(e) => setFilters({ ...filters, role: e.target.value })}
              className="px-4 py-2 border dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
            >
              <option value="all">All Roles</option>
              <option value="tenant">As Tenant</option>
              <option value="landlord">As Landlord</option>
            </select>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-4 py-2 border dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
            >
              <option value="all">All Status</option>
              <option value="pending_action">Pending Your Rating</option>
              <option value="partial">Partial</option>
              <option value="complete">Complete</option>
            </select>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Total Ratings</div>
            <div className="text-2xl font-bold text-gray-800 dark:text-white">{stats.total}</div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Complete</div>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.complete}</div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Partial</div>
            <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{stats.partial}</div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">Pending Your Rating</div>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{stats.pendingAction}</div>
          </div>
        </div>

        {/* Contracts Available for Rating */}
        {availableContracts.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
              <FaHome /> Available for Rating
            </h2>
            <div className="space-y-3">
              {availableContracts.slice(0, 5).map(contract => {
                const existingRating = ratings.find(r =>
                  getEntityId(r.contractId) === getEntityId(contract)
                );

                const isTenant = getEntityId(contract.tenantId) === currentUserId;
                const isLandlord = getEntityId(contract.landlordId) === currentUserId;

                const canRateAsTenant = isTenant && !existingRating?.tenantToLandlordRating?.overallRating;
                const canRateAsLandlord = isLandlord && !existingRating?.landlordToTenantRating?.overallRating;

                const listingId = getEntityId(contract.listingId);
                const listingName = contract.listingId?.name || 'Property';
                const rentText = formatRent(contract.lockedRentAmount);

                return (
                  <div key={contract._id} className="border dark:border-gray-700 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-800 dark:text-white">
                        {listingId ? (
                          <Link to={`/listing/${listingId}`} className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline">
                            {listingName}
                          </Link>
                        ) : (
                          listingName
                        )}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Contract ID: {contract.contractId}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Rent: {rentText || 'N/A'}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {canRateAsTenant && (
                        <button
                          onClick={() => handleSubmitRating(contract, 'tenant', existingRating)}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm flex items-center gap-1.5"
                        >
                          <FaStar /> Rate Landlord
                        </button>
                      )}
                      {canRateAsLandlord && (
                        <button
                          onClick={() => handleSubmitRating(contract, 'landlord', existingRating)}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm flex items-center gap-1.5"
                        >
                          <FaStar /> Rate Tenant
                        </button>
                      )}
                      {existingRating && (
                        <button
                          onClick={() => handleViewRating(existingRating)}
                          className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-sm"
                        >
                          View Rating
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ratings List */}
        {filteredRatings.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-12 text-center">
            <FaStar className="text-6xl text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 dark:text-gray-300 mb-2">No Ratings Found</h3>
            <p className="text-gray-500 dark:text-gray-400 mb-6">
              {filters.role !== 'all' || filters.status !== 'all' || filters.search !== ''
                ? 'Try adjusting your filters'
                : 'You don\'t have any ratings yet'}
            </p>
            {(filters.role !== 'all' || filters.status !== 'all' || filters.search !== '') && (
              <button
                onClick={() => setFilters({ role: 'all', status: 'all', search: '' })}
                className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRatings.map((rating) => {
              const tenantRating = rating.tenantToLandlordRating;
              const landlordRating = rating.landlordToTenantRating;
              const enrichedContract = buildEnrichedContract(rating);
              const listingId = getEntityId(enrichedContract.listingId);
              const listingName = enrichedContract.listingId?.name || 'Property';
              const address = formatListingAddress(enrichedContract.listingId);
              const rentText = formatRent(enrichedContract.lockedRentAmount);
              const {
                isTenant,
                isLandlord,
                canRateAsTenant,
                canRateAsLandlord
              } = getUserRatingState(rating);

              const tenantCardBlock = tenantRating?.overallRating ? (
                <div key="tenant-block" className="mb-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <FaUser className="text-blue-600 dark:text-blue-400" />
                      <span className="font-semibold text-blue-800 dark:text-blue-200">Tenant → Landlord</span>
                      {isTenant && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                          Your Rating
                        </span>
                      )}
                    </div>
                    {tenantRating.ratedAt && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {new Date(tenantRating.ratedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {renderStarRating(tenantRating.overallRating)}
                  {tenantRating.comment && (
                    <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">{tenantRating.comment}</p>
                  )}
                </div>
              ) : (
                <div key="tenant-block" className="mb-3 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-yellow-700 dark:text-yellow-300 flex items-center gap-1.5">
                    <FaClock />
                    {canRateAsTenant ? 'Your rating of the landlord is pending' : 'Tenant rating pending'}
                  </span>
                  {canRateAsTenant && (
                    <button
                      onClick={() => handleSubmitRating(enrichedContract, 'tenant', rating)}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FaStar /> Rate Landlord
                    </button>
                  )}
                </div>
              );

              const landlordCardBlock = landlordRating?.overallRating ? (
                <div key="landlord-block" className="mb-3 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <FaUser className="text-green-600 dark:text-green-400" />
                      <span className="font-semibold text-green-800 dark:text-green-200">Landlord → Tenant</span>
                      {isLandlord && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300">
                          Your Rating
                        </span>
                      )}
                    </div>
                    {landlordRating.ratedAt && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {new Date(landlordRating.ratedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {renderStarRating(landlordRating.overallRating)}
                  {landlordRating.comment && (
                    <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">{landlordRating.comment}</p>
                  )}
                </div>
              ) : (
                <div key="landlord-block" className="mb-3 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-yellow-700 dark:text-yellow-300 flex items-center gap-1.5">
                    <FaClock />
                    {canRateAsLandlord ? 'Your rating of the tenant is pending' : 'Landlord rating pending'}
                  </span>
                  {canRateAsLandlord && (
                    <button
                      onClick={() => handleSubmitRating(enrichedContract, 'landlord', rating)}
                      className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FaStar /> Rate Tenant
                    </button>
                  )}
                </div>
              );

              return (
                <div
                  key={rating._id}
                  className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 border-2 border-gray-200 dark:border-gray-700 hover:shadow-xl transition-all"
                >
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-3 mb-2">
                        <h3 className="text-xl font-bold text-gray-800 dark:text-white">
                          {listingId ? (
                            <Link to={`/listing/${listingId}`} className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline">
                              {listingName}
                            </Link>
                          ) : (
                            listingName
                          )}
                        </h3>
                        {rating.bothRated ? (
                          <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs font-semibold flex items-center gap-1">
                            <FaCheckCircle /> Complete
                          </span>
                        ) : (
                          <span className="px-3 py-1 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded-full text-xs font-semibold flex items-center gap-1">
                            <FaClock /> Partial
                          </span>
                        )}
                      </div>

                      {address && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-1.5 mb-2">
                          <FaMapMarkerAlt className="text-gray-400 shrink-0" />
                          <span>{address}</span>
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 dark:text-gray-400 mb-3">
                        <div className="flex items-center gap-1.5">
                          <FaUser className="text-gray-400" />
                          <span>Tenant: {rating.tenantId?.username || rating.tenantId?.email || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <FaUser className="text-gray-400" />
                          <span>Landlord: {rating.landlordId?.username || rating.landlordId?.email || 'N/A'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <FaFileAlt className="text-gray-400" />
                          <span className="font-mono">{enrichedContract.contractId || rating.ratingId}</span>
                        </div>
                        {rentText && (
                          <div className="font-medium text-blue-700 dark:text-blue-300">
                            Rent: {rentText}
                          </div>
                        )}
                      </div>

                      {/* Role-appropriate ordering: landlord sees Landlord -> Tenant first; tenant sees Tenant -> Landlord first */}
                      {isLandlord ? (
                        <>
                          {landlordCardBlock}
                          {tenantCardBlock}
                        </>
                      ) : (
                        <>
                          {tenantCardBlock}
                          {landlordCardBlock}
                        </>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 min-w-[145px]">
                      {canRateAsTenant && (
                        <button
                          onClick={() => handleSubmitRating(enrichedContract, 'tenant', rating)}
                          className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 flex items-center justify-center gap-2 font-medium"
                        >
                          <FaStar /> Rate Landlord
                        </button>
                      )}
                      {canRateAsLandlord && (
                        <button
                          onClick={() => handleSubmitRating(enrichedContract, 'landlord', rating)}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center justify-center gap-2 font-medium"
                        >
                          <FaStar /> Rate Tenant
                        </button>
                      )}
                      <button
                        onClick={() => handleViewRating(rating)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
                      >
                        <FaStar /> View Details
                      </button>
                      {enrichedContract._id && (
                        <Link
                          to={`/user/rental-contracts?contractId=${enrichedContract._id}`}
                          className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-center text-sm"
                        >
                          View Contract
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Rating Form Modal */}
        {showRatingForm && selectedContract && ratingRole && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowRatingForm(false);
                setSelectedContract(null);
                setRatingRole(null);
                navigate('/user/rental-ratings', { replace: true });
              }
            }}
          >
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full p-6 relative max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between mb-4 border-b dark:border-gray-700 pb-2 flex-shrink-0">
                <h2 className="text-xl font-bold text-gray-800 dark:text-white">
                  {ratingRole === 'tenant' ? 'Rate Landlord' : 'Rate Tenant'}
                </h2>
                <button
                  onClick={() => {
                    setShowRatingForm(false);
                    setSelectedContract(null);
                    setRatingRole(null);
                    navigate('/user/rental-ratings', { replace: true });
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl"
                >
                  <FaTimes />
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                <RatingForm
                  contract={selectedContract}
                  role={ratingRole}
                  currentUser={currentUser}
                  onSuccess={handleRatingSubmitted}
                  onCancel={() => {
                    setShowRatingForm(false);
                    setSelectedContract(null);
                    setRatingRole(null);
                    navigate('/user/rental-ratings', { replace: true });
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Rating Display Modal */}
        {showRatingDisplay && selectedRating && selectedContract && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowRatingDisplay(false);
                setSelectedRating(null);
                setSelectedContract(null);
                clearDeepLinkParams();
              }
            }}
          >
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full p-6 relative max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between mb-4 border-b dark:border-gray-700 pb-2 flex-shrink-0">
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Rating Details</h2>
                <button
                  onClick={() => {
                    setShowRatingDisplay(false);
                    setSelectedRating(null);
                    setSelectedContract(null);
                    clearDeepLinkParams();
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl"
                >
                  <FaTimes />
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                <RatingDisplay
                  rating={selectedRating}
                  contract={selectedContract}
                  currentUser={currentUser}
                  onRateNow={handleRateFromModal}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


