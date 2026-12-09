import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const FRAUD_MGMT_STAGES = [
  'Scanning flagged accounts & suspicious listings...',
  'Evaluating risk scores & watchlists...',
  'Compiling fraud moderation queue...',
];

const AdminFraudManagementSkeleton = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={FRAUD_MGMT_STAGES}
        theme="rose"
        label="Fraud Shield"
        subtitle="Risk & abuse prevention"
      />

      <div className="py-6 px-3 sm:px-6 md:px-8 max-w-7xl mx-auto">
        <div className="w-full mx-auto bg-white dark:bg-gray-800/90 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-5 sm:p-6">
          {/* Header */}
          <div className="psk-fade-up flex items-center justify-between mb-6 gap-3 flex-wrap">
            <Shimmer className="h-9 w-64 rounded-xl" />
            <div className="flex gap-2 flex-wrap items-center">
              <Shimmer className="h-9 w-28 rounded-xl" />
              <Shimmer className="h-9 w-24 rounded-xl" />
              <Shimmer className="h-6 w-32 rounded-full" />
            </div>
          </div>

          {/* Stats Grid */}
          <div
            className="psk-fade-up grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
            style={{ animationDelay: '0.06s' }}
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-5 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border border-gray-100 dark:border-gray-700 space-y-3"
              >
                <Shimmer className="h-4 w-32 rounded" />
                <Shimmer className="h-8 w-20 rounded-lg" />
              </div>
            ))}
          </div>

          {/* Filter Bar */}
          <div
            className="psk-fade-up flex items-center gap-3 mb-6 flex-wrap"
            style={{ animationDelay: '0.1s' }}
          >
            <Shimmer className="h-10 w-32 rounded-xl" />
            <Shimmer className="h-10 w-40 rounded-xl" />
            <Shimmer className="h-10 w-32 rounded-xl" />
            <Shimmer className="h-10 flex-1 min-w-[180px] rounded-xl" />
            <Shimmer className="h-10 w-24 rounded-xl" />
          </div>

          {/* Table */}
          <div className="psk-fade-up space-y-4" style={{ animationDelay: '0.15s' }}>
            <Shimmer className="h-7 w-48 rounded-lg" />
            <div className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-2xl bg-white dark:bg-gray-800 shadow-sm">
              <div className="bg-gray-100 dark:bg-gray-900/50 p-4 border-b border-gray-200 dark:border-gray-700 grid grid-cols-5 gap-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Shimmer key={i} className="h-4 rounded" />
                ))}
              </div>
              {[1, 2, 3, 4, 5, 6].map((row) => (
                <div key={row} className="p-4 border-b border-gray-100 dark:border-gray-700 grid grid-cols-5 gap-4 items-center">
                  <Shimmer className="h-4 w-3/4 rounded" />
                  <Shimmer className="h-4 w-2/3 rounded" />
                  <Shimmer className="h-4 w-full rounded" />
                  <Shimmer className="h-6 w-20 rounded-full" />
                  <div className="flex gap-2">
                    <Shimmer className="h-7 w-14 rounded-lg" />
                    <Shimmer className="h-7 w-16 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminFraudManagementSkeleton;
