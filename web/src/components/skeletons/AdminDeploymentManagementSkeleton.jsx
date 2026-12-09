import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const DEPLOYMENT_STAGES = [
  'Checking active platform releases & build artifacts...',
  'Fetching mobile APK & desktop rollout channels...',
  'Loading version telemetry & download logs...',
];

export default function AdminDeploymentManagementSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={DEPLOYMENT_STAGES}
        theme="blue"
        label="Deployments"
        subtitle="Release channels & binaries"
      />

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-3">
                <Shimmer className="h-8 w-72 sm:w-80 rounded-lg" />
                <Shimmer className="h-5 w-96 max-w-full rounded" />
              </div>
              <Shimmer className="h-9 w-48 rounded-full" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left Upload Form */}
            <div className="lg:col-span-1">
              <div
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6"
                style={{ animationDelay: '0.07s' }}
              >
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-700">
                  <Shimmer className="h-10 w-10 rounded-xl" />
                  <Shimmer className="h-6 w-48 rounded-md" />
                </div>
                <div className="space-y-5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="space-y-2">
                      <Shimmer className="h-4 w-24 rounded" />
                      <Shimmer className="h-11 w-full rounded-xl" />
                    </div>
                  ))}
                  <Shimmer className="h-12 w-full rounded-xl" />
                </div>
              </div>
            </div>

            {/* Right Active & History */}
            <div className="lg:col-span-2 space-y-8">
              <div
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6"
                style={{ animationDelay: '0.12s' }}
              >
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-700">
                  <Shimmer className="h-10 w-10 rounded-xl" />
                  <Shimmer className="h-6 w-64 rounded-md" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 h-48 flex flex-col justify-between"
                    >
                      <div className="flex justify-between">
                        <div className="flex gap-3">
                          <Shimmer className="h-10 w-10 rounded-lg" />
                          <div className="space-y-2">
                            <Shimmer className="h-5 w-24 rounded" />
                            <Shimmer className="h-4 w-20 rounded-full" />
                          </div>
                        </div>
                        <Shimmer className="h-8 w-8 rounded-lg" />
                      </div>
                      <div className="space-y-2">
                        <Shimmer className="h-4 w-full rounded" />
                        <Shimmer className="h-4 w-3/4 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden"
                style={{ animationDelay: '0.18s' }}
              >
                <div className="px-6 py-5 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/50 flex items-center justify-between gap-4">
                  <Shimmer className="h-6 w-48 rounded" />
                  <Shimmer className="h-9 w-64 rounded-xl hidden md:block" />
                  <Shimmer className="h-6 w-16 rounded-full" />
                </div>
                <div className="divide-y divide-gray-100 dark:divide-gray-700">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="px-6 py-5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 flex-1">
                        <Shimmer className="h-10 w-10 rounded-lg shrink-0" />
                        <div className="space-y-2">
                          <Shimmer className="h-4 w-32 rounded" />
                          <Shimmer className="h-3 w-44 rounded" />
                        </div>
                      </div>
                      <Shimmer className="h-4 w-24 rounded hidden md:block" />
                      <Shimmer className="h-6 w-16 rounded-full hidden md:block" />
                      <div className="flex gap-2">
                        <Shimmer className="h-8 w-8 rounded-lg" />
                        <Shimmer className="h-8 w-8 rounded-lg" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
