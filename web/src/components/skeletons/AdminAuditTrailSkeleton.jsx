import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const AUDIT_TRAIL_STAGES = [
  'Querying immutable admin action logs...',
  'Correlating actors, resources & timestamps...',
  'Indexing filterable audit events...',
];

export default function AdminAuditTrailSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5 font-sans">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={AUDIT_TRAIL_STAGES}
        theme="indigo"
        label="Audit Trail"
        subtitle="Administrative action ledger"
        compact={true}
      />

      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50/90 dark:bg-gray-800/60 border-b border-gray-100 dark:border-gray-800">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <th key={i} className="px-5 py-3.5">
                  <Shimmer className={`h-3.5 w-20 rounded ${i === 6 ? 'ml-auto' : ''}`} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {[1, 2, 3, 4, 5, 6, 7].map((row, idx) => (
              <tr key={row} className="psk-fade-up" style={{ animationDelay: `${idx * 0.04}s` }}>
                <td className="px-5 py-4">
                  <div className="space-y-1.5">
                    <Shimmer className="h-4 w-24 rounded" />
                    <Shimmer className="h-3 w-16 rounded" />
                  </div>
                </td>
                <td className="px-5 py-4">
                  <Shimmer className="h-4 w-36 rounded" />
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <Shimmer className="w-8 h-8 rounded-full shrink-0" />
                    <Shimmer className="h-4 w-24 rounded" />
                  </div>
                </td>
                <td className="px-5 py-4">
                  <Shimmer className="h-6 w-24 rounded-full" />
                </td>
                <td className="px-5 py-4">
                  <div className="space-y-1.5">
                    <Shimmer className="h-3.5 w-24 rounded" />
                    <Shimmer className="h-2.5 w-16 rounded" />
                  </div>
                </td>
                <td className="px-5 py-4 text-right">
                  <Shimmer className="h-7 w-7 rounded-lg ml-auto" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
