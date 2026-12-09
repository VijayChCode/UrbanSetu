import React from 'react';
import { FaShieldAlt, FaLaptop, FaLock } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const DEVICE_STAGES = [
  'Scanning active sessions across devices...',
  'Verifying device security fingerprints...',
  'Checking concurrent session policy limits...',
  'Syncing geo-location & last activity...',
];

export default function DeviceManagementSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 relative overflow-hidden font-sans transition-colors duration-300">
      <SkeletonStyles />

      {/* Ambient Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-400 rounded-full mix-blend-multiply filter blur-3xl opacity-15 dark:opacity-10 psk-float" />
        <div
          className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-purple-400 rounded-full mix-blend-multiply filter blur-3xl opacity-15 dark:opacity-10 psk-float"
          style={{ animationDelay: '1.5s' }}
        />
      </div>

      <div className="relative z-10">
        <SkeletonStatusBanner
          stages={DEVICE_STAGES}
          theme="indigo"
          label="Security"
          subtitle="Active session audit"
        />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Header Section */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6 sm:p-8 mb-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/10 dark:to-purple-900/10 rounded-bl-full -mr-16 -mt-16 opacity-60 pointer-events-none" />

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
              <div className="flex-1 space-y-3">
                <Shimmer className="h-8 w-64 rounded-lg" />
                <Shimmer className="h-5 w-full max-w-md rounded-md" />
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex rounded-lg shadow-sm bg-gray-50 dark:bg-gray-900/60 p-1.5 border border-gray-200 dark:border-gray-700 gap-1.5">
                  <Shimmer className="h-8 w-24 rounded-md" />
                  <Shimmer className="h-8 w-24 rounded-md" />
                </div>
                <Shimmer className="h-11 w-28 rounded-lg" />
              </div>
            </div>
          </div>

          {/* Info Cards Grid */}
          <div
            className="psk-fade-up grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8"
            style={{ animationDelay: '0.08s' }}
          >
            {/* Limit Card */}
            <div className="lg:col-span-2 bg-gradient-to-r from-blue-50/80 to-indigo-50/80 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-100 dark:border-blue-800/70 rounded-2xl p-6 shadow-sm flex items-start gap-4">
              <div className="bg-white dark:bg-gray-800 p-3 rounded-full shadow-sm text-blue-500 dark:text-blue-400 shrink-0">
                <FaShieldAlt className="text-xl" />
              </div>
              <div className="flex-1 space-y-2.5">
                <Shimmer className="h-5 w-40 rounded-md" />
                <Shimmer className="h-4 w-full rounded" />
                <Shimmer className="h-4 w-4/5 rounded" />
              </div>
            </div>

            {/* Security Status Card */}
            <div className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-6 shadow-sm flex flex-col justify-center items-center text-center space-y-3">
              <div className="h-12 w-12 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <FaLock className="text-lg" />
              </div>
              <Shimmer className="h-5 w-32 rounded-md" />
              <Shimmer className="h-3.5 w-40 rounded" />
            </div>
          </div>

          {/* Sessions List */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden"
            style={{ animationDelay: '0.14s' }}
          >
            <div className="px-6 py-5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/60 dark:bg-gray-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <FaLaptop className="text-base" />
                </div>
                <Shimmer className="h-6 w-40 rounded-md" />
              </div>
              <Shimmer className="h-9 w-48 rounded-lg" />
            </div>

            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="psk-fade-up px-6 py-6"
                  style={{ animationDelay: `${0.2 + i * 0.06}s` }}
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="flex items-start gap-5 flex-1 w-full">
                      <Shimmer className="h-14 w-14 rounded-xl shrink-0" />

                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <Shimmer className="h-5 w-36 rounded-md" />
                          {i === 0 && <Shimmer className="h-5 w-28 rounded-full" />}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
                          <Shimmer className="h-4 w-44 rounded" />
                          <Shimmer className="h-4 w-40 rounded" />
                          <Shimmer className="h-4 w-48 rounded" />
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 w-full md:w-auto pl-16 md:pl-0">
                      <Shimmer className="h-9 w-32 rounded-lg" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Security Tips */}
          <div
            className="psk-fade-up mt-8 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6 shadow-sm flex items-start gap-4"
            style={{ animationDelay: '0.35s' }}
          >
            <Shimmer className="h-10 w-10 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <Shimmer className="h-5 w-40 rounded-md" />
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-3/4 rounded" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
