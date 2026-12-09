import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_SERVICES_STAGES = [
  'Fetching home services & mover dispatch tickets...',
  'Syncing partner assignments & completion metrics...',
  'Loading filterable operations tables...',
];

export default function AdminServicesSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_SERVICES_STAGES}
        theme="emerald"
        label="Services Desk"
        subtitle="Operations & movers tracker"
      />

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="psk-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="space-y-2">
            <Shimmer className="h-8 w-56 rounded-lg" />
            <Shimmer className="h-4 w-72 rounded" />
          </div>
          <Shimmer className="h-10 w-28 rounded-xl" />
        </div>

        {/* Summary Cards */}
        <div
          className="psk-fade-up grid grid-cols-2 md:grid-cols-4 gap-4 mb-6"
          style={{ animationDelay: '0.06s' }}
        >
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-4 border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center h-24 space-y-2"
            >
              <Shimmer className="h-3.5 w-16 rounded" />
              <Shimmer className="h-7 w-12 rounded-md" />
            </div>
          ))}
        </div>

        {/* Filters */}
        <div
          className="psk-fade-up grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5"
          style={{ animationDelay: '0.1s' }}
        >
          <Shimmer className="h-10 w-full rounded-xl" />
          <Shimmer className="h-10 w-full rounded-xl" />
          <Shimmer className="h-10 w-full rounded-xl" />
        </div>

        {/* Services Table */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden mb-10"
          style={{ animationDelay: '0.14s' }}
        >
          <div className="bg-gray-50 dark:bg-gray-900/50 px-5 py-3.5 border-b border-gray-200 dark:border-gray-700 flex gap-4">
            {[1, 2, 3, 4].map((c) => (
              <Shimmer key={c} className="h-4 flex-1 rounded" />
            ))}
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="px-5 py-4 border-b border-gray-100 dark:border-gray-700/80 flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-1/4 space-y-2">
                <Shimmer className="h-4 w-32 rounded" />
                <Shimmer className="h-3 w-24 rounded" />
              </div>
              <div className="w-full sm:w-1/4 space-y-2">
                <Shimmer className="h-4 w-32 rounded" />
                <Shimmer className="h-3 w-40 rounded" />
              </div>
              <div className="w-full sm:w-1/4 space-y-2">
                <Shimmer className="h-3.5 w-full rounded" />
                <Shimmer className="h-3.5 w-2/3 rounded" />
              </div>
              <div className="w-full sm:w-1/4 flex gap-2 justify-start sm:justify-end">
                <Shimmer className="h-8 w-20 rounded-lg" />
                <Shimmer className="h-8 w-20 rounded-lg" />
              </div>
            </div>
          ))}
        </div>

        {/* Movers Section */}
        <div className="border-t border-gray-200 dark:border-gray-700 pt-8">
          <div className="flex items-center justify-between mb-5">
            <Shimmer className="h-6 w-44 rounded-lg" />
            <Shimmer className="h-9 w-28 rounded-xl" />
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg overflow-hidden border border-gray-100 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-5 flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <Shimmer className="h-4 w-48 rounded" />
                  <Shimmer className="h-3 w-64 rounded" />
                </div>
                <Shimmer className="h-8 w-24 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
