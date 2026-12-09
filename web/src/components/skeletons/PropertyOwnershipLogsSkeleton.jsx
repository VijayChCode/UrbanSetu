import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const OWNERSHIP_LOGS_STAGES = [
  'Fetching immutable ownership ledger...',
  'Resolving transfer, removal & assignment records...',
  'Verifying actor metadata & timestamps...',
];

const PropertyOwnershipLogsSkeleton = () => {
  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 via-white to-gray-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={OWNERSHIP_LOGS_STAGES}
        theme="purple"
        label="Ownership Ledger"
        subtitle="Audit log verification"
      />

      <div className="py-4 sm:py-6 px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-5">
          {/* Header Banner */}
          <div className="psk-fade-up flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-gray-900 p-5 sm:p-6 rounded-2xl sm:rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-4">
              <Shimmer className="w-12 h-12 rounded-2xl flex-shrink-0" />
              <div className="space-y-2">
                <Shimmer className="h-7 w-52 sm:w-64 rounded-lg" />
                <Shimmer className="h-3.5 w-64 sm:w-80 rounded" />
              </div>
            </div>
            <Shimmer className="w-full sm:w-48 h-10 rounded-xl sm:rounded-2xl" />
          </div>

          {/* Filter Tabs & Search Bar */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-900 p-4 sm:p-5 rounded-2xl sm:rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-4"
            style={{ animationDelay: '0.07s' }}
          >
            <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-gray-800 rounded-xl w-full sm:w-auto">
              {[1, 2, 3, 4].map((t) => (
                <Shimmer key={t} className="h-8 w-20 rounded-lg" />
              ))}
            </div>
            <Shimmer className="w-full sm:w-80 h-10 rounded-xl sm:rounded-2xl" />
          </div>

          {/* Content Table / Mobile Cards */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-900 rounded-2xl sm:rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800 overflow-hidden"
            style={{ animationDelay: '0.14s' }}
          >
            {/* Mobile Cards */}
            <div className="block md:hidden divide-y divide-gray-100 dark:divide-gray-800">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Shimmer className="h-5 w-24 rounded-full" />
                    <Shimmer className="h-3 w-20 rounded" />
                  </div>
                  <div className="space-y-1.5">
                    <Shimmer className="h-4 w-44 rounded" />
                    <Shimmer className="h-3 w-32 rounded" />
                  </div>
                  <Shimmer className="h-16 w-full rounded-xl" />
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50/80 dark:bg-gray-800/60 border-b border-gray-100 dark:border-gray-800">
                  <tr>
                    {[20, 28, 32, 36, 24, 20].map((w, idx) => (
                      <th key={idx} className={`px-6 py-4 ${idx === 5 ? 'text-right' : ''}`}>
                        <Shimmer className={`h-3.5 w-${w} rounded ${idx === 5 ? 'ml-auto' : ''}`} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <tr key={i}>
                      <td className="px-6 py-4">
                        <Shimmer className="h-6 w-24 rounded-full" />
                      </td>
                      <td className="px-6 py-4 space-y-1.5">
                        <Shimmer className="h-4 w-36 rounded" />
                        <Shimmer className="h-3 w-24 rounded" />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <Shimmer className="w-8 h-8 rounded-full shrink-0" />
                          <div className="space-y-1">
                            <Shimmer className="h-3.5 w-24 rounded" />
                            <Shimmer className="h-2.5 w-14 rounded" />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Shimmer className="h-4 w-40 rounded" />
                      </td>
                      <td className="px-6 py-4">
                        <Shimmer className="h-3.5 w-28 rounded" />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Shimmer className="h-8 w-20 rounded-lg ml-auto" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PropertyOwnershipLogsSkeleton;
