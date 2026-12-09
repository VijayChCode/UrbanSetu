import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const DETAIL_STAGES = [
  'Loading full article & editorial media...',
  'Rendering rich markdown sections...',
  'Fetching author profile & engagement metrics...',
  'Finding related articles for you...',
];

const BlogDetailSkeleton = () => {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans pb-20 transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={DETAIL_STAGES}
        theme="indigo"
        label="Article"
        subtitle="Preparing reader view"
      />

      {/* Hero Header Skeleton */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 relative overflow-hidden mt-3 pb-28 pt-10">
        <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-blue-500/20 rounded-full blur-3xl pointer-events-none psk-float" />
        <div className="max-w-7xl mx-auto px-4 relative z-10">
          <Shimmer hero className="h-7 w-40 rounded-lg mb-8" />

          <div className="space-y-5">
            <div className="flex flex-wrap gap-3">
              <Shimmer hero className="h-6 w-24 rounded-full" />
              <Shimmer hero className="h-6 w-28 rounded-full" />
            </div>

            <Shimmer hero className="h-11 sm:h-14 w-full max-w-3xl rounded-xl" />
            <Shimmer hero className="h-8 w-2/3 max-w-xl rounded-lg" />

            <div className="flex flex-wrap items-center gap-6 border-t border-white/15 pt-6 mt-4">
              <div className="flex items-center gap-3">
                <Shimmer hero className="w-11 h-11 rounded-full" />
                <div className="space-y-1.5">
                  <Shimmer hero className="h-3 w-14 rounded" />
                  <Shimmer hero className="h-4 w-28 rounded" />
                </div>
              </div>
              <div className="h-8 w-px bg-white/20 hidden sm:block" />
              <Shimmer hero className="h-4 w-36 rounded" />
              <div className="h-8 w-px bg-white/20 hidden sm:block" />
              <Shimmer hero className="h-4 w-28 rounded" />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8 -mt-16 relative z-20">
        {/* Main Content Column */}
        <div className="lg:col-span-8 space-y-8">
          <div className="psk-fade-up bg-white dark:bg-gray-900 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
            <Shimmer className="h-[340px] sm:h-[400px] w-full" />

            <div className="p-6 sm:p-10 md:p-12 space-y-5">
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-5/6 rounded" />
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-4/5 rounded" />

              <div className="h-56 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden my-6">
                <Shimmer className="h-full w-full" />
              </div>

              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-3/4 rounded" />

              <div className="pt-8 mt-8 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center gap-3">
                <Shimmer className="h-11 w-28 rounded-xl" />
                <Shimmer className="h-11 w-28 rounded-xl" />
                <div className="flex-grow" />
                <Shimmer className="h-11 w-32 rounded-xl" />
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className="lg:col-span-4 space-y-8">
          <div
            className="psk-fade-up bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6 text-center flex flex-col items-center"
            style={{ animationDelay: '0.1s' }}
          >
            <Shimmer className="w-20 h-20 rounded-full mb-4" />
            <Shimmer className="h-6 w-36 rounded-md mb-2" />
            <Shimmer className="h-4 w-28 rounded mb-6" />
            <Shimmer className="h-12 w-full rounded-xl" />
          </div>

          <div
            className="psk-fade-up bg-white dark:bg-gray-900 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-800 p-6"
            style={{ animationDelay: '0.18s' }}
          >
            <Shimmer className="h-6 w-40 rounded-md mb-6" />
            <div className="space-y-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2.5">
                  <Shimmer className="aspect-video w-full rounded-xl" />
                  <Shimmer className="h-4 w-full rounded" />
                  <Shimmer className="h-3 w-1/2 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BlogDetailSkeleton;
