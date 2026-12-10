import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_MANAGEMENT_STAGES = [
  'Verifying admin session & fetching accounts directory...',
  'Syncing user statuses, approvals & role permissions...',
  'Loading softbanned & purged account records...',
];

export default function AdminManagementSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_MANAGEMENT_STAGES}
        theme="indigo"
        label="Accounts Management"
        subtitle="Users, admins & access controls"
      />

      <div className="py-8 px-2 md:px-8">
        <div className="max-w-6xl mx-auto bg-white/90 dark:bg-gray-900/90 backdrop-blur-md rounded-2xl shadow-2xl p-4 sm:p-8 border border-white/20 dark:border-gray-800 transition-colors duration-300">
          {/* Header Section */}
          <div className="psk-fade-up flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-6 sm:mb-8">
            <Shimmer className="h-9 sm:h-10 w-64 sm:w-80 rounded-xl mx-auto sm:mx-0" />
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 sm:gap-3">
              <Shimmer className="h-9 sm:h-10 w-36 rounded-xl" />
              <Shimmer className="h-9 sm:h-10 w-28 rounded-xl" />
            </div>
          </div>

          {/* Role & Queue Tabs */}
          <div
            className="psk-fade-up flex overflow-x-auto gap-2 sm:gap-4 mb-8 pb-1"
            style={{ animationDelay: '0.05s' }}
          >
            <Shimmer className="h-11 sm:h-12 w-28 sm:w-36 rounded-xl flex-shrink-0" />
            <Shimmer className="h-11 sm:h-12 w-28 sm:w-36 rounded-xl flex-shrink-0" />
            <Shimmer className="h-11 sm:h-12 w-36 sm:w-52 rounded-xl flex-shrink-0" />
            <Shimmer className="h-11 sm:h-12 w-36 sm:w-48 rounded-xl flex-shrink-0" />
          </div>

          {/* Search & Filters Panel */}
          <div
            className="psk-fade-up mb-8 bg-gray-50/70 dark:bg-gray-800/50 p-5 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700/80"
            style={{ animationDelay: '0.1s' }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-3">
              <Shimmer className="h-12 w-full rounded-xl" />
              <Shimmer className="h-12 w-full rounded-xl" />
              <Shimmer className="h-12 w-full rounded-xl" />
              <Shimmer className="h-12 w-full rounded-xl" />
            </div>
            <div className="space-y-1.5 pt-1">
              <Shimmer className="h-3.5 w-80 max-w-full rounded" />
              <Shimmer className="h-3.5 w-96 max-w-full rounded" />
            </div>
          </div>

          {/* Section Title */}
          <div
            className="psk-fade-up flex items-center gap-2.5 mb-6"
            style={{ animationDelay: '0.14s' }}
          >
            <Shimmer className="h-6 w-6 rounded-md" />
            <Shimmer className="h-7 w-40 rounded-lg" />
          </div>

          {/* 3-Column Account Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {[1, 2, 3, 4, 5, 6].map((i, idx) => (
              <div
                key={i}
                className="psk-fade-up w-full bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl shadow-sm p-5 flex flex-col gap-4"
                style={{ animationDelay: `${0.16 + idx * 0.04}s` }}
              >
                <div className="flex items-start gap-4">
                  <Shimmer className="w-16 h-16 rounded-full flex-shrink-0" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Shimmer className="h-5 w-32 rounded-md" />
                      <Shimmer className="h-5 w-16 rounded-md flex-shrink-0" />
                    </div>
                    <Shimmer className="h-3.5 w-44 max-w-full rounded" />
                    <Shimmer className="h-3.5 w-28 rounded" />
                    <Shimmer className="h-3.5 w-24 rounded" />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 dark:border-gray-700/70">
                  <Shimmer className="h-9 w-24 rounded-lg" />
                  <Shimmer className="h-9 w-24 rounded-lg" />
                  <Shimmer className="h-9 flex-1 min-w-[96px] rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
