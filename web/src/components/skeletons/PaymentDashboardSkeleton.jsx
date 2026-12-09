import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const PAYMENTS_DASHBOARD_STAGES = [
  'Fetching platform revenue & gateway settlements...',
  'Aggregating monthly volume & payout charts...',
  'Loading transaction tabs & quick actions...',
];

export default function PaymentDashboardSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={PAYMENTS_DASHBOARD_STAGES}
        theme="emerald"
        label="Payment Desk"
        subtitle="Revenue & gateway ledger"
      />

      <div className="py-6 px-3 sm:px-6 md:px-8 max-w-7xl mx-auto">
        {/* Header */}
        <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-5 sm:p-6 mb-6 border border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3.5">
              <Shimmer className="w-11 h-11 rounded-2xl shrink-0" />
              <div className="space-y-2">
                <Shimmer className="h-7 w-52 rounded-lg" />
                <Shimmer className="h-4 w-36 rounded" />
              </div>
            </div>
            <Shimmer className="h-10 w-32 rounded-xl" />
          </div>
        </div>

        {/* Tabs */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg mb-6 p-2 border border-gray-100 dark:border-gray-700"
          style={{ animationDelay: '0.06s' }}
        >
          <div className="flex gap-3 px-2 py-1 overflow-x-auto">
            <Shimmer className="h-10 w-28 rounded-xl shrink-0" />
            <Shimmer className="h-10 w-36 rounded-xl shrink-0" />
            <Shimmer className="h-10 w-36 rounded-xl shrink-0" />
          </div>
        </div>

        {/* Content */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-5 sm:p-6 border border-gray-100 dark:border-gray-700"
          style={{ animationDelay: '0.12s' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-gray-50 dark:bg-gray-900/50 rounded-2xl p-5 h-32 flex justify-between items-start border border-gray-100 dark:border-gray-700"
              >
                <div className="space-y-2.5">
                  <Shimmer className="h-4 w-24 rounded" />
                  <Shimmer className="h-8 w-32 rounded-lg" />
                </div>
                <Shimmer className="h-9 w-9 rounded-xl" />
              </div>
            ))}
          </div>

          <Shimmer className="h-64 w-full rounded-2xl mb-8" />

          <div>
            <Shimmer className="h-6 w-36 rounded mb-4" />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Shimmer key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
