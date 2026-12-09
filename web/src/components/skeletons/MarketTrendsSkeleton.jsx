import React from 'react';
import { FaCity, FaChartLine } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const TRENDS_STAGES = [
  'Analyzing live market inventory & pricing...',
  'Computing regional price-per-sqft indices...',
  'Identifying top demand hubs & neighborhoods...',
  'Rendering interactive market trend charts...',
];

export default function MarketTrendsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={TRENDS_STAGES}
        theme="blue"
        label="Market Intel"
        subtitle="Syncing live property indices"
      />

      {/* Hero Section matching MarketTrends.jsx */}
      <section className="relative bg-gradient-to-r from-blue-700 to-indigo-800 text-white py-16 mt-3 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-400/20 rounded-full blur-3xl pointer-events-none psk-float" />
        <div className="max-w-7xl mx-auto px-4 relative z-10 text-center">
          <Shimmer hero className="w-64 sm:w-96 h-11 md:h-14 rounded-xl mx-auto mb-4" />
          <Shimmer hero className="w-full max-w-2xl h-6 rounded-lg mx-auto mb-10" />

          {/* 4 Quick Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white/10 backdrop-blur-md border border-white/15 p-5 rounded-2xl flex flex-col items-center gap-2.5"
                style={{ animationDelay: `${0.06 + i * 0.05}s` }}
              >
                <Shimmer hero className="w-10 h-10 rounded-xl" />
                <Shimmer hero className="w-20 h-7 rounded-md" />
                <Shimmer hero className="w-24 h-3.5 rounded" />
                <Shimmer hero className="w-20 h-3 rounded" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-12 space-y-10">
        {/* City Market Overview Header + Location Selector */}
        <div className="psk-fade-up flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FaCity className="text-xl" />
            </div>
            <Shimmer className="h-8 w-56 rounded-lg" />
          </div>
          <Shimmer className="w-full md:w-80 h-12 rounded-xl" />
        </div>

        {/* City Overview Spotlight Card */}
        <div
          className="psk-fade-up bg-white dark:bg-gray-800 p-6 sm:p-8 rounded-3xl shadow-lg border border-gray-100 dark:border-gray-700 space-y-6"
          style={{ animationDelay: '0.1s' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <Shimmer className="h-7 w-48 rounded-lg" />
              <Shimmer className="h-4 w-72 max-w-full rounded" />
            </div>
            <div className="flex gap-2">
              <Shimmer className="h-10 w-28 rounded-xl" />
              <Shimmer className="h-10 w-28 rounded-xl" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700/60 space-y-2">
                <Shimmer className="h-4 w-28 rounded" />
                <Shimmer className="h-7 w-24 rounded-md" />
                <Shimmer className="h-3 w-36 rounded" />
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {[0, 1].map((chartIdx) => (
            <div
              key={chartIdx}
              className="psk-fade-up bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700"
              style={{ animationDelay: `${0.16 + chartIdx * 0.08}s` }}
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2.5">
                  <FaChartLine className="text-blue-500/70" />
                  <Shimmer className="w-48 h-6 rounded-md" />
                </div>
                <Shimmer className="w-24 h-7 rounded-full" />
              </div>

              {/* Simulated Bar/Trend Graph */}
              <div className="h-64 rounded-xl bg-gray-50/70 dark:bg-gray-900/40 border border-gray-100 dark:border-gray-700/60 p-5 flex items-end justify-between gap-3">
                {[42, 68, 55, 84, 62, 92, 74, 88].map((pct, barIdx) => (
                  <div key={barIdx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <Shimmer
                      className="w-full rounded-t-lg"
                      style={{ height: `${pct}%` }}
                    />
                    <Shimmer className="w-6 h-2.5 rounded" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Regional Insights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="psk-fade-up bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 space-y-3"
              style={{ animationDelay: `${0.26 + i * 0.06}s` }}
            >
              <Shimmer className="w-10 h-10 rounded-xl" />
              <Shimmer className="w-3/4 h-6 rounded-md" />
              <Shimmer className="w-full h-4 rounded" />
              <Shimmer className="w-2/3 h-4 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
