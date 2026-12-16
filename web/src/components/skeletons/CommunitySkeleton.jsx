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

const CompactStatTileSkeleton = ({ delay = 0, accentColor = '#3b82f6', label, icon, bgTint = '' }) => (
  <div
    className={`flex flex-col justify-between p-2.5 sm:p-3 rounded-xl border transition-colors ${bgTint}`}
    style={{
      animation: `csk-fade-in-up 0.55s ${delay}ms both ease-out`,
    }}
  >
    <div className="flex items-center gap-1.5 mb-1.5">
      <div
        className="w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0"
        style={{
          background: `${accentColor}22`,
          color: accentColor,
          animation: `csk-float 2.6s ${delay + 150}ms infinite ease-in-out`,
        }}
      >
        {icon}
      </div>
      <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 truncate">{label}</span>
    </div>
    <Shimmer className="h-6 w-12 rounded-md" delay={delay + 120} />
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
          className="text-center mb-8 space-y-3"
          style={{ animation: 'csk-fade-in-up 0.55s 100ms both ease-out' }}
        >
          <Shimmer className="h-9 sm:h-10 w-72 sm:w-96 mx-auto rounded-xl" delay={120} />
          <div className="space-y-2 max-w-xl mx-auto">
            <Shimmer className="h-4 w-full rounded" delay={180} />
            <Shimmer className="h-4 w-3/4 mx-auto rounded" delay={240} />
          </div>
          <div className="w-24 h-1 bg-blue-600/25 mx-auto mt-5 rounded-full" />
        </div>

        {/* Top Community Overview Strip Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 mb-6">
          {/* Community Stats Card */}
          <div
            className={`${showActiveMembers ? 'lg:col-span-4' : 'lg:col-span-3'} bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-4 flex flex-col justify-between`}
            style={{ animation: 'csk-fade-in-up 0.55s 150ms both ease-out' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs sm:text-sm font-bold text-gray-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <span>🔥</span> Community Stats
              </span>
              <Shimmer className="h-4 w-10 rounded-full" delay={180} />
            </div>
            {showActiveMembers ? (
              <div className="grid grid-cols-2 gap-2.5 flex-1">
                <CompactStatTileSkeleton
                  label="Total Posts"
                  icon="📝"
                  accentColor="#6366f1"
                  bgTint="bg-indigo-50/70 dark:bg-indigo-900/20 border-indigo-100 dark:border-indigo-800/60"
                  delay={200}
                />
                <CompactStatTileSkeleton
                  label="Active Members"
                  icon="👥"
                  accentColor="#3b82f6"
                  bgTint="bg-blue-50/70 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800/60"
                  delay={240}
                />
                <CompactStatTileSkeleton
                  label="Daily Posts"
                  icon="💬"
                  accentColor="#10b981"
                  bgTint="bg-green-50/70 dark:bg-green-900/20 border-green-100 dark:border-green-800/60"
                  delay={280}
                />
                <CompactStatTileSkeleton
                  label="Events This Week"
                  icon="📅"
                  accentColor="#8b5cf6"
                  bgTint="bg-purple-50/70 dark:bg-purple-900/20 border-purple-100 dark:border-purple-800/60"
                  delay={320}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between bg-green-50/70 dark:bg-green-900/20 px-3.5 py-3 rounded-xl border border-green-100 dark:border-green-800/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-green-500/15 text-green-600 flex items-center justify-center text-xs">💬</div>
                    <span className="text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-300">Daily Posts</span>
                  </div>
                  <Shimmer className="h-6 w-10 rounded-md" delay={260} />
                </div>
                <div className="flex items-center justify-between bg-purple-50/70 dark:bg-purple-900/20 px-3.5 py-3 rounded-xl border border-purple-100 dark:border-purple-800/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-600 flex items-center justify-center text-xs">📅</div>
                    <span className="text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-300">Events This Week</span>
                  </div>
                  <Shimmer className="h-6 w-10 rounded-md" delay={320} />
                </div>
              </div>
            )}
          </div>

          {/* Trending Topics Card */}
          <div
            className={`${showActiveMembers ? 'lg:col-span-4' : 'lg:col-span-5'} bg-gradient-to-br from-blue-600/90 to-indigo-700/90 dark:from-gray-900 dark:to-blue-950/90 rounded-2xl shadow-lg border border-blue-500/20 dark:border-blue-900/40 p-4 text-white overflow-hidden relative`}
            style={{ animation: 'csk-fade-in-up 0.55s 210ms both ease-out' }}
          >
            <div className="absolute top-0 right-0 w-28 h-28 bg-white opacity-10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
            <div className="flex items-center justify-between mb-2.5 relative z-10">
              <div className="flex items-center gap-2">
                <span className="text-sm">📢</span>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white/95">Trending Topics</span>
              </div>
              <span className="text-[10px] font-semibold bg-white/15 px-2 py-0.5 rounded-full text-blue-50">Top 3</span>
            </div>
            <div className="space-y-1.5 relative z-10">
              {[1, 2, 3].map((rank) => (
                <div key={rank} className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/10">
                  <span className="w-6 h-6 rounded-full bg-white/20 text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                    #{rank}
                  </span>
                  <div className="h-3.5 flex-1 rounded bg-white/25 animate-pulse" />
                </div>
              ))}
            </div>
          </div>

          {/* Guidelines & Community Support Cards */}
          <div
            className="md:col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3"
            style={{ animation: 'csk-fade-in-up 0.55s 270ms both ease-out' }}
          >
            <div className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center text-xs shrink-0 mt-0.5">
                🛡️
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-gray-800 dark:text-white">Guidelines</span>
                  <Shimmer className="h-3.5 w-24 rounded" delay={300} />
                </div>
                <Shimmer className="h-3 w-full rounded" delay={340} />
                <Shimmer className="h-3 w-4/5 rounded" delay={370} />
              </div>
            </div>

            <div className="bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-gray-900/70 dark:to-blue-950/25 rounded-2xl shadow-sm border border-blue-100/40 dark:border-gray-800 p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center text-xs shrink-0 mt-0.5">
                ✉️
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <span className="text-sm font-bold text-gray-800 dark:text-white block">Community Support</span>
                <Shimmer className="h-3 w-5/6 rounded" delay={390} />
                <Shimmer className="h-3.5 w-44 rounded" delay={420} />
              </div>
            </div>
          </div>
        </div>

        {/* 2-Row Controls & Filters Panel Skeleton */}
        <div
          className="bg-white/80 dark:bg-gray-900/65 backdrop-blur-md rounded-2xl border border-gray-200/70 dark:border-gray-800 p-4 mb-8 shadow-sm space-y-3.5"
          style={{ animation: 'csk-fade-in-up 0.55s 240ms both ease-out' }}
        >
          {/* Row 1: Category Filter Pills + Primary Button */}
          <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="flex flex-wrap items-center gap-1.5 flex-1">
              <div className="h-9 w-24 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center px-3 shrink-0">
                <Shimmer className="h-3.5 w-16 rounded" delay={260} />
              </div>
              {[90, 118, 82, 78, 138, 108].map((w, idx) => (
                <div
                  key={idx}
                  className="h-9 rounded-xl bg-gray-100/80 dark:bg-gray-800/70 border border-gray-200/50 dark:border-gray-700/50 flex items-center px-3 shrink-0"
                  style={{ width: `${w}px` }}
                >
                  <Shimmer className="h-3 w-full rounded" delay={280 + idx * 40} />
                </div>
              ))}
              {showActiveMembers && (
                <div className="h-9 w-24 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center px-3 shrink-0">
                  <Shimmer className="h-3 w-full rounded" delay={520} />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Shimmer className="h-10 w-10 rounded-xl shrink-0" delay={320} />
              {!showActiveMembers && <Shimmer className="h-10 flex-1 md:flex-none md:w-28 rounded-xl" delay={340} />}
              <div className="h-10 flex-1 md:flex-none md:w-32 rounded-xl bg-gradient-to-r from-blue-600/30 to-indigo-600/30 border border-blue-500/30 flex items-center justify-center px-4 shrink-0">
                <Shimmer className="h-3.5 w-20 rounded" delay={360} />
              </div>
            </div>
          </div>

          {/* Row 2: Search, City, Sort & Filter Dropdowns */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
            <div className="flex-1 h-9 rounded-xl bg-gray-100/80 dark:bg-gray-950 border border-gray-200/70 dark:border-gray-800 flex items-center gap-2 px-3">
              <span className="text-xs opacity-50">🔍</span>
              <Shimmer className="h-3.5 w-48 rounded" delay={380} />
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Shimmer className="h-9 w-40 rounded-xl" delay={410} />
              <Shimmer className="h-9 w-36 rounded-xl" delay={440} />
              <Shimmer className="h-9 w-40 rounded-xl" delay={470} />
            </div>
          </div>
        </div>

        {/* Full-Width Posts Feed Skeleton */}
        <div className="w-full space-y-6">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bg-white/80 dark:bg-gray-900/70 backdrop-blur-sm rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden"
              style={{ animation: `csk-fade-in-up 0.55s ${280 + i * 110}ms both ease-out` }}
            >
              <div className="p-6">
                {/* Author & Meta Row */}
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-blue-500/20 flex items-center justify-center flex-shrink-0">
                      <Shimmer className="w-7 h-7 rounded-full" delay={300 + i * 90} />
                    </div>
                    <div className="space-y-2">
                      <Shimmer className="h-4 w-32" delay={330 + i * 90} />
                      <div className="flex items-center gap-2">
                        <Shimmer className="h-3 w-20 rounded-md" delay={360 + i * 90} />
                        <Shimmer className="h-3 w-24 rounded-md" delay={390 + i * 90} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {i === 0 && (
                      <div className="h-6 w-24 rounded-full bg-amber-500/15 border border-amber-500/25 flex items-center justify-center px-2.5">
                        <Shimmer className="h-2.5 w-14 rounded-full" delay={360} />
                      </div>
                    )}
                    <div className="h-6 w-20 rounded-full bg-blue-500/15 border border-blue-500/25 flex items-center justify-center px-2.5">
                      <Shimmer className="h-2.5 w-12 rounded-full" delay={390 + i * 90} />
                    </div>
                  </div>
                </div>

                {/* Post Title & Body */}
                <div className="space-y-3 mb-5">
                  <Shimmer className="h-6 w-4/5 rounded-lg" delay={400 + i * 90} />
                  <Shimmer className="h-4 w-full" delay={440 + i * 90} />
                  <Shimmer className="h-4 w-11/12" delay={470 + i * 90} />
                  <Shimmer className="h-4 w-2/3" delay={500 + i * 90} />
                </div>

                {/* Media Preview Placeholder on First Card */}
                {i === 0 && (
                  <div className="mb-5 h-48 sm:h-56 w-full rounded-xl bg-gray-100/80 dark:bg-gray-800/60 border border-gray-200/50 dark:border-gray-700/40 flex items-center justify-center overflow-hidden">
                    <Shimmer className="w-full h-full rounded-xl" delay={520} />
                  </div>
                )}

                {/* Tags */}
                <div className="flex flex-wrap gap-2 mb-5">
                  <Shimmer className="h-6 w-20 rounded-full" delay={540 + i * 90} />
                  <Shimmer className="h-6 w-24 rounded-full" delay={570 + i * 90} />
                  <Shimmer className="h-6 w-16 rounded-full" delay={600 + i * 90} />
                </div>

                {/* Engagement Bar */}
                <div className="flex items-center justify-between border-t border-gray-100 dark:border-gray-800 pt-4">
                  <div className="flex items-center gap-3">
                    <Shimmer className="h-8 w-16 rounded-xl" delay={620 + i * 90} />
                    <Shimmer className="h-8 w-20 rounded-xl" delay={650 + i * 90} />
                  </div>
                  <div className="flex items-center gap-2">
                    <Shimmer className="h-8 w-16 rounded-xl" delay={680 + i * 90} />
                    <Shimmer className="h-8 w-9 rounded-xl" delay={710 + i * 90} />
                  </div>
                </div>
              </div>
            </div>
          ))}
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
