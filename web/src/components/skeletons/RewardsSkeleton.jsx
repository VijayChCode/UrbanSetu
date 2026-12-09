import React from 'react';
import { FaCoins, FaFire, FaStar } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const REWARDS_STAGES = [
  'Fetching your SetuCoins wallet balance...',
  'Calculating INR valuation & active rent streak...',
  'Syncing coin transaction history & referral bonuses...',
  'Loading rewards catalog & leaderboard tier...',
];

export default function RewardsSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-900 font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={REWARDS_STAGES}
        theme="purple"
        label="SetuCoins"
        subtitle="Syncing loyalty wallet"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Gradient Hero Showcase Card matching Rewards.jsx */}
          <div className="psk-fade-up relative overflow-hidden bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 rounded-3xl p-6 sm:p-8 mb-8 text-white shadow-2xl">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl pointer-events-none" />
            <FaCoins className="absolute bottom-[-20px] right-[-20px] text-[180px] text-white/5 rotate-12 pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
              <div className="w-full md:w-1/2 space-y-4 text-center md:text-left">
                <div className="flex items-center justify-center md:justify-start gap-3">
                  <FaCoins className="text-yellow-300 text-3xl shrink-0" />
                  <Shimmer hero className="h-9 w-56 sm:w-64 rounded-xl" />
                </div>
                <Shimmer hero className="h-4 w-64 mx-auto md:mx-0 rounded" />

                <div className="pt-2 flex flex-wrap justify-center md:justify-start gap-3">
                  <div className="bg-white/15 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/20 flex items-center gap-2">
                    <FaFire className="text-orange-300" />
                    <Shimmer hero className="h-4 w-24 rounded" />
                  </div>
                  <div className="bg-white/15 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/20 flex items-center gap-2">
                    <FaStar className="text-yellow-300" />
                    <Shimmer hero className="h-4 w-28 rounded" />
                  </div>
                </div>
              </div>

              {/* Right Available Balance Frosted Box */}
              <div className="w-full md:w-auto md:min-w-[280px] bg-white/15 backdrop-blur-xl p-6 sm:p-8 rounded-[2rem] border border-white/25 shadow-inner flex flex-col items-center gap-3">
                <Shimmer hero className="h-3.5 w-32 rounded" />
                <Shimmer hero className="h-14 w-36 rounded-xl" />
                <Shimmer hero className="h-6 w-40 rounded-full" />
                <Shimmer hero className="h-3 w-28 rounded" />
              </div>
            </div>
          </div>

          {/* 6 Tabs Bar */}
          <div
            className="psk-fade-up flex gap-2 mb-8 bg-white dark:bg-gray-800 p-2 rounded-2xl border border-slate-200 dark:border-gray-700 shadow-sm overflow-x-auto"
            style={{ animationDelay: '0.08s' }}
          >
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Shimmer
                key={i}
                className={`h-11 w-32 rounded-xl shrink-0 ${i === 0 ? 'ring-2 ring-indigo-500/30' : ''}`}
              />
            ))}
          </div>

          {/* Overview Tab Content Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="psk-fade-up space-y-6" style={{ animationDelay: '0.14s' }}>
              <Shimmer className="h-7 w-48 rounded-lg" />
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-slate-100 dark:border-gray-700 space-y-3">
                  <Shimmer className="w-10 h-10 rounded-xl" />
                  <Shimmer className="h-6 w-20 rounded" />
                  <Shimmer className="h-3.5 w-24 rounded" />
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-slate-100 dark:border-gray-700 space-y-3">
                  <Shimmer className="w-10 h-10 rounded-xl" />
                  <Shimmer className="h-6 w-20 rounded" />
                  <Shimmer className="h-3.5 w-24 rounded" />
                </div>
              </div>
              <div className="bg-white dark:bg-gray-800 rounded-3xl p-6 border border-slate-100 dark:border-gray-700 space-y-3">
                <Shimmer className="h-6 w-44 rounded-md" />
                <Shimmer className="h-4 w-full rounded" />
                <Shimmer className="h-4 w-3/4 rounded" />
                <Shimmer className="h-10 w-36 rounded-xl mt-2" />
              </div>
            </div>

            <div
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-gray-700"
              style={{ animationDelay: '0.2s' }}
            >
              <div className="flex justify-between items-center mb-6">
                <Shimmer className="h-7 w-44 rounded-lg" />
                <Shimmer className="h-5 w-16 rounded-full" />
              </div>
              <div className="space-y-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-gray-700/70"
                  >
                    <div className="flex items-center gap-3">
                      <Shimmer className="w-10 h-10 rounded-xl shrink-0" />
                      <div className="space-y-1.5">
                        <Shimmer className="h-4 w-36 rounded" />
                        <Shimmer className="h-3 w-24 rounded" />
                      </div>
                    </div>
                    <Shimmer className="h-6 w-16 rounded-full" />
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
