import React from 'react';
import { FaRobot, FaUser } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const SHARED_CHAT_STAGES = [
  'Decrypting shared SetuAI conversation...',
  'Rendering rich responses & property cards...',
  'Preparing read-only & session import view...',
];

export default function SharedChatViewSkeleton() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col font-inter transition-colors duration-300">
      <SkeletonStyles />

      {/* Sticky Top Header matching SharedChatView.jsx */}
      <header className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 sticky top-0 z-40 py-3 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 flex flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="shrink-0 w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center text-white shadow-lg rotate-3">
              <FaRobot size={20} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <Shimmer className="h-5 w-48 sm:w-64 rounded-md" />
              <div className="flex items-center gap-2">
                <Shimmer className="h-3 w-24 rounded" />
                <Shimmer className="h-3 w-28 rounded hidden sm:block" />
              </div>
            </div>
          </div>

          <Shimmer className="h-10 w-24 rounded-xl shrink-0" />
        </div>
      </header>

      <SkeletonStatusBanner
        stages={SHARED_CHAT_STAGES}
        theme="blue"
        label="SetuAI Share"
        subtitle="Loading shared thread"
      />

      {/* Chat Conversation Stream */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-8">
        {/* Assistant Message 1 */}
        <div className="psk-fade-up flex gap-4 sm:gap-6">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FaRobot />
          </div>
          <div className="flex-1 max-w-[85%] bg-gray-50/80 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl rounded-tl-none p-5 shadow-sm space-y-3">
            <Shimmer className="h-4 w-full rounded" />
            <Shimmer className="h-4 w-11/12 rounded" />
            <Shimmer className="h-4 w-3/5 rounded" />
          </div>
        </div>

        {/* User Prompt Bubble */}
        <div
          className="psk-fade-up flex gap-4 sm:gap-6 flex-row-reverse"
          style={{ animationDelay: '0.08s' }}
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <FaUser className="text-sm" />
          </div>
          <div className="max-w-[78%] sm:max-w-[65%] bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl rounded-tr-none p-4 sm:p-5 shadow-sm space-y-2 flex-1">
            <Shimmer className="h-4 w-4/5 rounded ml-auto" />
            <Shimmer className="h-4 w-1/2 rounded ml-auto" />
          </div>
        </div>

        {/* Assistant Detailed Reply + Property Suggestions Grid */}
        <div
          className="psk-fade-up flex gap-4 sm:gap-6"
          style={{ animationDelay: '0.16s' }}
        >
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <FaRobot />
          </div>
          <div className="flex-1 max-w-[88%] bg-gray-50/80 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl rounded-tl-none p-5 shadow-sm space-y-4">
            <div className="space-y-2.5">
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-full rounded" />
              <Shimmer className="h-4 w-4/5 rounded" />
            </div>

            {/* Embedded AI Recommendation Preview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {[0, 1].map((card) => (
                <div
                  key={card}
                  className="bg-white dark:bg-gray-800 rounded-xl p-3 border border-gray-100 dark:border-gray-700 flex items-center gap-3"
                >
                  <Shimmer className="w-14 h-14 rounded-lg shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Shimmer className="h-4 w-3/4 rounded" />
                    <Shimmer className="h-3 w-1/2 rounded" />
                    <Shimmer className="h-3.5 w-20 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Footer CTA */}
      <footer className="bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 py-8 mt-8">
        <div className="max-w-4xl mx-auto px-4 text-center space-y-3 flex flex-col items-center">
          <Shimmer className="h-6 w-64 rounded-lg" />
          <Shimmer className="h-4 w-80 max-w-full rounded" />
          <Shimmer className="h-12 w-52 rounded-xl mt-2" />
        </div>
      </footer>
    </div>
  );
}
