import React from 'react';
import { FaFileContract, FaTools, FaFire } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const CONTRACT_STAGES = [
  'Fetching your Rent-Lock contracts...',
  'Verifying landlord & tenant signatures...',
  'Loading payment schedules & rent streaks...',
  'Preparing rental contract controls...',
];

export default function UserRentalContractsSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={CONTRACT_STAGES}
        theme="indigo"
        label="Rent-Lock"
        subtitle="Syncing lease agreements"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Header Card */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FaFileContract className="text-2xl" />
                </div>
                <div className="space-y-2">
                  <Shimmer className="h-8 w-56 sm:w-64 rounded-lg" />
                  <Shimmer className="h-4 w-60 rounded" />
                </div>
              </div>

              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-700/70">
                <FaTools className="text-gray-400 text-sm" />
                <Shimmer className="h-4 w-16 rounded" />
              </div>
            </div>

            {/* Filters & Active Rent Milestone */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex gap-2 flex-wrap">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <Shimmer key={i} className="h-10 w-24 sm:w-28 rounded-lg" />
                ))}
              </div>

              <div className="w-full md:w-64 space-y-2 bg-gray-50 dark:bg-gray-900/40 p-3 rounded-xl border border-gray-100 dark:border-gray-700/60">
                <div className="flex items-center justify-between">
                  <Shimmer className="h-3 w-28 rounded" />
                  <div className="flex items-center gap-1 text-orange-400">
                    <FaFire className="text-xs" />
                    <Shimmer className="h-3 w-10 rounded" />
                  </div>
                </div>
                <Shimmer className="h-2.5 w-full rounded-full" />
              </div>
            </div>
          </div>

          {/* Contracts List */}
          <div className="space-y-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border-2 border-gray-100 dark:border-gray-700"
                style={{ animationDelay: `${0.08 + i * 0.06}s` }}
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div className="flex-1 space-y-4">
                    {/* Contract Header */}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <Shimmer className="h-10 w-10 rounded-xl shrink-0" />
                        <div className="space-y-1.5">
                          <Shimmer className="h-6 w-48 sm:w-60 rounded-md" />
                          <Shimmer className="h-3.5 w-36 rounded" />
                        </div>
                      </div>
                      <Shimmer className="h-6 w-24 rounded-full" />
                    </div>

                    {/* 4-column Details Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-3 border-y border-gray-100 dark:border-gray-700/70">
                      {[0, 1, 2, 3].map((j) => (
                        <div key={j} className="space-y-1.5">
                          <Shimmer className="h-3.5 w-20 rounded" />
                          <Shimmer className="h-5 w-24 rounded-md" />
                        </div>
                      ))}
                    </div>

                    {/* Signature Status */}
                    <div className="flex flex-wrap items-center gap-4">
                      <Shimmer className="h-6 w-36 rounded-full" />
                      <Shimmer className="h-6 w-36 rounded-full" />
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Shimmer className="h-10 w-36 rounded-lg" />
                  <Shimmer className="h-10 w-32 rounded-lg" />
                  <Shimmer className="h-10 w-32 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
