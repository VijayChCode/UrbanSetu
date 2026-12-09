import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const MARKETING_INTEL_STAGES = [
  'Aggregating acquisition funnel & UTM attribution...',
  'Computing referrer conversions & medium breakdown...',
  'Rendering interactive campaign charts...',
];

export default function AdminMarketingIntelligenceSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={MARKETING_INTEL_STAGES}
        theme="purple"
        label="Sponsor Intelligence"
        subtitle="Funnel & UTM attribution analytics"
      />

      <div className="py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
        {/* Header Card */}
        <div className="psk-fade-up bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 shadow-xl border border-gray-100 dark:border-gray-800">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Shimmer className="w-12 h-12 rounded-2xl shrink-0" />
                <Shimmer className="h-9 w-64 sm:w-80 rounded-xl" />
              </div>
              <Shimmer className="h-4 w-72 sm:w-96 rounded" />
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-gray-100 dark:bg-gray-800 p-1.5 rounded-2xl flex gap-1.5 border border-gray-200 dark:border-gray-700">
                <Shimmer className="h-9 w-14 rounded-xl" />
                <Shimmer className="h-9 w-14 rounded-xl" />
                <Shimmer className="h-9 w-14 rounded-xl" />
              </div>
              <Shimmer className="h-12 w-12 rounded-2xl" />
            </div>
          </div>
        </div>

        {/* KPI Grid */}
        <div
          className="psk-fade-up grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          style={{ animationDelay: '0.07s' }}
        >
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-900 rounded-2xl p-6 shadow-md border border-gray-100 dark:border-gray-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <Shimmer className="h-4 w-28 rounded" />
                <Shimmer className="h-10 w-10 rounded-xl" />
              </div>
              <Shimmer className="h-8 w-24 rounded-lg" />
              <Shimmer className="h-3 w-36 rounded" />
            </div>
          ))}
        </div>

        {/* Charts Row */}
        <div
          className="psk-fade-up grid grid-cols-1 lg:grid-cols-2 gap-6"
          style={{ animationDelay: '0.13s' }}
        >
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-lg border border-gray-100 dark:border-gray-800 space-y-5">
            <Shimmer className="h-6 w-48 rounded-lg" />
            <Shimmer className="h-64 w-full rounded-2xl" />
          </div>
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-lg border border-gray-100 dark:border-gray-800 space-y-5 flex flex-col items-center">
            <Shimmer className="h-6 w-48 rounded-lg self-start" />
            <Shimmer className="h-60 w-60 rounded-full" />
          </div>
        </div>

        {/* Top Referrers Table */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 overflow-hidden"
          style={{ animationDelay: '0.18s' }}
        >
          <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
            <Shimmer className="h-6 w-44 rounded-lg" />
            <Shimmer className="h-8 w-24 rounded-full" />
          </div>
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4, 5].map((r) => (
              <div key={r} className="flex items-center justify-between gap-4 py-2">
                <Shimmer className="h-4 w-48 rounded" />
                <Shimmer className="h-4 w-20 rounded hidden sm:block" />
                <Shimmer className="h-4 w-24 rounded" />
                <Shimmer className="h-8 w-24 rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
