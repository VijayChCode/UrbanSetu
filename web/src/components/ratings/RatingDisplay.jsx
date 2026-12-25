import React from 'react';
import { FaStar, FaUser, FaCheckCircle, FaClock, FaMapMarkerAlt } from 'react-icons/fa';
import UserAvatar from '../UserAvatar';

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

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  return entity._id?.toString() || entity.id?.toString() || null;
};

export default function RatingDisplay({ rating, contract, currentUser, onRateNow }) {
  const tenantRating = rating.tenantToLandlordRating;
  const landlordRating = rating.landlordToTenantRating;

  // Merge contract prop with populated rating.contractId so rent/listing/parties are never missing
  const ratingContract = rating.contractId && typeof rating.contractId === 'object' ? rating.contractId : {};
  const propContract = contract && typeof contract === 'object' ? contract : {};
  const mergedContract = {
    ...ratingContract,
    ...propContract,
    _id: propContract._id || ratingContract._id || (typeof rating.contractId === 'string' ? rating.contractId : undefined),
    contractId: propContract.contractId || ratingContract.contractId,
    lockedRentAmount: propContract.lockedRentAmount ?? ratingContract.lockedRentAmount,
    listingId: propContract.listingId && typeof propContract.listingId === 'object'
      ? { ...(ratingContract.listingId && typeof ratingContract.listingId === 'object' ? ratingContract.listingId : {}), ...propContract.listingId }
      : ratingContract.listingId || propContract.listingId,
    tenantId: typeof propContract.tenantId === 'object' && propContract.tenantId?.username
      ? propContract.tenantId
      : rating.tenantId || propContract.tenantId || ratingContract.tenantId,
    landlordId: typeof propContract.landlordId === 'object' && propContract.landlordId?.username
      ? propContract.landlordId
      : rating.landlordId || propContract.landlordId || ratingContract.landlordId
  };

  const rentAmount = Number(mergedContract.lockedRentAmount);
  const hasRentAmount = Number.isFinite(rentAmount) && rentAmount > 0;
  const address = formatListingAddress(mergedContract.listingId);

  const currentUserId = getEntityId(currentUser);
  const tenantUserId = getEntityId(rating.tenantId) || getEntityId(mergedContract.tenantId);
  const landlordUserId = getEntityId(rating.landlordId) || getEntityId(mergedContract.landlordId);
  const isTenant = Boolean(currentUserId && tenantUserId && currentUserId === tenantUserId);
  const isLandlord = Boolean(currentUserId && landlordUserId && currentUserId === landlordUserId);

  const renderStarRating = (ratingValue) => {
    if (!ratingValue || ratingValue === 0) return null;
    const fullStars = Math.floor(ratingValue);
    const hasHalfStar = ratingValue % 1 >= 0.5;

    return (
      <div className="flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <FaStar
            key={i}
            className={`text-lg ${i < fullStars ? 'text-yellow-400 fill-current' :
              i === fullStars && hasHalfStar ? 'text-yellow-400 fill-current opacity-50' :
                'text-gray-300'
              }`}
          />
        ))}
        <span className="ml-2 text-sm font-semibold text-gray-700 dark:text-gray-300">{ratingValue.toFixed(1)}/5</span>
      </div>
    );
  };

  const renderDetailedRatings = (ratingData, isTenantRating) => {
    if (!ratingData?.overallRating) return null;

    const ratingItems = isTenantRating ? [
      { key: 'behaviorRating', label: 'Behavior & Communication' },
      { key: 'maintenanceRating', label: 'Property Maintenance' },
      { key: 'honestyRating', label: 'Honesty & Transparency' },
      { key: 'communicationRating', label: 'Communication' }
    ] : [
      { key: 'cleanlinessRating', label: 'Cleanliness' },
      { key: 'paymentPunctuality', label: 'Payment Punctuality' },
      { key: 'behaviorRating', label: 'Behavior & Conduct' },
      { key: 'propertyCare', label: 'Property Care' }
    ];

    return (
      <div className="space-y-2">
        {ratingItems.map((item) => {
          const value = ratingData[item.key];
          if (!value || value === 0) return null;

          return (
            <div key={item.key} className="flex items-center justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-300">{item.label}:</span>
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <FaStar
                    key={i}
                    className={`text-sm ${i < value ? 'text-yellow-400 fill-current' : 'text-gray-300 dark:text-gray-600'
                      }`}
                  />
                ))}
                <span className="ml-1 text-xs text-gray-600 dark:text-gray-400">({value}/5)</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const tenantSection = (
    <div key="tenant-section">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <FaUser className="text-blue-600 dark:text-blue-400" />
          Tenant&apos;s Rating of Landlord
        </h3>
        {isTenant && (
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
            Your Rating
          </span>
        )}
        {isLandlord && tenantRating?.overallRating && (
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
            Rating Received
          </span>
        )}
      </div>
      {tenantRating?.overallRating ? (
        <div className="border border-blue-200 dark:border-blue-800 rounded-lg p-4 bg-blue-50 dark:bg-blue-900/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <UserAvatar user={rating.tenantId} size="w-8 h-8" textSize="text-sm" />
                <span className="font-medium text-gray-800 dark:text-white">{rating.tenantId?.username || 'Tenant'}</span>
              </div>
              {tenantRating.ratedAt && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Rated on: {new Date(tenantRating.ratedAt).toLocaleString()}
                </p>
              )}
            </div>
            {renderStarRating(tenantRating.overallRating)}
          </div>

          {renderDetailedRatings(tenantRating, true)}

          {tenantRating.comment && (
            <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-800">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Comment:</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">{tenantRating.comment}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="border rounded-lg p-4 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-300">
            <FaClock />
            <span>{isTenant ? 'Your rating of the landlord is pending' : 'Tenant rating pending'}</span>
          </div>
          {isTenant && onRateNow && mergedContract._id && (
            <button
              type="button"
              onClick={() => onRateNow(mergedContract, 'tenant')}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium flex items-center justify-center gap-2 shrink-0"
            >
              <FaStar /> Rate Landlord
            </button>
          )}
        </div>
      )}
    </div>
  );

  const landlordSection = (
    <div key="landlord-section">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="font-semibold text-gray-800 dark:text-white flex items-center gap-2">
          <FaUser className="text-green-600 dark:text-green-400" />
          Landlord&apos;s Rating of Tenant
        </h3>
        {isLandlord && (
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300">
            Your Rating
          </span>
        )}
        {isTenant && landlordRating?.overallRating && (
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
            Rating Received
          </span>
        )}
      </div>
      {landlordRating?.overallRating ? (
        <div className="border border-green-200 dark:border-green-800 rounded-lg p-4 bg-green-50 dark:bg-green-900/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <UserAvatar user={rating.landlordId} size="w-8 h-8" textSize="text-sm" />
                <span className="font-medium text-gray-800 dark:text-white">{rating.landlordId?.username || 'Landlord'}</span>
              </div>
              {landlordRating.ratedAt && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Rated on: {new Date(landlordRating.ratedAt).toLocaleString()}
                </p>
              )}
            </div>
            {renderStarRating(landlordRating.overallRating)}
          </div>

          {renderDetailedRatings(landlordRating, false)}

          {landlordRating.comment && (
            <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-800">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Comment:</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">{landlordRating.comment}</p>
            </div>
          )}
        </div>
      ) : (
        <div className="border rounded-lg p-4 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-300">
            <FaClock />
            <span>{isLandlord ? 'Your rating of the tenant is pending' : 'Landlord rating pending'}</span>
          </div>
          {isLandlord && onRateNow && mergedContract._id && (
            <button
              type="button"
              onClick={() => onRateNow(mergedContract, 'landlord')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center justify-center gap-2 shrink-0"
            >
              <FaStar /> Rate Tenant
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Contract Info */}
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
          <h3 className="font-semibold text-blue-800 dark:text-blue-200">
            {mergedContract.listingId?.name || 'Property'}
          </h3>
          {rating.bothRated ? (
            <span className="px-2.5 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-xs font-semibold flex items-center gap-1">
              <FaCheckCircle /> Complete
            </span>
          ) : (
            <span className="px-2.5 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 rounded-full text-xs font-semibold flex items-center gap-1">
              <FaClock /> Partial
            </span>
          )}
        </div>
        {address && (
          <p className="text-xs text-blue-700/80 dark:text-blue-300/80 flex items-center gap-1.5 mb-2">
            <FaMapMarkerAlt className="shrink-0" />
            <span>{address}</span>
          </p>
        )}
        <p className="text-sm text-blue-700 dark:text-blue-300">Contract ID: {mergedContract.contractId || rating.ratingId || 'N/A'}</p>
        <p className="text-sm text-blue-700 dark:text-blue-300">
          Rent: {hasRentAmount ? `₹${rentAmount.toLocaleString('en-IN')}/month` : 'N/A'}
        </p>
      </div>

      {/* Show current user's own rating section first for landlord; tenant/admin see Tenant -> Landlord first */}
      {isLandlord ? (
        <>
          {landlordSection}
          {tenantSection}
        </>
      ) : (
        <>
          {tenantSection}
          {landlordSection}
        </>
      )}

      {/* Status */}
      {rating.bothRated && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 flex flex-wrap items-center gap-2">
          <FaCheckCircle className="text-green-600 dark:text-green-400" />
          <span className="font-semibold text-green-800 dark:text-green-200">Both parties have completed their ratings</span>
          {rating.allRatingsCompletedAt && (
            <span className="text-xs text-green-600 dark:text-green-400 ml-auto">
              Completed: {new Date(rating.allRatingsCompletedAt).toLocaleDateString()}
            </span>
          )}
        </div>
      )}

      {/* Rating ID */}
      <div className="text-xs text-gray-500 dark:text-gray-400 pt-4 border-t dark:border-gray-700">
        Rating ID: <span className="font-mono">{rating.ratingId}</span>
      </div>
    </div>
  );
}

