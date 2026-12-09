import React from 'react';
import {
  AgentSkeletonStyles,
  AgentShimmer,
  AgentTopProgressBar,
  AgentStatusBanner,
} from './AgentSkeletonBase';
import { useSkeletonProgress } from './useSkeletonProgress';

const FIND_AGENT_STAGES = [
  { label: 'Connecting to UrbanSetu Agent Network...', icon: '🤝' },
  { label: 'Fetching verified RERA-registered professionals...', icon: '🛡️' },
  { label: 'Matching top-rated agents across cities...', icon: '📍' },
  { label: 'Loading experience badges & client reviews...', icon: '⭐' },
  { label: 'Finalizing expert agent directory...', icon: '✨' },
];

export const AgentCardSkeleton = ({ delay = 0 }) => {
  return (
    <div
      className="bg-white/90 dark:bg-gray-800/80 backdrop-blur-sm rounded-2xl shadow-md overflow-hidden border border-gray-100 dark:border-gray-700/80 flex flex-col"
      style={{ animation: `ask-fade-in-up 0.55s ${delay}ms both ease-out` }}
    >
      <AgentSkeletonStyles />

      {/* Cover Header matching AgentCard */}
      <div className="h-24 bg-gradient-to-r from-blue-600/25 via-indigo-600/25 to-purple-600/25 dark:from-blue-900/40 dark:via-indigo-900/40 dark:to-purple-900/40 relative overflow-hidden">
        <div className="absolute top-3 right-3 h-6 w-20 bg-white/75 dark:bg-gray-900/75 rounded-full flex items-center justify-center px-2 shadow-sm">
          <AgentShimmer className="h-2.5 w-12 rounded-full" delay={delay + 80} />
        </div>
      </div>

      <div className="px-5 pt-0 pb-5 relative flex-grow flex flex-col">
        {/* Avatar & Rating Pill */}
        <div className="relative -mt-12 mb-3 flex justify-between items-end">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white dark:bg-gray-800 border-4 border-white dark:border-gray-800 shadow-md p-1 flex items-center justify-center">
            <AgentShimmer className="w-full h-full rounded-xl" delay={delay + 100} />
          </div>
          <div className="mb-1 h-7 w-20 bg-amber-50/90 dark:bg-amber-900/25 border border-amber-200/70 dark:border-amber-700/40 rounded-xl flex items-center gap-1.5 px-2.5">
            <span className="text-amber-500 text-xs">★</span>
            <AgentShimmer className="h-3 w-10 rounded" delay={delay + 140} />
          </div>
        </div>

        {/* Agent Info */}
        <div className="space-y-2.5 mb-4">
          <AgentShimmer className="h-5 w-40 rounded-lg" delay={delay + 160} />

          <div className="flex items-center gap-2">
            <span className="text-xs opacity-60">🏢</span>
            <AgentShimmer className="h-3.5 w-28 rounded" delay={delay + 200} />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs opacity-60">📍</span>
            <AgentShimmer className="h-3.5 w-36 rounded" delay={delay + 240} />
          </div>

          {/* Experience & RERA Badges */}
          <div className="flex gap-2 pt-1.5">
            <div className="h-6 w-20 rounded-lg bg-blue-50/80 dark:bg-blue-900/25 border border-blue-100 dark:border-blue-800/50 flex items-center justify-center px-2">
              <AgentShimmer className="h-2.5 w-12 rounded" delay={delay + 280} />
            </div>
            <div className="h-6 w-24 rounded-lg bg-emerald-50/80 dark:bg-emerald-900/25 border border-emerald-100 dark:border-emerald-800/50 flex items-center justify-center px-2">
              <AgentShimmer className="h-2.5 w-14 rounded" delay={delay + 320} />
            </div>
          </div>
        </div>

        {/* View Profile Button */}
        <div className="mt-auto pt-2">
          <div className="h-10 w-full rounded-xl bg-gray-900/10 dark:bg-white/10 flex items-center justify-center px-4">
            <AgentShimmer className="h-3.5 w-24 rounded" delay={delay + 360} />
          </div>
        </div>
      </div>
    </div>
  );
};

const FindAgentSkeleton = () => {
  const { progress, stageIndex, stage } = useSkeletonProgress(FIND_AGENT_STAGES, 9000);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/40 via-gray-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-900 dark:to-indigo-950/20 pb-12 transition-colors duration-300">
      <AgentSkeletonStyles />
      <AgentTopProgressBar progress={progress} />

      {/* Compact Hero with integrated search */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 pt-10 pb-12 md:py-14 relative overflow-hidden shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-4">
          <div className="h-9 w-60 bg-white/20 rounded-xl mx-auto animate-pulse" />
          <div className="h-4 w-96 max-w-full bg-white/15 rounded-lg mx-auto animate-pulse" />

          {/* Search Bar Skeleton */}
          <div className="max-w-3xl mx-auto bg-white/95 dark:bg-gray-800/95 p-2 rounded-2xl shadow-2xl flex flex-col sm:flex-row gap-2 mt-4">
            <div className="flex-1 h-12 rounded-xl bg-gray-100 dark:bg-gray-700/60 flex items-center gap-2.5 px-4">
              <span className="text-sm opacity-50">🔍</span>
              <AgentShimmer className="h-3.5 w-48 rounded" delay={120} />
            </div>
            <div className="sm:w-1/3 h-12 rounded-xl bg-gray-100 dark:bg-gray-700/60 flex items-center gap-2.5 px-4">
              <span className="text-sm opacity-50">📍</span>
              <AgentShimmer className="h-3.5 w-24 rounded" delay={180} />
            </div>
            <div className="h-12 sm:w-28 rounded-xl bg-blue-600/80 flex items-center justify-center px-4">
              <div className="h-3.5 w-14 bg-white/40 rounded animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        <AgentStatusBanner
          title="Discovering Verified Agents"
          progress={progress}
          stageIndex={stageIndex}
          stage={stage}
          gradientId="find-agent-grad"
        />

        {/* Toolbar Skeleton */}
        <div
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6"
          style={{ animation: 'ask-fade-in-up 0.55s 120ms both ease-out' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 flex items-center justify-center">
              👔
            </div>
            <AgentShimmer className="h-6 w-36 rounded-lg" delay={150} />
            <div className="h-6 w-20 rounded-full bg-gray-200/80 dark:bg-gray-800 flex items-center justify-center px-2.5">
              <AgentShimmer className="h-3 w-12 rounded" delay={200} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <AgentShimmer className="h-9 w-24 rounded-lg" delay={240} />
            <div className="h-9 w-36 rounded-lg bg-blue-500/20 border border-blue-500/30 flex items-center justify-center px-3">
              <AgentShimmer className="h-3.5 w-24 rounded" delay={280} />
            </div>
          </div>
        </div>

        {/* Agent Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <AgentCardSkeleton key={i} delay={180 + i * 70} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default FindAgentSkeleton;
