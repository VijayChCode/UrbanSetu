import React from 'react';
import { FaWallet, FaCalendarAlt, FaHistory, FaCog, FaFire, FaMoneyBillWave } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const WALLET_STAGES = [
  'Fetching your Rent Wallet & contract ledger...',
  'Calculating monthly dues, overdue & penalty amounts...',
  'Syncing SetuCoins rent streak & auto-debit settings...',
  'Preparing interactive payment schedule...',
];

const TAB_ITEMS = [
  { id: 'overview', Icon: FaWallet, active: true, w: 'w-20' },
  { id: 'schedule', Icon: FaCalendarAlt, active: false, w: 'w-28' },
  { id: 'history', Icon: FaHistory, active: false, w: 'w-28' },
  { id: 'autodebit', Icon: FaCog, active: false, w: 'w-32' },
];

export default function RentWalletSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={WALLET_STAGES}
        theme="indigo"
        label="Rent Wallet"
        subtitle="Syncing rent ledger"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Header & Navigation Tabs Card matching RentWallet.jsx */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FaWallet className="text-2xl" />
                </div>
                <div className="space-y-2">
                  <Shimmer className="h-8 w-44 rounded-lg" />
                  <Shimmer className="h-4 w-64 max-w-full rounded" />
                  <Shimmer className="h-4 w-52 max-w-full rounded" />
                  <Shimmer className="h-4 w-72 max-w-full rounded" />
                </div>
              </div>
              <Shimmer className="h-10 w-full md:w-36 rounded-lg shrink-0" />
            </div>

            {/* 4 Navigation Tabs */}
            <div className="flex gap-3 sm:gap-5 border-b border-gray-100 dark:border-gray-700 pb-3 overflow-x-auto">
              {TAB_ITEMS.map((tab) => (
                <div
                  key={tab.id}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg shrink-0 ${
                    tab.active
                      ? 'bg-blue-50/80 dark:bg-blue-900/25 border-b-2 border-blue-500 text-blue-600 dark:text-blue-400'
                      : 'text-gray-400 dark:text-gray-500'
                  }`}
                >
                  <tab.Icon className="text-sm" />
                  <Shimmer className={`h-4 ${tab.w} rounded`} />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            {/* Rent Streak / Gamification Banner */}
            <div
              className="psk-fade-up bg-gradient-to-r from-indigo-600/90 via-purple-600/90 to-blue-600/90 rounded-2xl shadow-lg p-6 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              style={{ animationDelay: '0.06s' }}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0">
                  <FaFire className="text-2xl text-amber-300" />
                </div>
                <div className="space-y-2">
                  <Shimmer hero className="h-6 w-48 sm:w-56 rounded-md" />
                  <Shimmer hero className="h-4 w-64 sm:w-72 rounded" />
                </div>
              </div>
              <Shimmer hero className="h-10 w-36 rounded-xl shrink-0" />
            </div>

            {/* 4-Column Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-md p-6 space-y-3 border border-gray-100 dark:border-gray-700"
                  style={{ animationDelay: `${0.1 + i * 0.05}s` }}
                >
                  <div className="flex justify-between items-center">
                    <Shimmer className="h-4 w-24 rounded" />
                    <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-500/60 flex items-center justify-center">
                      <FaMoneyBillWave className="text-xs" />
                    </div>
                  </div>
                  <Shimmer className="h-8 w-32 rounded-md" />
                  <Shimmer className="h-3.5 w-24 rounded" />
                </div>
              ))}
            </div>

            {/* Contract Summary Grid */}
            <div
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border border-gray-100 dark:border-gray-700"
              style={{ animationDelay: '0.24s' }}
            >
              <Shimmer className="h-6 w-48 rounded-md mb-5" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl bg-gray-50/70 dark:bg-gray-900/40 border border-gray-100 dark:border-gray-700/60 space-y-2"
                  >
                    <Shimmer className="h-3.5 w-24 rounded" />
                    <Shimmer className="h-5 w-36 rounded" />
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Schedule / Recent Payments List */}
            <div
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border border-gray-100 dark:border-gray-700"
              style={{ animationDelay: '0.3s' }}
            >
              <div className="flex items-center justify-between mb-5">
                <Shimmer className="h-6 w-48 rounded-md" />
                <Shimmer className="h-5 w-24 rounded-full" />
              </div>
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-gray-50/80 dark:bg-gray-900/40 rounded-xl border border-gray-100 dark:border-gray-700"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Shimmer className="h-5 w-36 rounded" />
                        <Shimmer className="h-5 w-20 rounded-full" />
                      </div>
                      <Shimmer className="h-3.5 w-28 rounded" />
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="space-y-1.5 sm:text-right">
                        <Shimmer className="h-6 w-24 rounded sm:ml-auto" />
                        <Shimmer className="h-3 w-20 rounded sm:ml-auto" />
                      </div>
                      <Shimmer className="h-9 w-24 rounded-lg shrink-0" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
