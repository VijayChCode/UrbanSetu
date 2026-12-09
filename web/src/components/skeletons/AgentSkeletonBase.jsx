import React from 'react';

export const AgentSkeletonStyles = () => (
  <style>{`
    @keyframes ask-shimmer {
      0%   { background-position: -700px 0; }
      100% { background-position: 700px 0; }
    }
    @keyframes ask-float {
      0%, 100% { transform: translateY(0); }
      50%      { transform: translateY(-5px); }
    }
    @keyframes ask-progress-glow {
      0%, 100% { box-shadow: 0 0 6px rgba(59,130,246,0.45); }
      50%      { box-shadow: 0 0 18px rgba(99,102,241,0.8); }
    }
    @keyframes ask-fade-in-up {
      0%   { opacity: 0; transform: translateY(12px); }
      100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes ask-status-swap {
      0%   { opacity: 0; transform: translateY(8px); }
      15%  { opacity: 1; transform: translateY(0); }
      85%  { opacity: 1; transform: translateY(0); }
      100% { opacity: 0; transform: translateY(-8px); }
    }
    @keyframes ask-pulse-ring {
      0%   { transform: scale(0.85); opacity: 0.55; }
      50%  { transform: scale(1.15); opacity: 0; }
      100% { transform: scale(0.85); opacity: 0; }
    }
    @keyframes ask-wave {
      0%, 60%, 100% { transform: scaleY(0.4); }
      30%           { transform: scaleY(1); }
    }
    .ask-shimmer {
      background: linear-gradient(
        90deg,
        rgba(148,163,184,0.08) 0%,
        rgba(148,163,184,0.2) 40%,
        rgba(148,163,184,0.08) 80%
      );
      background-size: 700px 100%;
      animation: ask-shimmer 1.8s infinite linear;
    }
    .dark .ask-shimmer {
      background: linear-gradient(
        90deg,
        rgba(100,116,139,0.09) 0%,
        rgba(100,116,139,0.25) 40%,
        rgba(100,116,139,0.09) 80%
      );
      background-size: 700px 100%;
    }
  `}</style>
);

export const AgentShimmer = ({ className = '', style = {}, delay = 0 }) => (
  <div
    className={`ask-shimmer rounded-lg ${className}`}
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
          animation: `ask-wave 1.2s ${i * 0.12}s infinite ease-in-out`,
        }}
      />
    ))}
  </div>
);

export const AgentTopProgressBar = ({ progress }) => (
  <div className="sticky top-0 z-50">
    <div className="h-1 bg-gray-200/50 dark:bg-gray-800/50 backdrop-blur-md">
      <div
        className="h-full rounded-r-full transition-all duration-300 ease-out"
        style={{
          width: `${progress}%`,
          background: 'linear-gradient(90deg, #3b82f6, #6366f1, #8b5cf6)',
          animation: 'ask-progress-glow 2s infinite',
        }}
      />
    </div>
  </div>
);

export const AgentStatusBanner = ({
  title,
  progress,
  stageIndex,
  stage,
  gradientId = 'agent-grad',
  className = 'mb-8',
}) => (
  <div
    className={`bg-white/80 dark:bg-gray-900/75 backdrop-blur-md rounded-2xl p-4 sm:p-5 shadow-xl border border-white/40 dark:border-gray-800 ${className}`}
    style={{ animation: 'ask-fade-in-up 0.5s both ease-out' }}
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
            {title}
          </span>
          <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-0.5 rounded-full border border-blue-200/60 dark:border-blue-800/40">
            {progress}% Sync
          </span>
        </div>

        <div className="h-5 overflow-hidden relative">
          <p
            key={stageIndex}
            className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2 justify-center sm:justify-start font-medium"
            style={{ animation: 'ask-status-swap 1.8s both ease-in-out' }}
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
            stroke={`url(#${gradientId})`}
            strokeDasharray={`${2 * Math.PI * 20}`}
            strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
            strokeLinecap="round"
            className="transition-all duration-300 ease-out"
            style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
          />
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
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
            animation: 'ask-shimmer 1.2s infinite linear',
          }}
        />
      </div>
    </div>
  </div>
);
