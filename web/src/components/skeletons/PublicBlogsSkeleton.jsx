import React from 'react';
import { BookOpen, GraduationCap } from 'lucide-react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const BLOG_STAGES = [
  'Fetching latest real estate insights...',
  'Syncing market trend articles & categories...',
  'Indexing tags & featured publications...',
  'Preparing editorial card layout...',
];

const GUIDE_STAGES = [
  'Loading UrbanSetu Academy property guides...',
  'Organizing buying, renting & RERA handbooks...',
  'Syncing step-by-step checklists & tags...',
  'Preparing interactive guide library...',
];

const PublicBlogsSkeleton = ({ variant = 'blogs' }) => {
  const isGuides = variant === 'guides';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col font-sans text-slate-800 dark:text-gray-100 transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={isGuides ? GUIDE_STAGES : BLOG_STAGES}
        theme={isGuides ? 'purple' : 'blue'}
        label={isGuides ? 'Academy Guides' : 'Insights'}
        subtitle={isGuides ? 'Syncing property handbooks' : 'Syncing market articles'}
      />

      {/* Search Header / Hero Skeleton */}
      <div
        className={`pb-24 pt-12 px-4 shadow-lg mb-8 relative overflow-hidden mt-3 ${
          isGuides
            ? 'bg-gradient-to-b from-purple-700 to-indigo-800'
            : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700'
        }`}
      >
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-15 pointer-events-none">
          <div className="absolute top-[-30%] left-[-5%] w-[420px] h-[420px] rounded-full bg-white filter blur-3xl psk-float" />
          <div
            className="absolute bottom-[-20%] right-[-5%] w-[480px] h-[480px] rounded-full bg-purple-300 filter blur-3xl psk-float"
            style={{ animationDelay: '1.8s' }}
          />
        </div>

        <div className="max-w-7xl mx-auto text-center relative z-10 flex flex-col items-center">
          {isGuides && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/15 backdrop-blur-md border border-white/25 rounded-full mb-5">
              <GraduationCap className="w-4 h-4 text-yellow-300" />
              <Shimmer hero className="h-3 w-28 rounded" />
            </div>
          )}

          <Shimmer hero className="h-10 md:h-14 w-64 md:w-96 rounded-xl mb-4" />
          <Shimmer hero className="h-5 w-full max-w-xl rounded-lg mb-2" />
          <Shimmer hero className="h-5 w-3/4 max-w-md rounded-lg mb-8" />

          <div className="mb-8 flex justify-center">
            <div className="bg-purple-500/40 backdrop-blur-md border border-white/20 px-6 py-3 rounded-xl flex items-center gap-2">
              {isGuides ? (
                <GraduationCap className="w-5 h-5 text-white/80" />
              ) : (
                <BookOpen className="w-5 h-5 text-white/80" />
              )}
              <Shimmer hero className="h-4 w-28 rounded" />
            </div>
          </div>

          {!isGuides && (
            <div className="flex flex-wrap justify-center gap-3 mb-8">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="px-4 py-2 bg-white/15 backdrop-blur-md rounded-full border border-white/20"
                >
                  <Shimmer hero className="h-4 w-24 rounded-full" />
                </div>
              ))}
            </div>
          )}

          <div className="w-full max-w-3xl mx-auto bg-white/15 backdrop-blur-xl rounded-2xl p-2 border border-white/20 shadow-2xl flex items-center gap-2">
            <Shimmer hero className="h-12 flex-1 rounded-xl" />
            <Shimmer hero className="h-12 w-24 rounded-xl shrink-0" />
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 w-full -mt-20 relative z-20 mb-12">
        {/* Filters Card */}
        <div className="psk-fade-up bg-white dark:bg-gray-900 rounded-2xl shadow-xl p-6 mb-8 border border-gray-100 dark:border-gray-800 space-y-5">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <Shimmer className="h-6 w-28 rounded-md shrink-0" />
            <div className="flex flex-wrap gap-2 w-full">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Shimmer key={i} className="h-10 w-24 sm:w-28 rounded-xl" />
              ))}
            </div>
          </div>

          <div className="flex flex-col md:flex-row items-start md:items-center gap-4 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Shimmer className="h-6 w-24 rounded-md shrink-0" />
            <div className="flex flex-wrap gap-2 w-full">
              {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                <Shimmer key={i} className="h-8 w-20 rounded-full" />
              ))}
            </div>
          </div>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-900 rounded-2xl shadow-md overflow-hidden border border-gray-100 dark:border-gray-800 flex flex-col h-full"
              style={{ animationDelay: `${0.08 + i * 0.05}s` }}
            >
              <div className="relative h-56 w-full">
                <Shimmer className="h-full w-full" />
                <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/85 dark:bg-gray-900/85 backdrop-blur-sm">
                  <Shimmer className="h-3.5 w-20 rounded" />
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col space-y-4">
                <Shimmer className="h-7 w-11/12 rounded-lg" />

                <div className="space-y-2">
                  <Shimmer className="h-4 w-full rounded" />
                  <Shimmer className="h-4 w-5/6 rounded" />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                  <Shimmer className="h-4 w-28 rounded" />
                  <Shimmer className="h-4 w-20 rounded" />
                </div>

                <div className="flex gap-2">
                  <Shimmer className="h-6 w-16 rounded-md" />
                  <Shimmer className="h-6 w-16 rounded-md" />
                </div>

                <div className="pt-2 mt-auto">
                  <Shimmer className="h-11 w-full rounded-xl" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Newsletter / CTA Banner */}
        <div
          className="psk-fade-up mt-16 bg-white dark:bg-gray-900 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800 p-8 md:p-12 flex flex-col items-center text-center"
          style={{ animationDelay: '0.35s' }}
        >
          <Shimmer className="h-7 w-36 rounded-full mb-4" />
          <Shimmer className="h-9 w-72 sm:w-96 rounded-lg mb-3" />
          <Shimmer className="h-4 w-full max-w-md rounded mb-7" />
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
            <Shimmer className="h-12 flex-1 rounded-xl" />
            <Shimmer className="h-12 w-full sm:w-36 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PublicBlogsSkeleton;
