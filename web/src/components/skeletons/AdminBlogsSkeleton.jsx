import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const ADMIN_BLOGS_STAGES = [
  'Fetching published & scheduled posts...',
  'Aggregating views, likes & engagement counts...',
  'Formatting editorial table...',
];

const AdminBlogsSkeleton = () => {
  return (
    <div className="p-4 sm:p-6 space-y-5 font-sans">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_BLOGS_STAGES}
        theme="purple"
        label="Editorial CMS"
        subtitle="Syncing articles & guides"
        compact={true}
      />

      {/* Desktop Table Header */}
      <div className="hidden lg:flex px-5 py-3.5 rounded-t-xl border border-gray-100 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-900/50 gap-4">
        <Shimmer className="w-1/4 h-3.5 rounded" />
        <Shimmer className="w-1/6 h-3.5 rounded" />
        <Shimmer className="w-1/6 h-3.5 rounded" />
        <Shimmer className="w-1/6 h-3.5 rounded" />
        <Shimmer className="w-1/12 h-3.5 rounded" />
        <Shimmer className="w-1/12 h-3.5 rounded" />
        <Shimmer className="w-24 h-3.5 rounded ml-auto" />
      </div>

      {/* Rows */}
      <div className="divide-y divide-gray-100 dark:divide-gray-700/80 border border-t-0 border-gray-100 dark:border-gray-700 rounded-b-xl overflow-hidden">
        {[1, 2, 3, 4, 5].map((i, idx) => (
          <div
            key={i}
            className="psk-fade-up p-4 lg:px-5 lg:py-4 flex flex-col lg:flex-row items-start lg:items-center gap-4"
            style={{ animationDelay: `${idx * 0.05}s` }}
          >
            {/* Article Info */}
            <div className="w-full lg:w-1/4 flex items-center gap-3.5">
              <Shimmer className="w-12 h-12 rounded-xl flex-shrink-0" />
              <div className="space-y-2 flex-grow">
                <Shimmer className="h-4 w-3/4 rounded" />
                <Shimmer className="h-3 w-1/2 rounded" />
              </div>
            </div>

            <div className="hidden lg:block w-1/6">
              <Shimmer className="h-6 w-20 rounded-full" />
            </div>

            <div className="hidden lg:block w-1/6">
              <Shimmer className="h-6 w-24 rounded-md" />
            </div>

            <div className="w-full lg:w-1/6 flex justify-between lg:justify-start items-center">
              <Shimmer className="h-6 w-20 rounded-full" />
            </div>

            <div className="hidden lg:block w-1/12 text-center">
              <Shimmer className="h-4 w-10 rounded mx-auto" />
            </div>

            <div className="hidden lg:block w-1/12 text-center">
              <Shimmer className="h-4 w-10 rounded mx-auto" />
            </div>

            <div className="w-full lg:w-auto flex justify-end gap-2 lg:ml-auto">
              <Shimmer className="h-8 w-8 rounded-lg" />
              <Shimmer className="h-8 w-8 rounded-lg" />
              <Shimmer className="h-8 w-8 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminBlogsSkeleton;
