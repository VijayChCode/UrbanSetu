import React from 'react';
import { FaPhone, FaVideo } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const CALL_STAGES = [
  'Fetching recent audio & video calls...',
  'Syncing participant & property references...',
  'Calculating call durations & statuses...',
];

export default function CallHistorySkeleton() {
  return (
    <div className="space-y-4 font-sans">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={CALL_STAGES}
        theme="blue"
        label="Call Log"
        subtitle="Syncing communication logs"
        compact={true}
      />

      {/* Desktop Table Skeleton matching CallHistory.jsx */}
      <div className="hidden md:block bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="bg-gray-50/70 dark:bg-gray-700/50 px-6 py-3.5 grid grid-cols-12 gap-4 border-b border-gray-200 dark:border-gray-700">
          <Shimmer className="col-span-2 h-3.5 w-14 rounded" />
          <Shimmer className="col-span-4 h-3.5 w-20 rounded" />
          <Shimmer className="col-span-2 h-3.5 w-24 rounded" />
          <Shimmer className="col-span-2 h-3.5 w-16 rounded" />
          <Shimmer className="col-span-1 h-3.5 w-14 rounded" />
          <Shimmer className="col-span-1 h-3.5 w-12 rounded ml-auto" />
        </div>

        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="psk-fade-up px-6 py-4 grid grid-cols-12 gap-4 items-center"
              style={{ animationDelay: `${0.06 + i * 0.05}s` }}
            >
              <div className="col-span-2 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${i % 2 === 0 ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-500/70' : 'bg-purple-50 dark:bg-purple-900/30 text-purple-500/70'}`}>
                  {i % 2 === 0 ? <FaPhone className="text-sm" /> : <FaVideo className="text-sm" />}
                </div>
                <Shimmer className="h-5 w-14 rounded-full" />
              </div>

              <div className="col-span-4 space-y-1.5">
                <Shimmer className="h-4 w-40 rounded" />
                <Shimmer className="h-3 w-48 rounded" />
              </div>

              <div className="col-span-2 space-y-1.5">
                <Shimmer className="h-4 w-24 rounded" />
                <Shimmer className="h-3 w-16 rounded" />
              </div>

              <div className="col-span-2">
                <Shimmer className="h-4 w-16 rounded" />
              </div>

              <div className="col-span-1">
                <Shimmer className="h-6 w-20 rounded-full" />
              </div>

              <div className="col-span-1 flex justify-end gap-2">
                <Shimmer className="w-8 h-8 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Cards Skeleton */}
      <div className="md:hidden space-y-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 flex items-center justify-between gap-4"
            style={{ animationDelay: `${0.06 + i * 0.05}s` }}
          >
            <div className="flex items-center gap-3.5 flex-1">
              <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${i % 2 === 0 ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-500/70' : 'bg-purple-50 dark:bg-purple-900/30 text-purple-500/70'}`}>
                {i % 2 === 0 ? <FaPhone /> : <FaVideo />}
              </div>
              <div className="space-y-2 flex-1">
                <Shimmer className="h-4 w-36 rounded" />
                <Shimmer className="h-3 w-44 rounded" />
                <div className="flex gap-2">
                  <Shimmer className="h-5 w-16 rounded-full" />
                  <Shimmer className="h-5 w-14 rounded-full" />
                </div>
              </div>
            </div>
            <Shimmer className="w-8 h-8 rounded-full shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
