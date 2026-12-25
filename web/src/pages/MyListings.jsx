import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { FaEdit, FaTrash, FaEye, FaPlus, FaLock, FaShieldAlt, FaRocket, FaChartLine, FaCheckCircle } from "react-icons/fa";
import ContactSupportWrapper from '../components/ContactSupportWrapper';
import { maskAddress } from '../utils/addressMasking';
import { toast } from 'react-toastify';
import { useDispatch } from "react-redux";
import { signoutUserStart, signoutUserSuccess, signoutUserFailure } from "../redux/user/userSlice";
import MyListingsSkeleton from '../components/skeletons/MyListingsSkeleton';
import PropertyDeleteModal from '../components/PropertyDeleteModal';
import PromotionCheckoutModal from '../components/monetization/PromotionCheckoutModal';
import { authenticatedFetch } from '../utils/auth';

import { usePageTitle } from '../hooks/usePageTitle';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function MyListings() {
  // Set page title
  usePageTitle("My Listings - My Properties");

  const { currentUser } = useSelector((state) => state.user);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedListingForDelete, setSelectedListingForDelete] = useState(null);
  const [promoteListingTarget, setPromoteListingTarget] = useState(null);
  const [portfolioPromo, setPortfolioPromo] = useState(null);
  const [showPortfolioModal, setShowPortfolioModal] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);
  const [filters, setFilters] = useState({
    searchTerm: '',
    type: 'all',
    offer: 'all',
    furnished: 'all',
    parking: 'all',
    published: 'all',
    city: '',
    state: ''
  });

  useEffect(() => {
    const fetchUserListingsAndPromo = async () => {
      if (!currentUser) {
        setError("Please sign in to view your listings");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const [res, catRes] = await Promise.all([
          authenticatedFetch(`${API_BASE_URL}/api/listing/user`),
          authenticatedFetch(`${API_BASE_URL}/api/monetization/catalog`).catch(() => null),
        ]);

        if (catRes && catRes.ok) {
          const catData = await catRes.json().catch(() => null);
          if (catData?.success) {
            setPortfolioPromo(catData.userContext?.portfolioPromotion || null);
          }
        }

        if (res.ok) {
          const data = await res.json();
          setListings(data);
        } else {
          throw new Error("Failed to fetch listings");
        }
      } catch (err) {
        console.error("Error fetching listings:", err);
        setError("Failed to load listings. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchUserListingsAndPromo();
  }, [currentUser?._id]);

  const refreshListingsAndPromo = async () => {
    try {
      const [res, catRes] = await Promise.all([
        authenticatedFetch(`${API_BASE_URL}/api/listing/user`),
        authenticatedFetch(`${API_BASE_URL}/api/monetization/catalog`),
      ]);
      if (catRes.ok) {
        const catData = await catRes.json().catch(() => null);
        if (catData?.success) {
          setPortfolioPromo(catData.userContext?.portfolioPromotion || null);
        }
      }
      if (res.ok) {
        const data = await res.json();
        setListings(data);
      }
    } catch (e) {
      console.error('Error refreshing listings/promo:', e);
    }
  };

  const handleDelete = (listing) => {
    setSelectedListingForDelete(listing);
    setShowDeleteModal(true);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setDeleteLoading(true);
    setDeleteError("");
    try {
      // Verify password
      const verifyRes = await authenticatedFetch(`${API_BASE_URL}/api/user/verify-password/${currentUser._id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: deletePassword }),
      });

      if (!verifyRes.ok) {
        // Track wrong attempts locally (allow up to 3 attempts before logout)
        const key = 'deleteListingPwAttempts';
        const prev = parseInt(localStorage.getItem(key) || '0');
        const next = prev + 1;
        localStorage.setItem(key, String(next));

        if (next >= 3) {
          // Sign out and redirect on third wrong attempt
          toast.error("Too many incorrect attempts. You've been signed out for security.");
          dispatch(signoutUserStart());
          try {
            const signoutRes = await authenticatedFetch(`${API_BASE_URL}/api/auth/signout`);
            const signoutData = await signoutRes.json();
            if (signoutData.success === false) {
              dispatch(signoutUserFailure(signoutData.message));
            } else {
              dispatch(signoutUserSuccess(signoutData));
            }
          } catch (err) {
            dispatch(signoutUserFailure(err.message));
          }
          localStorage.removeItem(key); // Clear attempts on logout
          setShowPasswordModal(false);
          setTimeout(() => {
            navigate('/sign-in');
          }, 800);
          return;
        }

        const remaining = 3 - next;
        setDeleteError(`Incorrect password. ${remaining} attempt${remaining === 1 ? '' : 's'} left before logout.`);
        setDeleteLoading(false);
        return;
      }

      // Success - Clear attempts
      localStorage.removeItem('deleteListingPwAttempts');

      // Proceed to delete
      const res = await authenticatedFetch(`${API_BASE_URL}/api/listing/delete/${pendingDeleteId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setListings((prev) => prev.filter((listing) => listing._id !== pendingDeleteId));
        toast.success("Listing deleted successfully!");
        setShowPasswordModal(false);
        setPendingDeleteId(null);
        navigate("/user/my-listings");
      } else {
        const data = await res.json();
        setDeleteError(data.message || "Failed to delete listing.");
      }
    } catch (err) {
      setDeleteError("An error occurred. Please try again.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  };

  const filteredListings = listings.filter((l) => {
    const matchesSearch = filters.searchTerm
      ? (l.name?.toLowerCase().includes(filters.searchTerm.toLowerCase()) ||
        (l.address && String(l.address).toLowerCase().includes(filters.searchTerm.toLowerCase())) ||
        (l.city && l.city.toLowerCase().includes(filters.searchTerm.toLowerCase())) ||
        (l.state && l.state.toLowerCase().includes(filters.searchTerm.toLowerCase())))
      : true;
    const matchesType = filters.type === 'all' ? true : l.type === filters.type;
    const matchesOffer = filters.offer === 'all' ? true : (filters.offer === 'true' ? !!l.offer : !l.offer);
    const matchesFurnished = filters.furnished === 'all' ? true : (filters.furnished === 'true' ? !!l.furnished : !l.furnished);
    const matchesParking = filters.parking === 'all' ? true : (filters.parking === 'true' ? !!l.parking : !l.parking);
    const matchesCity = filters.city ? (l.city && l.city.toLowerCase().includes(filters.city.toLowerCase())) : true;
    const matchesState = filters.state ? (l.state && l.state.toLowerCase().includes(filters.state.toLowerCase())) : true;
    const matchesPublished = filters.published === 'all' ? true : (filters.published === 'true' ? !!l.isVerified : !l.isVerified);
    return matchesSearch && matchesType && matchesOffer && matchesFurnished && matchesParking && matchesCity && matchesState && matchesPublished;
  });

  if (loading) {
    return <MyListingsSkeleton />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900 py-10 px-2 md:px-8 transition-colors duration-300">
        <div className="max-w-6xl mx-auto bg-white dark:bg-gray-900 rounded-xl shadow-lg p-6">
          <div className="text-center text-red-600 dark:text-red-400 text-lg">{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900 py-10 px-2 md:px-8 transition-colors duration-300">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white dark:bg-gray-900 rounded-xl shadow-lg p-6 transition-colors">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
            <h3 className="text-2xl sm:text-3xl font-extrabold text-blue-700 dark:text-blue-500 drop-shadow transition-colors">My Listings</h3>
            {listings.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-3 mt-4 md:mt-0">
                <Link
                  to="/user/deleted-listings"
                  className="bg-white dark:bg-gray-800 border border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 px-3 sm:px-6 py-2 sm:py-3 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all font-semibold flex items-center justify-center gap-1 sm:gap-2 text-sm sm:text-base w-full sm:w-auto shadow-sm"
                >
                  <FaTrash className="text-sm" /> <span>View Deleted</span>
                </Link>
                <Link
                  to="/user/create-listing"
                  className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-3 sm:px-6 py-2 sm:py-3 rounded-lg hover:from-blue-600 hover:to-purple-600 transition-all transform hover:scale-105 shadow-lg font-semibold flex items-center justify-center gap-1 sm:gap-2 text-sm sm:text-base w-full sm:w-auto"
                >
                  <FaPlus /> <span>Create New Listing</span>
                </Link>
              </div>
            )}
          </div>

          {/* Portfolio Promotion Banner */}
          {listings.some((l) => l.isVerified) && (
            portfolioPromo?.isActive && (!portfolioPromo?.expiresAt || new Date(portfolioPromo.expiresAt) > new Date()) ? (
              <div className="mb-5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 dark:from-amber-950/30 dark:via-orange-950/20 dark:to-yellow-950/20 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shrink-0">
                    <FaCheckCircle className="text-lg" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-gray-900 dark:text-white">
                        Portfolio Boost Active: {portfolioPromo.planName || portfolioPromo.badgeLabel || 'Spotlight'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                        Covers all {portfolioPromo.coveredListingsCount || listings.filter((l) => l.isVerified).length} verified properties
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                      Every verified property in your account is boosted until{' '}
                      <strong>{new Date(portfolioPromo.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</strong>.
                      Newly verified listings are covered automatically.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPortfolioModal(true)}
                  className="px-4 py-2 rounded-lg bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-bold hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors shrink-0 inline-flex items-center gap-1.5"
                >
                  <FaChartLine /> Analytics &amp; Plan
                </button>
              </div>
            ) : (
              <div className="mb-5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-gradient-to-r from-indigo-50 via-blue-50 to-purple-50 dark:from-indigo-950/30 dark:via-blue-950/20 dark:to-purple-950/20 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-sm shrink-0">
                    <FaRocket className="text-lg" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-gray-900 dark:text-white">
                      Portfolio Spotlight Boost — Starting at just ₹49
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                      One nominal plan boosts ALL {listings.filter((l) => l.isVerified).length} verified properties in your portfolio together.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPortfolioModal(true)}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-extrabold shadow-sm transition-all shrink-0"
                >
                  Boost All Properties
                </button>
              </div>
            )
          )}

          {/* Filters */}
          {listings.length > 0 && (
            <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={filters.searchTerm}
                onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
                className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                placeholder="Search by name/address/city/state"
              />
              <select className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors" value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
                <option value="all">All Types</option>
                <option value="sale">Sale</option>
                <option value="rent">Rent</option>
              </select>
              <select className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors" value={filters.offer} onChange={(e) => setFilters({ ...filters, offer: e.target.value })}>
                <option value="all">Offer: Any</option>
                <option value="true">Offer: Yes</option>
                <option value="false">Offer: No</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors" value={filters.furnished} onChange={(e) => setFilters({ ...filters, furnished: e.target.value })}>
                  <option value="all">Furnished: Any</option>
                  <option value="true">Furnished</option>
                  <option value="false">Unfurnished</option>
                </select>
                <select className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors" value={filters.parking} onChange={(e) => setFilters({ ...filters, parking: e.target.value })}>
                  <option value="all">Parking: Any</option>
                  <option value="true">With Parking</option>
                  <option value="false">No Parking</option>
                </select>
              </div>
              <select className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors" value={filters.published} onChange={(e) => setFilters({ ...filters, published: e.target.value })}>
                <option value="all">Status: Any</option>
                <option value="true">Verified (Published)</option>
                <option value="false">Pending (Unpublished)</option>
              </select>
              <input
                type="text"
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                placeholder="City"
              />
              <input
                type="text"
                value={filters.state}
                onChange={(e) => setFilters({ ...filters, state: e.target.value })}
                className="border dark:border-gray-700 rounded px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                placeholder="State"
              />
            </div>
          )}

          {listings.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400 dark:text-gray-600 text-6xl mb-4">🏠</div>
              <h4 className="text-xl font-semibold text-gray-600 dark:text-gray-400 mb-2 transition-colors">No listings yet</h4>
              <p className="text-gray-500 dark:text-gray-500 mb-6 transition-colors">Start by creating your first property listing</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link
                  to="/user/deleted-listings"
                  className="bg-white dark:bg-gray-800 border border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400 px-3 sm:px-6 py-2 sm:py-3 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-all font-semibold inline-flex items-center gap-1 sm:gap-2 text-sm sm:text-base w-full sm:w-auto justify-center"
                >
                  <FaTrash /> <span>View Deleted Listings</span>
                </Link>
                <Link
                  to="/user/create-listing"
                  className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-3 sm:px-6 py-2 sm:py-3 rounded-lg hover:from-blue-600 hover:to-purple-600 transition-all transform hover:scale-105 shadow-lg font-semibold inline-flex items-center gap-1 sm:gap-2 text-sm sm:text-base w-full sm:w-auto justify-center"
                >
                  <FaPlus /> <span>Create Your First Listing</span>
                </Link>
              </div>
            </div>
          ) : filteredListings.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400 dark:text-gray-600 text-6xl mb-4">🔍</div>
              <h4 className="text-xl font-semibold text-gray-600 dark:text-gray-400 mb-2 transition-colors">No matching properties found</h4>
              <p className="text-gray-500 dark:text-gray-400 mb-6 transition-colors">Try resetting your filters or adjusting your search term.</p>
              <button
                onClick={() => setFilters({
                  searchTerm: '',
                  type: 'all',
                  offer: 'all',
                  furnished: 'all',
                  parking: 'all',
                  published: 'all',
                  city: '',
                  state: ''
                })}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg hover:from-blue-600 hover:to-purple-600 font-semibold shadow-md transition-all hover:scale-105 active:scale-95"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredListings.slice(0, visibleCount).map((listing) => (
                  <div key={listing._id} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm hover:shadow-md dark:shadow-blue-900/5 transition-all">
                    {/* Image */}
                    <div className="relative h-48 bg-gray-200 dark:bg-gray-700 rounded-t-lg overflow-hidden">
                      {listing.imageUrls && listing.imageUrls.length > 0 && listing.imageUrls[0] ? (
                        <img
                          src={listing.imageUrls[0]}
                          alt={listing.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.style.display = 'none';
                            e.target.parentNode.querySelector('.no-image-placeholder').style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <div className={`no-image-placeholder absolute inset-0 flex flex-col items-center justify-center gap-2 text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-gray-900/40 ${listing.imageUrls && listing.imageUrls[0] ? 'hidden' : 'flex'}`}>
                        <div className="text-4xl opacity-80">🏠</div>
                        <span className="text-xs font-bold uppercase tracking-widest text-center opacity-70">No Image Available</span>
                      </div>
                      {/* Sale Status Overlays */}
                      {listing.availabilityStatus === 'under_contract' && (
                        <div className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center z-10">
                          <span className="bg-yellow-500 text-white px-4 py-2 font-bold text-lg rounded-lg transform -rotate-12 border-2 border-dashed border-white shadow-xl backdrop-blur-sm">
                            UNDER CONTRACT
                          </span>
                        </div>
                      )}

                      {listing.availabilityStatus === 'sold' && (
                        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center z-10">
                          <span className="bg-red-600 text-white px-6 py-2 font-extrabold text-xl rounded-lg transform -rotate-12 border-4 border-double border-white shadow-2xl">
                            SOLD
                          </span>
                        </div>
                      )}

                      <div className="absolute top-2 right-2 flex flex-col items-end gap-1 z-20">
                        {listing.isRentLocked && (
                          <span className="px-2 py-1 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center gap-1 transition-colors">
                            <FaLock size={10} /> Rent-Locked
                          </span>
                        )}
                        <span className={`px-2 py-1 rounded-full text-xs font-bold transition-colors ${listing.type === 'sale'
                          ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                          : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                          }`}>
                          {listing.type === 'sale' ? 'For Sale' : 'For Rent'}
                        </span>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-4">
                      <h4 className="font-semibold text-lg text-gray-800 dark:text-white mb-2 truncate transition-colors">{listing.name}</h4>
                      <p className="text-gray-600 dark:text-gray-400 text-sm mb-2 truncate transition-colors">
                        {maskAddress(
                          // Create address object if structured fields exist, otherwise use legacy address
                          listing.propertyNumber || listing.city ? {
                            propertyNumber: listing.propertyNumber,
                            landmark: listing.landmark,
                            city: listing.city,
                            district: listing.district,
                            state: listing.state,
                            pincode: listing.pincode
                          } : listing.address,
                          !!currentUser
                        )}
                      </p>

                      <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400 mb-3 transition-colors">
                        <span>{listing.bedrooms} bed</span>
                        <span>{listing.bathrooms} bath</span>
                        {listing.parking && <span>Parking</span>}
                        {listing.furnished && <span>Furnished</span>}
                      </div>

                      <div className="flex items-center justify-between mb-4">
                        <div className="text-lg font-bold text-blue-600 dark:text-blue-400 transition-colors">
                          {listing.offer ? formatPrice(listing.discountPrice) : formatPrice(listing.regularPrice)}
                          {listing.type === 'rent' && <span className="text-sm text-gray-500 dark:text-gray-400">/month</span>}
                        </div>
                        {listing.offer && (
                          <span className="text-sm text-green-600 dark:text-green-400 font-medium transition-colors">Offer!</span>
                        )}
                      </div>


                      {/* Verification Status - For All Properties */}
                      {!listing.isVerified ? (
                        <div className="mb-3 bg-yellow-50 dark:bg-yellow-900/30 border-l-4 border-yellow-400 dark:border-yellow-600 p-3 rounded transition-colors">
                          <div className="flex items-start gap-2">
                            <div className="flex-shrink-0 mt-0.5">
                              <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                            </div>
                            <div className="flex-1">
                              <p className="text-xs font-semibold text-yellow-800 dark:text-yellow-200 mb-1 transition-colors">Not Published</p>
                              <p className="text-xs text-yellow-700 dark:text-yellow-300 transition-colors">Complete verification to make this property visible to buyers</p>

                              <button
                                onClick={() => navigate(`/user/property-verification?listingId=${listing._id}`, { state: { listing } })}
                                className="mt-2 px-3 py-1.5 bg-yellow-600 text-white rounded text-xs font-semibold hover:bg-yellow-700 transition flex items-center gap-1"
                              >
                                <FaShieldAlt /> Verify Property
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded text-xs font-semibold flex items-center gap-1 w-fit transition-colors">
                            <FaShieldAlt /> Verified
                          </span>
                          {(listing.promotion?.isPromoted && (!listing.promotion?.expiresAt || new Date(listing.promotion.expiresAt) > new Date())) ||
                          (portfolioPromo?.isActive && (!portfolioPromo?.expiresAt || new Date(portfolioPromo.expiresAt) > new Date())) ? (
                            <button
                              type="button"
                              onClick={() => setPromoteListingTarget(listing)}
                              className="px-2.5 py-1 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded text-xs font-bold flex items-center gap-1 shadow-sm hover:opacity-95"
                              title={`View views & clicks analytics (Valid until ${new Date(listing.promotion?.expiresAt || portfolioPromo?.expiresAt).toLocaleDateString('en-IN')})`}
                            >
                              <FaRocket className="text-[10px]" /> {listing.promotion?.badgeLabel || portfolioPromo?.badgeLabel || 'Promoted'} · {listing.viewCount || 0} views · {listing.promotion?.clicks || 0} clicks
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPromoteListingTarget(listing)}
                              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-bold flex items-center gap-1 shadow-sm transition-colors"
                            >
                              <FaRocket className="text-[10px]" /> Boost Portfolio
                            </button>
                          )}
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex flex-wrap gap-2">
                        <Link
                          to={`/user/listing/${listing._id}`}
                          className="flex-1 bg-blue-500 text-white px-3 py-2 rounded text-sm font-medium hover:bg-blue-600 transition flex items-center justify-center gap-1"
                        >
                          <FaEye /> View
                        </Link>
                        {/* Edit Button - Disabled if Under Contract or Sold */}
                        <Link
                          to={
                            listing.availabilityStatus === 'sold' || listing.availabilityStatus === 'under_contract'
                              ? '#'
                              : `/user/update-listing/${listing._id}`
                          }
                          onClick={(e) => {
                            if (listing.availabilityStatus === 'sold' || listing.availabilityStatus === 'under_contract') {
                              e.preventDefault();
                            }
                          }}
                          className={`flex-1 px-3 py-2 rounded text-sm font-medium transition-all flex items-center justify-center gap-1 ${listing.availabilityStatus === 'sold' || listing.availabilityStatus === 'under_contract'
                            ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-500 cursor-not-allowed opacity-50'
                            : 'bg-yellow-500 text-white hover:bg-yellow-600 shadow-sm'
                            }`}
                          title={
                            listing.availabilityStatus === 'sold'
                              ? "Cannot edit sold property"
                              : listing.availabilityStatus === 'under_contract'
                                ? "Cannot edit property under contract"
                                : "Edit Property"
                          }
                        >
                          <FaEdit /> Edit
                        </Link>

                        {/* Delete Button - Disabled if Rent Locked, Under Contract, or Sold */}
                        <button
                          onClick={() => {
                            if (listing.availabilityStatus === 'sold' || listing.availabilityStatus === 'under_contract') return;
                            if (!listing.isRentLocked) handleDelete(listing);
                          }}
                          disabled={listing.isRentLocked || listing.availabilityStatus === 'sold' || listing.availabilityStatus === 'under_contract'}
                          title={
                            listing.availabilityStatus === 'sold'
                              ? "Cannot delete sold property"
                              : listing.availabilityStatus === 'under_contract'
                                ? "Cannot delete property under contract"
                                : listing.isRentLocked
                                  ? `Cannot delete. Rent-Locked until ${new Date(listing.rentLockEndDate || Date.now()).toLocaleDateString()}`
                                  : "Delete Property"
                          }
                          className={`flex-1 px-3 py-2 rounded text-sm font-medium transition-all flex items-center justify-center gap-1 ${listing.isRentLocked || listing.availabilityStatus === 'sold' || listing.availabilityStatus === 'under_contract'
                            ? 'bg-gray-100 dark:bg-gray-900/50 text-gray-400 dark:text-gray-600 cursor-not-allowed opacity-50'
                            : 'bg-red-500 text-white hover:bg-red-600 shadow-sm'
                            }`}
                        >
                          <FaTrash /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {filteredListings.length > visibleCount && (
                <div className="flex justify-center mt-6">
                  <button
                    onClick={() => setVisibleCount((c) => c + 12)}
                    className="px-6 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-all transform hover:scale-105 shadow-md active:scale-95"
                  >
                    Show more
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <PropertyDeleteModal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedListingForDelete(null);
        }}
        listing={selectedListingForDelete}
        onSuccess={(deletedId) => {
          setListings((prev) => prev.filter((item) => item._id !== deletedId));
        }}
      />
      <PromotionCheckoutModal
        isOpen={Boolean(promoteListingTarget) || showPortfolioModal}
        onClose={() => {
          setPromoteListingTarget(null);
          setShowPortfolioModal(false);
        }}
        kind="listing_boost"
        listing={promoteListingTarget}
        portfolioListings={listings.filter((item) => item.isVerified)}
        onSuccess={() => {
          refreshListingsAndPromo();
        }}
      />
      <ContactSupportWrapper />
    </div>
  );
}