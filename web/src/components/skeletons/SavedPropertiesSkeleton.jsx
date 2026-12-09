import React from 'react';
import { FaBookmark, FaEye } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const WISHLIST_STAGES = [
  'Loading your saved wishlist...',
  'Syncing property availability & offers...',
  'Checking baseline price updates...',
  'Preparing wishlist comparison & stats...',
];

const WATCHLIST_STAGES = [
  'Loading your tracked watchlist...',
  'Fetching real-time price drop alerts...',
  'Comparing baseline vs current valuations...',
  'Preparing watchlist analytics...',
];

export default function SavedPropertiesSkeleton({ variant = 'wishlist' }) {
  const isWatchlist = variant === 'watchlist';

  return (
    <div
      className={`min-h-screen font-sans overflow-x-hidden transition-colors duration-300 ${
        isWatchlist
          ? 'bg-gradient-to-br from-purple-50 to-pink-100 dark:from-gray-950 dark:to-gray-900'
          : 'bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900'
      }`}
    >
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={isWatchlist ? WATCHLIST_STAGES : WISHLIST_STAGES}
        theme={isWatchlist ? 'rose' : 'purple'}
        label={isWatchlist ? 'Watchlist' : 'Wishlist'}
        subtitle={isWatchlist ? 'Tracking property prices' : 'Syncing saved homes'}
      />

      <div className="py-4 sm:py-8 px-2 sm:px-4 md:px-8">
        <div className="max-w-6xl mx-auto bg-white/95 dark:bg-gray-900/95 backdrop-blur-sm rounded-2xl shadow-xl dark:shadow-purple-900/10 p-3 sm:p-5 lg:p-6 border border-gray-100 dark:border-gray-800 transition-colors duration-300">
          {/* Header */}
          <div className="psk-fade-up flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-inner ${
                  isWatchlist
                    ? 'bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400'
                    : 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400'
                }`}
              >
                {isWatchlist ? <FaEye className="text-xl" /> : <FaBookmark className="text-xl" />}
              </div>
              <div className="space-y-2">
                <Shimmer className="h-7 w-44 sm:w-56 rounded-lg" />
                <div className="flex items-center gap-2">
                  <Shimmer className="h-4 w-28 rounded-md" />
                  <Shimmer className="h-4 w-32 rounded-full bg-purple-100 dark:bg-purple-900/30" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1 gap-1">
                <Shimmer className="w-8 h-8 rounded-md" />
                <Shimmer className="w-8 h-8 rounded-md" />
              </div>
              <Shimmer className="w-20 h-9 rounded-lg" />
              <Shimmer className="w-28 h-9 rounded-lg" />
              <Shimmer className="w-20 h-9 rounded-lg" />
              <Shimmer className="w-22 h-9 rounded-lg" />
            </div>
          </div>

          {/* Mini Stats Strip */}
          <div
            className="psk-fade-up grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6"
            style={{ animationDelay: '0.06s' }}
          >
            {[0, 1, 2, 3].map((stat) => (
              <div
                key={stat}
                className="rounded-xl p-3.5 border border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50 space-y-2"
              >
                <Shimmer className="h-3 w-20 rounded" />
                <Shimmer className="h-5 w-24 rounded-md" />
              </div>
            ))}
          </div>

          {/* Search & Sort Controls */}
          <div
            className="psk-fade-up mb-6 flex flex-col sm:flex-row gap-3"
            style={{ animationDelay: '0.12s' }}
          >
            <Shimmer className="h-11 flex-1 rounded-xl" />
            <div className="flex gap-2.5">
              <Shimmer className="h-11 w-32 rounded-xl" />
              <Shimmer className="h-11 w-36 rounded-xl" />
            </div>
          </div>

          {/* Property Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-5">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800/90 rounded-2xl border border-gray-100 dark:border-gray-700/80 shadow-sm overflow-hidden flex flex-col"
                style={{ animationDelay: `${0.16 + i * 0.04}s` }}
              >
                {/* Image Container */}
                <div className="relative h-48 w-full overflow-hidden">
                  <Shimmer className="h-full w-full" />
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
                    <Shimmer className="h-3 w-14 rounded" />
                  </div>
                  <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/85 dark:bg-gray-900/85 backdrop-blur-sm flex items-center justify-center shadow-sm">
                    <Shimmer className="w-4 h-4 rounded-full" />
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 px-2 py-1 rounded-lg bg-black/35 backdrop-blur-sm">
                    <Shimmer hero className="h-3 w-16 rounded" />
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <Shimmer className="h-5 w-4/5 rounded-md" />
                    <Shimmer className="h-3.5 w-2/3 rounded" />
                    <div className="flex items-center gap-2 pt-1">
                      <Shimmer className="h-5 w-14 rounded-md" />
                      <Shimmer className="h-5 w-14 rounded-md" />
                      <Shimmer className="h-5 w-16 rounded-md" />
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-gray-100 dark:border-gray-700/70 flex items-center justify-between">
                    <Shimmer className="h-6 w-24 rounded-md" />
                    <Shimmer className="h-8 w-20 rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
