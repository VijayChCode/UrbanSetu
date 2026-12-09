import React from 'react';
import { FaTools, FaTruckMoving, FaCoins } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const SERVICES_STAGES = [
  'Loading on-demand home services...',
  'Syncing SetuCoins balance for service discounts...',
  'Preparing Packers & Movers booking portal...',
  'Fetching your previous service requests...',
];

export default function UserServicesSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={SERVICES_STAGES}
        theme="blue"
        label="Concierge"
        subtitle="Syncing home services"
      />

      <div className="max-w-5xl mx-auto px-2 sm:px-4 py-6 sm:py-8">
        {/* Header */}
        <div className="psk-fade-up flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FaTools className="text-lg" />
          </div>
          <div className="space-y-1.5">
            <Shimmer className="h-7 w-56 rounded-lg" />
            <Shimmer className="h-3.5 w-72 max-w-full rounded" />
          </div>
        </div>

        {/* 5-Service Category Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4 mb-8">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 flex flex-col items-center justify-center gap-2.5 h-24 border border-gray-100 dark:border-gray-700"
              style={{ animationDelay: `${0.06 + i * 0.04}s` }}
            >
              <Shimmer className="w-9 h-9 rounded-full" />
              <Shimmer className="h-4 w-20 rounded" />
            </div>
          ))}
        </div>

        {/* Request Details Form Card */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-md p-5 sm:p-6 mb-10 border border-gray-100 dark:border-gray-700 space-y-5"
          style={{ animationDelay: '0.16s' }}
        >
          <Shimmer className="h-6 w-36 rounded-md" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Shimmer className="h-4 w-28 rounded" />
              <Shimmer className="h-10 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
              <Shimmer className="h-4 w-28 rounded" />
              <Shimmer className="h-10 w-full rounded-lg" />
            </div>
            <div className="md:col-span-2 space-y-2">
              <Shimmer className="h-4 w-16 rounded" />
              <Shimmer className="h-24 w-full rounded-lg" />
            </div>
          </div>

          {/* SetuCoins Redemption Slider Box */}
          <div className="bg-yellow-50/70 dark:bg-yellow-900/15 p-4 rounded-xl border border-yellow-200/70 dark:border-yellow-700/40 space-y-3">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-500">
                <FaCoins />
                <Shimmer className="h-4 w-32 rounded" />
              </div>
              <Shimmer className="h-3.5 w-20 rounded" />
            </div>
            <Shimmer className="h-2.5 w-full rounded-full" />
            <Shimmer className="h-3 w-28 rounded" />
          </div>

          <Shimmer className="h-10 w-36 rounded-lg" />
        </div>

        {/* Packers & Movers Section */}
        <div
          className="psk-fade-up border-t border-gray-200 dark:border-gray-700 pt-8"
          style={{ animationDelay: '0.24s' }}
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FaTruckMoving />
            </div>
            <Shimmer className="h-6 w-48 rounded-md" />
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md p-5 sm:p-6 space-y-4 border border-gray-100 dark:border-gray-700">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <Shimmer className="h-4 w-24 rounded" />
                  <Shimmer className="h-10 w-full rounded-lg" />
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <Shimmer className="h-4 w-16 rounded" />
              <Shimmer className="h-24 w-full rounded-lg" />
            </div>
            <Shimmer className="h-10 w-40 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
