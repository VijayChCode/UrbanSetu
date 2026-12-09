import React from 'react';
import { FaApple, FaWindows, FaLinux, FaAndroid, FaMobileAlt, FaHistory } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const DOWNLOAD_STAGES = [
  'Fetching latest UrbanSetu app builds...',
  'Verifying SHA signatures & Drive mirrors...',
  'Loading Windows, macOS, Linux & APK packages...',
  'Compiling release changelog & version history...',
];

const PLATFORM_CARDS = [
  { id: 'macos', Icon: FaApple, accent: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200', blob: 'bg-gray-100/70 dark:bg-gray-800/40' },
  { id: 'windows', Icon: FaWindows, accent: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400', blob: 'bg-blue-50/80 dark:bg-blue-900/15' },
  { id: 'linux', Icon: FaLinux, accent: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400', blob: 'bg-amber-50/80 dark:bg-amber-900/15' },
  { id: 'android', Icon: FaAndroid, accent: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400', blob: 'bg-emerald-50/80 dark:bg-emerald-900/15' },
];

export default function DownloadsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 pb-16 relative overflow-hidden font-sans transition-colors duration-300">
      <SkeletonStyles />

      <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-blue-50/60 dark:from-blue-900/10 to-transparent pointer-events-none z-0" />

      <div className="relative z-10">
        <SkeletonStatusBanner
          stages={DOWNLOAD_STAGES}
          theme="blue"
          label="Releases"
          subtitle="Checking latest builds"
        />

        {/* Hero Section */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 mb-14 text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 dark:bg-blue-900/30 border border-blue-200/70 dark:border-blue-800 mb-6">
            <FaMobileAlt className="text-blue-600 dark:text-blue-400 text-xs" />
            <Shimmer className="h-3.5 w-40 rounded-full" />
          </div>
          <Shimmer className="h-12 md:h-16 rounded-2xl w-11/12 sm:w-3/4 mb-5" />
          <Shimmer className="h-5 rounded-lg w-4/5 sm:w-2/3 mb-2" />
          <Shimmer className="h-5 rounded-lg w-3/5 sm:w-1/2" />
        </div>

        {/* Latest Release Platform Cards */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {PLATFORM_CARDS.map((card, idx) => (
              <div
                key={card.id}
                className="psk-fade-up bg-white dark:bg-gray-900 rounded-[2.5rem] p-8 border border-gray-100 dark:border-gray-800 shadow-xl shadow-gray-200/40 dark:shadow-none h-[450px] flex flex-col relative overflow-hidden"
                style={{ animationDelay: `${0.08 + idx * 0.06}s` }}
              >
                <div className={`absolute -top-10 -right-10 w-32 h-32 ${card.blob} rounded-full pointer-events-none`} />

                <div className="relative z-10 flex flex-col h-full">
                  <div className={`w-16 h-16 ${card.accent} rounded-2xl flex items-center justify-center mb-6 shadow-inner`}>
                    <card.Icon className="text-3xl" />
                  </div>

                  <Shimmer className="h-7 rounded-lg w-32 mb-2" />
                  <Shimmer className="h-4 rounded-md w-28 mb-8" />

                  <div className="mt-auto space-y-4">
                    <div className="flex justify-center">
                      <Shimmer className="h-5 w-40 rounded-full" />
                    </div>
                    <Shimmer className="h-14 rounded-2xl w-full" />
                    <Shimmer className="h-3 rounded-full w-36 mx-auto" />
                    <div className="bg-gray-50/70 dark:bg-gray-800/40 p-4 rounded-2xl border border-gray-100 dark:border-gray-800 space-y-2">
                      <Shimmer className="h-3.5 w-24 rounded" />
                      <Shimmer className="h-3 w-full rounded" />
                      <Shimmer className="h-3 w-4/5 rounded" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Version History Section */}
        <div
          className="psk-fade-up max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-16"
          style={{ animationDelay: '0.28s' }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FaHistory className="text-lg" />
              </div>
              <div className="space-y-2">
                <Shimmer className="h-7 w-48 rounded-lg" />
                <Shimmer className="h-4 w-36 rounded-md" />
              </div>
            </div>
            <Shimmer className="h-12 w-full md:w-64 rounded-2xl" />
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block bg-white dark:bg-gray-900 rounded-[2.5rem] border border-gray-100 dark:border-gray-800 overflow-hidden shadow-sm">
            <div className="p-8 space-y-8">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="flex items-center gap-8 border-b border-gray-100 dark:border-gray-800 pb-8 last:border-0 last:pb-0"
                >
                  <div className="flex items-center gap-4 w-1/4">
                    <Shimmer className="w-12 h-12 rounded-2xl shrink-0" />
                    <Shimmer className="h-6 w-28 rounded-lg" />
                  </div>
                  <div className="w-1/4 space-y-2">
                    <Shimmer className="h-4 w-24 rounded-md" />
                    <Shimmer className="h-3 w-28 rounded-md" />
                  </div>
                  <div className="w-1/2 space-y-2">
                    <Shimmer className="h-4 w-full rounded-md" />
                    <Shimmer className="h-4 w-2/3 rounded-md" />
                  </div>
                  <div className="w-32 shrink-0">
                    <Shimmer className="h-10 w-full rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile History Cards */}
          <div className="lg:hidden space-y-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-gray-900 rounded-2xl p-5 border border-gray-100 dark:border-gray-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Shimmer className="w-10 h-10 rounded-xl" />
                    <Shimmer className="h-5 w-24 rounded" />
                  </div>
                  <Shimmer className="h-8 w-24 rounded-lg" />
                </div>
                <Shimmer className="h-3.5 w-3/4 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
