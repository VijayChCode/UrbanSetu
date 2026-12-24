import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
    FaHome, FaCity, FaHeart, FaStar, FaCoins, FaRocket, FaFlag,
    FaShareAlt, FaChartLine, FaUsers,
    FaShieldAlt, FaDownload, FaCalendarAlt, FaBuilding, FaMagic,
    FaFire, FaStamp, FaHandshake, FaTimes, FaCloud,
    FaComments, FaTools, FaCalculator, FaPenNib, FaTruck,
    FaRobot, FaSearchPlus, FaBell, FaMapMarkerAlt, FaPhone,
    FaVolumeUp, FaVolumeMute, FaRedo, FaGavel, FaDove, FaGlassCheers
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import SocialSharePanel from '../components/SocialSharePanel';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';
import { usePageTitle } from '../hooks/usePageTitle';
import { authenticatedFetch } from '../utils/auth';
import { renderYearInReviewSlideToCanvas } from '../utils/yearInReviewCanvas';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
// Place your Year in Review melody file at: web/public/assets/sounds/year-in-review-melody.mp3
const YEAR_REVIEW_AUDIO_SRC = '/assets/sounds/year-in-review-melody.mp3';

// Strictly true only on January 1st (IST) of (reviewYear + 1), e.g., Jan 1, 2027 for 2026 review
const isNewYearDayForReview = (reviewYear, now = new Date()) => {
    const parsedYear = parseInt(reviewYear, 10);
    if (!Number.isFinite(parsedYear)) return false;
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(now);
        const istYear = parseInt(parts.find(p => p.type === 'year')?.value || String(now.getFullYear()), 10);
        const istMonth = parseInt(parts.find(p => p.type === 'month')?.value || String(now.getMonth() + 1), 10);
        const istDay = parseInt(parts.find(p => p.type === 'day')?.value || String(now.getDate()), 10);
        return istYear === parsedYear + 1 && istMonth === 1 && istDay === 1;
    } catch {
        return now.getFullYear() === parsedYear + 1 && now.getMonth() === 0 && now.getDate() === 1;
    }
};

const NEW_YEAR_SPARKLES = [
    { left: '12%', top: '18%', size: 6, delay: 0, duration: 2.8, color: 'bg-yellow-300' },
    { left: '24%', top: '72%', size: 5, delay: 0.4, duration: 3.1, color: 'bg-amber-300' },
    { left: '34%', top: '26%', size: 7, delay: 0.8, duration: 2.6, color: 'bg-pink-300' },
    { left: '48%', top: '14%', size: 5, delay: 0.2, duration: 3.3, color: 'bg-white' },
    { left: '64%', top: '22%', size: 6, delay: 1.0, duration: 2.9, color: 'bg-yellow-200' },
    { left: '78%', top: '30%', size: 8, delay: 0.5, duration: 3.2, color: 'bg-amber-400' },
    { left: '86%', top: '66%', size: 5, delay: 0.7, duration: 2.7, color: 'bg-rose-300' },
    { left: '72%', top: '78%', size: 6, delay: 1.2, duration: 3.0, color: 'bg-yellow-300' },
    { left: '18%', top: '48%', size: 4, delay: 0.9, duration: 2.5, color: 'bg-white' },
    { left: '88%', top: '44%', size: 6, delay: 0.3, duration: 3.4, color: 'bg-amber-200' },
];

// Single self-contained SVG so both the live slide and Canvas download/share capture render the dove + arrow identically
const DisputeDoveIcon = ({ className = 'w-24 h-24 mb-6' }) => (
    <svg
        viewBox="0 0 512 512"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
    >
        {/* Dove silhouette (matches FaDove) */}
        <g transform="translate(26, 26) scale(0.9)">
            <path
                fill="#fbbf24"
                d="M288 167.2v-28.1c-28.2-36.3-47.1-79.3-54.1-125.2-2.1-13.5-19-18.8-27.8-8.3-21.1 24.9-37.7 54.1-48.9 86.5 34.2 38.3 80 64.6 130.8 75.1zM400 64c-44.2 0-80 35.9-80 80.1v59.4C215.6 197.3 127 133 87 41.8c-5.5-12.5-23.2-13.2-29-.9C41.4 76 32 115.2 32 156.6c0 70.8 34.1 136.9 85.1 185.9 13.2 12.7 26.1 23.2 38.9 32.8l-143.9 36C1.4 414-3.4 426.4 2.6 435.7 20 462.6 63 508.2 155.8 512c8 .3 16-2.6 22.1-7.9l65.2-56.1H320c88.4 0 160-71.5 160-159.9V128l32-64H400zm0 96.1c-8.8 0-16-7.2-16-16s7.2-16 16-16 16 7.2 16 16-7.2 16-16 16z"
            />
        </g>
        {/* Dark halo behind arrow shaft for crisp contrast over the bird */}
        <line
            x1="48"
            y1="152"
            x2="430"
            y2="367"
            stroke="#1a1305"
            strokeWidth="44"
            strokeLinecap="round"
        />
        {/* Arrow fletching (feathers) */}
        <path
            d="M18 168 L56 157 L45 119 M50 186 L88 175 L77 137"
            stroke="#f87171"
            strokeWidth="20"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
        {/* Arrow shaft */}
        <line
            x1="48"
            y1="152"
            x2="430"
            y2="367"
            stroke="#ef4444"
            strokeWidth="24"
            strokeLinecap="round"
        />
        {/* Arrowhead */}
        <polygon
            points="474,392 394,390 416,359 434,324"
            fill="#ef4444"
            stroke="#1a1305"
            strokeWidth="8"
            strokeLinejoin="round"
        />
    </svg>
);

const computeSlideContentHash = (slide, username = '', year = '') => {
    if (!slide) return '';
    // v3: deterministic high-DPI Canvas 2D renderer guarantees crisp text, gradients & icon
    const iconVer = slide.iconVersion ? `|${slide.iconVersion}` : '';
    const raw = `v3|${year}|${username}|${slide.id || ''}${iconVer}|${slide.title || ''}|${slide.subtitle || ''}|${slide.content || ''}`;
    let hash = 2166136261;
    for (let i = 0; i < raw.length; i++) {
        hash ^= raw.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
};

const YearInReview = ({ isAdmin = false }) => {
    const { year, token } = useParams();
    const navigate = useNavigate();
    usePageTitle(`Year in Review ${year} - UrbanSetu`);
    const { currentUser } = useSelector((state) => state.user);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [currentSlide, setCurrentSlide] = useState(0);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [shareUrl, setShareUrl] = useState(window.location.href);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [error, setError] = useState(null);
    const [errorCode, setErrorCode] = useState(null);
    const [isMuted, setIsMuted] = useState(false);
    const [isHolding, setIsHolding] = useState(false);
    const [slideProgress, setSlideProgress] = useState(0);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const flashbackRef = useRef(null);
    const iconCaptureRef = useRef(null);
    const audioRef = useRef(null);
    const isMutedRef = useRef(false);
    const hasAttemptedFullscreenRef = useRef(false);
    const fullscreenBlockedRef = useRef(false);
    const holdTimerRef = useRef(null);
    const isHoldingRef = useRef(false);
    const suppressNextClickRef = useRef(false);
    const cachedShareUrlsRef = useRef({});
    const fetchedKeyRef = useRef(null);
    const slideElapsedRef = useRef(0);

    useEffect(() => {
        const roleKey = isAdmin ? 'admin' : 'user';
        const fetchKey = `${roleKey}:${year}:${token || ''}`;
        if (fetchedKeyRef.current === fetchKey) return;
        fetchedKeyRef.current = fetchKey;

        let cancelled = false;
        let completed = false;

        const fetchData = async () => {
            setLoading(true);
            setError(null);
            setErrorCode(null);
            try {
                const baseEndpoint = isAdmin
                    ? `${API_BASE_URL}/api/year-in-review/admin/${year}`
                    : `${API_BASE_URL}/api/year-in-review/user/${year}`;
                const endpoint = token
                    ? `${baseEndpoint}?token=${encodeURIComponent(token)}`
                    : baseEndpoint;

                const res = await authenticatedFetch(endpoint);
                const json = await res.json();
                if (cancelled) return;
                completed = true;

                if (res.ok) {
                    setData(json);
                    setError(null);
                    setErrorCode(null);

                    // Auto-replace /user/year/:year -> /user/year/:year/:token without re-fetching
                    if (json.reviewToken && (!token || token !== json.reviewToken)) {
                        const targetRoute = json.reviewRoute || (
                            isAdmin
                                ? `/admin/year/${year}/${encodeURIComponent(json.reviewToken)}`
                                : `/user/year/${year}/${encodeURIComponent(json.reviewToken)}`
                        );
                        fetchedKeyRef.current = `${roleKey}:${year}:${json.reviewToken}`;
                        navigate(targetRoute, { replace: true });
                    }

                    // Hydrate persistent share links from backend & localStorage so refreshes never re-upload
                    const hydrated = {};
                    try {
                        const localRaw = localStorage.getItem(`yir_shares_${year}`);
                        if (localRaw) {
                            Object.assign(hydrated, JSON.parse(localRaw));
                        }
                    } catch {
                        // Ignore localStorage parse failures
                    }
                    if (json.existingShares && typeof json.existingShares === 'object') {
                        Object.entries(json.existingShares).forEach(([sKey, shareToken]) => {
                            if (sKey && shareToken) {
                                hydrated[sKey] = `${window.location.origin}/i/${shareToken}`;
                            }
                        });
                    }
                    cachedShareUrlsRef.current = { ...cachedShareUrlsRef.current, ...hydrated };
                    try {
                        localStorage.setItem(`yir_shares_${year}`, JSON.stringify(cachedShareUrlsRef.current));
                    } catch {
                        // Ignore localStorage quota failures
                    }
                } else {
                    setError(json.message || 'Flashback data currently unavailable');
                    setErrorCode(json.code || null);
                }
            } catch (err) {
                if (cancelled) return;
                completed = true;
                console.error('Error fetching flashback:', err);
                toast.error('Network error. Please try again later.');
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchData();

        return () => {
            cancelled = true;
            if (!completed && fetchedKeyRef.current === fetchKey) {
                fetchedKeyRef.current = null;
            }
        };
    }, [year, token, isAdmin, navigate]);

    useEffect(() => {
        // Disable scroll when in cinematic view
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'auto';
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        };
    }, []);

    const hasData = isAdmin ? Boolean(data?.hasActivity) : Boolean(data?.stats?.totalInteractions > 0);
    const isReviewAvailable = !loading && !error && hasData;

    const requestReviewFullscreen = useCallback(() => {
        const target = document.documentElement || flashbackRef.current;
        const activeFullscreen = document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
        if (!target || activeFullscreen) return;
        const reqFn = target.requestFullscreen || target.webkitRequestFullscreen || target.msRequestFullscreen;
        if (typeof reqFn === 'function') {
            try {
                const res = reqFn.call(target);
                if (res && typeof res.catch === 'function') {
                    res.catch(() => {
                        fullscreenBlockedRef.current = true;
                    });
                }
            } catch {
                fullscreenBlockedRef.current = true;
            }
        }
    }, []);

    const toggleReviewFullscreen = useCallback(() => {
        const activeFullscreen = document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
        if (activeFullscreen) {
            const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
            if (typeof exitFn === 'function') {
                Promise.resolve(exitFn.call(document)).catch(() => {});
            }
        } else {
            fullscreenBlockedRef.current = false;
            requestReviewFullscreen();
        }
    }, [requestReviewFullscreen]);

    // Auto-launch fullscreen when review is available
    useEffect(() => {
        if (!isReviewAvailable || hasAttemptedFullscreenRef.current) return;
        hasAttemptedFullscreenRef.current = true;
        const timer = setTimeout(() => {
            requestReviewFullscreen();
        }, 80);
        return () => clearTimeout(timer);
    }, [isReviewAvailable, requestReviewFullscreen]);

    // Sync mute state to active audio instance
    useEffect(() => {
        isMutedRef.current = isMuted;
        if (audioRef.current) {
            audioRef.current.muted = isMuted;
            if (!isMuted && !isHoldingRef.current && audioRef.current.paused) {
                audioRef.current.play().catch(() => {});
            }
        }
    }, [isMuted]);

    // Hold-to-pause audio & slide progress handlers
    const endHold = useCallback(() => {
        if (holdTimerRef.current) {
            clearTimeout(holdTimerRef.current);
            holdTimerRef.current = null;
        }
        if (isHoldingRef.current) {
            isHoldingRef.current = false;
            setIsHolding(false);
            if (audioRef.current && !isMutedRef.current && audioRef.current.paused) {
                audioRef.current.play().catch(() => {});
            }
        }
    }, []);

    const handleHoldStart = (e) => {
        if (!isReviewAvailable || isShareOpen) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target.closest('button, a, input, [role="button"]')) return;

        if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
        holdTimerRef.current = setTimeout(() => {
            holdTimerRef.current = null;
            isHoldingRef.current = true;
            suppressNextClickRef.current = true;
            setIsHolding(true);
            if (audioRef.current && !audioRef.current.paused) {
                audioRef.current.pause();
            }
        }, 140);
    };

    useEffect(() => {
        window.addEventListener('pointerup', endHold);
        window.addEventListener('pointercancel', endHold);
        window.addEventListener('blur', endHold);
        return () => {
            window.removeEventListener('pointerup', endHold);
            window.removeEventListener('pointercancel', endHold);
            window.removeEventListener('blur', endHold);
            if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
        };
    }, [endHold]);

    // Auto-play background melody when flashback is available
    useEffect(() => {
        if (!isReviewAvailable) return;

        const audio = new Audio(YEAR_REVIEW_AUDIO_SRC);
        audio.loop = true;
        audio.volume = 0.6;
        audio.muted = isMutedRef.current;
        audioRef.current = audio;

        let gestureRetryAttached = false;
        const handleFirstGesture = () => {
            if (audioRef.current && !isMutedRef.current && audioRef.current.paused) {
                audioRef.current.play().catch(() => {});
            }
            if (fullscreenBlockedRef.current) {
                fullscreenBlockedRef.current = false;
                requestReviewFullscreen();
            }
            window.removeEventListener('pointerdown', handleFirstGesture);
            window.removeEventListener('keydown', handleFirstGesture);
            gestureRetryAttached = false;
        };

        audio.play().catch(() => {
            if (!gestureRetryAttached) {
                gestureRetryAttached = true;
                window.addEventListener('pointerdown', handleFirstGesture, { once: true });
                window.addEventListener('keydown', handleFirstGesture, { once: true });
            }
        });

        return () => {
            if (gestureRetryAttached) {
                window.removeEventListener('pointerdown', handleFirstGesture);
                window.removeEventListener('keydown', handleFirstGesture);
            }
            audio.pause();
            audio.src = '';
            audioRef.current = null;
        };
    }, [isReviewAvailable, requestReviewFullscreen]);

    const isPersonalAdmin = isAdmin && data?.scope === 'personal';
    const nextYear = (parseInt(year, 10) || new Date().getFullYear()) + 1;
    // Prefer authoritative server IST flag; fall back to client IST check if older API build
    const showNewYearSlide = Boolean(
        typeof data?.isNewYearDay === 'boolean' ? data.isNewYearDay : isNewYearDayForReview(year)
    );

    const newYearSlide = showNewYearSlide ? {
        newYear: {
            title: `Happy New Year ${nextYear}!`,
            subtitle: `January 1, ${nextYear} • Special Edition`,
            content: isAdmin
                ? (isPersonalAdmin
                    ? `Wishing you a brilliant ${nextYear}, ${currentUser?.username || 'Admin'}! Thank you for keeping UrbanSetu strong and trusted.`
                    : `Wishing the entire UrbanSetu leadership a landmark ${nextYear}! Here is to bold growth, trust, and innovation ahead.`)
                : `Wishing you joy, prosperity, and your dream spaces in ${nextYear}${currentUser?.username ? `, ${currentUser.username}` : ''}! Thank you for being part of UrbanSetu.`,
            tags: [`Cheers to ${nextYear}`, 'New Year Exclusive', 'Jan 1 Only'],
            icon: <FaGlassCheers className="text-8xl text-amber-300 mb-6 drop-shadow-[0_0_24px_rgba(252,211,77,0.55)]" />,
            color: "from-[#1e1033] via-[#3b1d0a] to-[#1a0a2e]",
            highlight: true,
            isNewYear: true,
        }
    } : {};

    const slideContent = isAdmin ? {
        intro: {
            title: isPersonalAdmin ? `Your Admin Review ${year}` : `Admin System Review ${year}`,
            subtitle: isPersonalAdmin ? "Personal Admin Impact" : "Platform Executive Recap",
            content: isPersonalAdmin
                ? `Hey ${currentUser?.username || 'Admin'}, here is what you personally led in ${year}.`
                : "Driving the future of real estate management.",
            icon: <FaShieldAlt className="text-8xl text-indigo-400 mb-6" />,
            color: "from-gray-900 via-indigo-950 to-gray-900",
        },
        stats: {
            title: isPersonalAdmin ? "Your Admin Impact" : "Platform Growth",
            content: isPersonalAdmin
                ? `You logged ${data?.stats?.adminActions || 0} admin action${(data?.stats?.adminActions || 0) === 1 ? '' : 's'} and created ${data?.stats?.listings || 0} listing${(data?.stats?.listings || 0) === 1 ? '' : 's'}.`
                : (data?.stats?.users > 0
                    ? `You managed ${data.stats.users} new users and oversaw ${data.stats.listings} total listings.`
                    : "System logs show consistent platform uptime and growth."),
            subtitle: `${data?.stats?.bookings || 0} bookings and ${data?.stats?.referrals || 0} referrals handled.`,
            icon: <FaChartLine className="text-8xl text-emerald-400 mb-6" />,
            color: "from-gray-900 via-emerald-950 to-gray-900",
        },
        moderation: (() => {
            const resolved = data?.stats?.resolvedDisputes || 0;
            const rentalResolved = data?.stats?.rentalDisputesResolved || 0;
            const salesResolved = data?.stats?.salesDisputesResolved || 0;
            const underReview = data?.stats?.underReviewDisputes || 0;
            const escalated = data?.stats?.escalatedDisputes || 0;
            const active = data?.stats?.activeReports || 0;

            const splitParts = [];
            if (rentalResolved > 0) splitParts.push(`${rentalResolved} rental`);
            if (salesResolved > 0) splitParts.push(`${salesResolved} sales`);
            const splitText = splitParts.length > 0 ? ` (${splitParts.join(' • ')})` : '';

            const queueParts = [];
            if (underReview > 0) queueParts.push(`${underReview} under review`);
            if (escalated > 0) queueParts.push(`${escalated} escalated`);
            const subtitle = queueParts.length > 0
                ? `Queue: ${queueParts.join(' • ')} • ${active} open.`
                : isPersonalAdmin
                    ? `${active} open platform dispute${active === 1 ? '' : 's'} currently queued.`
                    : `Currently monitoring ${active} open platform dispute${active === 1 ? '' : 's'}.`;

            return {
                title: "Dispute Resolution",
                content: resolved > 0
                    ? `${isPersonalAdmin ? 'You personally resolved' : 'Platform resolved'} ${resolved} dispute${resolved === 1 ? '' : 's'}${splitText} in ${year}.`
                    : `${isPersonalAdmin ? 'No disputes required your resolution' : 'No disputes were resolved'} in ${year}.`,
                subtitle,
                icon: <FaGavel className="text-8xl text-blue-400 mb-6" />,
                color: "from-gray-900 via-blue-950 to-gray-900",
            };
        })(),
        verification: {
            title: "Trust Builder",
            content: isPersonalAdmin
                ? `Reviewed & verified ${data?.stats?.verifications || 0} property verification record${(data?.stats?.verifications || 0) === 1 ? '' : 's'}.`
                : `Issued ${data?.stats?.verifications || 0} Property Verification Badges.`,
            subtitle: "Ensuring every listing meets UrbanSetu standards.",
            icon: <FaStamp className="text-8xl text-purple-400 mb-6" />,
            color: "from-gray-900 via-purple-950 to-gray-900",
        },
        finance: {
            id: 'admin-finance',
            title: "Economic Impact",
            content: data?.stats?.revenue > 0
                ? `₹${(data.stats.revenue).toLocaleString('en-IN')} in ${isPersonalAdmin ? 'your listing' : 'platform'} transactions.`
                : "Scaling revenue streams for the next quarter.",
            subtitle: `Top Activity Hub: ${data?.stats?.topCity || 'Multiple Regions'}`,
            icon: <FaCoins className="text-8xl text-yellow-500 mb-6" />,
            color: "from-gray-900 via-yellow-950 to-gray-900",
        },
        operational: {
            title: "Operational Excellence",
            content: `Handled ${(data?.stats?.serviceRequests || 0) + (data?.stats?.moversRequests || 0)} service and relocation requests.`,
            subtitle: `Plus ${data?.stats?.loans || 0} rental loans handled and ${data?.stats?.rentalRatings || 0} rental ratings.`,
            icon: <FaTools className="text-8xl text-orange-400 mb-6" />,
            color: "from-gray-900 via-orange-950 to-gray-900",
        },
        content: {
            title: "Content Dynasty",
            content: isPersonalAdmin
                ? `Authored ${data?.stats?.blogs || 0} blog post${(data?.stats?.blogs || 0) === 1 ? '' : 's'} and started ${data?.stats?.forumPosts || 0} forum topic${(data?.stats?.forumPosts || 0) === 1 ? '' : 's'}.`
                : `Published ${data?.stats?.blogs || 0} blog posts and moderated ${data?.stats?.forumPosts || 0} forum topics.`,
            subtitle: "Feeding the knowledge ecosystem.",
            icon: <FaPenNib className="text-8xl text-pink-400 mb-6" />,
            color: "from-gray-900 via-pink-950 to-gray-900",
        },
        insight: {
            title: "Insight Engine",
            content: isPersonalAdmin
                ? `You ran ${data?.stats?.calculations || 0} real estate calculation${(data?.stats?.calculations || 0) === 1 ? '' : 's'}.`
                : `Platform users performed ${data?.stats?.calculations || 0} real estate calculations.`,
            subtitle: "Data-driven decisions start here.",
            icon: <FaCalculator className="text-8xl text-sky-400 mb-6" />,
            color: "from-gray-900 via-sky-950 to-gray-900",
        },
        engagement: {
            title: "Digital Ecosystem",
            content: `${data?.stats?.aiMessages || 0} AI assistant queries and ${data?.stats?.savedSearches || 0} tailored searches.`,
            subtitle: `Heartbeat: ${data?.stats?.notifications || 0} notifications • ${data?.stats?.reminders || 0} AI reminders scheduled.`,
            icon: <FaRobot className="text-8xl text-violet-400 mb-6" />,
            color: "from-gray-900 via-violet-950 to-gray-900",
        },
        persona: {
            title: `Your ${year} Identity`,
            content: data?.personality?.type || "The Urban Architect",
            subtitle: data?.personality?.desc || "Building the foundations of future city living.",
            tags: Array.isArray(data?.personality?.tags) ? data.personality.tags : [],
            icon: <FaRocket className="text-8xl text-emerald-400 mb-6" />,
            color: "from-gray-900 via-emerald-950 to-gray-900",
            highlight: true
        },
        ...newYearSlide,
        outro: {
            title: `Forward to ${nextYear}`,
            content: isPersonalAdmin
                ? "Thank you for strengthening UrbanSetu this year."
                : "Successfully steering the platform into the future.",
            subtitle: isPersonalAdmin
                ? `Admin Log: ${(data?.stats?.adminActions || 0) + (data?.stats?.verifications || 0) + (data?.stats?.resolvedDisputes || 0) + (data?.stats?.blogs || 0)} personal milestones recorded.`
                : `Admin Log: ${(data?.stats?.listings || 0) + (data?.stats?.users || 0)} key milestones recorded.`,
            icon: <FaFlag className="text-8xl text-white mb-6" />,
            color: "from-[#0f172a] via-[#1e293b] to-[#0f172a]",
            outro: true
        }
    } : {
        intro: {
            title: `Your ${year} Flashback`,
            subtitle: "UrbanSetu Journeys",
            content: `Hey ${currentUser?.username}, ready for your highlight reel?`,
            icon: <FaHome className="text-8xl text-blue-400 mb-6" />,
            color: "from-blue-950 via-[#0a192f] to-blue-950",
        },
        streak: {
            title: "Pure Consistency",
            content: data?.stats?.activeDays > 0 ? `You used UrbanSetu for ${data.stats.activeDays} days this year!` : "You didn't engage in any daily usage streaks this year.",
            subtitle: data?.stats?.maxStreak > 1
                ? `Your longest activity streak was ${data.stats.maxStreak} days.`
                : "Consistency wasn't your strong suit this year.",
            icon: <FaFire className="text-8xl text-red-500 mb-6 animate-pulse" />,
            color: "from-red-950 via-[#1a0500] to-red-950",
        },
        peak: {
            title: "Peak Energy",
            content: data?.stats?.views > 0
                ? `You were on fire in ${data?.stats?.peakMonth}!`
                : "Your journey picked up speed this year.",
            subtitle: "Browsing properties like a pro hunter.",
            icon: <FaCalendarAlt className="text-8xl text-orange-400 mb-6" />,
            color: "from-orange-950 via-[#1a0f00] to-orange-950",
        },
        type: {
            title: "Your Signature Style",
            content: data?.stats?.views > 0 && data?.stats?.topType
                ? `You couldn't stop looking at ${data.stats.topType}s.`
                : "Defining your unique property taste...",
            subtitle: "An eye for the extraordinary.",
            icon: <FaMagic className="text-8xl text-cyan-400 mb-6" />,
            color: "from-cyan-950 via-[#001a1a] to-cyan-950",
        },
        views: {
            title: "The Explorer",
            content: data?.stats?.views > 0 ? `You unlocked the details of ${data.stats.views} homes!` : "You didn't view any specific property details this year.",
            subtitle: data?.topCities?.length > 0
                ? `Exploring: ${data.topCities.join(', ')}`
                : "Next year, the world is your oyster.",
            icon: <FaCity className="text-8xl text-purple-400 mb-6" />,
            color: "from-purple-950 via-[#14001a] to-purple-950",
        },
        heart: {
            title: "Most Loved",
            content: data?.stats?.wishlist > 0 ? `Saved ${data.stats.wishlist} wishlist favorites.` : "You didn't save any properties to your wishlist this year.",
            subtitle: data?.stats?.favorites > 0 ? `You also loved ${data.stats.favorites} stunning property photos.` : "No favorite photos were marked this year.",
            icon: <FaHeart className="text-8xl text-pink-400 mb-6" />,
            color: "from-pink-950 via-[#1a000a] to-pink-950",
        },
        secured: {
            title: "Action Taker",
            content: data?.stats?.bookings > 0 ? `You completed ${data.stats.bookings} property bookings!` : "No property bookings were made by you this year.",
            subtitle: data?.stats?.rentals > 0
                ? `Plus ${data.stats.rentals} active Rental Contracts secured.`
                : "And no active rental contracts were found for this period.",
            icon: <FaHandshake className="text-8xl text-emerald-400 mb-6" />,
            color: "from-emerald-950 via-[#001a0a] to-emerald-950",
        },
        mogul: {
            title: "Property Mogul",
            content: data?.stats?.listingsCreated > 0 ? `You listed ${data.stats.listingsCreated} properties on market.` : "You didn't list any properties for sale or rent this year.",
            subtitle: (data?.stats?.listingsSold > 0 || data?.stats?.listingsRented > 0)
                ? `Successfully sold ${data?.stats?.listingsSold} and rented out ${data?.stats?.listingsRented} units!`
                : "Your real estate portfolio remained unchanged.",
            icon: <FaBuilding className="text-8xl text-indigo-500 mb-6" />,
            color: "from-indigo-950 via-[#0a001a] to-indigo-950",
        },
        reviews: {
            title: "Critical Eye",
            content: (data?.stats?.reviews > 0 || data?.stats?.reviewReplies > 0) ? `You posted ${data?.stats?.reviews || 0} reviews and engaged with ${data?.stats?.reviewReplies || 0} replies.` : "You didn't write any reviews or replies this year.",
            subtitle: data?.stats?.helpfulVotesReceived > 0
                ? `Your insights got ${data?.stats?.helpfulVotesReceived} helpful votes from the community!`
                : "No helpful votes were received on your contributions this year.",
            icon: <FaStar className="text-8xl text-orange-400 mb-6" />,
            color: "from-orange-950 via-[#1a0f00] to-orange-950",
        },
        coins: {
            title: "SetuCoins Milestone",
            content: data?.stats?.coins > 0 ? `You stacked up ${data.stats.coins} SetuCoins!` : "No SetuCoins were earned during this year.",
            subtitle: "Your engagement is literally paying off.",
            icon: <FaCoins className="text-8xl text-yellow-400 mb-6" />,
            color: "from-yellow-950 via-[#1a1500] to-yellow-950",
        },
        forum: {
            title: "Community Voice",
            content: (data?.stats?.forumPosts > 0 || data?.stats?.forumEngagement > 0) ? `You started ${data?.stats?.forumPosts || 0} discussions and contributed ${data?.stats?.forumEngagement || 0} replies!` : "You didn't start discussions or post replies this year.",
            subtitle: data?.stats?.blogComments > 0
                ? `You also shared ${data?.stats?.blogComments} insights on our blog posts.`
                : "The community didn't hear from you in the blogs this year.",
            icon: <FaComments className="text-8xl text-indigo-400 mb-6" />,
            color: "from-indigo-950 via-[#05001a] to-indigo-950",
        },
        concierge: {
            title: "Home Concierge",
            content: ((data?.stats?.serviceRequests || 0) + (data?.stats?.moversRequests || 0)) > 0 ? `Used ${data?.stats?.serviceRequests || 0} UrbanSetu services and planned ${data?.stats?.moversRequests || 0} moves.` : "You didn't book any movers or service requests this year.",
            subtitle: "Making city living effortless.",
            icon: <FaTools className="text-8xl text-amber-400 mb-6" />,
            color: "from-amber-950 via-[#1a0a00] to-amber-950",
        },
        trust: (() => {
            const ratings = data?.stats?.rentalRatings || 0;
            const badges = data?.stats?.verificationsEarned || 0;
            let content;
            let subtitle;
            if (badges > 0 && ratings > 0) {
                content = `You earned ${badges} Verified Property Badge${badges === 1 ? '' : 's'}! 🛡️`;
                subtitle = `Plus ${ratings} verified rental rating exchange${ratings === 1 ? '' : 's'}.`;
            } else if (badges > 0) {
                content = `You earned ${badges} Verified Property Badge${badges === 1 ? '' : 's'}! 🛡️`;
                subtitle = "Building a reputation that opens doors.";
            } else if (ratings > 0) {
                content = `You participated in ${ratings} verified rating exchange${ratings === 1 ? '' : 's'}.`;
                subtitle = "Building a reputation that opens doors.";
            } else {
                content = "No verified badges or rating exchanges logged this year.";
                subtitle = "Get your listings verified to stand out with trust.";
            }
            return {
                title: "Trusted Member",
                content,
                subtitle,
                icon: <FaShieldAlt className="text-8xl text-blue-500 mb-6" />,
                color: "from-blue-950 via-[#000a1a] to-blue-950",
            };
        })(),
        peace: (() => {
            const total = data?.stats?.disputesTotal || 0;
            const raised = data?.stats?.disputesRaisedByMe || 0;
            const against = data?.stats?.disputesAgainstMe || 0;
            const resolved = data?.stats?.disputesResolved || 0;
            const active = data?.stats?.disputesActive || 0;
            const rental = data?.stats?.disputesRental || 0;
            const sales = data?.stats?.disputesSales || 0;

            if (total === 0) {
                return {
                    title: "A Peaceful Year",
                    content: `Zero disputes raised by you or against you in ${year}. Smooth stays and trusted connections all year long!`,
                    subtitle: "Congratulations on a harmonious, hassle-free journey on UrbanSetu. 🕊️",
                    icon: <FaDove className="text-8xl text-teal-400 mb-6 drop-shadow-[0_0_24px_rgba(45,212,191,0.4)]" />,
                    iconVersion: 'dove-peace-v1',
                    color: "from-teal-950 via-[#001a16] to-emerald-950",
                };
            }

            const typeParts = [];
            if (rental > 0) typeParts.push(`${rental} rental`);
            if (sales > 0) typeParts.push(`${sales} sales`);
            const typeText = typeParts.length > 0 ? ` (${typeParts.join(' • ')})` : '';

            return {
                title: "Fair Resolution",
                content: `You navigated ${total} dispute${total === 1 ? '' : 's'}${typeText} — ${raised} raised by you and ${against} raised against you.`,
                subtitle: active > 0
                    ? `${resolved} resolved • ${active} still in progress.`
                    : `All ${resolved} dispute${resolved === 1 ? '' : 's'} resolved cleanly!`,
                icon: <DisputeDoveIcon className="w-24 h-24 mb-6 drop-shadow-[0_0_24px_rgba(248,113,113,0.35)]" />,
                iconVersion: 'dove-arrow-v1',
                color: "from-slate-900 via-[#1a1305] to-slate-900",
            };
        })(),
        communication: {
            title: "Communication Hub",
            content: data?.stats?.totalCalls > 0 ? `You connected via ${data.stats.totalCalls} calls for ${data.stats.callDuration} minutes.` : "You didn't make or receive any calls on the platform this year.",
            subtitle: (data?.stats?.videoCalls > 0)
                ? `Including ${data?.stats?.videoCalls} video calls and ${data?.stats?.audioCalls} audio calls!`
                : "Making meaningful connections, one call at a time.",
            icon: <FaPhone className="text-8xl text-emerald-500 mb-6" />,
            color: "from-emerald-950 via-[#001a0f] to-emerald-950",
        },
        pathfinder: {
            title: "Urban Navigator",
            content: data?.stats?.routesSaved > 0 ? `You planned ${data.stats.routesSaved} smart routes using our Navigator.` : "You didn't save any navigation routes this year.",
            subtitle: data?.stats?.routeDistance > 0
                ? `Covering ${data?.stats?.routeDistance}km across ${data?.stats?.routeStops} waypoints!`
                : "Finding the fastest path to your dream property.",
            icon: <FaMapMarkerAlt className="text-8xl text-rose-500 mb-6" />,
            color: "from-rose-950 via-[#1a0005] to-rose-950",
        },
        architect: {
            title: "Financial Architect",
            content: data?.stats?.calculations > 0 ? `You performed ${data.stats.calculations} smart real estate calculations!` : "You didn't run any financial calculations this year.",
            subtitle: "Planning your future with precision.",
            icon: <FaCalculator className="text-8xl text-teal-400 mb-6" />,
            color: "from-teal-950 via-[#001a1a] to-teal-950",
        },
        loans: (() => {
            const applied = data?.stats?.loans || 0;
            const managed = data?.stats?.loansManagedInYear || 0;
            let content;
            let subtitle;
            if (applied > 0) {
                content = `You applied for ${applied} rental loan${applied === 1 ? '' : 's'} this year to manage your cash flow.`;
                subtitle = managed > applied
                    ? `Managing ${managed} total rental loan${managed === 1 ? '' : 's'} during ${year}.`
                    : "Empowering your move with financial flexibility.";
            } else if (managed > 0) {
                content = `You managed ${managed} ongoing rental loan${managed === 1 ? '' : 's'} during ${year}.`;
                subtitle = "Carried forward from an earlier contract — stay on top of your EMIs.";
            } else {
                content = "You didn't apply for or manage any rental loans this year.";
                subtitle = "Empowering your move with financial flexibility.";
            }
            return {
                title: "Smart Finance",
                content,
                subtitle,
                icon: <FaCoins className="text-8xl text-green-500 mb-6" />,
                color: "from-green-950 via-[#051a00] to-green-950",
            };
        })(),
        reminders: (() => {
            const total = data?.stats?.remindersTotal || 0;
            const completed = data?.stats?.remindersCompleted || 0;
            const active = data?.stats?.remindersActive || 0;
            const cancelled = data?.stats?.remindersCancelled || 0;
            let content;
            let subtitle;
            if (total > 0) {
                content = `You scheduled ${total} SetuAI task reminder${total === 1 ? '' : 's'} (${completed} completed / sent)!`;
                subtitle = active > 0
                    ? `${active} active alert${active === 1 ? '' : 's'} queued${cancelled > 0 ? ` • ${cancelled} cancelled` : ''}.`
                    : cancelled > 0
                        ? `${cancelled} cancelled alert${cancelled === 1 ? '' : 's'} — staying sharp on what matters.`
                        : "Never missed a property follow-up or deadline.";
            } else {
                content = "You didn't schedule any SetuAI task reminders this year.";
                subtitle = "Ask SetuAI anytime to set property follow-up alerts!";
            }
            return {
                title: "Smart Planner",
                content,
                subtitle,
                icon: <FaBell className="text-8xl text-amber-400 mb-6" />,
                color: "from-amber-950 via-[#1a0f00] to-amber-950",
            };
        })(),
        networker: {
            title: "Community Growth",
            content: data?.stats?.referrals > 0 ? `You introduced ${data.stats.referrals} new members to UrbanSetu!` : "You didn't refer any new members this year.",
            subtitle: "The community grows stronger through you.",
            icon: <FaUsers className="text-8xl text-pink-400 mb-6" />,
            color: "from-pink-950 via-[#1a000d] to-pink-950",
        },
        digital: (() => {
            const prompts = data?.stats?.aiQuestions ?? data?.stats?.aiMessages ?? 0;
            const searches = data?.stats?.savedSearches || 0;
            const notifs = data?.stats?.notifications || 0;
            let content;
            if (prompts > 0 && searches > 0) {
                content = `You asked our AI assistant ${prompts} question${prompts === 1 ? '' : 's'} and tracked ${searches} specific market${searches === 1 ? '' : 's'}.`;
            } else if (prompts > 0) {
                content = `You asked SetuAI ${prompts} question${prompts === 1 ? '' : 's'} to power your property decisions!`;
            } else if (searches > 0) {
                content = `You tracked ${searches} tailored market search${searches === 1 ? '' : 'es'} this year!`;
            } else {
                content = "You didn't interact with SetuAI or save searches this year.";
            }
            return {
                title: "Digital Footprint",
                content,
                subtitle: notifs > 0 ? `Stayed connected with ${notifs} smart notification${notifs === 1 ? '' : 's'}.` : "Notifications were quiet for your account.",
                icon: <FaRobot className="text-8xl text-violet-400 mb-6" />,
                color: "from-violet-950 via-[#0a001a] to-violet-950",
            };
        })(),
        persona: {
            title: `Your ${year} Identity`,
            content: data?.personality?.type || "The Urban Resident",
            subtitle: data?.personality?.desc || "A visionary hunter of perfect spaces.",
            tags: Array.isArray(data?.personality?.tags) ? data.personality.tags : [],
            icon: <FaRocket className="text-8xl text-green-400 mb-6" />,
            color: "from-green-950 via-[#001a0a] to-green-950",
            highlight: true
        },
        ...newYearSlide,
        outro: {
            title: `Next Stop: ${nextYear}`,
            content: `Thanks for building ${year} with UrbanSetu.`,
            icon: <FaFlag className="text-8xl text-white mb-6" />,
            color: "from-[#0f172a] via-[#1e293b] to-[#0f172a]",
            outro: true
        }
    };

    const slides = Object.entries(slideContent).map(([key, val]) => ({ id: key, ...val }));

    const nextSlide = () => {
        if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
        }
        if (fullscreenBlockedRef.current) {
            fullscreenBlockedRef.current = false;
            requestReviewFullscreen();
        }
        setCurrentSlide(prev => (prev < slides.length - 1 ? prev + 1 : prev));
    };

    const prevSlide = () => {
        if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
        }
        if (fullscreenBlockedRef.current) {
            fullscreenBlockedRef.current = false;
            requestReviewFullscreen();
        }
        setCurrentSlide(prev => (prev > 0 ? prev - 1 : prev));
    };

    const rewatchFromStart = useCallback((e) => {
        e?.stopPropagation();
        if (fullscreenBlockedRef.current) {
            fullscreenBlockedRef.current = false;
            requestReviewFullscreen();
        }
        slideElapsedRef.current = 0;
        setSlideProgress(0);
        setCurrentSlide(0);
        if (audioRef.current) {
            try {
                audioRef.current.currentTime = 0;
                if (!isMutedRef.current) {
                    audioRef.current.play().catch(() => {});
                }
            } catch {
                // Ignore audio seek errors
            }
        }
    }, [requestReviewFullscreen]);

    // Reset slide elapsed clock & progress whenever the active slide changes
    useEffect(() => {
        slideElapsedRef.current = 0;
        setSlideProgress(0);
    }, [currentSlide]);

    // Single-source-of-truth auto-advance timer (prevents double-advance skipping every other slide)
    useEffect(() => {
        if (!isReviewAvailable || isHolding || isDownloading || isUploading || isShareOpen) return;

        const slideDurationMs = 6000;
        const tickMs = 50;
        let lastTick = performance.now();

        const interval = setInterval(() => {
            const now = performance.now();
            slideElapsedRef.current += now - lastTick;
            lastTick = now;

            const pct = Math.min(100, (slideElapsedRef.current / slideDurationMs) * 100);
            if (pct >= 100) {
                clearInterval(interval);
                if (currentSlide < slides.length - 1) {
                    slideElapsedRef.current = 0;
                    setSlideProgress(0);
                    setCurrentSlide(prev => (prev < slides.length - 1 ? prev + 1 : prev));
                } else {
                    setSlideProgress(100);
                }
            } else {
                setSlideProgress(pct);
            }
        }, tickMs);

        return () => clearInterval(interval);
    }, [isReviewAvailable, isHolding, isDownloading, isUploading, isShareOpen, currentSlide, slides.length]);

    const toggleMute = (e) => {
        e?.stopPropagation();
        setIsMuted(prev => !prev);
    };

    // Keyboard shortcuts: Left/Right slides, M mute, F fullscreen
    useEffect(() => {
        if (!isReviewAvailable) return;
        const handleKeyDown = (e) => {
            if (isShareOpen) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const tagName = document.activeElement?.tagName;
            if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') return;

            if (e.key === 'ArrowRight') {
                e.preventDefault();
                setCurrentSlide(prev => (prev < slides.length - 1 ? prev + 1 : prev));
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setCurrentSlide(prev => (prev > 0 ? prev - 1 : prev));
            } else if (e.key === 'm' || e.key === 'M') {
                setIsMuted(prev => !prev);
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                toggleReviewFullscreen();
            } else if (e.key === 'r' || e.key === 'R') {
                e.preventDefault();
                rewatchFromStart();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isReviewAvailable, isShareOpen, slides.length, toggleReviewFullscreen, rewatchFromStart]);

    const captureSlideCanvas = useCallback(async (slide) => {
        return renderYearInReviewSlideToCanvas({
            slide,
            username: currentUser?.username || '',
            year,
            iconContainer: iconCaptureRef.current,
        });
    }, [currentUser?.username, year]);

    const handleShare = async (e) => {
        e?.stopPropagation();
        if (!flashbackRef.current || isUploading) return;

        const slideId = currentData?.id || `slide_${currentSlide}`;
        const contentHash = computeSlideContentHash(currentData, currentUser?.username || '', year);
        const roleScope = isAdmin ? 'admin' : 'user';
        const userScope = currentUser?._id || currentUser?.id || 'me';
        const slideKey = `yir:${userScope}:${year}:${roleScope}:${slideId}:${contentHash}`;

        const persistShareUrl = (embedUrl) => {
            cachedShareUrlsRef.current[slideKey] = embedUrl;
            try {
                localStorage.setItem(`yir_shares_${year}`, JSON.stringify(cachedShareUrlsRef.current));
            } catch {
                // Ignore localStorage quota failures
            }
        };

        const cachedEmbedUrl = cachedShareUrlsRef.current[slideKey];
        if (cachedEmbedUrl) {
            setShareUrl(cachedEmbedUrl);
            setIsShareOpen(true);
            return;
        }

        const shareTitle = `${currentUser?.username ? `${currentUser.username}'s ` : ''}UrbanSetu ${year} Flashback`;

        setIsUploading(true);
        setShareUrl('');
        try {
            const canvas = await captureSlideCanvas(currentData);

            const base64Image = canvas.toDataURL('image/png');
            setIsShareOpen(true);

            const res = await authenticatedFetch(`${API_BASE_URL}/api/year-in-review/upload`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    image: base64Image,
                    year,
                    title: shareTitle,
                    slideId,
                    isAdmin,
                    contentHash
                }),
            });

            const json = await res.json();
            if (res.ok && json?.token) {
                const embedUrl = `${window.location.origin}/i/${json.token}`;
                persistShareUrl(embedUrl);
                setShareUrl(embedUrl);
            } else if (res.ok && json?.imageUrl) {
                const shareRes = await authenticatedFetch(`${API_BASE_URL}/api/image/share`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ imageUrl: json.imageUrl, title: shareTitle })
                });
                const shareJson = await shareRes.json().catch(() => ({}));
                if (shareRes.ok && shareJson?.token) {
                    const embedUrl = `${window.location.origin}/i/${shareJson.token}`;
                    persistShareUrl(embedUrl);
                    setShareUrl(embedUrl);
                } else {
                    toast.error('Failed to generate embed share link.');
                    setShareUrl(null);
                }
            } else {
                toast.error('Failed to upload flashback image.');
                setShareUrl(null);
            }
        } catch (error) {
            console.error('Share upload failed:', error);
            toast.error('Failed to generate share link. Please try again.');
            setShareUrl(null);
            setIsShareOpen(true);
        } finally {
            setIsUploading(false);
        }
    };

    const downloadFlashback = async () => {
        if (!currentData) return;
        setIsDownloading(true);
        try {
            const canvas = await captureSlideCanvas(currentData);
            const link = document.createElement('a');
            link.download = `UrbanSetu_Flashback_${year}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            toast.success('Flashback saved to gallery! ✨');
        } catch (error) {
            console.error('Download failed:', error);
            toast.error('Download failed. Please try again.');
        } finally {
            setIsDownloading(false);
        }
    };

    if (loading) {
        return (
            <div className="fixed inset-0 z-[1000] bg-[#0f172a] flex items-center justify-center text-white p-6">
                <div className="flex flex-col items-center justify-center gap-6 max-w-md w-full">
                    <UrbanSetuSpinner size="xl" isBright={true} />
                    <h2 className="text-2xl md:text-3xl font-black tracking-[0.2em] uppercase bg-gradient-to-r from-indigo-400 via-blue-400 to-purple-400 bg-clip-text text-transparent animate-pulse text-center">
                        Reliving {year}
                    </h2>
                </div>
            </div>
        );
    }

    const currentData = slides[currentSlide];

    if (!loading && (error || !hasData)) {
        const isFuture = parseInt(year) > new Date().getFullYear();
        const isInvalidToken = errorCode === 'INVALID_REVIEW_TOKEN';
        // If the error suggests it's just not ready yet (time based), use a "Coming Soon" vibe
        const isPending = error && (error.includes("prepared") || error.includes("Not Ready"));
        const isBeforeTime = error && error.includes("member");

        return (
            <div className={`fixed inset-0 z-[1000] bg-[#0f172a] text-white flex flex-col items-center justify-center p-10 text-center font-inter`}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="max-w-md"
                >
                    <div className="w-24 h-24 bg-white/5 rounded-3xl flex items-center justify-center mb-8 mx-auto border border-white/10">
                        {isInvalidToken ? <FaShieldAlt className="text-4xl text-red-400 opacity-70" /> : (isFuture || isPending ? <FaRocket className="text-4xl text-blue-400 opacity-50" /> : (isBeforeTime ? <FaCalendarAlt className="text-4xl text-orange-400 opacity-50" /> : <FaMagic className="text-4xl text-indigo-400 opacity-50" />))}
                    </div>
                    <h1 className="text-4xl font-black mb-4 tracking-tighter">
                        {isInvalidToken ? "Invalid Flashback Link" : (isFuture ? "Mission to the Future?" : (isPending ? "Coming Soon" : (isBeforeTime ? "Before Your Time" : `Quiet Year in ${year}`)))}
                    </h1>
                    <p className="text-white/60 mb-10 leading-relaxed font-medium">
                        {error || (isFuture
                            ? "The future hasn't been written yet. Start your journey today to see it here next year!"
                            : (data?.isCurrentYear
                                ? "Your journey for this year has just begun. Start exploring properties to build your flashback!"
                                : `We couldn't find any memory for ${year}. It looks like you didn't interact with UrbanSetu much during this time.`))}
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                        {isInvalidToken && (
                            <button
                                onClick={() => navigate(isAdmin ? `/admin/year/${year}` : `/user/year/${year}`, { replace: true })}
                                className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-4 rounded-2xl font-black hover:scale-105 transition-all shadow-xl"
                            >
                                Open My Flashback
                            </button>
                        )}
                        <button
                            onClick={() => navigate(isAdmin ? '/admin' : '/user')}
                            className="bg-white text-gray-900 px-8 py-4 rounded-2xl font-black hover:scale-105 transition-all shadow-xl"
                        >
                            Back to Dashboard
                        </button>
                    </div>
                </motion.div>

                {/* Subtle Branding */}
                <div className="absolute bottom-10 opacity-10 font-black tracking-widest text-xs uppercase">UrbanSetu Flashback</div>
            </div>
        );
    }

    return (
        <div
            ref={flashbackRef}
            onPointerDown={handleHoldStart}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            className={`fixed inset-0 z-[1000] bg-gradient-to-br ${currentData.color} text-white flex flex-col overflow-hidden transition-all duration-1000 font-inter select-none`}
        >
            {/* Dynamic Background Effects */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                <motion.div
                    animate={{ scale: [1, 1.5, 1], x: [0, 100, 0], y: [0, 50, 0], opacity: [0.3, 0.6, 0.3] }}
                    transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                    className="absolute -top-[20%] -left-[20%] w-[70%] h-[70%] bg-blue-500/20 rounded-full blur-[120px]"
                />
                <motion.div
                    animate={{ scale: [1.2, 1, 1.2], x: [0, -100, 0], y: [0, -50, 0], opacity: [0.3, 0.5, 0.3] }}
                    transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
                    className="absolute -bottom-[20%] -right-[20%] w-[70%] h-[70%] bg-indigo-500/20 rounded-full blur-[120px]"
                />
                <motion.div
                    animate={{ scale: [1, 1.3, 1], x: [0, 50, -50, 0], y: [0, -30, 30, 0] }}
                    transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                    className="absolute top-[30%] left-[30%] w-[40%] h-[40%] bg-purple-500/10 rounded-full blur-[90px]"
                />
                {currentData.isNewYear && (
                    <div data-html2canvas-ignore="true" className="absolute inset-0 overflow-hidden pointer-events-none">
                        {NEW_YEAR_SPARKLES.map((sp, i) => (
                            <motion.span
                                key={i}
                                initial={{ opacity: 0, scale: 0.4, y: 0 }}
                                animate={{ opacity: [0, 1, 0.25, 1, 0], scale: [0.4, 1.25, 0.8, 1.15, 0.4], y: [0, -24, -48] }}
                                transition={{ duration: sp.duration, delay: sp.delay, repeat: Infinity, ease: "easeInOut" }}
                                className={`absolute rounded-full ${sp.color} shadow-[0_0_12px_rgba(253,224,71,0.75)]`}
                                style={{ left: sp.left, top: sp.top, width: sp.size, height: sp.size }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Slide Progress */}
            <div data-html2canvas-ignore="true" className="absolute top-0 left-0 right-0 p-4 flex gap-1 z-50">
                {slides.map((_, idx) => (
                    <div key={idx} className="h-1.5 flex-1 bg-white/10 rounded-full overflow-hidden backdrop-blur-md">
                        <div
                            className="h-full bg-white shadow-[0_0_15px_rgba(255,255,255,0.6)] transition-[width] duration-75 ease-linear"
                            style={{ width: idx < currentSlide ? '100%' : idx === currentSlide ? `${slideProgress}%` : '0%' }}
                        />
                    </div>
                ))}
            </div>

            {/* Navigation Areas */}
            <div data-html2canvas-ignore="true" className="absolute inset-0 z-40 flex pointer-events-none">
                <div className="w-[30%] h-full cursor-left-arrow pointer-events-auto" onClick={prevSlide} />
                <div className="w-[70%] h-full cursor-right-arrow pointer-events-auto" onClick={nextSlide} />
            </div>

            {/* Branding Overlay - Premium Style */}
            <div className="absolute inset-0 z-10 flex items-center justify-center opacity-[0.03] pointer-events-none select-none">
                <h1 className="text-[15vw] font-black tracking-tighter uppercase whitespace-nowrap">UrbanSetu</h1>
            </div>

            {/* Header UI */}
            <div data-html2canvas-ignore="true" className="absolute top-7 sm:top-8 right-4 left-4 sm:right-6 sm:left-6 z-[60] flex justify-between items-center pointer-events-none">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 bg-white/10 backdrop-blur-xl border-2 border-white/25 rounded-full flex items-center justify-center shrink-0 overflow-hidden shadow-lg">
                        {currentUser?.avatar && !avatarFailed ? (
                            <img
                                src={currentUser.avatar}
                                alt={currentUser?.username || 'User avatar'}
                                onError={() => setAvatarFailed(true)}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="font-black text-xs text-white">
                                {currentUser?.username ? currentUser.username.slice(0, 2).toUpperCase() : 'US'}
                            </span>
                        )}
                    </div>
                    <div className="flex flex-col leading-tight min-w-0">
                        <span className="font-black tracking-[0.2em] text-[10px] sm:text-xs uppercase opacity-75 truncate">
                            UrbanSetu{isAdmin ? (isPersonalAdmin ? ' • Admin' : ' • Root') : ''}
                        </span>
                        {currentUser?.username && (
                            <span className="text-[11px] sm:text-xs font-semibold text-white/95 truncate max-w-[140px] sm:max-w-[240px]">
                                {currentUser.username}
                            </span>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
                    <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={isMuted ? 'Unmute melody' : 'Mute melody'}
                        title={isMuted ? 'Unmute melody (M)' : 'Mute melody (M)'}
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl backdrop-blur-xl flex items-center justify-center transition-all active:scale-95 text-sm sm:text-base"
                    >
                        {isMuted ? <FaVolumeMute className="text-red-300" /> : <FaVolumeUp />}
                    </button>
                    <button
                        type="button"
                        onClick={handleShare}
                        disabled={isUploading}
                        aria-label="Share slide image"
                        title="Share this slide image"
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl backdrop-blur-xl flex items-center justify-center transition-all active:scale-95 disabled:opacity-50 text-sm sm:text-base"
                    >
                        <FaShareAlt className={isUploading ? "animate-pulse" : ""} />
                    </button>
                    <button
                        type="button"
                        onClick={downloadFlashback}
                        disabled={isDownloading}
                        aria-label="Download slide"
                        title="Download slide"
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl backdrop-blur-xl flex items-center justify-center transition-all active:scale-95 disabled:opacity-50 text-sm sm:text-base"
                    >
                        <FaDownload className={isDownloading ? "animate-bounce" : ""} />
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate(isAdmin ? '/admin' : '/user')}
                        aria-label="Close Year in Review"
                        title="Close"
                        className="w-9 h-9 sm:w-11 sm:h-11 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl backdrop-blur-xl flex items-center justify-center transition-all active:scale-95 text-sm sm:text-base"
                    >
                        <FaTimes />
                    </button>
                </div>
            </div>

            {/* Main Slide Content */}
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative z-50 pointer-events-none">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentData.id}
                        initial={{ opacity: 0, y: 40, scale: 0.9, filter: "blur(10px)" }}
                        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                        exit={{ opacity: 0, y: -40, scale: 1.1, filter: "blur(15px)" }}
                        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                        className="max-w-3xl w-full pointer-events-auto"
                    >
                        <motion.div
                            animate={{ y: [0, -15, 0] }}
                            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                            className="inline-block"
                        >
                            {currentData.icon}
                        </motion.div>

                        <motion.div
                            initial={{ opacity: 0, tracking: "0.5em" }}
                            animate={{ opacity: 1, tracking: "0.15em" }}
                            transition={{ delay: 0.3 }}
                            className="text-[10px] md:text-xs font-black uppercase text-indigo-400 mb-4 block"
                        >
                            {currentData.subtitle}
                        </motion.div>

                        <h2 className={`text-6xl md:text-8xl font-black mb-8 leading-[0.9] tracking-tighter ${currentData.highlight ? 'bg-gradient-to-br from-yellow-300 via-orange-400 to-indigo-400 bg-clip-text text-transparent drop-shadow-lg' : 'text-white'}`}>
                            {currentData.title}
                        </h2>

                        <p className="text-xl md:text-3xl font-medium text-indigo-100/80 max-w-xl mx-auto leading-relaxed">
                            {currentData.content}
                        </p>

                        {Array.isArray(currentData.tags) && currentData.tags.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.45 }}
                                className="mt-6 flex flex-wrap items-center justify-center gap-2"
                            >
                                {currentData.tags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="px-3.5 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-white/10 border border-white/20 text-indigo-100 backdrop-blur-md"
                                    >
                                        {tag}
                                    </span>
                                ))}
                            </motion.div>
                        )}

                        {currentData.outro && (
                            <motion.div
                                data-html2canvas-ignore="true"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 1.2 }}
                                className="mt-12 flex flex-col items-center gap-4"
                            >
                                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                                    <button
                                        onClick={handleShare}
                                        disabled={isUploading}
                                        className="flex items-center justify-center gap-3 bg-white text-gray-900 px-8 py-4 rounded-2xl font-black text-lg hover:scale-105 active:scale-95 transition-all shadow-2xl disabled:opacity-50 w-full sm:w-auto"
                                    >
                                        {isUploading ? (
                                            <>
                                                <UrbanSetuSpinner size="sm" />
                                                Preparing...
                                            </>
                                        ) : (
                                            <>
                                                <FaCloud className="animate-pulse" /> Cloud Share
                                            </>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={rewatchFromStart}
                                        title="Rewatch from start (R)"
                                        className="flex items-center justify-center gap-2.5 bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-xl text-white px-8 py-4 rounded-2xl font-bold text-lg hover:scale-105 active:scale-95 transition-all shadow-xl w-full sm:w-auto"
                                    >
                                        <FaRedo className="text-sm" /> Rewatch from Start
                                    </button>
                                </div>
                                <button onClick={() => navigate(isAdmin ? '/admin' : '/user')} className="text-white/50 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors pt-1 pb-4">Back to Dashboard</button>
                            </motion.div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Footer / User Attribution (included in shared/downloaded images) */}
            <div className="absolute bottom-10 left-0 right-0 flex justify-center items-center flex-col gap-2 z-50 pointer-events-none">
                <p className="text-[10px] font-black tracking-widest uppercase opacity-40 px-4 text-center">
                    {currentUser?.username ? `${currentUser.username} • ` : ''}Verified Story • {year}
                </p>
                <div data-html2canvas-ignore="true" className="flex gap-1.5">
                    {slides.map((_, idx) => (
                        <div key={idx} className={`h-1 rounded-full transition-all duration-500 ${idx === currentSlide ? 'bg-indigo-400 w-10' : 'bg-white/10 w-2'}`} />
                    ))}
                </div>
            </div>

            {/* Social Share Panel Overlay */}
            <SocialSharePanel
                isOpen={isShareOpen}
                onClose={() => setIsShareOpen(false)}
                url={shareUrl}
                isLoading={isUploading}
                title={`My UrbanSetu Flashback ${year}`}
                description={isAdmin
                    ? `UrbanSetu ${year} Leadership Recap — "${data?.personality?.type || 'The Urban Architect'}". Check out our platform milestones!`
                    : `I explored ${data?.stats?.views || 0} properties and my ${year} persona is "${data?.personality?.type || 'The Urban Resident'}"! Check out your own flashback at UrbanSetu.`
                }
            />

            {/* Hidden Icon Snapshot Source for crisp SVG extraction */}
            <div
                ref={iconCaptureRef}
                aria-hidden="true"
                style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}
            >
                {currentData.icon}
            </div>

            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&display=swap');
        .font-inter { font-family: 'Inter', sans-serif; }
        .cursor-left-arrow { cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m15 18-6-6 6-6'/%3E%3C/svg%3E"), auto; }
        .cursor-right-arrow { cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m9 18 6-6-6-6'/%3E%3C/svg%3E"), auto; }
      `}</style>
        </div>
    );
};

export default YearInReview;
