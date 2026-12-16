import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import VideoPreview from '../components/VideoPreview';
import { extractTimestampFromLocation } from '../utils/videoTime';
import {
    FaPlay,
    FaPause,
    FaRedo,
    FaExclamationTriangle,
    FaClock,
    FaArrowLeft,
    FaShieldAlt,
    FaWindowRestore,
    FaLink,
    FaCheckCircle,
    FaVideo,
    FaEye
} from 'react-icons/fa';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const VideoEmbed = () => {
    const { token } = useParams();
    const location = useLocation();
    const { currentUser } = useSelector((state) => state.user);
    const initialTime = useMemo(
        () => extractTimestampFromLocation(location.search, location.hash),
        [location.search, location.hash]
    );
    const [videoUrl, setVideoUrl] = useState(null);
    const [title, setTitle] = useState('UrbanSetu Video');
    const [listingId, setListingId] = useState(null);
    const [viewCount, setViewCount] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [errorType, setErrorType] = useState(null); // 'notfound' | 'expired' | 'error'
    const [playerOpen, setPlayerOpen] = useState(false);
    const [isMiniMode, setIsMiniMode] = useState(false);
    const [playbackState, setPlaybackState] = useState({
        isPlaying: true,
        isEnded: false,
        isLoading: true,
        hasError: false,
        currentTime: 0,
        duration: 0,
        progress: 0
    });
    const [linkCopied, setLinkCopied] = useState(false);
    const [posterFailed, setPosterFailed] = useState(false);
    const playerActionsRef = useRef(null);

    useEffect(() => {
        const resolveVideo = async () => {
            try {
                setLoading(true);
                setError(null);

                const res = await fetch(`${API_BASE_URL}/api/video/resolve/${token}`);
                const data = await res.json();

                if (!res.ok) {
                    if (res.status === 410) {
                        setErrorType('expired');
                        setError(data.message || 'This video link has expired');
                    } else if (res.status === 404) {
                        setErrorType('notfound');
                        setError(data.message || 'Video not found');
                    } else {
                        setErrorType('error');
                        setError(data.message || 'Failed to load video');
                    }
                    return;
                }

                setVideoUrl(data.videoUrl);
                setTitle(data.title || 'UrbanSetu Video');
                setListingId(data.listingId);
                setViewCount(typeof data.viewCount === 'number' ? data.viewCount : null);
                setPosterFailed(false);

                // Auto-open the player
                setPlayerOpen(true);
            } catch (err) {
                console.error('Failed to resolve video:', err);
                setErrorType('error');
                setError('Network error. Please check your connection.');
            } finally {
                setLoading(false);
            }
        };

        if (token) {
            resolveVideo();
        }
    }, [token]);

    // Update page title
    useEffect(() => {
        document.title = title ? `${title} — UrbanSetu` : 'Video — UrbanSetu';
    }, [title]);

    const homePath = !currentUser
        ? "/"
        : (currentUser.role === 'admin' || currentUser.role === 'rootadmin')
            ? "/admin"
            : "/user";

    const listingPath = listingId
        ? (!currentUser
            ? `/listing/${listingId}`
            : (currentUser.role === 'admin' || currentUser.role === 'rootadmin')
                ? `/admin/listing/${listingId}`
                : `/user/listing/${listingId}`)
        : null;

    const getAmbientPosterUrl = (url) => {
        if (!url || typeof url !== 'string' || !url.includes('cloudinary.com') || !url.includes('/upload/')) {
            return null;
        }
        return url
            .replace(/\/v\d+\//, '/')
            .replace('/upload/', '/upload/so_1,w_640,f_auto,q_auto/')
            .replace(/\.[^/.]+$/, '.jpg');
    };

    const formatDuration = (seconds) => {
        if (seconds == null || !isFinite(seconds) || seconds < 0) return '--:--';
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        if (hrs > 0) return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 2000);
        } catch {
            // Fallback silently if clipboard permission is unavailable
        }
    };

    const ambientPosterUrl = getAmbientPosterUrl(videoUrl);

    // Loading state
    if (loading) {
        return (
            <div className="fixed inset-0 bg-black flex items-center justify-center z-[9999]">
                <div className="flex flex-col items-center gap-6 animate-pulse">
                    <div className="relative">
                        <div className="w-24 h-24 rounded-full border-4 border-white/10 flex items-center justify-center">
                            <FaPlay className="text-white text-3xl ml-1.5 opacity-60" />
                        </div>
                        <div className="absolute inset-0 w-24 h-24 rounded-full border-4 border-t-blue-500 animate-spin" />
                    </div>
                    <div className="space-y-2 text-center">
                        <p className="text-white/80 font-bold text-lg tracking-wide">Loading Video</p>
                        <p className="text-white/30 text-xs font-mono tracking-widest uppercase">UrbanSetu Player</p>
                    </div>
                </div>
            </div>
        );
    }

    // Error state
    if (error) {
        return (
            <div className="fixed inset-0 bg-gradient-to-br from-gray-950 via-black to-gray-900 flex items-center justify-center z-[9999]">
                <div className="max-w-md w-full mx-4 text-center">
                    <div className={`w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center ${errorType === 'expired'
                        ? 'bg-amber-500/10 border-2 border-amber-500/20'
                        : errorType === 'notfound'
                            ? 'bg-red-500/10 border-2 border-red-500/20'
                            : 'bg-gray-500/10 border-2 border-gray-500/20'
                        }`}>
                        {errorType === 'expired' ? (
                            <FaClock className="text-amber-400 text-3xl" />
                        ) : errorType === 'notfound' ? (
                            <FaShieldAlt className="text-red-400 text-3xl" />
                        ) : (
                            <FaExclamationTriangle className="text-gray-400 text-3xl" />
                        )}
                    </div>

                    <h1 className="text-2xl font-black text-white mb-3 tracking-tight">
                        {errorType === 'expired' ? 'Link Expired' : errorType === 'notfound' ? 'Video Not Found' : 'Something Went Wrong'}
                    </h1>

                    <p className="text-gray-400 mb-8 leading-relaxed">
                        {error}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Link
                            to={!currentUser ? "/" : (currentUser.role === 'admin' || currentUser.role === 'rootadmin') ? "/admin" : "/user"}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl font-semibold text-sm transition-all hover:scale-105"
                        >
                            <FaArrowLeft className="text-xs" />
                            Go to UrbanSetu
                        </Link>
                    </div>

                    <p className="mt-10 text-gray-600 text-[10px] font-bold tracking-widest uppercase">
                        UrbanSetu Native Player v2.5
                    </p>
                </div>
            </div>
        );
    }

    // Player view
    const statusInfo = playbackState.hasError
        ? { label: 'Playback Error', dotClass: 'bg-red-400', badgeClass: 'bg-red-500/10 border-red-500/25 text-red-300' }
        : playbackState.isEnded
            ? { label: 'Playback Ended', dotClass: 'bg-blue-400', badgeClass: 'bg-blue-500/10 border-blue-500/25 text-blue-300' }
            : playbackState.isLoading
                ? { label: 'Buffering in Mini Player', dotClass: 'bg-amber-400 animate-pulse', badgeClass: 'bg-amber-500/10 border-amber-500/25 text-amber-300' }
                : playbackState.isPlaying
                    ? { label: 'Now Playing in Mini Player', dotClass: 'bg-emerald-400 animate-ping', badgeClass: 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300' }
                    : { label: 'Paused in Mini Player', dotClass: 'bg-slate-400', badgeClass: 'bg-white/10 border-white/15 text-slate-300' };

    return (
        <>
            {/* Ambient Stage when VideoPreview is minimized on standalone /v/:token page */}
            {playerOpen && isMiniMode && videoUrl && (
                <div
                    className="fixed inset-0 bg-gradient-to-br from-slate-950 via-gray-950 to-black flex flex-col items-center justify-center p-4 pb-28 sm:pb-8 z-[9998] overflow-y-auto"
                    onContextMenu={(e) => {
                        if (!playbackState.hasError && playerActionsRef.current?.openContextMenu) {
                            e.preventDefault();
                            playerActionsRef.current.openContextMenu(e.clientX, e.clientY);
                        }
                    }}
                >
                    {/* Ambient Blurred Backdrop */}
                    {ambientPosterUrl && !posterFailed && (
                        <img
                            src={ambientPosterUrl}
                            alt=""
                            aria-hidden="true"
                            onError={() => setPosterFailed(true)}
                            className="fixed inset-0 w-full h-full object-cover opacity-20 blur-3xl scale-110 pointer-events-none select-none"
                        />
                    )}
                    <div className="fixed inset-0 pointer-events-none overflow-hidden">
                        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-600/15 blur-3xl" />
                        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-purple-600/15 blur-3xl" />
                    </div>

                    {/* Top Brand Header */}
                    <div className="relative z-10 w-full max-w-lg flex items-center justify-between mb-4 px-1">
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md">
                            <FaVideo className="text-blue-400 text-xs" />
                            <span className="text-xs font-bold tracking-wide text-white/90">UrbanSetu Player</span>
                        </div>
                        {viewCount !== null && viewCount > 0 && (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-md text-xs text-gray-300">
                                <FaEye className="text-blue-400 text-[11px]" />
                                <span className="font-semibold">{viewCount.toLocaleString()}</span>
                                <span className="text-gray-500">{viewCount === 1 ? 'view' : 'views'}</span>
                            </div>
                        )}
                    </div>

                    {/* Main Mini-Player Stage Card */}
                    <div className="relative z-10 max-w-lg w-full bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-[0_25px_70px_rgba(0,0,0,0.65)] text-center">
                        {/* Live Status Pill */}
                        <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold mb-6 ${statusInfo.badgeClass}`}>
                            <span className="relative flex h-2 w-2">
                                <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${statusInfo.dotClass}`} />
                                <span className={`relative inline-flex rounded-full h-2 w-2 ${statusInfo.dotClass.replace('animate-ping', '')}`} />
                            </span>
                            <span>{statusInfo.label}</span>
                        </div>

                        {/* Central Animated Playing Emblem (Click to Restore) */}
                        <button
                            type="button"
                            onClick={() => playerActionsRef.current?.restoreFromMini()}
                            title="Restore Full Player"
                            className="group relative w-24 h-24 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-blue-500/20 via-indigo-500/15 to-purple-500/20 border border-white/15 hover:border-blue-400/50 flex items-center justify-center transition-all duration-300 hover:scale-105 shadow-[0_0_30px_rgba(59,130,246,0.18)]"
                        >
                            {playbackState.isPlaying && !playbackState.isLoading && !playbackState.isEnded && !playbackState.hasError ? (
                                <div className="flex items-end gap-1.5 h-8" aria-hidden="true">
                                    <span className="w-1.5 h-4 bg-blue-400 rounded-full animate-pulse" style={{ animationDuration: '0.7s' }} />
                                    <span className="w-1.5 h-8 bg-indigo-400 rounded-full animate-pulse" style={{ animationDuration: '0.5s', animationDelay: '0.15s' }} />
                                    <span className="w-1.5 h-5 bg-purple-400 rounded-full animate-pulse" style={{ animationDuration: '0.65s', animationDelay: '0.3s' }} />
                                    <span className="w-1.5 h-7 bg-blue-300 rounded-full animate-pulse" style={{ animationDuration: '0.55s', animationDelay: '0.1s' }} />
                                </div>
                            ) : playbackState.isEnded ? (
                                <FaRedo className="text-blue-300 text-2xl group-hover:rotate-90 transition-transform duration-300" />
                            ) : playbackState.isPlaying === false && !playbackState.isLoading ? (
                                <FaPause className="text-white/80 text-2xl" />
                            ) : (
                                <FaVideo className="text-blue-300 text-2xl animate-pulse" />
                            )}
                        </button>

                        <h2 className="text-xl sm:text-2xl font-bold text-white mb-1.5 tracking-tight line-clamp-2">
                            {title}
                        </h2>
                        <p className="text-gray-400 text-sm mb-6">
                            {playbackState.isPlaying && !playbackState.isEnded
                                ? 'Video is playing in the floating mini player.'
                                : playbackState.isEnded
                                    ? 'Video finished playing in the mini player.'
                                    : 'Video is open in the floating mini player.'}
                        </p>

                        {/* Live Playback Progress */}
                        <div className="mb-6 bg-black/30 rounded-2xl p-3.5 border border-white/5">
                            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mb-2">
                                <div
                                    className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 rounded-full transition-all duration-300"
                                    style={{ width: `${Math.min(100, Math.max(0, playbackState.progress || 0))}%` }}
                                />
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-mono text-gray-400">
                                <span>{formatDuration(playbackState.currentTime)}</span>
                                <span className="text-gray-500 uppercase tracking-wider text-[10px] font-sans font-semibold">
                                    Mini Mode Active
                                </span>
                                <span>{formatDuration(playbackState.duration)}</span>
                            </div>
                        </div>

                        {/* Quick Controls */}
                        <div className="flex flex-wrap items-center justify-center gap-2.5 mb-5">
                            <button
                                type="button"
                                onClick={() => playerActionsRef.current?.restoreFromMini()}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold text-sm transition-all hover:scale-[1.02] shadow-lg shadow-blue-600/25"
                            >
                                <FaWindowRestore className="text-xs" />
                                Restore Full Player
                            </button>

                            <button
                                type="button"
                                onClick={() => playerActionsRef.current?.togglePlay()}
                                disabled={playbackState.isLoading || playbackState.hasError}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/15 disabled:opacity-40 disabled:pointer-events-none border border-white/15 text-white rounded-xl font-semibold text-sm transition-all"
                            >
                                {playbackState.isEnded ? (
                                    <>
                                        <FaRedo className="text-xs" />
                                        Replay
                                    </>
                                ) : playbackState.isPlaying ? (
                                    <>
                                        <FaPause className="text-xs" />
                                        Pause
                                    </>
                                ) : (
                                    <>
                                        <FaPlay className="text-xs" />
                                        Play
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={handleCopyLink}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 rounded-xl font-semibold text-sm transition-all"
                            >
                                {linkCopied ? (
                                    <>
                                        <FaCheckCircle className="text-xs text-emerald-400" />
                                        Copied
                                    </>
                                ) : (
                                    <>
                                        <FaLink className="text-xs" />
                                        Copy Link
                                    </>
                                )}
                            </button>
                        </div>

                        {/* Property & Home Links */}
                        <div className="flex flex-wrap items-center justify-center gap-4 pt-4 border-t border-white/10 text-sm">
                            {listingPath && (
                                <Link
                                    to={listingPath}
                                    className="text-blue-400 hover:text-blue-300 font-medium transition-colors"
                                >
                                    View Property Details →
                                </Link>
                            )}
                            <Link
                                to={homePath}
                                className="inline-flex items-center gap-1.5 text-gray-300 hover:text-white font-medium transition-colors"
                            >
                                <FaArrowLeft className="text-xs" />
                                Go to UrbanSetu
                            </Link>
                        </div>
                    </div>

                    <p className="relative z-10 mt-4 text-center text-gray-500 text-xs max-w-md px-4">
                        Drag the floating mini player anywhere on screen, or drop it into the bottom bin to close.
                    </p>
                    <p className="relative z-10 mt-2 text-gray-600 text-[10px] font-bold tracking-widest uppercase">
                        UrbanSetu Native Player v2.5
                    </p>
                </div>
            )}

            {/* If player is closed, show a re-open button */}
            {!playerOpen && videoUrl && (
                <div className="fixed inset-0 bg-gradient-to-br from-gray-950 via-black to-gray-900 flex items-center justify-center z-[9999]">
                    <div className="text-center">
                        <button
                            onClick={() => setPlayerOpen(true)}
                            className="group relative w-28 h-28 mx-auto mb-6 rounded-full bg-white/5 border-2 border-white/10 hover:border-blue-500/50 flex items-center justify-center transition-all duration-300 hover:scale-110"
                        >
                            <div className="absolute inset-0 rounded-full bg-blue-500/20 scale-0 group-hover:scale-100 transition-transform duration-500" />
                            <FaPlay className="text-white text-4xl ml-2 relative z-10 drop-shadow-[0_0_20px_rgba(59,130,246,0.5)]" />
                        </button>
                        <h2 className="text-xl font-bold text-white mb-2">{title}</h2>
                        <p className="text-gray-500 text-sm mb-6">
                            {initialTime > 0 ? `Tap to play from ${formatDuration(initialTime)}` : 'Tap to play'}
                        </p>

                        {listingPath && (
                            <Link
                                to={listingPath}
                                className="text-blue-400 hover:text-blue-300 text-sm font-medium transition-colors"
                            >
                                View Property Details →
                            </Link>
                        )}

                        <div className={`${listingPath ? 'mt-4' : ''}`}>
                            <Link
                                to={homePath}
                                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl font-semibold text-sm transition-all hover:scale-105"
                            >
                                <FaArrowLeft className="text-xs" />
                                Go to UrbanSetu
                            </Link>
                        </div>

                        <p className="mt-10 text-gray-600 text-[10px] font-bold tracking-widest uppercase">
                            UrbanSetu Native Player v2.5
                        </p>
                    </div>
                </div>
            )}

            {/* The actual VideoPreview player */}
            {videoUrl && (
                <VideoPreview
                    key={token}
                    isOpen={playerOpen}
                    onClose={() => setPlayerOpen(false)}
                    videos={[videoUrl]}
                    initialIndex={0}
                    initialTime={initialTime}
                    listingId={listingId}
                    onMiniModeChange={setIsMiniMode}
                    onPlaybackChange={setPlaybackState}
                    playerActionsRef={playerActionsRef}
                />
            )}
        </>
    );
};

export default VideoEmbed;
