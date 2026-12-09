import React from 'react';
import { Sparkles } from 'lucide-react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const UPDATES_STAGES = [
  'Syncing platform changelog & release notes...',
  'Loading version milestones & feature rollouts...',
  'Fetching release screenshots & highlights...',
];

const UpdatesSkeleton = () => {
  return (
    <>
      <SkeletonStyles />

      <div className="relative z-20 mb-8">
        <SkeletonStatusBanner
          stages={UPDATES_STAGES}
          theme="amber"
          label="Changelog"
          subtitle="Syncing releases"
          compact={true}
        />
      </div>

      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="psk-fade-up relative flex items-center md:items-center gap-4 md:gap-0 md:justify-normal md:odd:flex-row-reverse group"
          style={{ animationDelay: `${0.08 + i * 0.09}s` }}
        >
          {/* Timeline Node Icon */}
          <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white dark:border-gray-900 bg-blue-50 dark:bg-blue-900/30 text-blue-500 dark:text-blue-400 shadow-md shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>

          {/* Timeline Release Card */}
          <div className="flex-1 md:flex-none md:w-[calc(50%-2.5rem)] bg-white dark:bg-gray-800 p-6 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700/80 transition-colors duration-300">
            {/* Category Badge & Release Date */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <Shimmer className="h-6 w-28 rounded-full" />
              <div className="flex items-center gap-2">
                <Shimmer className="h-6 w-28 rounded-md" />
                <Shimmer className="h-6 w-6 rounded-md" />
              </div>
            </div>

            {/* Update Title */}
            <Shimmer className="h-7 w-4/5 rounded-lg mb-3" />

            {/* Version & Tag Pills */}
            <div className="flex items-center gap-2.5 mb-4">
              <Shimmer className="h-6 w-16 rounded-full" />
              <Shimmer className="h-6 w-24 rounded-full" />
            </div>

            {/* Release Description */}
            <div className="space-y-2 mb-5">
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-11/12 rounded" />
              <Shimmer className="h-4 w-3/4 rounded" />
            </div>

            {/* Media Preview Frame */}
            <div className="rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-700 h-44 w-full">
              <Shimmer className="h-full w-full" />
            </div>
          </div>
        </div>
      ))}
    </>
  );
};

export default UpdatesSkeleton;
