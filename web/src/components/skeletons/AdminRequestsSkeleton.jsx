import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_REQUESTS_STAGES = [
  'Fetching user, agent & admin request queues...',
  'Verifying approval statuses & submitted credentials...',
  'Organizing filter tabs & review actions...',
];

export default function AdminRequestsSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_REQUESTS_STAGES}
        theme="indigo"
        label="Requests Queue"
        subtitle="Pending approvals & applications"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6 sm:p-8">
          {/* Header */}
          <div className="psk-fade-up flex items-center justify-between mb-8 flex-wrap gap-4">
            <div className="space-y-2.5">
              <Shimmer className="h-8 w-64 rounded-lg" />
              <Shimmer className="h-4 w-80 max-w-full rounded" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Shimmer className="h-8 w-24 rounded-full" />
              <Shimmer className="h-8 w-24 rounded-full" />
              <Shimmer className="h-8 w-24 rounded-full" />
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="psk-fade-up flex flex-wrap gap-2 mb-6" style={{ animationDelay: '0.07s' }}>
            {[1, 2, 3, 4].map((i) => (
              <Shimmer key={i} className="h-10 w-32 rounded-xl" />
            ))}
          </div>

          {/* Request Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i, idx) => (
              <div
                key={i}
                className="psk-fade-up bg-gradient-to-br from-gray-50 to-white dark:from-gray-800 dark:to-gray-900 rounded-2xl p-6 border border-gray-200 dark:border-gray-700 h-64 flex flex-col justify-between shadow-sm"
                style={{ animationDelay: `${0.1 + idx * 0.05}s` }}
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <Shimmer className="h-6 w-36 rounded" />
                    <Shimmer className="h-6 w-20 rounded-full" />
                  </div>
                  <div className="space-y-2">
                    <Shimmer className="h-4 w-full rounded" />
                    <Shimmer className="h-4 w-2/3 rounded" />
                    <Shimmer className="h-4 w-1/2 rounded" />
                    <Shimmer className="h-4 w-3/4 rounded" />
                  </div>
                </div>
                <div className="pt-4 border-t border-gray-200 dark:border-gray-700 flex gap-2.5">
                  <Shimmer className="h-10 flex-1 rounded-xl" />
                  <Shimmer className="h-10 flex-1 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
