import React from 'react';
import { FaStar, FaHome } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const RATINGS_STAGES = [
  'Fetching your rental rating exchanges...',
  'Checking completed & pending tenant/landlord reviews...',
  'Syncing verified star scores & feedback...',
  'Preparing rental ratings dashboard...',
];

export default function UserRentalRatingsSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={RATINGS_STAGES}
        theme="amber"
        label="Ratings"
        subtitle="Syncing rental feedback"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header & Filters Card */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-yellow-50 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400 flex items-center justify-center shrink-0">
                <FaStar className="text-2xl" />
              </div>
              <div className="space-y-2">
                <Shimmer className="h-8 w-52 sm:w-60 rounded-lg" />
                <Shimmer className="h-4 w-64 sm:w-80 rounded" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
            </div>
          </div>

          {/* Available Contracts for Rating */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700"
            style={{ animationDelay: '0.07s' }}
          >
            <div className="flex items-center gap-2.5 mb-4">
              <FaHome className="text-blue-600 dark:text-blue-400 text-lg" />
              <Shimmer className="h-6 w-48 rounded-md" />
            </div>
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="border border-gray-100 dark:border-gray-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-2">
                    <Shimmer className="h-5 w-48 rounded-md" />
                    <Shimmer className="h-4 w-36 rounded" />
                  </div>
                  <Shimmer className="h-9 w-full sm:w-32 rounded-lg" />
                </div>
              ))}
            </div>
          </div>

          {/* Ratings Exchange List */}
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border-2 border-gray-100 dark:border-gray-700"
                style={{ animationDelay: `${0.12 + i * 0.06}s` }}
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-5">
                  <div className="flex-1 space-y-4">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Shimmer className="h-6 w-48 sm:w-56 rounded-md" />
                      <Shimmer className="h-6 w-24 rounded-full" />
                    </div>
                    <Shimmer className="h-4 w-40 rounded" />

                    {/* Mutual Rating Blocks */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {[0, 1].map((block) => (
                        <div
                          key={block}
                          className="p-4 bg-gray-50/80 dark:bg-gray-900/50 rounded-xl border border-gray-200/80 dark:border-gray-700 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <Shimmer className="h-5 w-36 rounded" />
                            <div className="flex gap-1">
                              {[0, 1, 2, 3, 4].map((s) => (
                                <FaStar key={s} className="text-gray-200 dark:text-gray-700 text-sm" />
                              ))}
                            </div>
                          </div>
                          <Shimmer className="h-3.5 w-28 rounded" />
                          <Shimmer className="h-4 w-full rounded" />
                          <Shimmer className="h-4 w-3/4 rounded" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
                    <Shimmer className="h-10 w-full md:w-32 rounded-lg" />
                    <Shimmer className="h-10 w-full md:w-32 rounded-lg" />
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
