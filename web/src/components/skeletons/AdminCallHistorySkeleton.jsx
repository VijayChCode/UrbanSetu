import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_CALL_STAGES = [
  'Loading voice & video call records...',
  'Resolving participants & appointment rooms...',
  'Formatting call durations & statuses...',
];

export default function AdminCallHistorySkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5 font-sans">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_CALL_STAGES}
        theme="blue"
        label="Call Monitor"
        subtitle="Admin communications feed"
        compact={true}
      />

      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50/90 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <th key={i} className="px-5 py-3.5">
                  <Shimmer className="h-3.5 w-20 rounded" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700/80">
            {[1, 2, 3, 4, 5, 6].map((row, idx) => (
              <tr key={row} className="psk-fade-up" style={{ animationDelay: `${idx * 0.05}s` }}>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Shimmer className="w-9 h-9 rounded-full shrink-0" />
                    <div className="space-y-1.5">
                      <Shimmer className="h-3.5 w-28 rounded" />
                      <Shimmer className="h-3 w-20 rounded" />
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Shimmer className="w-9 h-9 rounded-full shrink-0" />
                    <div className="space-y-1.5">
                      <Shimmer className="h-3.5 w-28 rounded" />
                      <Shimmer className="h-3 w-20 rounded" />
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <Shimmer className="h-6 w-20 rounded-full" />
                </td>
                <td className="px-5 py-4">
                  <Shimmer className="h-6 w-20 rounded-full" />
                </td>
                <td className="px-5 py-4">
                  <Shimmer className="h-4 w-20 rounded" />
                </td>
                <td className="px-5 py-4">
                  <Shimmer className="h-4 w-28 rounded" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
