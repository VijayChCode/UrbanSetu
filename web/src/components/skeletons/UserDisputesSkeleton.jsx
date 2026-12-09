import React from 'react';
import { FaGavel, FaFileAlt, FaCheckCircle } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const DISPUTE_STAGES = [
  'Loading your dispute resolution cases...',
  'Syncing rental & sales mediation threads...',
  'Checking priority & review statuses...',
  'Preparing case management timeline...',
];

export default function UserDisputesSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={DISPUTE_STAGES}
        theme="rose"
        label="Resolution"
        subtitle="Syncing dispute cases"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header & Tabs Card */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FaGavel className="text-2xl" />
                </div>
                <div className="space-y-2">
                  <Shimmer className="h-8 w-52 sm:w-60 rounded-lg" />
                  <Shimmer className="h-4 w-64 sm:w-80 rounded" />
                </div>
              </div>
              <Shimmer className="h-12 w-full md:w-48 rounded-lg" />
            </div>

            {/* Rental / Sales Tabs */}
            <div className="flex border-b border-gray-200 dark:border-gray-700 mb-6">
              <div className="flex-1 py-3 flex items-center justify-center gap-2 border-b-2 border-blue-500/70">
                <FaFileAlt className="text-blue-500/60" />
                <Shimmer className="h-5 w-28 rounded" />
                <Shimmer className="h-5 w-7 rounded-full" />
              </div>
              <div className="flex-1 py-3 flex items-center justify-center gap-2">
                <FaCheckCircle className="text-gray-300 dark:text-gray-600" />
                <Shimmer className="h-5 w-28 rounded" />
                <Shimmer className="h-5 w-7 rounded-full" />
              </div>
            </div>

            {/* 3-Column Filters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
            </div>
          </div>

          {/* Disputes List */}
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border-2 border-gray-100 dark:border-gray-700"
                style={{ animationDelay: `${0.08 + i * 0.06}s` }}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                  <div className="flex-1 space-y-4">
                    {/* Dispute Header */}
                    <div className="flex items-center gap-3 flex-wrap">
                      <Shimmer className="h-10 w-10 rounded-xl shrink-0" />
                      <div className="space-y-1.5 flex-1 min-w-[200px]">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <Shimmer className="h-6 w-48 sm:w-64 rounded-md" />
                          <Shimmer className="h-6 w-24 rounded-full" />
                          <Shimmer className="h-6 w-20 rounded-full" />
                        </div>
                        <Shimmer className="h-3.5 w-36 rounded" />
                      </div>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-2">
                      {[0, 1, 2, 3].map((j) => (
                        <div key={j} className="space-y-1.5">
                          <Shimmer className="h-3.5 w-20 rounded" />
                          <Shimmer className="h-5 w-24 rounded-md" />
                        </div>
                      ))}
                    </div>

                    <Shimmer className="h-4 w-5/6 sm:w-2/3 rounded" />
                  </div>

                  {/* View Details Action */}
                  <div className="shrink-0">
                    <Shimmer className="h-10 w-full md:w-36 rounded-lg" />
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
