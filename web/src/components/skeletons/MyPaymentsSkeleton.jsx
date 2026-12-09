import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const PAYMENT_STAGES = [
  'Fetching your transaction & rent receipts...',
  'Syncing Razorpay & PayPal payment statuses...',
  'Organizing invoice download links...',
];

export default function MyPaymentsSkeleton() {
  return (
    <div className="space-y-4 font-sans">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={PAYMENT_STAGES}
        theme="emerald"
        label="Transactions"
        subtitle="Syncing payment records"
        compact={true}
      />

      {/* Payment Transaction Cards matching MyPayments.jsx */}
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="psk-fade-up rounded-xl p-4 border border-gray-100 dark:border-gray-700/80 bg-white/90 dark:bg-gray-800/70 shadow-sm"
            style={{ animationDelay: `${0.06 + i * 0.05}s` }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Shimmer className="h-5 w-48 sm:w-64 rounded-md" />
                  <Shimmer className="h-5 w-20 rounded-full" />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Shimmer className="h-5 w-20 rounded-full" />
                  <Shimmer className="h-5 w-14 rounded-full" />
                  <Shimmer className="h-5 w-24 rounded-md" />
                  <Shimmer className="h-5 w-28 rounded-full" />
                </div>
              </div>

              <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 dark:border-gray-700/70">
                <Shimmer className="h-6 w-24 rounded-full" />
                <Shimmer className="h-3.5 w-28 rounded" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
