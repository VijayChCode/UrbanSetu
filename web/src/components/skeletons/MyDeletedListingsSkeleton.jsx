import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const DELETED_LISTINGS_STAGES = [
  'Fetching removed property records...',
  'Checking retention windows & restoration status...',
  'Loading media thumbnails & audit metadata...',
];

export default function MyDeletedListingsSkeleton() {
  return (
    <div className="space-y-4 font-sans">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={DELETED_LISTINGS_STAGES}
        theme="rose"
        label="Trash Vault"
        subtitle="Deleted property archive"
        compact={true}
      />

      <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors duration-300">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/50 flex items-center justify-between gap-4">
          <Shimmer className="h-4 w-40 rounded-md" />
          <Shimmer className="h-6 w-20 rounded-full" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50/80 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {[1, 2, 3, 4].map((i) => (
                  <th key={i} className="px-6 py-4">
                    <Shimmer className={`h-3 rounded ${i === 4 ? 'w-20 ml-auto' : 'w-24'}`} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700/80">
              {[1, 2, 3, 4, 5].map((item, idx) => (
                <tr key={item} className="psk-fade-up" style={{ animationDelay: `${idx * 0.05}s` }}>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3.5">
                      <Shimmer className="w-12 h-12 rounded-xl flex-shrink-0" />
                      <div className="space-y-2">
                        <Shimmer className="h-4 w-36 sm:w-44 rounded" />
                        <Shimmer className="h-3 w-28 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-2">
                      <Shimmer className="h-5 w-20 rounded-full" />
                      <Shimmer className="h-3 w-24 rounded" />
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Shimmer className="h-3.5 w-28 rounded" />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-2 justify-end">
                      <Shimmer className="h-8 w-24 rounded-lg" />
                      <Shimmer className="h-8 w-8 rounded-lg" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
