import React, { useState } from 'react';
import {
  FaQuoteLeft,
  FaQuoteRight,
  FaTimes,
  FaLightbulb,
} from 'react-icons/fa';
import { DAILY_QUOTES } from '../data/dailyQuotes';

const getDailyQuote = () => {
  const today = new Date();
  const start = new Date(today.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((today - start) / (1000 * 60 * 60 * 24));
  return DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length] || DAILY_QUOTES[0];
};

const DailyQuote = ({ className = '' }) => {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  const quote = getDailyQuote();

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-r from-blue-50/90 via-indigo-50/90 to-purple-50/90 dark:from-slate-900/95 dark:via-[#0f172a]/95 dark:to-indigo-950/90 backdrop-blur-md border-b border-blue-200/70 dark:border-indigo-500/20 shadow-sm transition-all duration-300 ${className}`}
    >
      {/* Subtle top ambient accent line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-blue-500/40 via-indigo-500/60 to-purple-500/40" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-3 sm:gap-4 relative">
        {/* Left badge: Category tag (desktop) */}
        <div className="hidden md:flex items-center shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase bg-blue-100/80 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-400/25">
            <FaLightbulb className="text-[10px] text-amber-500 dark:text-amber-300" />
            {quote.category || 'Daily Insight'}
          </span>
        </div>

        {/* Center quote content */}
        <div className="flex-1 min-w-0 flex items-center justify-center gap-2.5 sm:gap-3 text-center px-1">
          <FaQuoteLeft className="hidden sm:block shrink-0 text-blue-300 dark:text-indigo-500/40 text-base sm:text-lg" />
          <div className="min-w-0">
            <p className="text-gray-800 dark:text-slate-100 font-medium italic text-xs sm:text-sm md:text-[15px] leading-snug">
              "{quote.text}"
            </p>
            <div className="mt-1 flex items-center justify-center gap-2 flex-wrap">
              <span className="md:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-100/80 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-400/20">
                <FaLightbulb className="text-[9px] text-amber-500 dark:text-amber-300" />
                {quote.category || 'Daily Insight'}
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-blue-600 dark:text-indigo-300">
                — {quote.author}
              </span>
            </div>
          </div>
          <FaQuoteRight className="hidden sm:block shrink-0 text-blue-300 dark:text-indigo-500/40 text-base sm:text-lg" />
        </div>

        {/* Right dismiss button (cleanly separated from quote icons) */}
        <button
          type="button"
          onClick={() => setIsVisible(false)}
          aria-label="Dismiss daily quote"
          title="Dismiss"
          className="shrink-0 p-2 rounded-full text-gray-400 dark:text-slate-400 hover:text-gray-700 dark:hover:text-white bg-white/60 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 border border-blue-200/50 dark:border-white/10 transition-colors"
        >
          <FaTimes size={12} />
        </button>
      </div>
    </div>
  );
};

export default DailyQuote;
