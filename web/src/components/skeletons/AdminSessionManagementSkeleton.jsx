import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const SESSION_MGMT_STAGES = [
  'Scanning active sessions across all accounts...',
  'Resolving device fingerprints, IPs & locations...',
  'Synchronizing concurrent access controls...',
];

export default function AdminSessionManagementSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={SESSION_MGMT_STAGES}
        theme="indigo"
        label="Session Control"
        subtitle="Global device & access registry"
      />

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header Section */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="flex-1 space-y-3">
                <Shimmer className="h-8 w-64 rounded-lg" />
                <Shimmer className="h-5 w-96 max-w-full rounded" />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex rounded-xl bg-gray-50 dark:bg-gray-900/50 p-1.5 border border-gray-200 dark:border-gray-700 gap-1.5">
                  <Shimmer className="h-8 w-24 rounded-lg" />
                  <Shimmer className="h-8 w-24 rounded-lg" />
                </div>
                <Shimmer className="h-11 w-28 rounded-xl" />
              </div>
            </div>
          </div>

          {/* Search & Filters */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6"
            style={{ animationDelay: '0.07s' }}
          >
            <div className="flex flex-col md:flex-row gap-4">
              <Shimmer className="h-12 flex-1 rounded-xl" />
              <Shimmer className="h-12 w-36 rounded-xl" />
            </div>
          </div>

          {/* Sessions Table */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden"
            style={{ animationDelay: '0.13s' }}
          >
            <div className="px-6 py-5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/50 flex items-center justify-between">
              <Shimmer className="h-6 w-48 rounded-md" />
              <Shimmer className="h-6 w-24 rounded-full" />
            </div>

            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between gap-4">
                <div className="flex items-center flex-1 min-w-0">
                  <Shimmer className="h-10 w-10 rounded-full shrink-0" />
                  <div className="ml-4 space-y-2">
                    <Shimmer className="h-4 w-32 rounded" />
                    <Shimmer className="h-3 w-40 rounded" />
                  </div>
                </div>
                <div className="hidden md:flex items-center gap-3 flex-1">
                  <Shimmer className="h-6 w-6 rounded" />
                  <div className="space-y-1.5">
                    <Shimmer className="h-4 w-28 rounded" />
                    <Shimmer className="h-4 w-20 rounded-full" />
                  </div>
                </div>
                <div className="hidden md:block flex-1 space-y-1.5">
                  <Shimmer className="h-4 w-32 rounded" />
                  <Shimmer className="h-3 w-24 rounded" />
                </div>
                <div className="hidden lg:block w-32">
                  <Shimmer className="h-4 w-24 rounded" />
                </div>
                <div className="w-24 flex justify-end gap-2">
                  <Shimmer className="h-8 w-8 rounded-lg" />
                  <Shimmer className="h-8 w-8 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
