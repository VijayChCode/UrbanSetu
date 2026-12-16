import React from 'react';
import { FaPlay, FaExpand, FaImages } from 'react-icons/fa';

const isVideoMediaUrl = (url = '') => {
    const lower = url.toLowerCase();
    return lower.includes('/video/upload/') || /\.(mp4|webm|ogg|mov|m4v|avi|mkv)(\?|#|$)/i.test(lower);
};

/**
 * Shared post media gallery for Community & AdminCommunity post cards.
 * Displays images (with adaptive grid & "+N" overlay) and videos (with lightbox launch).
 */
export default function PostMediaGallery({ images = [], videos = [], onOpenImage, onOpenVideo }) {
    const rawImages = Array.isArray(images) ? images.filter(Boolean) : [];
    const cleanImages = rawImages.filter(url => !isVideoMediaUrl(url));
    const movedVideos = rawImages.filter(url => isVideoMediaUrl(url));
    const cleanVideos = [...new Set([...(Array.isArray(videos) ? videos.filter(Boolean) : []), ...movedVideos])];

    if (cleanImages.length === 0 && cleanVideos.length === 0) return null;

    const displayedImages = cleanImages.slice(0, 4);
    const extraImageCount = cleanImages.length - displayedImages.length;

    return (
        <div className="mt-4 space-y-3">
            {/* Images Showcase */}
            {cleanImages.length === 1 && (
                <div
                    onClick={() => onOpenImage(cleanImages, 0)}
                    className="relative group rounded-2xl overflow-hidden border border-gray-200/70 dark:border-gray-700/80 bg-gray-100 dark:bg-gray-900 cursor-pointer max-h-[420px]"
                >
                    <img
                        src={cleanImages[0]}
                        alt="Discussion attachment"
                        loading="lazy"
                        className="w-full max-h-[420px] object-cover group-hover:scale-[1.01] transition-transform duration-300"
                    />
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5">
                        <FaExpand className="text-[10px]" /> View photo
                    </div>
                </div>
            )}

            {cleanImages.length > 1 && (
                <div className={`grid gap-2 ${
                    cleanImages.length === 2
                        ? 'grid-cols-2'
                        : cleanImages.length === 3
                            ? 'grid-cols-2 sm:grid-cols-3'
                            : 'grid-cols-2'
                }`}>
                    {displayedImages.map((imgUrl, idx) => {
                        const showMoreOverlay = idx === displayedImages.length - 1 && extraImageCount > 0;
                        return (
                            <div
                                key={idx}
                                onClick={() => onOpenImage(cleanImages, idx)}
                                className="relative group h-48 sm:h-56 rounded-xl overflow-hidden border border-gray-200/70 dark:border-gray-700/80 bg-gray-100 dark:bg-gray-900 cursor-pointer"
                            >
                                <img
                                    src={imgUrl}
                                    alt={`Discussion attachment ${idx + 1}`}
                                    loading="lazy"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                {showMoreOverlay ? (
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex flex-col items-center justify-center text-white font-bold">
                                        <FaImages className="text-xl mb-1 opacity-90" />
                                        <span className="text-lg">+{extraImageCount} more</span>
                                    </div>
                                ) : (
                                    <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <FaExpand className="text-[10px]" />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Videos Showcase */}
            {cleanVideos.length > 0 && (
                <div className={`grid gap-3 ${cleanVideos.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    {cleanVideos.map((vidUrl, idx) => (
                        <div
                            key={idx}
                            onClick={() => onOpenVideo(cleanVideos, idx)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onOpenVideo(cleanVideos, idx);
                                }
                            }}
                            className="relative group rounded-2xl overflow-hidden border border-gray-200/70 dark:border-gray-700/80 bg-black aspect-video max-h-[360px] cursor-pointer"
                            title="Play in Video Viewer"
                        >
                            <video
                                src={vidUrl}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-contain pointer-events-none"
                            />
                            <div className="absolute inset-0 bg-black/30 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                                <div className="w-14 h-14 rounded-full bg-white/25 backdrop-blur-sm border border-white/30 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xl">
                                    <FaPlay className="text-white text-lg ml-1" />
                                </div>
                            </div>
                            <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-semibold flex items-center gap-1.5 border border-white/15">
                                <FaExpand className="text-[9px]" /> Video Player
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
