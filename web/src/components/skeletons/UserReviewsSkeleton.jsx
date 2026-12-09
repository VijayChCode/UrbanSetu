import React from 'react';
import { FaStar } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const REVIEWS_STAGES = [
  'Fetching your submitted property reviews...',
  'Calculating rating averages & helpful votes...',
  'Syncing review moderation & analytics...',
  'Preparing your review cards...',
];

export default function UserReviewsSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans overflow-x-hidden transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={REVIEWS_STAGES}
        theme="blue"
        label="My Reviews"
        subtitle="Syncing rating history"
      />

      <div className="py-4 sm:py-8 px-2 sm:px-4 md:px-8">
        <div className="max-w-6xl mx-auto bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm rounded-2xl shadow-xl p-3 sm:p-5 lg:p-6 border border-gray-100 dark:border-gray-700 transition-colors duration-300">
          {/* Header */}
          <div className="psk-fade-up flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FaStar className="text-2xl" />
              </div>
              <div className="space-y-2">
                <Shimmer className="h-7 w-44 rounded-lg" />
                <div className="flex items-center gap-2">
                  <Shimmer className="h-4 w-28 rounded" />
                  <Shimmer className="h-4 w-32 rounded-full" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-1 gap-1">
                <Shimmer className="w-8 h-8 rounded-md" />
                <Shimmer className="w-8 h-8 rounded-md" />
              </div>
              <Shimmer className="h-9 w-24 rounded-lg" />
              <Shimmer className="h-9 w-20 rounded-lg" />
              <Shimmer className="h-9 w-24 rounded-lg" />
              <Shimmer className="h-9 w-32 rounded-lg" />
            </div>
          </div>

          {/* Quick Analytics Strip */}
          <div
            className="psk-fade-up mb-6 bg-gray-50/70 dark:bg-gray-900/40 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 sm:p-5 grid grid-cols-2 md:grid-cols-4 gap-4"
            style={{ animationDelay: '0.06s' }}
          >
            {[0, 1, 2, 3].map((s) => (
              <div key={s} className="space-y-2">
                <Shimmer className="h-3.5 w-24 rounded" />
                <Shimmer className="h-6 w-20 rounded-md" />
              </div>
            ))}
          </div>

          {/* Search & Sort Controls */}
          <div
            className="psk-fade-up mb-6 flex flex-col sm:flex-row gap-3"
            style={{ animationDelay: '0.12s' }}
          >
            <Shimmer className="h-11 flex-1 rounded-xl" />
            <Shimmer className="h-11 w-full sm:w-40 rounded-xl" />
          </div>

          {/* 4-Column Reviews Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div
                key={i}
                className="psk-fade-up rounded-2xl shadow-md border border-gray-100 dark:border-gray-700 overflow-hidden flex flex-col bg-white dark:bg-gray-800"
                style={{ animationDelay: `${0.14 + i * 0.04}s` }}
              >
                {/* Card Header */}
                <div className="p-4 sm:p-5 bg-gray-50/80 dark:bg-gray-700/60 border-b border-gray-100 dark:border-gray-700 relative">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-2 flex-1">
                      <Shimmer className="h-5 w-4/5 rounded" />
                      <Shimmer className="h-3.5 w-3/5 rounded" />
                    </div>
                    <Shimmer className="h-6 w-16 rounded-full shrink-0" />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Shimmer className="w-4 h-4 rounded-full" />
                    <Shimmer className="h-3 w-24 rounded" />
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="flex gap-1">
                        {[0, 1, 2, 3, 4].map((s) => (
                          <FaStar key={s} className="text-gray-200 dark:text-gray-700 text-sm" />
                        ))}
                      </div>
                      <Shimmer className="w-8 h-4 rounded" />
                    </div>

                    <div className="space-y-2 mb-4">
                      <Shimmer className="h-3.5 w-full rounded" />
                      <Shimmer className="h-3.5 w-full rounded" />
                      <Shimmer className="h-3.5 w-2/3 rounded" />
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-700 flex items-center justify-end gap-2">
                    <Shimmer className="h-8 w-16 rounded-lg" />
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
