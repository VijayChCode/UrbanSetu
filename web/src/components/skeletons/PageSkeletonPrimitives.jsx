import React, { useId } from 'react';
import { useSkeletonProgress } from './useSkeletonProgress';

const THEME_MAP = {
  blue: {
    bar: 'from-blue-500 via-indigo-500 to-cyan-500',
    glow: 'rgba(59,130,246,0.45)',
    border: 'border-blue-100/80 dark:border-blue-900/40',
    iconBg: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
    badge: 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200/70 dark:border-blue-800/60',
    dot: 'bg-blue-500',
    strokeStart: '#3b82f6',
    strokeEnd: '#06b6d4',
    wave: 'from-blue-500 to-cyan-500',
  },
  purple: {
    bar: 'from-purple-500 via-fuchsia-500 to-indigo-500',
    glow: 'rgba(168,85,247,0.45)',
    border: 'border-purple-100/80 dark:border-purple-900/40',
    iconBg: 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
    badge: 'bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-200/70 dark:border-purple-800/60',
    dot: 'bg-purple-500',
    strokeStart: '#9333ea',
    strokeEnd: '#ec4899',
    wave: 'from-purple-500 to-pink-500',
  },
  indigo: {
    bar: 'from-indigo-500 via-blue-500 to-purple-500',
    glow: 'rgba(99,102,241,0.45)',
    border: 'border-indigo-100/80 dark:border-indigo-900/40',
    iconBg: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400',
    badge: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
    dot: 'bg-indigo-500',
    strokeStart: '#6366f1',
    strokeEnd: '#8b5cf6',
    wave: 'from-indigo-500 to-purple-500',
  },
  emerald: {
    bar: 'from-emerald-500 via-teal-500 to-cyan-500',
    glow: 'rgba(16,185,129,0.45)',
    border: 'border-emerald-100/80 dark:border-emerald-900/40',
    iconBg: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
    badge: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
    dot: 'bg-emerald-500',
    strokeStart: '#10b981',
    strokeEnd: '#06b6d4',
    wave: 'from-emerald-500 to-teal-500',
  },
  rose: {
    bar: 'from-rose-500 via-pink-500 to-purple-500',
    glow: 'rgba(244,63,94,0.45)',
    border: 'border-rose-100/80 dark:border-rose-900/40',
    iconBg: 'bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400',
    badge: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200/70 dark:border-rose-800/60',
    dot: 'bg-rose-500',
    strokeStart: '#f43f5e',
    strokeEnd: '#a855f7',
    wave: 'from-rose-500 to-pink-500',
  },
  amber: {
    bar: 'from-amber-500 via-orange-500 to-yellow-500',
    glow: 'rgba(245,158,11,0.45)',
    border: 'border-amber-100/80 dark:border-amber-900/40',
    iconBg: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
    dot: 'bg-amber-500',
    strokeStart: '#f59e0b',
    strokeEnd: '#f97316',
    wave: 'from-amber-500 to-orange-500',
  },
};

export function SkeletonStyles() {
  return (
    <style>{`
      @keyframes psk-shimmer {
        0% { background-position: -200% 0; }
        100% { background-position: 200% 0; }
      }
      @keyframes psk-fade-up {
        0% { opacity: 0; transform: translateY(14px); }
        100% { opacity: 1; transform: translateY(0); }
      }
      @keyframes psk-wave {
        0%, 100% { transform: scaleY(0.35); opacity: 0.55; }
        50% { transform: scaleY(1); opacity: 1; }
      }
      @keyframes psk-status-swap {
        0% { opacity: 0; transform: translateY(4px); }
        100% { opacity: 1; transform: translateY(0); }
      }
      @keyframes psk-float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }
      .psk-shimmer {
        background: linear-gradient(90deg, #e5e7eb 25%, #f3f4f6 50%, #e5e7eb 75%);
        background-size: 200% 100%;
        animation: psk-shimmer 1.8s infinite linear;
      }
      .dark .psk-shimmer {
        background: linear-gradient(90deg, #1f2937 25%, #374151 50%, #1f2937 75%);
        background-size: 200% 100%;
      }
      .psk-shimmer-hero {
        background: linear-gradient(90deg, rgba(255,255,255,0.12) 25%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.12) 75%);
        background-size: 200% 100%;
        animation: psk-shimmer 1.8s infinite linear;
      }
      .psk-fade-up {
        opacity: 0;
        animation: psk-fade-up 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .psk-status-swap {
        animation: psk-status-swap 0.35s ease-out forwards;
      }
      .psk-float {
        animation: psk-float 4s ease-in-out infinite;
      }
    `}</style>
  );
}

export function Shimmer({ className = '', style = {}, hero = false }) {
  return (
    <div
      className={`${hero ? 'psk-shimmer-hero' : 'psk-shimmer'} ${className}`}
      style={style}
    />
  );
}

export function WaveLoader({ theme = 'blue' }) {
  const palette = THEME_MAP[theme] || THEME_MAP.blue;
  return (
    <div className="flex items-center gap-1 h-6 px-1" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((bar) => (
        <span
          key={bar}
          className={`w-1 h-5 rounded-full bg-gradient-to-t ${palette.wave} origin-bottom`}
          style={{
            animation: 'psk-wave 1.15s ease-in-out infinite',
            animationDelay: `${bar * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}

export function SkeletonTopProgressBar({ progress = 35, theme = 'blue', sticky = true }) {
  const palette = THEME_MAP[theme] || THEME_MAP.blue;
  return (
    <div
      className={`${sticky ? 'sticky top-0 z-50' : ''} w-full h-1 bg-gray-200/70 dark:bg-gray-800/80 overflow-hidden`}
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full bg-gradient-to-r ${palette.bar} transition-all duration-300 ease-out`}
        style={{
          width: `${progress}%`,
          boxShadow: `0 0 10px ${palette.glow}`,
        }}
      />
    </div>
  );
}

export function SkeletonStatusBanner({
  stages = ['Loading content...'],
  theme = 'blue',
  label = 'Loading',
  subtitle = 'Preparing view...',
  totalDuration = 8000,
  className = '',
  compact = false,
}) {
  const { progress, stageIndex, stage } = useSkeletonProgress(stages, totalDuration);
  const palette = THEME_MAP[theme] || THEME_MAP.blue;
  const uid = useId().replace(/:/g, '');
  const radius = compact ? 15 : 18;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (progress / 100) * circumference;

  return (
    <>
      <SkeletonTopProgressBar progress={progress} theme={theme} sticky={!compact} />
      <div className={`${compact ? 'mb-5' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-2'} ${className}`}>
        <div
          className={`psk-fade-up bg-white/90 dark:bg-gray-900/90 backdrop-blur-md rounded-2xl border ${palette.border} shadow-lg shadow-gray-200/40 dark:shadow-black/30 px-4 sm:px-5 py-3 flex items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-10 h-10 rounded-xl ${palette.iconBg} flex items-center justify-center shrink-0`}>
              <WaveLoader theme={theme} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${palette.badge}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${palette.dot} animate-pulse`} />
                  {label}
                </span>
                <span className="text-xs font-semibold text-gray-400 dark:text-gray-500">
                  {subtitle}
                </span>
              </div>
              <p
                key={stageIndex}
                className="psk-status-swap text-sm font-semibold text-gray-800 dark:text-gray-100 truncate mt-0.5"
              >
                {stage}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-xs font-extrabold text-gray-800 dark:text-gray-100 tabular-nums">
                {progress}% Sync
              </span>
              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                Real-time feed
              </span>
            </div>
            <div className="relative w-11 h-11 flex items-center justify-center">
              <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
                <defs>
                  <linearGradient id={`pskRing-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={palette.strokeStart} />
                    <stop offset="100%" stopColor={palette.strokeEnd} />
                  </linearGradient>
                </defs>
                <circle
                  cx="22"
                  cy="22"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  className="text-gray-200 dark:text-gray-800"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={radius}
                  fill="none"
                  stroke={`url(#pskRing-${uid})`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-all duration-300 ease-out"
                />
              </svg>
              <span className="absolute text-[10px] font-bold text-gray-700 dark:text-gray-200 tabular-nums">
                {progress}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
