import React from 'react';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const SESSION_AUDIT_STAGES = [
  'Fetching session audit trails & visitor telemetry...',
  'Indexing login events, IP lookups & consents...',
  'Rendering multi-tab security table...',
];

export default function AdminSessionAuditLogsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 font-sans transition-colors duration-300">
      <SkeletonStyles />
      <SkeletonStatusBanner
        stages={SESSION_AUDIT_STAGES}
        theme="amber"
        label="Audit & Visitors"
        subtitle="Session & consent telemetry"
      />

      <div className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header Section */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="flex-1 space-y-3">
                <Shimmer className="h-8 w-64 rounded-lg" />
                <Shimmer className="h-5 w-96 max-w-full rounded" />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex rounded-xl bg-gray-50 dark:bg-gray-900/50 p-1.5 border border-gray-200 dark:border-gray-700 gap-1.5">
                  <Shimmer className="h-8 w-24 rounded-lg" />
                  <Shimmer className="h-8 w-24 rounded-lg" />
                </div>
                <div className="flex gap-2">
                  <Shimmer className="h-11 w-32 rounded-xl" />
                  <Shimmer className="h-11 w-28 rounded-xl" />
                </div>
              </div>
            </div>
          </div>

          {/* Tab Switcher */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-2 inline-flex gap-2"
            style={{ animationDelay: '0.06s' }}
          >
            <Shimmer className="h-10 w-40 rounded-lg" />
            <Shimmer className="h-10 w-40 rounded-lg" />
          </div>

          {/* Search & Filters */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-100 dark:border-gray-700 p-6 space-y-5"
            style={{ animationDelay: '0.1s' }}
          >
            <Shimmer className="h-12 w-full rounded-xl" />
            <div className="flex items-center justify-between gap-4">
              <Shimmer className="h-10 w-36 rounded-xl" />
              <Shimmer className="h-8 w-28 rounded-full" />
            </div>
          </div>

          {/* Audit Logs Table */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden"
            style={{ animationDelay: '0.14s' }}
          >
            <div className="bg-gray-50 dark:bg-gray-900/50 px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex gap-6">
              {[1, 2, 3, 4, 5].map((i) => (
                <Shimmer key={i} className="h-4 flex-1 rounded" />
              ))}
            </div>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1">
                  <Shimmer className="h-10 w-10 rounded-full shrink-0" />
                  <div className="space-y-2">
                    <Shimmer className="h-4 w-32 rounded" />
                    <Shimmer className="h-3 w-40 rounded" />
                  </div>
                </div>
                <Shimmer className="h-6 w-20 rounded-full hidden md:block" />
                <Shimmer className="h-4 w-28 rounded hidden md:block" />
                <Shimmer className="h-8 w-8 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
