import React from 'react';
import { FaShieldAlt, FaHome, FaCheckCircle } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const VERIFICATION_STAGES = [
  'Fetching your listed properties...',
  'Syncing verification & badge statuses...',
  'Checking document & inspection milestones...',
  'Preparing property verification dashboard...',
];

export default function UserPropertyVerificationSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={VERIFICATION_STAGES}
        theme="blue"
        label="Verification"
        subtitle="Checking trust badges"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header & Tabs Card */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FaShieldAlt className="text-2xl" />
              </div>
              <div className="space-y-2">
                <Shimmer className="h-8 w-56 sm:w-64 rounded-lg" />
                <Shimmer className="h-4 w-64 sm:w-80 rounded" />
              </div>
            </div>

            {/* Rent / Sale Tabs */}
            <div className="flex border-b border-gray-200 dark:border-gray-700 mb-6">
              <div className="flex-1 py-3 flex items-center justify-center gap-2 border-b-2 border-blue-500/70">
                <FaHome className="text-blue-500/60" />
                <Shimmer className="h-5 w-28 rounded" />
                <Shimmer className="h-5 w-7 rounded-full" />
              </div>
              <div className="flex-1 py-3 flex items-center justify-center gap-2">
                <FaCheckCircle className="text-gray-300 dark:text-gray-600" />
                <Shimmer className="h-5 w-28 rounded" />
                <Shimmer className="h-5 w-7 rounded-full" />
              </div>
            </div>

            {/* Search & Filter Row */}
            <div className="flex flex-col md:flex-row gap-4">
              <Shimmer className="flex-1 h-11 rounded-lg" />
              <Shimmer className="w-full md:w-52 h-11 rounded-lg" />
            </div>
          </div>

          {/* Property Verification Cards */}
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-md p-6 border border-gray-100 dark:border-gray-700"
                style={{ animationDelay: `${0.08 + i * 0.06}s` }}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
                  <div className="flex items-start gap-4 flex-1">
                    <Shimmer className="w-20 h-20 rounded-xl shrink-0 hidden sm:block" />
                    <div className="flex-1 space-y-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Shimmer className="h-6 w-48 sm:w-60 rounded-md" />
                        <Shimmer className="h-6 w-24 rounded-full" />
                      </div>
                      <Shimmer className="h-4 w-72 max-w-full rounded" />
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Shimmer className="h-5 w-24 rounded-md" />
                        <Shimmer className="h-5 w-24 rounded-md" />
                        <Shimmer className="h-5 w-32 rounded-md" />
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                    <Shimmer className="h-10 w-full sm:w-40 rounded-lg" />
                    <Shimmer className="h-10 w-full sm:w-32 rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
