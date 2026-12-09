import React from 'react';
import { FaTrophy, FaCoins } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const LEADERBOARD_STAGES = [
  'Fetching SetuCoins community rankings...',
  'Verifying top earner streaks & balances...',
  'Calculating your current rank & percentile...',
];

export default function LeaderboardSkeleton({ showYourStatus = false }) {
  return (
    <div className="space-y-6 font-sans">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={LEADERBOARD_STAGES}
        theme="indigo"
        label="Rankings"
        subtitle="Syncing live leaderboard"
        compact={true}
      />

      {/* Your Status Card matching CommunityLeaderboard.jsx */}
      {showYourStatus && (
        <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-[2rem] shadow-xl p-6 border-l-8 border-indigo-600 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5 w-full md:w-auto">
            <Shimmer className="w-20 h-20 rounded-2xl shrink-0" />
            <div className="space-y-2.5 flex-1">
              <div className="flex items-center gap-2">
                <Shimmer className="h-6 w-32 rounded-md" />
                <Shimmer className="h-5 w-12 rounded-full" />
              </div>
              <Shimmer className="h-6 w-28 rounded-full" />
            </div>
          </div>
          <div className="w-full md:w-[180px] bg-slate-50 dark:bg-gray-700/50 px-6 py-4 rounded-3xl border border-slate-100 dark:border-gray-600 flex flex-col items-center md:items-end gap-2">
            <Shimmer className="h-3 w-20 rounded" />
            <div className="flex items-center gap-2">
              <Shimmer className="h-8 w-24 rounded-md" />
              <FaCoins className="text-yellow-500 text-lg shrink-0" />
            </div>
          </div>
        </div>
      )}

      {/* Main Leaderboard Container matching CommunityLeaderboard.jsx */}
      <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-gray-700 overflow-hidden">
        {/* Indigo Header Banner */}
        <div className="p-6 sm:p-8 bg-gradient-to-br from-indigo-900 via-indigo-800 to-indigo-950 text-white flex justify-between items-center relative overflow-hidden">
          <div className="space-y-2.5 relative z-10">
            <div className="flex items-center gap-3">
              <FaTrophy className="text-yellow-400 text-2xl shrink-0" />
              <Shimmer hero className="h-8 w-44 sm:w-52 rounded-lg" />
            </div>
            <Shimmer hero className="h-4 w-56 sm:w-64 rounded" />
          </div>
          <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md border border-white/10 hidden sm:flex items-center justify-center">
            <FaTrophy className="text-4xl text-yellow-400/80" />
          </div>
        </div>

        {/* Ranked Rows */}
        <div className="p-4 sm:p-8 space-y-3.5">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className={`psk-fade-up flex items-center justify-between p-4 sm:p-5 rounded-2xl border transition-colors ${
                i < 3
                  ? 'border-amber-200/70 dark:border-amber-800/40 bg-amber-50/30 dark:bg-amber-900/10'
                  : 'border-slate-100 dark:border-gray-700 bg-white dark:bg-gray-900/40'
              }`}
              style={{ animationDelay: `${0.06 + i * 0.04}s` }}
            >
              <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                    i === 0
                      ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-300'
                      : i === 1
                        ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        : i === 2
                          ? 'bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-300'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
                  }`}
                >
                  #{i + 1}
                </div>
                <Shimmer className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl shrink-0" />
                <div className="space-y-2 min-w-0">
                  <Shimmer className="h-5 w-32 sm:w-40 rounded-md" />
                  <Shimmer className="h-3.5 w-24 rounded" />
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  <Shimmer className="h-6 w-16 sm:w-20 rounded-md" />
                  <FaCoins className="text-yellow-500/70 text-sm" />
                </div>
                <Shimmer className="h-3 w-14 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
