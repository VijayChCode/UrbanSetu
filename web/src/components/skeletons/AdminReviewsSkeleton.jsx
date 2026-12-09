import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_REVIEWS_STAGES = [
  'Fetching property reviews & sentiment analytics...',
  'Aggregating star distributions & top properties...',
  'Loading moderation queues & filters...',
];

export default function AdminReviewsSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_REVIEWS_STAGES}
        theme="amber"
        label="Reviews & Ratings"
        subtitle="Sentiment & moderation suite"
      />

      <div className="py-6 px-2 sm:px-4 md:px-8">
        <div className="max-w-6xl mx-auto bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 p-4 md:p-8">
          {/* Header */}
          <div className="psk-fade-up flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
            <Shimmer className="h-9 w-64 rounded-xl" />
            <div className="flex gap-2.5">
              <Shimmer className="h-10 w-28 rounded-xl" />
              <Shimmer className="h-10 w-28 rounded-xl" />
            </div>
          </div>

          {/* Analytics Block */}
          <div
            className="psk-fade-up mb-8 bg-gray-50 dark:bg-gray-900/50 rounded-2xl p-6 border border-gray-200 dark:border-gray-700"
            style={{ animationDelay: '0.06s' }}
          >
            <Shimmer className="h-7 w-48 rounded-lg mb-5" />
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 mb-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Shimmer key={i} className="h-24 rounded-xl" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Shimmer className="h-56 rounded-xl" />
              <Shimmer className="h-56 rounded-xl" />
            </div>
          </div>

          {/* Search & Filters */}
          <div className="psk-fade-up flex flex-col sm:flex-row gap-4 mb-6" style={{ animationDelay: '0.12s' }}>
            <Shimmer className="h-11 flex-1 rounded-xl" />
            <Shimmer className="h-11 w-36 rounded-xl" />
          </div>

          {/* Reviews List */}
          <div className="flex flex-col gap-4">
            {[1, 2, 3, 4].map((i, idx) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-5"
                style={{ animationDelay: `${0.16 + idx * 0.05}s` }}
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4 flex gap-4 items-center">
                    <Shimmer className="w-12 h-12 rounded-full flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Shimmer className="h-4 w-32 rounded" />
                      <Shimmer className="h-3 w-24 rounded" />
                      <Shimmer className="h-3 w-40 rounded" />
                    </div>
                  </div>
                  <div className="md:col-span-4 space-y-2">
                    <Shimmer className="h-4 w-28 rounded" />
                    <Shimmer className="h-3 w-full rounded" />
                    <Shimmer className="h-3 w-4/5 rounded" />
                  </div>
                  <div className="md:col-span-2 flex flex-col gap-2">
                    <Shimmer className="h-6 w-20 rounded-full" />
                    <Shimmer className="h-3 w-24 rounded" />
                  </div>
                  <div className="md:col-span-2 flex flex-col gap-2">
                    <Shimmer className="h-9 w-full rounded-xl" />
                    <Shimmer className="h-9 w-full rounded-xl" />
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
