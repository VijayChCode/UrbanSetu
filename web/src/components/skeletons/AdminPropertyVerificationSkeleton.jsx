import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_VERIFICATION_STAGES = [
  'Fetching submitted property verification dossiers...',
  'Checking ownership proofs, deeds & photo audits...',
  'Indexing pending & verified queues...',
];

export default function AdminPropertyVerificationSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_VERIFICATION_STAGES}
        theme="emerald"
        label="Verification Desk"
        subtitle="Property authenticity audit"
      />

      <div className="py-6 px-4 md:px-8 max-w-7xl mx-auto">
        {/* Header Card */}
        <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div className="space-y-2">
              <Shimmer className="h-8 w-64 rounded-lg" />
              <Shimmer className="h-4 w-56 rounded" />
            </div>
            <Shimmer className="h-10 w-36 rounded-xl" />
          </div>

          {/* Tabs */}
          <div className="flex border-b border-gray-200 dark:border-gray-700 mb-5 gap-6 pb-3">
            <Shimmer className="h-7 w-36 rounded-lg" />
            <Shimmer className="h-7 w-36 rounded-lg" />
          </div>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-3">
            <Shimmer className="flex-1 h-11 rounded-xl" />
            <Shimmer className="w-full md:w-44 h-11 rounded-xl" />
            <Shimmer className="w-full md:w-36 h-11 rounded-xl" />
          </div>
        </div>

        {/* Verification Cards */}
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i, idx) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border border-gray-100 dark:border-gray-700"
              style={{ animationDelay: `${0.08 + idx * 0.05}s` }}
            >
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-3">
                    <Shimmer className="h-6 w-56 rounded" />
                    <Shimmer className="h-6 w-24 rounded-full" />
                  </div>
                  <Shimmer className="h-4 w-72 max-w-full rounded" />
                  <div className="flex flex-wrap items-center gap-4">
                    <Shimmer className="h-4 w-32 rounded" />
                    <Shimmer className="h-4 w-24 rounded" />
                    <Shimmer className="h-4 w-36 rounded" />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Shimmer className="h-10 w-32 rounded-xl" />
                  <Shimmer className="h-10 w-32 rounded-xl" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
