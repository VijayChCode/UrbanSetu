import React from 'react';
import { FaHome } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const MY_LISTINGS_STAGES = [
  'Fetching your published properties...',
  'Syncing verification & ES-Verification checks...',
  'Loading offers, views & pricing metrics...',
  'Preparing portfolio filters...',
];

const MyListingsSkeleton = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900 font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={MY_LISTINGS_STAGES}
        theme="blue"
        label="My Portfolio"
        subtitle="Syncing your listings"
      />

      <div className="py-5 sm:py-8 px-2 md:px-8">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-2xl shadow-xl p-4 sm:p-6 border border-gray-100 dark:border-gray-800 transition-colors duration-300">
            {/* Header */}
            <div className="psk-fade-up flex flex-col md:flex-row md:items-center md:justify-between mb-6 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FaHome className="text-xl" />
                </div>
                <div className="space-y-1.5">
                  <Shimmer className="h-7 w-40 rounded-lg" />
                  <Shimmer className="h-3.5 w-52 rounded" />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                <Shimmer className="h-11 w-full sm:w-40 rounded-lg" />
                <Shimmer className="h-11 w-full sm:w-48 rounded-lg" />
              </div>
            </div>

            {/* Filters Grid matching MyListings.jsx */}
            <div
              className="psk-fade-up mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
              style={{ animationDelay: '0.08s' }}
            >
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
              <div className="grid grid-cols-2 gap-2">
                <Shimmer className="h-10 rounded-lg" />
                <Shimmer className="h-10 rounded-lg" />
              </div>
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
            </div>

            {/* Listings Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="psk-fade-up bg-white dark:bg-gray-900 border border-gray-200/80 dark:border-gray-700/80 rounded-xl shadow-sm overflow-hidden flex flex-col"
                  style={{ animationDelay: `${0.12 + i * 0.05}s` }}
                >
                  {/* Image */}
                  <div className="relative h-48 w-full">
                    <Shimmer className="h-full w-full" />
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/85 dark:bg-gray-900/85 backdrop-blur-sm">
                      <Shimmer className="h-3.5 w-14 rounded" />
                    </div>
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-white/85 dark:bg-gray-900/85 backdrop-blur-sm">
                      <Shimmer className="h-3.5 w-16 rounded" />
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <Shimmer className="h-6 w-3/4 rounded-md" />
                      <Shimmer className="h-4 w-full rounded" />
                      <div className="flex gap-3 pt-0.5">
                        <Shimmer className="h-4 w-14 rounded" />
                        <Shimmer className="h-4 w-14 rounded" />
                        <Shimmer className="h-4 w-20 rounded" />
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-1">
                      <Shimmer className="h-6 w-28 rounded-md" />
                      <Shimmer className="h-4 w-16 rounded" />
                    </div>

                    {/* Verification Status Banner */}
                    <div className="h-16 rounded-lg bg-gray-50 dark:bg-gray-800/70 border-l-4 border-blue-400/60 dark:border-blue-500/50 p-3 flex flex-col justify-center gap-2">
                      <Shimmer className="h-3.5 w-36 rounded" />
                      <Shimmer className="h-3 w-48 rounded" />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 pt-1">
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
    </div>
  );
};

export default MyListingsSkeleton;
