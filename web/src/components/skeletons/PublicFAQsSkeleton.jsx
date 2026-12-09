import React from 'react';
import { Filter, HelpCircle } from 'lucide-react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const FAQ_STAGES = [
  'Loading Frequently Asked Questions...',
  'Organizing topics & help categories...',
  'Indexing instant answer suggestions...',
  'Preparing interactive FAQ accordion...',
];

export default function PublicFAQsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans text-slate-800 dark:text-gray-100 transition-colors duration-300 pb-20">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={FAQ_STAGES}
        theme="indigo"
        label="Knowledge Base"
        subtitle="Syncing FAQ answers"
      />

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white relative overflow-hidden mt-3">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-20 pointer-events-none">
          <div className="absolute top-[-50%] left-[-10%] w-[500px] h-[500px] rounded-full bg-blue-400 blur-3xl psk-float" />
          <div
            className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] rounded-full bg-purple-500 blur-3xl psk-float"
            style={{ animationDelay: '2s' }}
          />
        </div>

        <div className="max-w-7xl mx-auto px-4 pt-16 pb-24 relative z-10 text-center flex flex-col items-center">
          <Shimmer hero className="h-7 w-32 rounded-full mb-6" />
          <Shimmer hero className="h-12 w-72 md:w-[500px] rounded-xl mb-5" />
          <Shimmer hero className="h-5 w-full max-w-2xl rounded-lg mb-3" />
          <Shimmer hero className="h-5 w-4/5 max-w-lg rounded-lg mb-10" />

          {/* Hero Search Input */}
          <div className="w-full max-w-2xl mx-auto bg-white/15 backdrop-blur-xl border border-white/25 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-2xl">
            <Shimmer hero className="h-10 flex-1 rounded-xl" />
            <Shimmer hero className="h-10 w-12 rounded-xl shrink-0" />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 -mt-14 relative z-20">
        {/* Categories & Filter Card */}
        <div className="psk-fade-up bg-white dark:bg-gray-900 rounded-2xl shadow-xl p-6 mb-8 border border-gray-100 dark:border-gray-800">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 shrink-0">
              <Filter className="w-5 h-5" />
              <Shimmer className="h-5 w-32 rounded-md" />
            </div>
            <div className="flex flex-wrap gap-2.5 w-full">
              {[0, 1, 2, 3, 4].map((i) => (
                <Shimmer key={i} className="h-10 w-28 sm:w-32 rounded-xl" />
              ))}
            </div>
          </div>
        </div>

        {/* FAQ Accordion Rows */}
        <div className="space-y-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 sm:p-6 flex items-center justify-between gap-4 shadow-sm"
              style={{ animationDelay: `${0.08 + i * 0.05}s` }}
            >
              <div className="space-y-2.5 flex-1">
                <div className="flex items-center gap-2">
                  <Shimmer className="h-5 w-24 rounded-full" />
                  <Shimmer className="h-3 w-16 rounded" />
                </div>
                <Shimmer className="h-6 w-11/12 sm:w-2/3 rounded-md" />
              </div>
              <Shimmer className="h-9 w-9 rounded-full shrink-0" />
            </div>
          ))}
        </div>

        {/* Bottom Support CTA Card */}
        <div
          className="psk-fade-up mt-16 mb-12 bg-white dark:bg-gray-900 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-800 p-8 md:p-12 text-center flex flex-col items-center"
          style={{ animationDelay: '0.35s' }}
        >
          <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-6">
            <HelpCircle className="w-8 h-8" />
          </div>
          <Shimmer className="h-8 w-64 rounded-lg mb-4" />
          <Shimmer className="h-4 w-full max-w-md rounded mb-8" />
          <div className="flex flex-wrap justify-center gap-4">
            <Shimmer className="h-12 w-40 rounded-xl" />
            <Shimmer className="h-12 w-40 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
