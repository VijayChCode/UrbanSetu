import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const CLIENT_ERROR_STAGES = [
  'Collecting telemetry stack traces...',
  'Grouping browser & route diagnostics...',
  'Sorting latest incident reports...',
];

const ClientErrorSkeleton = () => {
  return (
    <div className="space-y-4 font-sans">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={CLIENT_ERROR_STAGES}
        theme="rose"
        label="Telemetry"
        subtitle="Frontend exception feed"
        compact={true}
      />

      {[1, 2, 3, 4].map((i, idx) => (
        <div
          key={i}
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-md p-5 border border-gray-100 dark:border-gray-700"
          style={{ animationDelay: `${idx * 0.06}s` }}
        >
          <div className="flex flex-col md:flex-row gap-4 mb-4 border-b border-gray-100 dark:border-gray-700 pb-4">
            <Shimmer className="w-11 h-11 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2.5">
              <Shimmer className="h-5 w-1/3 rounded-md" />
              <div className="flex flex-wrap gap-2">
                <Shimmer className="h-3.5 w-24 rounded-full" />
                <Shimmer className="h-3.5 w-28 rounded-full" />
                <Shimmer className="h-3.5 w-20 rounded-full" />
              </div>
            </div>
            <Shimmer className="h-7 w-20 rounded-full shrink-0" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-2.5">
              <Shimmer className="h-4 w-32 rounded" />
              <Shimmer className="h-28 w-full rounded-xl" />
            </div>
            <div className="space-y-3 lg:pl-6 pt-3 lg:pt-0 lg:border-l border-gray-100 dark:border-gray-700">
              <Shimmer className="h-4 w-32 rounded" />
              <div className="space-y-2">
                <Shimmer className="h-3 w-full rounded" />
                <Shimmer className="h-3 w-3/4 rounded" />
                <Shimmer className="h-3 w-5/6 rounded" />
                <Shimmer className="h-3 w-2/3 rounded" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ClientErrorSkeleton;
