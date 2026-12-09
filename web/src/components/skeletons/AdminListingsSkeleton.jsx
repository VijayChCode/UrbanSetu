import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_LISTINGS_STAGES = [
  'Fetching platform property catalog...',
  'Loading verification statuses & moderation controls...',
  'Organizing grid filters & sorting...',
];

const AdminListingsSkeleton = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_LISTINGS_STAGES}
        theme="blue"
        label="Listings Console"
        subtitle="Syncing all platform properties"
      />

      <div className="max-w-6xl w-full mx-auto px-3 sm:px-6 md:px-8 py-6">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6 transition-colors duration-300">
          {/* Header Section */}
          <div className="psk-fade-up flex flex-col md:flex-row md:items-center md:justify-between mb-6 gap-4">
            <Shimmer className="h-8 w-64 rounded-lg" />
            <div className="flex flex-wrap items-center gap-2">
              <Shimmer className="h-10 w-24 rounded-lg" />
              <Shimmer className="h-10 w-24 rounded-lg" />
              <Shimmer className="h-10 w-24 rounded-lg" />
              <Shimmer className="h-10 w-44 rounded-lg" />
            </div>
          </div>

          {/* Filters */}
          <div
            className="psk-fade-up mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            style={{ animationDelay: '0.06s' }}
          >
            {[1, 2, 3].map((i) => (
              <Shimmer key={i} className="h-10 rounded-lg" />
            ))}
            <div className="grid grid-cols-2 gap-2">
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
            </div>
            {[4, 5, 6, 7].map((i) => (
              <Shimmer key={i} className="h-10 rounded-lg" />
            ))}
          </div>

          {/* Listings Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i, idx) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm overflow-hidden"
                style={{ animationDelay: `${0.1 + idx * 0.05}s` }}
              >
                <Shimmer className="h-48 w-full rounded-none" />
                <div className="p-4 space-y-3">
                  <Shimmer className="h-5 w-3/4 rounded" />
                  <Shimmer className="h-5 w-24 rounded-full" />
                  <Shimmer className="h-4 w-full rounded" />

                  <div className="flex items-center gap-4 pt-1">
                    <Shimmer className="h-3.5 w-12 rounded" />
                    <Shimmer className="h-3.5 w-12 rounded" />
                    <Shimmer className="h-3.5 w-16 rounded" />
                  </div>

                  <div className="flex justify-between items-center pt-1">
                    <Shimmer className="h-6 w-24 rounded" />
                    <Shimmer className="h-4 w-16 rounded-full" />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Shimmer className="flex-1 h-9 rounded-lg" />
                    <Shimmer className="flex-1 h-9 rounded-lg" />
                    <Shimmer className="flex-1 h-9 rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminListingsSkeleton;
