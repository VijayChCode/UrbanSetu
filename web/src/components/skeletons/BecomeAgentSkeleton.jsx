import React from 'react';
import {
  AgentSkeletonStyles,
  AgentShimmer,
  AgentTopProgressBar,
  AgentStatusBanner,
} from './AgentSkeletonBase';
import { useSkeletonProgress } from './useSkeletonProgress';

const BECOME_AGENT_STAGES = [
  { label: 'Verifying your UrbanSetu account credentials...', icon: '🔑' },
  { label: 'Checking existing partner application status...', icon: '📋' },
  { label: 'Validating RERA & eligibility requirements...', icon: '🛡️' },
  { label: 'Preparing partner registration workspace...', icon: '✨' },
];

const WHY_JOIN_BENEFITS = [
  { title: 'Maximize Exposure', icon: '✓' },
  { title: 'Verified Badge', icon: '✓' },
  { title: 'Smart Dashboard', icon: '✓' },
];

const FormFieldSkeleton = ({ labelWidth = 'w-28', height = 'h-12', delay = 0, icon = null }) => (
  <div className="space-y-2">
    <AgentShimmer className={`h-4 ${labelWidth} rounded`} delay={delay} />
    <div className={`${height} w-full bg-gray-100/80 dark:bg-gray-700/50 border border-gray-200/70 dark:border-gray-600/50 rounded-lg flex items-center px-3.5 gap-2.5`}>
      {icon && <span className="text-sm opacity-50">{icon}</span>}
      <AgentShimmer className="h-3.5 w-2/3 rounded" delay={delay + 60} />
    </div>
  </div>
);

const BecomeAgentSkeleton = () => {
  const { progress, stageIndex, stage } = useSkeletonProgress(BECOME_AGENT_STAGES, 8000);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/40 via-gray-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-900 dark:to-indigo-950/20 pb-12 transition-colors duration-300">
      <AgentSkeletonStyles />
      <AgentTopProgressBar progress={progress} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        {/* Live Loading Status Banner */}
        <AgentStatusBanner
          title="Checking Partner Status"
          progress={progress}
          stageIndex={stageIndex}
          stage={stage}
          gradientId="become-agent-grad"
        />

        {/* Back to Agents Link */}
        <div
          className="mb-6 flex items-center gap-2"
          style={{ animation: 'ask-fade-in-up 0.5s 80ms both ease-out' }}
        >
          <span className="text-sm text-gray-400">←</span>
          <AgentShimmer className="h-4 w-28 rounded" delay={100} />
        </div>

        {/* Hero Header */}
        <div
          className="text-center mb-10 space-y-3"
          style={{ animation: 'ask-fade-in-up 0.55s 120ms both ease-out' }}
        >
          <div
            className="w-20 h-20 rounded-full bg-blue-100/90 dark:bg-blue-900/40 border border-blue-200/70 dark:border-blue-800/50 mx-auto flex items-center justify-center text-3xl shadow-sm"
            style={{ animation: 'ask-float 2.8s infinite ease-in-out' }}
          >
            🛡️
          </div>
          <AgentShimmer className="h-9 w-72 sm:w-80 mx-auto rounded-xl" delay={160} />
          <AgentShimmer className="h-4 w-96 max-w-full mx-auto rounded" delay={220} />
        </div>

        {/* Main Onboarding Card */}
        <div
          className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-md rounded-2xl shadow-xl overflow-hidden border border-gray-200/80 dark:border-gray-700"
          style={{ animation: 'ask-fade-in-up 0.6s 180ms both ease-out' }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-3">
            {/* Left Side Info Panel */}
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-8 text-white hidden lg:block space-y-6 relative overflow-hidden">
              <div className="absolute -bottom-10 -right-10 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />
              <div className="space-y-1">
                <span className="text-xl font-bold text-white/90">Why Join Us?</span>
                <div className="w-12 h-1 bg-white/30 rounded-full" />
              </div>

              <div className="space-y-6 pt-2">
                {WHY_JOIN_BENEFITS.map((item, idx) => (
                  <div key={item.title} className="flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-emerald-400/25 text-emerald-200 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {item.icon}
                    </div>
                    <div className="space-y-2 flex-1">
                      <span className="text-sm font-semibold text-white/90 block">{item.title}</span>
                      <div className="h-3 w-full bg-white/20 rounded animate-pulse" style={{ animationDelay: `${idx * 120}ms` }} />
                      <div className="h-3 w-4/5 bg-white/15 rounded animate-pulse" style={{ animationDelay: `${idx * 120 + 60}ms` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Form Fields */}
            <div className="col-span-2 p-6 lg:p-10 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormFieldSkeleton labelWidth="w-24" delay={200} />
                <FormFieldSkeleton labelWidth="w-32" delay={250} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormFieldSkeleton labelWidth="w-28" delay={300} />
                <FormFieldSkeleton labelWidth="w-36" delay={350} />
              </div>

              <FormFieldSkeleton labelWidth="w-44" delay={400} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormFieldSkeleton labelWidth="w-36" icon="🏢" delay={450} />
                <FormFieldSkeleton labelWidth="w-28" icon="🪪" delay={500} />
              </div>

              <div className="space-y-2">
                <AgentShimmer className="h-4 w-28 rounded" delay={550} />
                <div className="h-28 w-full bg-gray-100/80 dark:bg-gray-700/50 border border-gray-200/70 dark:border-gray-600/50 rounded-lg p-3.5 space-y-2.5">
                  <AgentShimmer className="h-3.5 w-3/4 rounded" delay={580} />
                  <AgentShimmer className="h-3.5 w-1/2 rounded" delay={620} />
                </div>
              </div>

              <div className="pt-2 space-y-4">
                <div className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600/75 to-indigo-600/75 flex items-center justify-center shadow-lg">
                  <div className="h-4 w-36 bg-white/35 rounded animate-pulse" />
                </div>
                <AgentShimmer className="h-3 w-64 mx-auto rounded" delay={680} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BecomeAgentSkeleton;
