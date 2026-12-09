import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_LOANS_STAGES = [
  'Fetching rental loan applications & approvals...',
  'Syncing credit checks, EMI schedules & partner banks...',
  'Organizing status filters & review controls...',
];

export default function AdminRentalLoansSkeleton() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_LOANS_STAGES}
        theme="blue"
        label="Rental Loans"
        subtitle="Underwriting & disbursements"
      />

      <div className="py-6 px-4 md:px-8 max-w-7xl mx-auto">
        <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 p-6 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div className="space-y-2">
              <Shimmer className="h-8 w-56 rounded-lg" />
              <Shimmer className="h-4 w-72 rounded" />
            </div>
            <Shimmer className="h-10 w-28 rounded-xl" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="bg-blue-50/70 dark:bg-blue-900/25 rounded-2xl p-4 h-24 flex items-center justify-between border border-blue-100 dark:border-blue-800/60"
              >
                <div className="space-y-2">
                  <Shimmer className="h-3.5 w-20 rounded" />
                  <Shimmer className="h-7 w-12 rounded-md" />
                </div>
                <Shimmer className="h-9 w-9 rounded-xl" />
              </div>
            ))}
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <Shimmer className="flex-1 h-11 rounded-xl" />
            <Shimmer className="w-full md:w-44 h-11 rounded-xl" />
            <Shimmer className="w-full md:w-44 h-11 rounded-xl" />
          </div>
        </div>

        <div className="space-y-4">
          {[1, 2, 3].map((i, idx) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border border-gray-200 dark:border-gray-700"
              style={{ animationDelay: `${0.08 + idx * 0.06}s` }}
            >
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div className="flex-1 space-y-3.5">
                  <div className="flex items-center gap-3">
                    <Shimmer className="h-6 w-44 rounded" />
                    <Shimmer className="h-6 w-24 rounded-full" />
                  </div>
                  <Shimmer className="h-4 w-36 rounded" />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((j) => (
                      <div key={j} className="space-y-1.5">
                        <Shimmer className="h-3 w-16 rounded" />
                        <Shimmer className="h-4 w-24 rounded" />
                      </div>
                    ))}
                  </div>
                  <Shimmer className="h-10 w-full rounded-xl" />
                </div>
                <div className="flex flex-col gap-2.5">
                  <Shimmer className="h-10 w-36 rounded-xl" />
                  <Shimmer className="h-10 w-36 rounded-xl" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
