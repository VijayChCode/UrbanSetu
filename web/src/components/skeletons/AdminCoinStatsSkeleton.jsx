import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const COIN_STATS_STAGES = [
  'Fetching SetuCoins treasury circulation & streaks...',
  'Indexing transaction ledger & user balances...',
  'Loading filters & reward analytics...',
];

export default function AdminCoinStatsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={COIN_STATS_STAGES}
        theme="amber"
        label="SetuCoins Economy"
        subtitle="Loyalty & transaction metrics"
      />

      <div className="p-6 max-w-7xl mx-auto space-y-8 pb-20">
        {/* Header */}
        <div className="psk-fade-up flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <Shimmer className="h-10 w-72 rounded-xl" />
            <Shimmer className="h-4 w-80 max-w-full rounded" />
          </div>
          <Shimmer className="h-12 w-full md:w-96 rounded-xl" />
        </div>

        {/* 4 KPI Cards */}
        <div
          className="psk-fade-up grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
          style={{ animationDelay: '0.07s' }}
        >
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 h-32 flex justify-between items-center"
            >
              <div className="space-y-3 w-2/3">
                <Shimmer className="h-3.5 w-24 rounded" />
                <Shimmer className="h-8 w-28 rounded-lg" />
              </div>
              <Shimmer className="h-12 w-12 rounded-2xl shrink-0" />
            </div>
          ))}
        </div>

        {/* Main Transactions Card */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 min-h-[460px]"
          style={{ animationDelay: '0.14s' }}
        >
          <Shimmer className="h-6 w-52 rounded-lg mb-6" />

          {/* Filter Inputs */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <Shimmer key={i} className="h-10 rounded-xl" />
            ))}
          </div>

          {/* Table Header */}
          <Shimmer className="h-11 w-full rounded-xl mb-4" />

          {/* Table Rows */}
          <div className="space-y-3.5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Shimmer key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
