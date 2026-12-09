import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_DISPUTES_STAGES = [
  'Fetching active rental & booking disputes...',
  'Loading evidence logs, escalation levels & SLA timers...',
  'Preparing arbitration & resolution controls...',
];

export default function AdminDisputesSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_DISPUTES_STAGES}
        theme="rose"
        label="Dispute Resolution"
        subtitle="Case arbitration & evidence desk"
      />

      <div className="py-6 px-4 md:px-8 max-w-7xl mx-auto">
        <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div className="space-y-2">
              <Shimmer className="h-8 w-64 rounded-lg" />
              <Shimmer className="h-4 w-56 rounded" />
            </div>
            <Shimmer className="h-10 w-10 rounded-full" />
          </div>

          <div className="flex border-b border-gray-200 dark:border-gray-700 mb-5 gap-3 pb-3">
            <Shimmer className="h-10 w-40 rounded-xl" />
            <Shimmer className="h-10 w-40 rounded-xl" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Shimmer className="h-11 rounded-xl" />
            <Shimmer className="h-11 rounded-xl" />
            <Shimmer className="h-11 rounded-xl" />
            <Shimmer className="h-11 rounded-xl" />
          </div>
        </div>

        <div
          className="psk-fade-up grid grid-cols-2 md:grid-cols-5 gap-4 mb-6"
          style={{ animationDelay: '0.06s' }}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-800 rounded-2xl shadow-md p-4 flex flex-col items-center space-y-2 border border-gray-100 dark:border-gray-700"
            >
              <Shimmer className="h-4 w-20 rounded" />
              <Shimmer className="h-8 w-12 rounded-lg" />
            </div>
          ))}
        </div>

        <div className="space-y-4">
          {[1, 2, 3].map((i, idx) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border border-gray-100 dark:border-gray-700"
              style={{ animationDelay: `${0.1 + idx * 0.06}s` }}
            >
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex-1 space-y-4">
                  <div className="flex items-center gap-3">
                    <Shimmer className="h-10 w-10 rounded-xl shrink-0" />
                    <div className="space-y-2">
                      <Shimmer className="h-6 w-56 rounded" />
                      <Shimmer className="h-4 w-32 rounded" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((j) => (
                      <div key={j} className="space-y-1.5">
                        <Shimmer className="h-3.5 w-24 rounded" />
                        <Shimmer className="h-5 w-32 rounded" />
                      </div>
                    ))}
                  </div>
                  <Shimmer className="h-4 w-64 rounded" />
                </div>
                <Shimmer className="h-10 w-36 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
