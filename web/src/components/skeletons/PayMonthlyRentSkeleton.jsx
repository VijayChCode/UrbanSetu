import React from 'react';
import { FaCalendarAlt, FaMoneyBillWave } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const RENT_STAGES = [
  'Fetching your rental contract & payment schedule...',
  'Checking overdue months & penalty calculations...',
  'Syncing SetuCoins & Rent Wallet eligibility...',
  'Preparing 5-step secure checkout...',
];

export default function PayMonthlyRentSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-950 dark:to-gray-900 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={RENT_STAGES}
        theme="indigo"
        label="Monthly Rent"
        subtitle="Syncing payment schedule"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          {/* Header Property & Contract Card matching screenshot */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <Shimmer className="w-20 h-20 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2.5 w-full">
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <FaMoneyBillWave />
                  <Shimmer className="h-7 w-48 rounded-lg" />
                </div>
                <Shimmer className="h-4 w-44 rounded" />
                <Shimmer className="h-3.5 w-36 rounded" />
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Shimmer className="h-6 w-52 rounded-md" />
                  <Shimmer className="h-6 w-28 rounded-md" />
                </div>
              </div>
            </div>
          </div>

          {/* 5-Step Progress Indicator (SELECT -> REVIEW -> CONTRACT -> PAY -> CONFIRM) */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 md:p-8 mb-6 border border-gray-100 dark:border-gray-700"
            style={{ animationDelay: '0.08s' }}
          >
            <div className="flex items-center justify-between w-full px-2 sm:px-6 relative">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex flex-col items-center gap-2 relative z-10 flex-1">
                  <Shimmer
                    className={`w-10 h-10 rounded-full ${i === 0 ? 'ring-4 ring-blue-500/25' : ''}`}
                  />
                  <Shimmer className="h-2.5 w-12 sm:w-14 rounded" />
                </div>
              ))}
            </div>
          </div>

          {/* Select Payment Month Schedule Card */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 space-y-6 border border-gray-100 dark:border-gray-700"
            style={{ animationDelay: '0.14s' }}
          >
            <div className="flex items-center gap-2.5">
              <FaCalendarAlt className="text-blue-600 dark:text-blue-400 text-lg" />
              <Shimmer className="h-6 w-52 rounded-md" />
            </div>

            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="psk-fade-up border-2 border-gray-100 dark:border-gray-700 rounded-xl p-4 bg-gray-50/60 dark:bg-gray-900/40"
                  style={{ animationDelay: `${0.18 + i * 0.05}s` }}
                >
                  <div className="flex flex-col sm:flex-row justify-between gap-4">
                    <div className="space-y-2">
                      <Shimmer className="h-5 w-40 rounded-md" />
                      <Shimmer className="h-3.5 w-32 rounded" />
                      <Shimmer className="h-5 w-20 rounded-full" />
                    </div>
                    <div className="sm:text-right space-y-2">
                      <Shimmer className="h-6 w-24 rounded-md sm:ml-auto" />
                      <Shimmer className="h-3.5 w-24 rounded sm:ml-auto" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-4 pt-2">
              <Shimmer className="h-11 w-full sm:w-28 rounded-lg" />
              <Shimmer className="h-11 w-full sm:flex-1 rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
