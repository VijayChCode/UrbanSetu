import React, { useState, useEffect, useCallback } from 'react';
import {
  FaQuoteLeft,
  FaQuoteRight,
  FaTimes,
  FaChevronLeft,
  FaChevronRight,
  FaRandom,
  FaCopy,
  FaCheck,
  FaLightbulb,
} from 'react-icons/fa';
import { DAILY_QUOTES } from '../data/dailyQuotes';

const getInitialQuoteIndex = () => {
  const today = new Date();
  const start = new Date(today.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((today - start) / (1000 * 60 * 60 * 24));
  return dayOfYear % DAILY_QUOTES.length;
};

const DailyQuote = ({ className = '' }) => {
  const [quoteIndex, setQuoteIndex] = useState(getInitialQuoteIndex);
  const [isVisible, setIsVisible] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const handlePrev = useCallback(() => {
    setQuoteIndex((prev) => (prev - 1 + DAILY_QUOTES.length) % DAILY_QUOTES.length);
  }, []);

  const handleNext = useCallback(() => {
    setQuoteIndex((prev) => (prev + 1) % DAILY_QUOTES.length);
  }, []);

  const handleShuffle = useCallback(() => {
    setQuoteIndex((prev) => {
      if (DAILY_QUOTES.length <= 1) return 0;
      let next = Math.floor(Math.random() * DAILY_QUOTES.length);
      if (next === prev) next = (prev + 1) % DAILY_QUOTES.length;
      return next;
    });
  }, []);

  const handleCopy = useCallback(() => {
    const active = DAILY_QUOTES[quoteIndex];
    if (!active || !navigator?.clipboard) return;
    navigator.clipboard
      .writeText(`"${active.text}" — ${active.author}`)
      .then(() => setCopied(true))
      .catch(() => {});
  }, [quoteIndex]);

  if (!isVisible) return null;

  const quote = DAILY_QUOTES[quoteIndex] || DAILY_QUOTES[0];

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-r from-blue-50/90 via-indigo-50/90 to-purple-50/90 dark:from-slate-900/95 dark:via-[#0f172a]/95 dark:to-indigo-950/90 backdrop-blur-md border-b border-blue-200/70 dark:border-indigo-500/20 shadow-sm transition-all duration-300 ${className}`}
    >
      {/* Subtle top ambient accent line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-blue-500/40 via-indigo-500/60 to-purple-500/40" />

      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4 relative">
        {/* Left badge: Category tag */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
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
                {quote.category || 'Insight'}
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-blue-600 dark:text-indigo-300">
                — {quote.author}
              </span>
            </div>
          </div>
          <FaQuoteRight className="hidden sm:block shrink-0 text-blue-300 dark:text-indigo-500/40 text-base sm:text-lg" />
        </div>

        {/* Right interactive controls (Prev / Shuffle / Next / Copy / Dismiss) */}
        <div className="flex items-center gap-1 shrink-0 bg-white/70 dark:bg-white/5 border border-blue-200/60 dark:border-white/10 rounded-full px-1.5 py-0.5 shadow-sm">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous quote"
            title="Previous quote"
            className="p-1.5 rounded-full text-gray-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:bg-blue-50 dark:hover:bg-white/10 transition-colors"
          >
            <FaChevronLeft size={10} />
          </button>
          <span className="text-[10px] font-bold text-gray-400 dark:text-slate-400 tabular-nums px-1 select-none">
            {quoteIndex + 1}/{DAILY_QUOTES.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next quote"
            title="Next quote"
            className="p-1.5 rounded-full text-gray-500 dark:text-slate-300 hover:text-blue-600 dark:hover:text-white hover:bg-blue-50 dark:hover:bg-white/10 transition-colors"
          >
            <FaChevronRight size={10} />
          </button>
          <div className="w-px h-3.5 bg-gray-200 dark:bg-white/15 mx-0.5" />
          <button
            type="button"
            onClick={handleShuffle}
            aria-label="Random quote"
            title="Surprise me with a quote"
            className="p-1.5 rounded-full text-gray-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-blue-50 dark:hover:bg-white/10 transition-colors"
          >
            <FaRandom size={10} />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy quote"
            title={copied ? 'Copied!' : 'Copy quote'}
            className="p-1.5 rounded-full text-gray-500 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-blue-50 dark:hover:bg-white/10 transition-colors"
          >
            {copied ? <FaCheck size={10} className="text-emerald-500" /> : <FaCopy size={10} />}
          </button>
          <button
            type="button"
            onClick={() => setIsVisible(false)}
            aria-label="Dismiss quote banner"
            title="Dismiss"
            className="p-1.5 rounded-full text-gray-400 dark:text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
          >
            <FaTimes size={10} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DailyQuote;
