import React, { useEffect, useRef, useState } from 'react';

const COMMUNITY_LOADING_STAGES = [
  { label: 'Connecting to Neighborhood Community Hub...', icon: '🏘️' },
  { label: 'Loading local discussions & updates...', icon: '💬' },
  { label: 'Checking neighborhood safety alerts...', icon: '🛡️' },
  { label: 'Syncing upcoming community events...', icon: '📅' },
  { label: 'Ranking trending neighborhood topics...', icon: '🔥' },
  { label: 'Preparing community feed & guidelines...', icon: '✨' },
];

const SkeletonStyles = () => (
  <style>{`
    @keyframes csk-shimmer {
      0%   { background-position: -700px 0; }
      100% { background-position: 700px 0; }
    }
    @keyframes csk-float {
      0%, 100% { transform: translateY(0); }
      50%      { transform: translateY(-5px); }
    }
    @keyframes csk-progress-glow {
      0%, 100% { box-shadow: 0 0 6px rgba(59,130,246,0.45); }
      50%      { box-shadow: 0 0 18px rgba(99,102,241,0.8); }
    }
    @keyframes csk-fade-in-up {
      0%   { opacity: 0; transform: translateY(12px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes csk-status-swap {
      0%   { opacity: 0; transform: translateY(8px); }
      15%  { opacity: 1; transform: translateY(0); }
      85%  { opacity: 1; transform: translateY(0); }
      100% { opacity: 0; transform: translateY(-8px); }
    }
    @keyframes csk-pulse-ring {
      0%   { transform: scale(0.85); opacity: 0.55; }
      50%  { transform: scale(1.15); opacity: 0; }
      100% { transform: scale(0.85); opacity: 0; }
    }
    @keyframes csk-wave {
      0%, 60%, 100% { transform: scaleY(0.4); }
      30%           { transform: scaleY(1); }
    }
    .csk-shimmer {
      background: linear-gradient(
        90deg,
        rgba(148,163,184,0.07) 0%,
        rgba(148,163,184,0.18) 40%,
        rgba(148,163,184,0.07) 80%
      );
      background-size: 700px 100%;
      animation: csk-shimmer 1.8s infinite linear;
    }
    .dark .csk-shimmer {
      background: linear-gradient(
        90deg,
        rgba(100,116,139,0.08) 0%,
        rgba(100,116,139,0.24) 40%,
        rgba(100,116,139,0.08) 80%
      );
      background-size: 700px 100%;
    }
  `}</style>
);

const Shimmer = ({ className = '', style = {}, delay = 0 }) => (
  <div
    className={`csk-shimmer rounded-lg ${className}`}
    style={{
      animationDelay: `${delay}ms`,
      ...style,
    }}
  />
);

const WaveLoader = () => (
  <div className="flex items-center gap-[3px] h-5">
    {[0, 1, 2, 3, 4].map((i) => (
      <div
        key={i}
        className="w-[3px] h-full bg-gradient-to-t from-blue-500 to-indigo-500 rounded-full"
        style={{
          animation: `csk-wave 1.2s ${i * 0.12}s infinite ease-in-out`,
        }}
      />
    ))}
  </div>
);

const StatRowSkeleton = ({ delay = 0, accentColor = '#3b82f6', label, icon, bgTint = '' }) => (
  <div
    className={`flex justify-between items-center p-3 rounded-xl border transition-colors ${bgTint}`}
    style={{
      animation: `csk-fade-in-up 0.55s ${delay}ms both ease-out`,
    }}
  >
    <div className="flex items-center gap-3">
      <div className="relative">
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-sm"
          style={{
            background: `${accentColor}22`,
            color: accentColor,
            animation: `csk-float 2.6s ${delay + 150}ms infinite ease-in-out`,
          }}
        >
          {icon}
        </div>
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: `${accentColor}15`,
            animation: `csk-pulse-ring 2s ${delay + 150}ms infinite ease-out`,
          }}
        />
      </div>
      <span className="text-sm font-medium text-gray-600 dark:text-gray-300">{label}</span>
    </div>
    <Shimmer className="h-6 w-10 rounded-lg" delay={delay + 120} />
  </div>
);

const CommunitySkeleton = ({ showActiveMembers = false }) => {
  const [progress, setProgress] = useState(0);
  const [stageIndex, setStageIndex] = useState(0);
  const progressRef = useRef(null);

  useEffect(() => {
    const totalDuration = 9000;
    const intervalMs = 60;
    let elapsed = 0;

    progressRef.current = setInterval(() => {
      elapsed += intervalMs;
      const linear = Math.min(elapsed / totalDuration, 1);
      const pct = Math.min(Math.round(linear * 97), 97);
      setProgress(pct);

      const newStage = Math.min(
        Math.floor(linear * COMMUNITY_LOADING_STAGES.length),
        COMMUNITY_LOADING_STAGES.length - 1
      );
      setStageIndex(newStage);
    }, intervalMs);

    return () => clearInterval(progressRef.current);
  }, []);

  const stage = COMMUNITY_LOADING_STAGES[stageIndex];

  return (
    <div className="bg-gradient-to-br from-blue-50/40 via-slate-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-950 dark:to-indigo-950/15 min-h-screen pb-16 font-sans transition-colors duration-500 relative overflow-hidden">
      <SkeletonStyles />

      {/* Top Sticky Progress Bar */}
      <div className="sticky top-0 z-50">
        <div className="h-1 bg-gray-200/50 dark:bg-gray-800/50 backdrop-blur-md">
          <div
            className="h-full rounded-r-full transition-all duration-300 ease-out"
            style={{
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #3b82f6, #6366f1, #8b5cf6)',
              animation: 'csk-progress-glow 2s infinite',
            }}
          />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12">
        {/* Live Loading Status Banner */}
        <div
          className="bg-white/75 dark:bg-gray-900/70 backdrop-blur-md rounded-2xl p-4 sm:p-5 shadow-xl border border-white/40 dark:border-gray-800 mb-8"
          style={{ animation: 'csk-fade-in-up 0.5s both ease-out' }}
        >
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
            <div className="flex-shrink-0">
              <div className="p-3 bg-gradient-to-br from-blue-500/15 to-indigo-500/15 rounded-xl border border-blue-500/10">
                <WaveLoader />
              </div>
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left">
              <div className="flex items-center gap-2 justify-center sm:justify-start mb-1">
                <span className="text-base sm:text-lg font-black bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-500 bg-clip-text text-transparent">
                  Loading Community Hub
                </span>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-0.5 rounded-full border border-blue-200/60 dark:border-blue-800/40">
                  {progress}% Sync
                </span>
              </div>

              <div className="h-5 overflow-hidden relative">
                <p
                  key={stageIndex}
                  className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2 justify-center sm:justify-start font-medium"
                  style={{ animation: 'csk-status-swap 1.8s both ease-in-out' }}
                >
                  <span className="text-base">{stage.icon}</span>
                  <span>{stage.label}</span>
                </p>
              </div>
            </div>

            <div className="flex-shrink-0 hidden sm:block">
              <svg width="48" height="48" viewBox="0 0 48 48">
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  fill="none"
                  strokeWidth="3"
                  className="text-gray-200 dark:text-gray-800"
                  stroke="currentColor"
                />
                <circle
                  cx="24"
                  cy="24"
                  r="20"
                  fill="none"
                  strokeWidth="3"
                  stroke="url(#community-grad)"
                  strokeDasharray={`${2 * Math.PI * 20}`}
                  strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
                  strokeLinecap="round"
                  className="transition-all duration-300 ease-out"
                  style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
                />
                <defs>
                  <linearGradient id="community-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
                <text
                  x="24"
                  y="24"
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-gray-700 dark:fill-gray-200 text-[10px] font-black"
                >
                  {progress}%
                </text>
              </svg>
            </div>
          </div>

          <div className="mt-3.5 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300 ease-out relative"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #3b82f6, #6366f1, #8b5cf6)',
              }}
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.4) 50%, transparent 100%)',
                  backgroundSize: '200% 100%',
                  animation: 'csk-shimmer 1.2s infinite linear',
                }}
              />
            </div>
          </div>
        </div>

        {/* Community Header Skeleton */}
        <div
          className="text-center mb-10 space-y-3"
          style={{ animation: 'csk-fade-in-up 0.55s 100ms both ease-out' }}
        >
          <Shimmer className="h-9 sm:h-10 w-72 sm:w-96 mx-auto rounded-xl" delay={120} />
          <div className="space-y-2 max-w-xl mx-auto">
            <Shimmer className="h-4 w-full rounded" delay={180} />
            <Shimmer className="h-4 w-3/4 mx-auto rounded" delay={240} />
          </div>
          <div className="w-24 h-1 bg-blue-600/25 mx-auto mt-5 rounded-full" />
        </div>

        {/* Controls & Tabs Header Panel Skeleton */}
        <div
          className="bg-white/80 dark:bg-gray-900/65 backdrop-blur-md rounded-2xl border border-gray-200/70 dark:border-gray-800 p-4 mb-8 shadow-sm"
          style={{ animation: 'csk-fade-in-up 0.55s 160ms both ease-out' }}
        >
          <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-hidden flex-1">
              <div className="h-9 w-24 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center px-3 shrink-0">
                <Shimmer className="h-3.5 w-16 rounded" delay={180} />
              </div>
              {[84, 108, 76, 72, 116].map((w, idx) => (
                <div
                  key={idx}
                  className="h-9 rounded-xl bg-gray-100/80 dark:bg-gray-800/70 border border-gray-200/50 dark:border-gray-700/50 flex items-center px-3 shrink-0"
                  style={{ width: `${w}px` }}
                >
                  <Shimmer className="h-3 w-full rounded" delay={220 + idx * 50} />
                </div>
              ))}
            </div>

            {/* Search & Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5 flex-shrink-0 w-full lg:w-auto">
              <div className="w-full lg:w-60 h-9 rounded-xl bg-gray-100/80 dark:bg-gray-950 border border-gray-200/70 dark:border-gray-800 flex items-center gap-2 px-3">
                <span className="text-xs opacity-50">🔍</span>
                <Shimmer className="h-3.5 w-32 rounded" delay={300} />
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Shimmer className="h-9 flex-1 sm:w-28 rounded-xl" delay={350} />
                <div className="h-9 flex-1 sm:w-28 rounded-xl bg-gradient-to-r from-blue-600/30 to-indigo-600/30 border border-blue-500/30 flex items-center justify-center px-3">
                  <Shimmer className="h-3.5 w-16 rounded" delay={400} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main 2-Column Community Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Feed Column */}
          <div className="lg:col-span-2 space-y-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-white/80 dark:bg-gray-900/70 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden"
                style={{ animation: `csk-fade-in-up 0.55s ${220 + i * 110}ms both ease-out` }}
              >
                <div className="p-6">
                  {/* Author & Meta Row */}
                  <div className="flex items-start justify-between gap-3 mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <Shimmer className="w-7 h-7 rounded-full" delay={250 + i * 90} />
                      </div>
                      <div className="space-y-2">
                        <Shimmer className="h-4 w-32" delay={280 + i * 90} />
                        <div className="flex items-center gap-2">
                          <Shimmer className="h-3 w-20 rounded-md" delay={310 + i * 90} />
                          <Shimmer className="h-3 w-24 rounded-md" delay={340 + i * 90} />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {i === 0 && (
                        <div className="h-6 w-24 rounded-full bg-amber-500/15 border border-amber-500/25 flex items-center justify-center px-2.5">
                          <Shimmer className="h-2.5 w-14 rounded-full" delay={320} />
                        </div>
                      )}
                      <div className="h-6 w-20 rounded-full bg-blue-500/15 border border-blue-500/25 flex items-center justify-center px-2.5">
                        <Shimmer className="h-2.5 w-12 rounded-full" delay={350 + i * 90} />
                      </div>
                    </div>
                  </div>

                  {/* Post Title & Body */}
                  <div className="space-y-3 mb-5">
                    <Shimmer className="h-6 w-4/5 rounded-lg" delay={360 + i * 90} />
                    <Shimmer className="h-4 w-full" delay={400 + i * 90} />
                    <Shimmer className="h-4 w-11/12" delay={430 + i * 90} />
                    <Shimmer className="h-4 w-2/3" delay={460 + i * 90} />
                  </div>

                  {/* Media Preview Placeholder on First Card */}
                  {i === 0 && (
                    <div className="mb-5 h-48 sm:h-56 w-full rounded-xl bg-gray-100/80 dark:bg-gray-800/60 border border-gray-200/50 dark:border-gray-700/40 flex items-center justify-center overflow-hidden">
                      <Shimmer className="w-full h-full rounded-xl" delay={480} />
                    </div>
                  )}

                  {/* Tags */}
                  <div className="flex flex-wrap gap-2 mb-5">
                    <Shimmer className="h-6 w-20 rounded-full" delay={500 + i * 90} />
                    <Shimmer className="h-6 w-24 rounded-full" delay={530 + i * 90} />
                    <Shimmer className="h-6 w-16 rounded-full" delay={560 + i * 90} />
                  </div>

                  {/* Engagement Bar */}
                  <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-4">
                    <div className="flex items-center gap-3">
                      <Shimmer className="h-8 w-16 rounded-xl" delay={580 + i * 90} />
                      <Shimmer className="h-8 w-20 rounded-xl" delay={610 + i * 90} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Shimmer className="h-8 w-16 rounded-xl" delay={640 + i * 90} />
                      <Shimmer className="h-8 w-9 rounded-xl" delay={670 + i * 90} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Right Sidebar */}
          <div className="hidden lg:block space-y-6">
            {/* Community Stats Card */}
            <div
              className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-6"
              style={{ animation: 'csk-fade-in-up 0.55s 260ms both ease-out' }}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-base font-bold text-gray-800 dark:text-white">Community Stats</span>
                <Shimmer className="h-4 w-12 rounded-full" delay={300} />
              </div>
              <div className="space-y-3.5">
                {showActiveMembers && (
                  <StatRowSkeleton
                    label="Active Members"
                    icon="👥"
                    accentColor="#3b82f6"
                    bgTint="bg-blue-50/70 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800/60"
                    delay={320}
                  />
                )}
                <StatRowSkeleton
                  label="Daily Posts"
                  icon="💬"
                  accentColor="#10b981"
                  bgTint="bg-green-50/70 dark:bg-green-900/20 border-green-100 dark:border-green-800/60"
                  delay={380}
                />
                <StatRowSkeleton
                  label="Events This Week"
                  icon="📅"
                  accentColor="#8b5cf6"
                  bgTint="bg-purple-50/70 dark:bg-purple-900/20 border-purple-100 dark:border-purple-800/60"
                  delay={440}
                />
              </div>
            </div>

            {/* Trending Topics Card */}
            <div
              className="bg-gradient-to-br from-blue-600/90 to-indigo-700/90 dark:from-gray-900 dark:to-blue-950/90 rounded-2xl shadow-lg border border-blue-500/20 dark:border-blue-900/40 p-6 text-white overflow-hidden relative"
              style={{ animation: 'csk-fade-in-up 0.55s 340ms both ease-out' }}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-white opacity-10 rounded-full blur-2xl -ml-10 -mb-10 pointer-events-none" />

              <div className="flex items-center gap-2 mb-4 relative z-10">
                <span className="text-base">📢</span>
                <span className="text-base font-bold text-white/95">Trending Topics</span>
              </div>
              <div className="space-y-3 relative z-10">
                {[1, 2, 3].map((rank) => (
                  <div key={rank} className="flex items-center gap-3 p-2 rounded-xl bg-white/10 border border-white/10">
                    <span className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center text-xs font-bold shrink-0">
                      #{rank}
                    </span>
                    <div className="h-3.5 flex-1 rounded bg-white/25 animate-pulse" />
                  </div>
                ))}
              </div>
            </div>

            {/* Guidelines Card */}
            <div
              className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-6"
              style={{ animation: 'csk-fade-in-up 0.55s 420ms both ease-out' }}
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center text-sm">
                  🛡️
                </div>
                <span className="text-base font-bold text-gray-800 dark:text-white">Guidelines</span>
              </div>
              <div className="space-y-2 mb-4">
                <Shimmer className="h-3.5 w-full" delay={460} />
                <Shimmer className="h-3.5 w-4/5" delay={510} />
              </div>
              <Shimmer className="h-4 w-32 rounded" delay={560} />
            </div>

            {/* Community Support Card */}
            <div
              className="bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-gray-900/70 dark:to-blue-950/25 rounded-2xl shadow-sm border border-blue-100/40 dark:border-gray-800 p-6"
              style={{ animation: 'csk-fade-in-up 0.55s 500ms both ease-out' }}
            >
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-full bg-blue-500/15 text-blue-500 flex items-center justify-center text-sm">
                  ✉️
                </div>
                <span className="text-base font-bold text-gray-800 dark:text-white">Community Support</span>
              </div>
              <div className="space-y-2 mb-4">
                <Shimmer className="h-3 w-full" delay={540} />
                <Shimmer className="h-3 w-5/6" delay={590} />
              </div>
              <Shimmer className="h-3.5 w-44 rounded" delay={640} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Floating Support & AI Skeletons */}
      <div
        className="fixed inset-0 pointer-events-none z-50"
        style={{
          animation: 'csk-fade-in-up 0.8s 900ms both cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="absolute bottom-20 right-6 w-12 h-12 rounded-full csk-shimmer shadow-lg border border-gray-200/30 dark:border-gray-700/30 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm" />
        <div className="absolute bottom-6 right-6 w-12 h-12 rounded-full csk-shimmer shadow-lg border border-gray-200/30 dark:border-gray-700/30 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm" />
      </div>
    </div>
  );
};

export default CommunitySkeleton;
