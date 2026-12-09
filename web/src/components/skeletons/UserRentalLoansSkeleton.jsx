import React from 'react';
import { FaCreditCard, FaHome, FaClock } from 'react-icons/fa';
import { SkeletonStyles, Shimmer, SkeletonStatusBanner } from './PageSkeletonPrimitives';

const LOAN_STAGES = [
  'Loading your rental loan applications...',
  'Checking eligible Rent-Lock contracts...',
  'Syncing EMI schedules & disbursement records...',
  'Calculating repayment & late penalty metrics...',
];

export default function UserRentalLoansSkeleton() {
  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 min-h-screen font-sans transition-colors duration-300">
      <SkeletonStyles />

      <SkeletonStatusBanner
        stages={LOAN_STAGES}
        theme="emerald"
        label="Rental Loans"
        subtitle="Syncing EMI & credit data"
      />

      <div className="py-5 sm:py-8 px-4 md:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header & Filters Card */}
          <div className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FaCreditCard className="text-2xl" />
              </div>
              <div className="space-y-2">
                <Shimmer className="h-8 w-44 sm:w-52 rounded-lg" />
                <Shimmer className="h-4 w-64 sm:w-80 rounded" />
              </div>
            </div>

            {/* 3-Column Filters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
              <Shimmer className="h-10 rounded-lg" />
            </div>

            {/* Penalty Info Notice */}
            <div className="p-3.5 bg-blue-50/80 dark:bg-blue-900/15 border border-blue-100 dark:border-blue-800/60 rounded-xl flex items-start gap-3">
              <FaClock className="text-blue-500 mt-0.5 shrink-0" />
              <div className="flex-1 space-y-1.5">
                <Shimmer className="h-3.5 w-full rounded" />
                <Shimmer className="h-3.5 w-4/5 rounded" />
              </div>
            </div>
          </div>

          {/* Available Contracts for Loan */}
          <div
            className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 mb-6 border border-gray-100 dark:border-gray-700"
            style={{ animationDelay: '0.08s' }}
          >
            <div className="flex items-center gap-2.5 mb-4">
              <FaHome className="text-blue-600 dark:text-blue-400 text-lg" />
              <Shimmer className="h-6 w-60 rounded-md" />
            </div>
            <div className="space-y-3">
              <div className="border border-gray-100 dark:border-gray-700 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <Shimmer className="h-5 w-48 rounded-md" />
                  <Shimmer className="h-4 w-36 rounded" />
                </div>
                <Shimmer className="h-10 w-full sm:w-36 rounded-lg" />
              </div>
            </div>
          </div>

          {/* Active Loans List */}
          <div className="space-y-4">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="psk-fade-up bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6 border-2 border-gray-100 dark:border-gray-700"
                style={{ animationDelay: `${0.14 + i * 0.06}s` }}
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-5">
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Shimmer className="h-6 w-44 rounded-md" />
                      <Shimmer className="h-6 w-24 rounded-full" />
                    </div>

                    <Shimmer className="h-4 w-36 rounded" />
                    <Shimmer className="h-4 w-56 rounded" />

                    {/* 4-Column Loan Metrics */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                      {[0, 1, 2, 3].map((j) => (
                        <div key={j} className="space-y-1.5">
                          <Shimmer className="h-3.5 w-20 rounded" />
                          <Shimmer className="h-5 w-24 rounded-md" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
                    <Shimmer className="h-10 w-full md:w-36 rounded-lg" />
                    <Shimmer className="h-10 w-full md:w-36 rounded-lg" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
