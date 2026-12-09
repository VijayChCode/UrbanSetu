import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const SECURITY_INTEL_STAGES = [
  'Analyzing Sentinel threat detections & anomalies...',
  'Aggregating OTP failures, brute-force & risk distributions...',
  'Preparing incident timeline & remediation actions...',
];

const SecurityIntelligenceSkeleton = () => {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={SECURITY_INTEL_STAGES}
        theme="rose"
        label="Sentinel AI"
        subtitle="Security threat intelligence"
      />

      <div className="py-6 px-4 md:px-8 max-w-7xl mx-auto">
        {/* Header */}
        <div className="psk-fade-up flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div className="space-y-2">
            <Shimmer className="h-9 w-64 rounded-xl" />
            <Shimmer className="h-4 w-96 max-w-full rounded" />
          </div>
          <div className="flex items-center gap-3">
            <Shimmer className="h-5 w-32 rounded-full" />
            <Shimmer className="h-10 w-10 rounded-full" />
          </div>
        </div>

        {/* Summary Cards */}
        <div
          className="psk-fade-up grid grid-cols-1 md:grid-cols-3 gap-6 mb-10"
          style={{ animationDelay: '0.07s' }}
        >
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-5"
            >
              <Shimmer className="h-14 w-14 rounded-2xl flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <Shimmer className="h-4 w-28 rounded" />
                <Shimmer className="h-8 w-20 rounded-lg" />
              </div>
            </div>
          ))}
        </div>

        {/* Charts Grid */}
        <div
          className="psk-fade-up grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10"
          style={{ animationDelay: '0.12s' }}
        >
          <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center">
            <Shimmer className="h-6 w-48 rounded-lg mb-6 self-start" />
            <Shimmer className="h-60 w-60 rounded-full" />
            <Shimmer className="h-4 w-3/4 rounded mt-6" />
          </div>
          <div className="bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700">
            <Shimmer className="h-6 w-48 rounded-lg mb-6" />
            <Shimmer className="h-60 w-full rounded-2xl" />
            <Shimmer className="h-4 w-3/4 rounded mx-auto mt-6" />
          </div>
        </div>

        {/* Incidents Table */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden"
          style={{ animationDelay: '0.18s' }}
        >
          <div className="p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between border-b border-gray-100 dark:border-gray-700 gap-4">
            <Shimmer className="h-12 w-full md:w-1/2 rounded-2xl" />
            <div className="flex items-center gap-2">
              <Shimmer className="h-10 w-24 rounded-xl" />
              <Shimmer className="h-10 w-24 rounded-xl" />
            </div>
          </div>
          <div className="p-6 divide-y divide-gray-100 dark:divide-gray-700">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="flex justify-between items-center py-4 gap-4">
                <Shimmer className="h-4 w-32 rounded" />
                <Shimmer className="h-4 w-24 rounded hidden sm:block" />
                <Shimmer className="h-4 w-16 rounded hidden md:block" />
                <Shimmer className="h-4 w-24 rounded" />
                <Shimmer className="h-6 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SecurityIntelligenceSkeleton;
