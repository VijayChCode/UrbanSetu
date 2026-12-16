import React from 'react';
import { FaChevronLeft, FaThumbsUp, FaThumbsDown } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const HELP_SEARCH_STAGES = [
  'Searching Help Center knowledge base...',
  'Matching relevant tutorials & guides...',
  'Ranking top solutions by helpfulness...',
];

const ARTICLE_STAGES = [
  'Loading Help Center article...',
  'Formatting step-by-step instructions...',
  'Syncing helpfulness ratings & metadata...',
];

const ADMIN_HELP_STAGES = [
  'Syncing Help Center articles...',
  'Calculating views & helpfulness scores...',
  'Preparing editorial management table...',
];

export function HelpCenterArticlesSkeleton() {
  return (
    <div className="space-y-5">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={HELP_SEARCH_STAGES}
        theme="blue"
        label="Help Search"
        subtitle="Fetching articles"
        compact={true}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="psk-fade-up bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700/80 space-y-3"
            style={{ animationDelay: `${0.06 + i * 0.05}s` }}
          >
            <div className="flex items-center justify-between gap-4">
              <Shimmer className="h-5 w-28 rounded-full" />
              <Shimmer className="h-3.5 w-20 rounded" />
            </div>
            <Shimmer className="h-5 w-4/5 rounded-lg" />
            <div className="space-y-1.5">
              <Shimmer className="h-3.5 w-full rounded" />
              <Shimmer className="h-3.5 w-3/4 rounded" />
            </div>
            <div className="pt-2 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between">
              <Shimmer className="h-3.5 w-20 rounded" />
              <Shimmer className="h-3.5 w-20 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HelpCenterPopularSkeleton() {
  return (
    <div>
      <SkeletonStyles />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="psk-fade-up flex items-center gap-3 p-3.5 rounded-xl border border-gray-100 dark:border-gray-700/70 bg-gray-50/60 dark:bg-gray-900/40"
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            <Shimmer className="w-5 h-5 rounded-full shrink-0" />
            <Shimmer className="h-4 flex-1 rounded-md" />
            <Shimmer className="h-4 w-12 rounded-full shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArticleViewSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-16 transition-colors duration-300 font-sans">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={ARTICLE_STAGES}
        theme="blue"
        label="Support Guide"
        subtitle="Loading article content"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Breadcrumb & Share Skeleton */}
        <div className="psk-fade-up mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-blue-600/60 dark:text-blue-400/60">
            <FaChevronLeft className="text-xs" />
            <Shimmer className="h-4 w-44 rounded" />
          </div>
          <div className="flex items-center gap-2">
            <Shimmer className="h-8 w-24 rounded-xl" />
            <Shimmer className="h-8 w-20 rounded-xl" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Article Container */}
          <div
            className="lg:col-span-8 psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 overflow-hidden"
            style={{ animationDelay: '0.08s' }}
          >
            <div className="p-6 sm:p-10 border-b border-gray-100 dark:border-gray-700/80 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Shimmer className="h-6 w-28 rounded-full" />
                <Shimmer className="h-6 w-24 rounded-full" />
                <Shimmer className="h-6 w-20 rounded-full" />
                <Shimmer className="h-4 w-32 rounded" />
              </div>
              <div className="space-y-3">
                <Shimmer className="h-9 sm:h-10 rounded-xl w-11/12" />
                <Shimmer className="h-8 rounded-xl w-3/5" />
              </div>
              <Shimmer className="h-4 w-5/6 rounded" />
            </div>

            <div className="p-6 sm:p-10">
              {/* Markdown Body Blocks */}
              <div className="space-y-4 mb-10">
                <Shimmer className="h-4 rounded w-full" />
                <Shimmer className="h-4 rounded w-full" />
                <Shimmer className="h-4 rounded w-5/6" />

                <div className="py-2">
                  <Shimmer className="h-6 rounded-lg w-56 mb-3" />
                  <div className="space-y-2.5 pl-4 border-l-2 border-blue-200 dark:border-blue-800">
                    <Shimmer className="h-4 rounded w-11/12" />
                    <Shimmer className="h-4 rounded w-4/5" />
                    <Shimmer className="h-4 rounded w-3/4" />
                  </div>
                </div>

                <div className="rounded-xl bg-blue-50/50 dark:bg-blue-900/15 border border-blue-100 dark:border-blue-900/40 p-5 space-y-2.5">
                  <Shimmer className="h-5 w-44 rounded" />
                  <Shimmer className="h-4 w-full rounded" />
                  <Shimmer className="h-4 w-4/5 rounded" />
                </div>

                <Shimmer className="h-4 rounded w-full" />
                <Shimmer className="h-4 rounded w-4/5" />
              </div>

              {/* Voting Section */}
              <div className="bg-gray-50 dark:bg-gray-700/30 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <Shimmer className="h-5 w-44 rounded-md" />
                  <Shimmer className="h-3.5 w-56 rounded" />
                </div>
                <div className="flex gap-3">
                  <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 text-gray-300 dark:text-gray-600">
                    <FaThumbsUp />
                    <Shimmer className="h-4 w-8 rounded" />
                  </div>
                  <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 text-gray-300 dark:text-gray-600">
                    <FaThumbsDown />
                    <Shimmer className="h-4 w-8 rounded" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar Skeleton */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-5 space-y-3">
              <Shimmer className="h-4 w-40 rounded" />
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-900/40 space-y-2">
                  <Shimmer className="h-4 w-full rounded" />
                  <Shimmer className="h-3 w-24 rounded" />
                </div>
              ))}
            </div>
            <div className="bg-gradient-to-br from-blue-600/80 to-indigo-700/80 rounded-2xl p-5 space-y-3">
              <Shimmer hero className="w-10 h-10 rounded-xl" />
              <Shimmer hero className="h-5 w-32 rounded" />
              <Shimmer hero className="h-3.5 w-full rounded" />
              <Shimmer hero className="h-10 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminHelpCenterStatusBar() {
  return (
    <div className="px-4 pt-4">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={ADMIN_HELP_STAGES}
        theme="indigo"
        label="Admin Sync"
        subtitle="Loading article records"
        compact={true}
      />
    </div>
  );
}

export function AdminHelpCenterRowsSkeleton({ rows = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b border-gray-100 dark:border-gray-700 last:border-0">
          <td className="px-6 py-4">
            <div className="space-y-2">
              <Shimmer className="h-4 w-48 rounded" />
              <Shimmer className="h-3 w-64 rounded" />
            </div>
          </td>
          <td className="px-6 py-4">
            <Shimmer className="h-6 w-24 rounded-full" />
          </td>
          <td className="px-6 py-4">
            <Shimmer className="h-5 w-20 rounded-full" />
          </td>
          <td className="px-6 py-4">
            <div className="flex items-center gap-3">
              <Shimmer className="h-4 w-12 rounded" />
              <Shimmer className="h-4 w-10 rounded" />
              <Shimmer className="h-4 w-10 rounded" />
            </div>
          </td>
          <td className="px-6 py-4">
            <div className="flex justify-end gap-2">
              <Shimmer className="h-8 w-8 rounded-full" />
              <Shimmer className="h-8 w-8 rounded-full" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}
