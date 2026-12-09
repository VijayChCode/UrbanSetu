import React from 'react';
import {
  AgentSkeletonStyles,
  AgentShimmer,
  AgentTopProgressBar,
  AgentStatusBanner,
} from './AgentSkeletonBase';
import { useSkeletonProgress } from './useSkeletonProgress';

const AGENT_PROFILE_STAGES = [
  { label: 'Fetching verified agent profile...', icon: '👔' },
  { label: 'Loading agent property listings...', icon: '🏠' },
  { label: 'Syncing client ratings & testimonials...', icon: '⭐' },
  { label: 'Preparing contact & portfolio tools...', icon: '✨' },
];

const AgentProfileSkeleton = () => {
  const { progress, stageIndex, stage } = useSkeletonProgress(AGENT_PROFILE_STAGES, 9000);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/40 via-gray-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-900 dark:to-indigo-950/20 pb-12 transition-colors duration-300">
      <AgentSkeletonStyles />
      <AgentTopProgressBar progress={progress} />

      {/* Header / Cover Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 dark:from-gray-800 dark:via-slate-800 dark:to-gray-900 h-48 md:h-56 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative h-full flex items-start pt-6">
          <div className="h-9 w-36 bg-black/25 backdrop-blur-sm border border-white/15 rounded-lg flex items-center gap-2 px-3">
            <span className="text-white/60 text-xs">←</span>
            <div className="h-3.5 w-24 bg-white/30 rounded animate-pulse" />
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-28 relative z-30">
        <AgentStatusBanner
          title="Loading Agent Portfolio"
          progress={progress}
          stageIndex={stageIndex}
          stage={stage}
          gradientId="agent-profile-grad"
          className="mb-6"
        />

        <div
          className="bg-white/95 dark:bg-gray-800/95 backdrop-blur-md rounded-2xl shadow-xl overflow-hidden border border-gray-100 dark:border-gray-700"
          style={{ animation: 'ask-fade-in-up 0.55s 100ms both ease-out' }}
        >
          <div className="md:flex">
            {/* Left Sidebar */}
            <div className="md:w-1/3 lg:w-[320px] bg-gray-50/80 dark:bg-gray-800/60 p-6 md:p-8 text-center md:text-left border-b md:border-b-0 md:border-r border-gray-100 dark:border-gray-700 relative flex-shrink-0">
              {/* Avatar */}
              <div className="w-36 h-36 md:w-48 md:h-48 rounded-2xl bg-white dark:bg-gray-700 mx-auto md:mx-0 mb-4 border-4 border-white dark:border-gray-700 shadow-lg p-1.5">
                <AgentShimmer className="w-full h-full rounded-xl" delay={120} />
              </div>

              {/* Agency Pill */}
              <div className="flex items-center justify-center md:justify-start gap-2 mb-5">
                <span className="text-sm opacity-60">🏢</span>
                <AgentShimmer className="h-4 w-32 rounded" delay={180} />
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="bg-white dark:bg-gray-700/70 p-3 rounded-xl border border-gray-200/80 dark:border-gray-600 text-center space-y-2 shadow-xs">
                  <div className="text-amber-500 text-sm">⭐</div>
                  <AgentShimmer className="h-5 w-12 rounded mx-auto" delay={220} />
                  <span className="text-[11px] font-medium text-gray-400 block">Rating</span>
                </div>
                <div className="bg-white dark:bg-gray-700/70 p-3 rounded-xl border border-gray-200/80 dark:border-gray-600 text-center space-y-2 shadow-xs">
                  <div className="text-blue-500 text-sm">🏆</div>
                  <AgentShimmer className="h-5 w-12 rounded mx-auto" delay={260} />
                  <span className="text-[11px] font-medium text-gray-400 block">Experience</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <div className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600/75 to-indigo-600/75 flex items-center justify-center px-4 shadow-md">
                  <div className="h-4 w-28 bg-white/35 rounded animate-pulse" />
                </div>
                <AgentShimmer className="h-10 w-full rounded-xl" delay={320} />
              </div>
            </div>

            {/* Right Main Content */}
            <div className="md:w-2/3 lg:flex-1 p-6 md:p-10 space-y-8">
              {/* Header */}
              <div className="space-y-2.5">
                <div className="h-6 w-32 bg-blue-100/80 dark:bg-blue-900/35 border border-blue-200/60 dark:border-blue-800/40 rounded-full flex items-center justify-center px-3">
                  <AgentShimmer className="h-3 w-20 rounded-full" delay={140} />
                </div>
                <AgentShimmer className="h-9 w-64 rounded-xl" delay={180} />
                <div className="flex items-center gap-2">
                  <span className="text-sm opacity-60">📍</span>
                  <AgentShimmer className="h-4 w-44 rounded" delay={220} />
                </div>
              </div>

              {/* About Section */}
              <div className="space-y-3 pt-2">
                <div className="border-b border-gray-100 dark:border-gray-700 pb-2">
                  <AgentShimmer className="h-5 w-28 rounded" delay={260} />
                </div>
                <div className="space-y-2">
                  <AgentShimmer className="h-4 w-full rounded" delay={300} />
                  <AgentShimmer className="h-4 w-5/6 rounded" delay={340} />
                  <AgentShimmer className="h-4 w-3/4 rounded" delay={380} />
                </div>
              </div>

              {/* Contact & Areas Grid */}
              <div className="space-y-3 pt-2">
                <div className="border-b border-gray-100 dark:border-gray-700 pb-2">
                  <AgentShimmer className="h-5 w-44 rounded" delay={400} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { icon: '📞', color: 'bg-blue-500/10' },
                    { icon: '✉️', color: 'bg-indigo-500/10' },
                    { icon: '🪪', color: 'bg-emerald-500/10' },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50/70 dark:bg-gray-700/30 border border-gray-100 dark:border-gray-700/60">
                      <div className={`w-9 h-9 ${item.color} rounded-lg flex items-center justify-center text-sm shrink-0`}>
                        {item.icon}
                      </div>
                      <div className="space-y-1.5 flex-1">
                        <AgentShimmer className="h-3 w-20 rounded" delay={440 + i * 50} />
                        <AgentShimmer className="h-4 w-32 rounded" delay={480 + i * 50} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Listings Slider */}
              <div className="space-y-4 pt-2">
                <div className="border-b border-gray-100 dark:border-gray-700 pb-2">
                  <AgentShimmer className="h-5 w-36 rounded" delay={560} />
                </div>
                <div className="flex gap-5 overflow-hidden">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="w-[265px] shrink-0 bg-gray-50/90 dark:bg-gray-700/40 rounded-2xl p-3 space-y-3 border border-gray-200/70 dark:border-gray-700"
                    >
                      <AgentShimmer className="h-36 w-full rounded-xl" delay={600 + i * 70} />
                      <AgentShimmer className="h-4 w-3/4 rounded" delay={640 + i * 70} />
                      <AgentShimmer className="h-3 w-1/2 rounded" delay={680 + i * 70} />
                      <AgentShimmer className="h-5 w-1/3 rounded" delay={720 + i * 70} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Client Reviews */}
              <div className="space-y-4 pt-2">
                <div className="border-b border-gray-100 dark:border-gray-700 pb-2">
                  <AgentShimmer className="h-5 w-36 rounded" delay={740} />
                </div>
                {[0, 1].map((i) => (
                  <div key={i} className="p-4 bg-gray-50/80 dark:bg-gray-700/30 rounded-xl space-y-2.5 border border-gray-100 dark:border-gray-700">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <AgentShimmer className="w-10 h-10 rounded-full" delay={780 + i * 80} />
                        <div className="space-y-1.5">
                          <AgentShimmer className="h-4 w-28 rounded" delay={820 + i * 80} />
                          <AgentShimmer className="h-3 w-20 rounded" delay={860 + i * 80} />
                        </div>
                      </div>
                      <div className="text-amber-400/70 text-xs">★★★★★</div>
                    </div>
                    <AgentShimmer className="h-3.5 w-full rounded" delay={900 + i * 80} />
                    <AgentShimmer className="h-3.5 w-2/3 rounded" delay={940 + i * 80} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AgentProfileSkeleton;
