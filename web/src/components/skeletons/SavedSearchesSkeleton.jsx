import React from 'react';
import { FaBell, FaBookmark } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const STAGES = [
  'Loading your saved searches...',
  'Checking matching property inventory...',
  'Syncing email alert schedules...',
  'Preparing saved search controls...',
];

export default function SavedSearchesSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={STAGES}
        theme="blue"
        label="Saved Searches"
        subtitle="Syncing search alerts"
      />

      <div className="max-w-6xl mx-auto py-8 px-4">
        <div className="bg-white/95 dark:bg-gray-900/95 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 p-5 sm:p-7 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <FaBookmark className="text-xl" />
              </div>
              <div className="space-y-2">
                <Shimmer className="h-7 w-48 rounded-lg" />
                <Shimmer className="h-4 w-72 rounded-lg" />
              </div>
            </div>
            <div className="flex gap-2">
              <Shimmer className="h-10 w-36 rounded-xl" />
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-gray-100 dark:border-gray-800 p-4 space-y-2 bg-gray-50/70 dark:bg-gray-800/40">
                <Shimmer className="h-3.5 w-24 rounded" />
                <Shimmer className="h-7 w-16 rounded-lg" />
              </div>
            ))}
          </div>

          {/* Saved search cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-2xl border border-gray-100 dark:border-gray-800 p-5 space-y-4 bg-white dark:bg-gray-900">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2 flex-1">
                    <Shimmer className="h-5 w-3/5 rounded-lg" />
                    <Shimmer className="h-3.5 w-2/5 rounded" />
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-400">
                    <FaBell className="text-sm" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Shimmer className="h-6 w-20 rounded-full" />
                  <Shimmer className="h-6 w-24 rounded-full" />
                  <Shimmer className="h-6 w-16 rounded-full" />
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-800">
                  <Shimmer className="h-8 w-28 rounded-lg" />
                  <div className="flex gap-2">
                    <Shimmer className="h-8 w-20 rounded-lg" />
                    <Shimmer className="h-8 w-8 rounded-lg" />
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
