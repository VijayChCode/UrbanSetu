import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { authenticatedFetch } from '../utils/auth';
import { fetchBlobWithProgress } from '../utils/downloadProgress';
import { toast } from 'react-toastify';
import {
  FaTimes,
  FaChevronLeft,
  FaChevronRight,
  FaAngleDoubleLeft,
  FaAngleDoubleRight,
  FaPlay,
  FaPause,
  FaSync,
  FaVolumeUp,
  FaVolumeDown,
  FaVolumeMute,
  FaExpand,
  FaCompress,
  FaSearchPlus,
  FaSearchMinus,
  FaUndo,
  FaDownload,
  FaCog,
  FaTachometerAlt,
  FaTimesCircle,
  FaSun,
  FaClone,
  FaWindowRestore,
  FaTrashAlt,
  FaShareAlt,
  FaRedo,
  FaWifi,
  FaLink,
  FaCode,
  FaInfoCircle,
  FaTools,
  FaChartLine,
  FaHistory,
  FaInfinity,
  FaExclamationTriangle,
  FaCommentAlt,
  FaVideo,
  FaVolumeUp as FaVolumeIcon,
  FaClosedCaptioning,
  FaCheckCircle,
  FaKeyboard
} from 'react-icons/fa';

import SocialSharePanel from './SocialSharePanel';
import UrbanSetuSpinner from './UrbanSetuSpinner';
import { clampVideoStartTime, parseVideoTimestamp } from '../utils/videoTime';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const extractRawVideoUrl = (rawItem) => {
  if (!rawItem) return '';
  const url = typeof rawItem === 'string' ? rawItem : (rawItem?.url || rawItem?.videoUrl || rawItem?.src || '');
  return typeof url === 'string' ? url : '';
};

const VideoPreview = ({
  isOpen,
  onClose,
  videos = [],
  initialIndex = 0,
  initialTime = 0,
  listingId = null,
  onMiniModeChange = null,
  onPlaybackChange = null,
  playerActionsRef = null
}) => {
  const parsedInitialTime = parseVideoTimestamp(initialTime);
  // Playback States
  const [currentIndex, setCurrentIndex] = useState(initialIndex || 0);
  const [retryId, setRetryId] = useState(0); // For network recovery/retries
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loadedProgress, setLoadedProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMiniMode, setIsMiniMode] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const durationPollRef = useRef(null);

  const [playbackRate, setPlaybackRate] = useState(1);
  const [brightness, setBrightness] = useState(1);

  // View States
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [autoScale, setAutoScale] = useState(1);
  const [videoBlobUrl, setVideoBlobUrl] = useState(null); // State for Blob URL
  const speedMenuRef = useRef(null);
  const [shareUrl, setShareUrl] = useState(null);
  const [isGeneratingShare, setIsGeneratingShare] = useState(false);
  const [cachedShares, setCachedShares] = useState({});

  // Transform States
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isEnded, setIsEnded] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isOnlineRecently, setIsOnlineRecently] = useState(false);
  const [isManualRetrying, setIsManualRetrying] = useState(false);
  const [showRetryButton, setShowRetryButton] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [zoomMessage, setZoomMessage] = useState(null);
  const zoomTimeoutRef = useRef(null);
  const [isSpeeding, setIsSpeeding] = useState(false);
  const [speedIndicator, setSpeedIndicator] = useState(null);
  const speedIndicatorTimeoutRef = useRef(null);
  const [seekFeedback, setSeekFeedback] = useState(null); // 'forward' | 'rewind' | null
  const [seekLabel, setSeekLabel] = useState('');          // e.g. '+5s', '+10s'
  const lastTapRef = useRef(0);

  // YouTube-style cumulative seek refs
  const seekAccumRef = useRef(0);           // accumulated seconds pending
  const seekSideRef = useRef(null);         // 'left' | 'right' | null
  const seekDebounceTimerRef = useRef(null);

  // Mini Mode States
  const [miniPosition, setMiniPosition] = useState({ x: 20, y: 20 }); // Position from bottom-right (initially) is handled via CSS, but for dragging we might need absolute coords. Let's stick to fixed positioning.
  // Actually, for dragging, "fixed" with top/left is easier.
  // Let's toggle: when entering mini mode, set initial Top/Left based on window size.
  const [miniSize, setMiniSize] = useState({ width: 320, height: 192 }); // Default 16:9
  const isMiniDraggingRef = useRef(false);
  const miniDragStartRef = useRef({ x: 0, y: 0 }); // Mouse/Touch start
  const miniStartPosRef = useRef({ x: 0, y: 0 }); // Element Left/Top start
  const [isOverTrash, setIsOverTrash] = useState(false); // New state for Trash Hover
  const [isTrashClosing, setIsTrashClosing] = useState(false); // State to delay close for animation

  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const controlsTimeoutRef = useRef(null);
  const singleClickTimeoutRef = useRef(null);
  const speedTimeoutRef = useRef(null);
  const originalSpeedRef = useRef(1);
  const isSpeedingRef = useRef(false);
  const ignoreClickRef = useRef(false);
  const justClickedRef = useRef(false);
  const isTouchRef = useRef(false);
  const touchStartRef = useRef({ time: 0, x: 0, y: 0 });
  const wasPlayingRef = useRef(false);
  const hasMovedRef = useRef(false);
  const pinchStartDistRef = useRef(null);
  const pinchStartScaleRef = useRef(1);
  const lastDragRef = useRef({ x: 0, y: 0 });
  const gestureRef = useRef({ type: null, startY: 0, startVal: 0 });
  const gestureTimeoutRef = useRef(null);
  const autoplayMutedRef = useRef(false);
  const twoFingerTapRef = useRef({ active: false, startTime: 0, moved: false });
  const [activeGesture, setActiveGesture] = useState(null);
  const checkIsMobileDevice = () => {
    if (typeof window === 'undefined') return false;
    const isTouch = 'ontouchstart' in window || (navigator.maxTouchPoints != null && navigator.maxTouchPoints > 0);
    const isLandscapeMobile = window.innerHeight < 500 && window.innerWidth < 1024;
    return Boolean(window.innerWidth < 768 || isLandscapeMobile || isTouch);
  };
  const [isMobile, setIsMobile] = useState(checkIsMobileDevice);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isAnimatingSwipe, setIsAnimatingSwipe] = useState(false);

  // Custom Context Menu & Advanced States
  const [contextMenu, setContextMenu] = useState({ show: false, x: 0, y: 0 });
  const [copiedKey, setCopiedKey] = useState(null);
  const [downloadState, setDownloadState] = useState('idle'); // 'idle' | 'downloading' | 'completed'
  const [downloadProgress, setDownloadProgress] = useState({ percent: null, loaded: 0, total: 0 });
  const [isLooping, setIsLooping] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showRemainingTime, setShowRemainingTime] = useState(false);
  const [isVolumeHovered, setIsVolumeHovered] = useState(false);
  const [isBottomControlsHovered, setIsBottomControlsHovered] = useState(false);
  const [showAboutPlayer, setShowAboutPlayer] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportIssueType, setReportIssueType] = useState(null);
  const [reportingIssue, setReportingIssue] = useState(false);
  const [isReported, setIsReported] = useState(false);
  const contextMenuRef = useRef(null);

  // Preview Thumbnail States
  const [previewTime, setPreviewTime] = useState(0);
  const [previewPos, setPreviewPos] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(true);
  const [previewImgError, setPreviewImgError] = useState(false);
  const [previewVideoError, setPreviewVideoError] = useState(false);
  const previewVideoRef = useRef(null);
  const abortControllerRef = useRef(null);
  const savedTimeRef = useRef(0);
  const isRecoveringRef = useRef(false);
  const pendingInitialSeekRef = useRef(null);
  const initialSeekTargetRef = useRef(null);
  const isInitialSeekingRef = useRef(false);
  const initialSeekRetryCountRef = useRef(0);
  const hasSwitchedVideoRef = useRef(false);
  const prevInitialTimeRef = useRef(parsedInitialTime);
  const wasOpenForInitialTimeRef = useRef(false);
  const [isInitialSeekSettled, setIsInitialSeekSettled] = useState(() => !(isOpen && parsedInitialTime > 0));
  const [forceWakePlayback, setForceWakePlayback] = useState(false);
  const seekBarRef = useRef(null);
  const isSeekingRef = useRef(false);
  const seekWasPlayingRef = useRef(false);
  const actionsLatestRef = useRef({ toggleMiniMode: null, togglePlay: null });

  const switchVideoIndex = (updater) => {
    hasSwitchedVideoRef.current = true;
    setCurrentIndex(updater);
  };

  const applyInitialSeekIfReady = (videoEl) => {
    if (!videoEl || pendingInitialSeekRef.current === null) return false;
    const requested = pendingInitialSeekRef.current;
    if (!Number.isFinite(requested) || requested <= 0) {
      pendingInitialSeekRef.current = null;
      initialSeekTargetRef.current = null;
      isInitialSeekingRef.current = false;
      setIsInitialSeekSettled(true);
      return true;
    }

    const d = videoEl.duration;
    let resolvedDuration = Number.isFinite(d) && d > 0 ? d : null;
    if (resolvedDuration === null && videoEl.seekable && videoEl.seekable.length > 0) {
      const seekableEnd = videoEl.seekable.end(videoEl.seekable.length - 1);
      if (Number.isFinite(seekableEnd) && seekableEnd > 0) {
        resolvedDuration = seekableEnd;
      }
    }

    if (resolvedDuration === null) {
      return false;
    }

    const target = clampVideoStartTime(requested, resolvedDuration);
    pendingInitialSeekRef.current = null;

    if (target <= 0) {
      initialSeekTargetRef.current = null;
      isInitialSeekingRef.current = false;
      setIsInitialSeekSettled(true);
      return true;
    }

    initialSeekTargetRef.current = target;
    isInitialSeekingRef.current = true;
    savedTimeRef.current = target;
    setCurrentTime(target);
    setProgress((target / resolvedDuration) * 100);

    if (Math.abs((videoEl.currentTime || 0) - target) <= 0.25) {
      isInitialSeekingRef.current = false;
      initialSeekTargetRef.current = null;
      setIsInitialSeekSettled(true);
      return true;
    }

    try {
      videoEl.currentTime = target;
    } catch (err) {
      console.warn('Initial seek failed:', err);
      isInitialSeekingRef.current = false;
      initialSeekTargetRef.current = null;
      setIsInitialSeekSettled(true);
    }
    return true;
  };

  const syncMediaReadyState = (vid, { clearError = false, allowUnboundedPlay = false } = {}) => {
    const d = vid.duration;
    if (isFinite(d) && d > 0) setDuration(d);

    if (pendingInitialSeekRef.current !== null) {
      applyInitialSeekIfReady(vid);
    }

    if (isInitialSeekingRef.current) {
      if (vid.seeking) {
        return;
      }
      const target = initialSeekTargetRef.current;
      if (target !== null && vid.currentTime < 0.5 && target > 1.5 && initialSeekRetryCountRef.current < 2) {
        initialSeekRetryCountRef.current += 1;
        vid.currentTime = target;
        return;
      }
      isInitialSeekingRef.current = false;
      initialSeekTargetRef.current = null;
      setIsInitialSeekSettled(true);
    } else if (pendingInitialSeekRef.current !== null) {
      if (!allowUnboundedPlay) {
        return;
      }
      if (!isInitialSeekSettled) {
        setForceWakePlayback(true);
        setIsInitialSeekSettled(true);
      }
    }

    setIsLoading(false);
    if (clearError) {
      setHasError(false);
    }
    setIsManualRetrying(false);

    // Restore saved position after network recovery
    if (isRecoveringRef.current && savedTimeRef.current > 0 && isFinite(d)) {
      vid.currentTime = Math.min(savedTimeRef.current, d);
      isRecoveringRef.current = false;
    }
  };

  // Helper to optimize Cloudinary URLs
  const optimizeVideoUrl = (rawItem) => {
    const url = extractRawVideoUrl(rawItem);
    if (!url) return '';
    // Check if it's a Cloudinary URL
    if (url.includes('cloudinary.com') && url.includes('/upload/')) {
      let newUrl = url;
      // NOTE: Using 'q_auto:best' to get best quality 
      // which occur during high-quality on-the-fly generation and break seamless playback.
      if (!newUrl.includes('q_auto')) {
        newUrl = newUrl.replace('/upload/', '/upload/q_auto:best/');
      }
      return newUrl;
    }
    return url;
  };
  // NEW: Helper to get image thumbnail at specific time for Cloudinary
  const getThumbnailUrl = (rawItem, time) => {
    const url = extractRawVideoUrl(rawItem);
    if (!url || !url.includes('cloudinary.com')) return null;

    // Replace extension with .jpg and add start offset (so_) transformation
    // We use w_320 to keep it very light
    const timeInSec = Math.floor(time || 0);
    return url
      .replace(/\/v\d+\//, '/') // Remove version for cleaner transform
      .replace('/upload/', `/upload/so_${timeInSec},w_320,f_auto,q_auto/`)
      .replace(/\.[^/.]+$/, '.jpg');
  };

  const currentVideoUrl = optimizeVideoUrl(videos[currentIndex]);

  // Loading Delay for Retry Button
  useEffect(() => {
    let timeout;
    if (isLoading) {
      // Only show retry button if loading takes more than 6 seconds
      timeout = setTimeout(() => {
        setShowRetryButton(true);
      }, 6000);
    } else {
      setShowRetryButton(false);
      setIsManualRetrying(false);
    }
    return () => clearTimeout(timeout);
  }, [isLoading]);



  // Sync currentIndex with initialIndex only on OPEN
  useEffect(() => {
    if (isOpen) {
      hasSwitchedVideoRef.current = false;
      setCurrentIndex(initialIndex || 0);
    }
  }, [isOpen, initialIndex]);

  // Main Reset & Cleanup Effect - runs on Open or Index Change
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = isMiniMode ? '' : 'hidden';

      // Pause all active audio elements across the page when video preview opens
      document.querySelectorAll('audio').forEach(audioEl => {
        if (!audioEl.paused) {
          audioEl.pause();
        }
      });

      const shouldApplyInitial = !hasSwitchedVideoRef.current && currentIndex === (initialIndex || 0) && parsedInitialTime > 0;
      const startAt = shouldApplyInitial ? parsedInitialTime : 0;

      // Reset playback states
      setIsLoading(true);
      setHasError(false);
      setIsPlaying(true);
      setDuration(0);
      setCurrentTime(startAt);
      setVideoBlobUrl(null);

      setProgress(0);
      setLoadedProgress(0);
      savedTimeRef.current = startAt;
      isRecoveringRef.current = false;
      pendingInitialSeekRef.current = startAt > 0 ? startAt : null;
      initialSeekTargetRef.current = null;
      isInitialSeekingRef.current = false;
      initialSeekRetryCountRef.current = 0;
      setIsInitialSeekSettled(startAt <= 0);
      setForceWakePlayback(false);
      setScale(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
      setPlaybackRate(1);
      setIsSpeeding(false);
      setSpeedIndicator(null);
      setShowControls(true);
      setShowSettings(false);
      setShowCloseConfirm(false);
      setIsEnded(false);
      setIsOffline(!navigator.onLine);
      setIsOnlineRecently(false);
      setIsManualRetrying(false);
      setPreviewImgError(false);
      setPreviewVideoError(false);
    } else {
      document.body.style.overflow = '';
      hasSwitchedVideoRef.current = false;
      pendingInitialSeekRef.current = null;
      initialSeekTargetRef.current = null;
      isInitialSeekingRef.current = false;
      initialSeekRetryCountRef.current = 0;
      setIsInitialSeekSettled(true);
      setForceWakePlayback(false);
      setIsPlaying(false);
      setIsMiniMode(false);
      setMiniSize({ width: 320, height: 192 });
      setShowAboutPlayer(false);
      setShowShortcutsModal(false);
      setVideoBlobUrl(null);
      setIsSpeeding(false);
      setSpeedIndicator(null);
      setContextMenu({ show: false, x: 0, y: 0 });
    }
    return () => {
      document.body.style.overflow = '';
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (speedIndicatorTimeoutRef.current) clearTimeout(speedIndicatorTimeoutRef.current);
      if (durationPollRef.current) {
        clearInterval(durationPollRef.current);
        durationPollRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }
    };
  }, [isOpen, currentIndex]);

  // Handle dynamic initialTime prop updates while the player is already open
  useEffect(() => {
    if (!isOpen) {
      wasOpenForInitialTimeRef.current = false;
      prevInitialTimeRef.current = parsedInitialTime;
      return;
    }

    if (!wasOpenForInitialTimeRef.current) {
      wasOpenForInitialTimeRef.current = true;
      prevInitialTimeRef.current = parsedInitialTime;
      return;
    }

    if (parsedInitialTime === prevInitialTimeRef.current) return;
    prevInitialTimeRef.current = parsedInitialTime;
    initialSeekRetryCountRef.current = 0;
    isRecoveringRef.current = false;
    setIsEnded(false);
    setForceWakePlayback(false);

    const vid = videoRef.current;
    if (vid && vid.readyState >= 1) {
      if (parsedInitialTime <= 0) {
        pendingInitialSeekRef.current = null;
        initialSeekTargetRef.current = null;
        isInitialSeekingRef.current = false;
        setIsInitialSeekSettled(true);
        savedTimeRef.current = 0;
        setCurrentTime(0);
        setProgress(0);
        vid.currentTime = 0;
      } else {
        pendingInitialSeekRef.current = parsedInitialTime;
        setIsInitialSeekSettled(false);
        applyInitialSeekIfReady(vid);
      }
    } else {
      pendingInitialSeekRef.current = parsedInitialTime > 0 ? parsedInitialTime : null;
      initialSeekTargetRef.current = null;
      isInitialSeekingRef.current = false;
      savedTimeRef.current = parsedInitialTime;
      setCurrentTime(parsedInitialTime);
      setProgress(0);
      setIsInitialSeekSettled(parsedInitialTime <= 0);
    }
  }, [parsedInitialTime, isOpen]);

  // Safety fallback for mobile Low Power Mode where preload="auto" may defer metadata until play() runs
  useEffect(() => {
    if (!isOpen || !videoBlobUrl || isInitialSeekSettled || forceWakePlayback) return;
    const timer = setTimeout(() => {
      if (pendingInitialSeekRef.current !== null && videoRef.current?.readyState === 0) {
        setForceWakePlayback(true);
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [isOpen, videoBlobUrl, isInitialSeekSettled, forceWakePlayback]);

  // Duration Polling Effect - for streaming videos where duration is initially Infinity/NaN
  // Freshly uploaded Cloudinary videos may not have the moov atom immediately available,
  // so the browser can't determine duration until enough data is buffered.
  useEffect(() => {
    if (durationPollRef.current) {
      clearInterval(durationPollRef.current);
      durationPollRef.current = null;
    }

    if (!isOpen || !videoBlobUrl) return;

    // Only start polling if duration is not yet valid
    if (duration > 0) return;

    let attempts = 0;
    const MAX_ATTEMPTS = 60; // 60 * 500ms = 30 seconds max

    durationPollRef.current = setInterval(() => {
      attempts++;
      if (videoRef.current) {
        const d = videoRef.current.duration;
        if (isFinite(d) && d > 0) {
          setDuration(d);
          applyInitialSeekIfReady(videoRef.current);
          clearInterval(durationPollRef.current);
          durationPollRef.current = null;
          return;
        }
      }
      if (attempts >= MAX_ATTEMPTS) {
        if (pendingInitialSeekRef.current !== null) {
          setForceWakePlayback(true);
          setIsInitialSeekSettled(true);
        }
        clearInterval(durationPollRef.current);
        durationPollRef.current = null;
      }
    }, 500);

    return () => {
      if (durationPollRef.current) {
        clearInterval(durationPollRef.current);
        durationPollRef.current = null;
      }
    };
  }, [isOpen, videoBlobUrl, duration]);

  // Fetch Blob Effect
  useEffect(() => {
    let active = true;
    let objectUrl = null;

    const loadVideo = async () => {
      if (!isOpen) return;

      if (!currentVideoUrl || typeof currentVideoUrl !== 'string' || !currentVideoUrl.trim()) {
        if (active) {
          setHasError(true);
          setIsLoading(false);
          setIsPlaying(false);
        }
        return;
      }

      // If already a blob (local preview) OR a Cloudinary URL, use it directly to enable browser streaming
      if (currentVideoUrl.startsWith('blob:') || currentVideoUrl.includes('cloudinary.com')) {
        setVideoBlobUrl(currentVideoUrl);
        return;
      }

      try {
        setIsLoading(true);
        // USE standard fetch for Cloudinary to avoid CORS 'credentials/wildcard' issues
        const isCloudinary = currentVideoUrl.includes('cloudinary.com');
        const response = isCloudinary
          ? await fetch(currentVideoUrl)
          : await authenticatedFetch(currentVideoUrl);

        if (!response.ok) throw new Error('Network response was not ok');
        const blob = await response.blob();

        if (active) {
          objectUrl = URL.createObjectURL(blob);
          setVideoBlobUrl(objectUrl);
        }
      } catch (err) {
        console.error("Failed to load video blob:", err);
        if (active) {
          if (currentVideoUrl.startsWith('http://') || currentVideoUrl.startsWith('https://')) {
            setVideoBlobUrl(currentVideoUrl);
          } else {
            setHasError(true);
            setIsLoading(false);
            setIsPlaying(false);
          }
        }
      }
    };

    if (isOpen) {
      loadVideo();
    }

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [currentVideoUrl, isOpen, retryId]);

  // Keyboard Shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (
        e.target &&
        (e.target.tagName === 'INPUT' ||
         e.target.tagName === 'TEXTAREA' ||
         e.target.isContentEditable)
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ': // Space - Play/Pause
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'm': // Mute
          e.preventDefault();
          setVolume(v => (v === 0 ? 1 : 0));
          break;
        case 'arrowright': // Forward 5s or Next video
        case 'l': // +10s
          e.preventDefault();
          if ((hasError && !isPlaying && videos.length > 1 && e.key.toLowerCase() === 'arrowright') || (scale === 1 && videos.length > 1 && e.ctrlKey)) {
            setHasError(false);
            setIsLoading(true);
            switchVideoIndex(prev => prev < videos.length - 1 ? prev + 1 : 0);
          } else if (videoRef.current) {
            const seekTime = e.key.toLowerCase() === 'arrowright' ? 5 : 10;
            handleSeek(seekTime);
          }
          break;
        case 'arrowleft': // Rewind 5s or Prev video
        case 'j': // -10s
          e.preventDefault();
          if ((hasError && !isPlaying && videos.length > 1 && e.key.toLowerCase() === 'arrowleft') || (scale === 1 && videos.length > 1 && e.ctrlKey)) {
            setHasError(false);
            setIsLoading(true);
            switchVideoIndex(prev => prev > 0 ? prev - 1 : videos.length - 1);
          } else if (videoRef.current) {
            const seekTime = e.key.toLowerCase() === 'arrowleft' ? -5 : -10;
            handleSeek(seekTime);
          }
          break;
        case 'arrowup': // Volume Up or Pan Up
          e.preventDefault();
          if (scale > 1) {
            setPosition(p => ({ ...p, y: p.y + 20 }));
          } else {
            setVolume(v => {
              const newVal = Math.min(v + 0.1, 1);
              // Show side indicator
              setActiveGesture('volume');
              if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
              gestureTimeoutRef.current = setTimeout(() => setActiveGesture(null), 1000);
              return newVal;
            });
          }
          break;
        case 'arrowdown': // Volume Down or Pan Down
          e.preventDefault();
          if (scale > 1) {
            setPosition(p => ({ ...p, y: p.y - 20 }));
          } else {
            setVolume(v => {
              const newVal = Math.max(v - 0.1, 0);
              // Show side indicator
              setActiveGesture('volume');
              if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
              gestureTimeoutRef.current = setTimeout(() => setActiveGesture(null), 1000);
              return newVal;
            });
          }
          break;
        case '+': // Zoom In
        case '=':
          e.preventDefault();
          handleZoomIn();
          break;
        case '-': // Zoom Out
          e.preventDefault();
          handleZoomOut();
          break;
        case 'z': // Reset Zoom (Replaced '0' to match YouTube seeking)
          e.preventDefault();
          handleReset();
          break;
        case 'f': // Fullscreen
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'i': // Mini Player Toggle (YouTube style)
          e.preventDefault();
          toggleMiniMode();
          break;
        case 'r': // Rotate (Custom)
          e.preventDefault();
          handleRotate();
          break;
        case 's': // Share
          e.preventDefault();
          toggleShare();
          break;
        case 'd': // Download
          e.preventDefault();
          handleDownload(e);
          break;
        case '[': // Previous Video
          e.preventDefault();
          if (videos.length > 1) {
            switchVideoIndex(prev => prev > 0 ? prev - 1 : videos.length - 1);
          }
          break;
        case ']': // Next Video
          e.preventDefault();
          if (videos.length > 1) {
            switchVideoIndex(prev => prev < videos.length - 1 ? prev + 1 : 0);
          }
          break;
        case '.': // Frame Forward
        case '>': // Speed Up (Shift + .)
          e.preventDefault();
          if (e.shiftKey || e.key === '>') {
            speedUp();
          } else if (videoRef.current) {
            videoRef.current.currentTime += 0.05;
            showFeedback("Frame +");
          }
          break;
        case ',': // Frame Backward
        case '<': // Speed Down (Shift + ,)
          e.preventDefault();
          if (e.shiftKey || e.key === '<') {
            speedDown();
          } else if (videoRef.current) {
            videoRef.current.currentTime -= 0.05;
            showFeedback("Frame -");
          }
          break;
        case '0':
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
        case '7':
        case '8':
        case '9': // Seek to percentage
          e.preventDefault();
          if (videoRef.current) {
            const percent = parseInt(e.key);
            const targetTime = (percent / 10) * videoRef.current.duration;
            if (isFinite(targetTime)) {
              videoRef.current.currentTime = targetTime;
              showFeedback(`${percent * 10}%`);
            }
          }
          break;
        case 'home':
          e.preventDefault();
          if (videoRef.current) videoRef.current.currentTime = 0;
          break;
        case 'end':
          e.preventDefault();
          if (videoRef.current) videoRef.current.currentTime = videoRef.current.duration;
          break;
        case 'escape':
          e.preventDefault();
          if (contextMenu.show) {
            setContextMenu(prev => ({ ...prev, show: false }));
            break;
          }
          if (showAboutPlayer) {
            setShowAboutPlayer(false);
            break;
          }
          if (showReportModal) {
            setShowReportModal(false);
            break;
          }
          if (showShortcutsModal) {
            setShowShortcutsModal(false);
            break;
          }
          handleCloseRequest();
          break;
        case '?':
        case 'h':
          e.preventDefault();
          setShowShortcutsModal(prev => !prev);
          break;
      }
      setShowControls(true);
    };

    const handleResize = () => {
      setIsMobile(checkIsMobileDevice());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, scale, videos.length, isPlaying, isEnded, hasError, playbackRate, contextMenu.show, showAboutPlayer, showReportModal, showShortcutsModal]);

  // Context Menu Outside Click
  useEffect(() => {
    const handleClick = (e) => {
      if (contextMenu.show && contextMenuRef.current && !contextMenuRef.current.contains(e.target)) {
        setContextMenu({ ...contextMenu, show: false });
      }
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [contextMenu]);

  // Speed Menu Outside Click
  useEffect(() => {
    const handleClick = (e) => {
      if (showSpeedMenu && speedMenuRef.current && !speedMenuRef.current.contains(e.target)) {
        setShowSpeedMenu(false);
      }
    };
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, [showSpeedMenu]);

  // Volume Effect
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      setIsMuted(volume === 0);
    }
  }, [volume]);

  // Fullscreen Sync
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Physical Device Orientation Listener (Mobile Auto-Rotate)
  useEffect(() => {
    if (!isOpen) return;

    const handleOrientationChange = () => {
      setIsMobile(checkIsMobileDevice());
    };

    if (window.screen?.orientation) {
      window.screen.orientation.addEventListener('change', handleOrientationChange);
    }
    window.addEventListener('orientationchange', handleOrientationChange);

    return () => {
      if (window.screen?.orientation) {
        window.screen.orientation.removeEventListener('change', handleOrientationChange);
      }
      window.removeEventListener('orientationchange', handleOrientationChange);
    };
  }, [isOpen]);

  // Close floating volume on mobile when clicking elsewhere
  useEffect(() => {
    if (!isMobile || !isVolumeHovered || !isOpen) return;
    const handleGlobalClick = (e) => {
      if (!e.target.closest('.group/volume-container')) {
        setIsVolumeHovered(false);
      }
    };
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, [isMobile, isVolumeHovered, isOpen]);

  // Network Recovery Logic
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setIsOnlineRecently(true);
      setPreviewImgError(false);
      setPreviewVideoError(false);
      setTimeout(() => setIsOnlineRecently(false), 4000);

      if (isOpen) {
        // Clear error state so the error overlay disappears on reconnect
        setHasError(false);
        toast.info("Connection restored. Retrying playback...");
        setRetryId(prev => prev + 1);
        setIsManualRetrying(false);
        setIsLoading(true);
        if (videoRef.current) {
          if (videoRef.current.networkState === 3 || videoRef.current.error || isLoading || hasError) {
            // savedTimeRef already tracks the last valid playback position
            isRecoveringRef.current = true;
            videoRef.current.load();
            // Time will be restored in onCanPlay/onLoadedData after buffering
            if (isPlaying || hasError) {
              setIsPlaying(true);
              videoRef.current.play().catch(e => console.warn("Failed to auto-resume:", e));
            }
          }
        }
      }
    };

    const handleOffline = () => {
      setIsOffline(true);
      if (isOpen) {
        toast.warning("Connection lost. Video might stall.");
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isOpen, isPlaying, isLoading]);

  // Intercept page reload/close while video player is open
  useEffect(() => {
    if (!isOpen) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Are you sure you want to reload/leave? Video playback is in progress.';
      return 'Are you sure you want to reload/leave? Video playback is in progress.';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isOpen]);

  // Feedback Toast Helper
  const showFeedback = (msg) => {
    setZoomMessage(msg);
    if (zoomTimeoutRef.current) clearTimeout(zoomTimeoutRef.current);
    zoomTimeoutRef.current = setTimeout(() => setZoomMessage(null), 1500);
  };

  const showSpeedBadge = (rate) => {
    setSpeedIndicator(`${rate}x`);
    if (speedIndicatorTimeoutRef.current) clearTimeout(speedIndicatorTimeoutRef.current);
    speedIndicatorTimeoutRef.current = setTimeout(() => setSpeedIndicator(null), 1200);
  };

  useEffect(() => {
    return () => {
      if (zoomTimeoutRef.current) clearTimeout(zoomTimeoutRef.current);
      if (speedIndicatorTimeoutRef.current) clearTimeout(speedIndicatorTimeoutRef.current);
      if (singleClickTimeoutRef.current) clearTimeout(singleClickTimeoutRef.current);
    };
  }, []);

  // YouTube-style cumulative double-tap seek
  // Each quick tap accumulates ±5s: shows +5s, +10s, +15s...
  // After 400ms of silence the actual seek fires.
  const doubleTapSeek = (side) => {
    const STEP = 5; // 5 seconds per tap
    const isForward = side === 'right';

    // Reset accumulator if side switches
    if (seekSideRef.current !== side) {
      seekAccumRef.current = 0;
      seekSideRef.current = side;
    }

    // Accumulate
    seekAccumRef.current += isForward ? STEP : -STEP;
    const secs = Math.abs(seekAccumRef.current);
    const label = `${isForward ? '+' : '-'}${secs}s`;
    setSeekLabel(label);
    setSeekFeedback(isForward ? 'forward' : 'rewind');

    // Restart debounce
    if (seekDebounceTimerRef.current) clearTimeout(seekDebounceTimerRef.current);
    seekDebounceTimerRef.current = setTimeout(() => {
      const pending = seekAccumRef.current;
      seekAccumRef.current = 0;
      seekSideRef.current = null;

      // Execute the actual seek
      if (videoRef.current) {
        const newTime = videoRef.current.currentTime + pending;
        if (isFinite(newTime)) {
          videoRef.current.currentTime = Math.max(0, Math.min(newTime, videoRef.current.duration || 0));
        }
      }

      // Fade out overlay
      if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
      gestureTimeoutRef.current = setTimeout(() => {
        setSeekFeedback(null);
        setSeekLabel('');
      }, 600);
    }, 400);
  };

  const handleVideoAreaClick = (e) => {
    if (hasError) return;
    // Check if we should ignore click (due to long press speed interaction)
    if (ignoreClickRef.current) {
      ignoreClickRef.current = false;
      return;
    }

    // Block mousemove activity detection for a short while (prevents emulated mousemove from reopening controls)
    justClickedRef.current = true;
    setTimeout(() => justClickedRef.current = false, 500);

    // Detect Double Tap
    const now = Date.now();
    const timeDiff = now - lastTapRef.current;

    if (timeDiff < 300 && timeDiff > 0) {
      // It's a double tap!
      if (singleClickTimeoutRef.current) clearTimeout(singleClickTimeoutRef.current);

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const width = rect.width;

      if (x > width * 0.65) {
        // Right side → Forward cumulative
        doubleTapSeek('right');
      } else if (x < width * 0.35) {
        // Left side → Rewind cumulative
        doubleTapSeek('left');
      }
    } else {
      // Potential Single Tap - Toggle Controls
      if (singleClickTimeoutRef.current) clearTimeout(singleClickTimeoutRef.current);
      singleClickTimeoutRef.current = setTimeout(() => {
        // Toggle controls even if zoomed, as long as it wasn't a drag (handled by ignoreClickRef)
        setShowControls(prev => !prev);
      }, 300);
    }

    lastTapRef.current = now;
  };

  // Activity Monitor (User Input - Keydown Only)
  useEffect(() => {
    if (!isOpen) return;

    const handleActivity = () => {
      setShowControls(true);
    };

    window.addEventListener('keydown', handleActivity);

    return () => {
      window.removeEventListener('keydown', handleActivity);
    };
  }, [isOpen]);

  // Auto-Hide Controls Logic
  useEffect(() => {
    if (showControls && isPlaying && !showSettings && !isDragging && !showPreview && !isVolumeHovered && !isBottomControlsHovered) {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 2500);
    } else {
      // If paused, dragging, hovering seeker (showPreview), or volume toggler, keep controls visible
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    }

    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [showControls, isPlaying, showSettings, isDragging, showPreview, isVolumeHovered, isBottomControlsHovered]);

  // Playback effect
  useEffect(() => {
    let active = true;
    if (videoRef.current && videoBlobUrl && isOpen) {
      videoRef.current.playbackRate = playbackRate;

      const applyPlayback = async () => {
        if (!active) return;
        try {
          if (isPlaying) {
            if (!isInitialSeekSettled && !forceWakePlayback) return;
            // Only call play if paused to avoid AbortError "interrupted by play()"
            if (videoRef.current.paused) {
              const playPromise = videoRef.current.play();
              if (playPromise !== undefined) {
                await playPromise;
              }
            }
          } else {
            if (!videoRef.current.paused) {
              videoRef.current.pause();
            }
          }
        } catch (e) {
          if (e.name === 'NotAllowedError' && isPlaying && active) {
            // Browser blocked unmuted autoplay — retry muted (always allowed)
            // Keep volume at 1 so unmuting later restores full audio
            try {
              videoRef.current.muted = true;
              setIsMuted(true);
              autoplayMutedRef.current = true;
              await videoRef.current.play();
            } catch (mutedErr) {
              // Even muted play failed — give up, user must click play
              setIsPlaying(false);
            }
          } else if (e.name !== 'AbortError') {
            console.warn("Playback control error:", e);
          }
        }
      };

      applyPlayback();
    }
    return () => { active = false; };
  }, [isPlaying, currentIndex, playbackRate, videoBlobUrl, isOpen, isInitialSeekSettled, forceWakePlayback]);

  // Volume & Mute effect
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    }
  }, [volume, isMuted]);

  // Auto-fit logic for rotation
  useEffect(() => {
    const calculateAutoScale = () => {
      if (!containerRef.current || !videoRef.current) return;
      const vid = videoRef.current;
      const cont = containerRef.current;

      // Only adjust for 90/270 degrees
      if (rotation % 180 === 0) {
        setAutoScale(1);
        return;
      }

      const vw = vid.videoWidth;
      const vh = vid.videoHeight;
      if (!vw || !vh) return;

      const cw = cont.clientWidth;
      const ch = cont.clientHeight;

      // 1. Determine rendered size at 0 rotation (object-contain logic)
      const scale0 = Math.min(cw / vw, ch / vh);
      const rw = vw * scale0; // rendered width
      const rh = vh * scale0; // rendered height

      // 2. We are rotated 90deg, so VisualWidth = rh, VisualHeight = rw
      // We need: VisualWidth <= cw  AND  VisualHeight <= ch
      // i.e., rh * s <= cw  AND  rw * s <= ch

      const sWidth = cw / rh;
      const sHeight = ch / rw;

      const s = Math.min(sWidth, sHeight, 1); // Never scale up beyond 1 (which means "fit")
      setAutoScale(s);
    };

    calculateAutoScale();
    window.addEventListener('resize', calculateAutoScale);
    return () => {
      window.removeEventListener('resize', calculateAutoScale);
    };
  }, [rotation, currentIndex, isLoading]); // Recalculate on rotation, video change, or load completion

  // Effect to handle overflow updates when isMiniMode changes
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = isMiniMode ? '' : 'hidden';
    }
  }, [isMiniMode, isOpen]);

  // Notify parent when mini-player mode changes
  useEffect(() => {
    if (onMiniModeChange) {
      onMiniModeChange(isOpen ? isMiniMode : false);
    }
  }, [isMiniMode, isOpen, onMiniModeChange]);

  // Notify parent of live playback state (used by standalone VideoEmbed mini-player stage)
  useEffect(() => {
    if (onPlaybackChange && isOpen) {
      onPlaybackChange({
        isPlaying,
        isEnded,
        isLoading,
        hasError,
        currentTime,
        duration,
        progress
      });
    }
  }, [isOpen, isPlaying, isEnded, isLoading, hasError, currentTime, duration, progress, onPlaybackChange]);

  // Expose imperative actions to parent (e.g. restore from mini mode, toggle play/pause)
  useEffect(() => {
    if (!playerActionsRef) return;
    if (!isOpen) {
      playerActionsRef.current = null;
      return;
    }
    playerActionsRef.current = {
      restoreFromMini: () => {
        if (isMiniMode) {
          actionsLatestRef.current.toggleMiniMode?.();
        }
      },
      togglePlay: () => {
        actionsLatestRef.current.togglePlay?.();
      },
      openContextMenu: (clientX, clientY) => {
        actionsLatestRef.current.openContextMenuAt?.(clientX, clientY);
      }
    };
  }, [playerActionsRef, isOpen, isMiniMode]);

  // Seek Bar Drag Effect - Global mouse/touch listeners for dragging the progress bar
  useEffect(() => {
    if (!isOpen) return;

    const handleSeekMove = (e) => {
      if (!isSeekingRef.current || !seekBarRef.current) return;
      e.preventDefault();

      const rect = seekBarRef.current.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const d = duration || videoRef.current?.duration || 0;

      if (videoRef.current && isFinite(d) && d > 0) {
        videoRef.current.currentTime = pos * d;
        setProgress(pos * 100);
        setCurrentTime(pos * d);
      }

      // Update preview thumbnail while dragging
      setPreviewTime(pos * d);
      setPreviewPos(pos * 100);
      setShowPreview(true);
      if (previewVideoRef.current) {
        previewVideoRef.current.currentTime = pos * d;
      }
    };

    const handleSeekEnd = () => {
      if (!isSeekingRef.current) return;
      isSeekingRef.current = false;
      setShowPreview(false);

      // Resume playback if was playing before seek started
      if (seekWasPlayingRef.current && videoRef.current) {
        videoRef.current.play().catch(() => {});
        setIsPlaying(true);
      }
      seekWasPlayingRef.current = false;
    };

    window.addEventListener('mousemove', handleSeekMove);
    window.addEventListener('mouseup', handleSeekEnd);
    window.addEventListener('touchmove', handleSeekMove, { passive: false });
    window.addEventListener('touchend', handleSeekEnd);

    return () => {
      window.removeEventListener('mousemove', handleSeekMove);
      window.removeEventListener('mouseup', handleSeekEnd);
      window.removeEventListener('touchmove', handleSeekMove);
      window.removeEventListener('touchend', handleSeekEnd);
    };
  }, [isOpen, duration]);

  if (!isOpen || !videos || videos.length === 0) return null;

  // Handlers
  const getVolumeIcon = (vol, props = {}) => {
    if (vol === 0) return <FaVolumeMute {...props} />;
    if (vol < 0.5) return <FaVolumeDown {...props} />;
    return <FaVolumeUp {...props} />;
  };

  const handleVideoError = () => {
    console.error("Video playback error");

    // Check if we can fallback to the original URL
    const originalUrl = extractRawVideoUrl(videos[currentIndex]);
    if (videoBlobUrl !== originalUrl && originalUrl) {
      console.log("Retrying with original source fallback...");
      if (initialSeekTargetRef.current !== null && pendingInitialSeekRef.current === null) {
        pendingInitialSeekRef.current = initialSeekTargetRef.current;
        initialSeekTargetRef.current = null;
        isInitialSeekingRef.current = false;
        setIsInitialSeekSettled(false);
      } else if (savedTimeRef.current > 0 && pendingInitialSeekRef.current === null) {
        isRecoveringRef.current = true;
      }
      setVideoBlobUrl(originalUrl);
      setIsLoading(true);
      setIsPlaying(true);
      toast.info("Retrying with original source...");
      return;
    }

    // If offline, don't show error immediately — the online handler will auto-recover
    if (!navigator.onLine) {
      setIsLoading(true);
      setIsPlaying(false);
      toast.warning("Network error. Playback will resume when connection is restored.");
      return;
    }

    setHasError(true);
    setIsPlaying(false);
    setIsLoading(false);
    setIsInitialSeekSettled(true);
    toast.error("Unable to play video. The source may be invalid or unsupported.");
  };

  const togglePlay = (e) => {
    e?.stopPropagation();
    if (hasError || isLoading) return;

    // If browser had auto-muted for autoplay, unmute now (user gesture unlocks audio)
    if (autoplayMutedRef.current) {
      autoplayMutedRef.current = false;
      setIsMuted(false);
      if (videoRef.current) {
        videoRef.current.muted = false;
      }
    }

    if (isEnded) {
      if (videoRef.current) {
        const duration = videoRef.current.duration;
        if (isFinite(duration)) {
          videoRef.current.currentTime = 0;
        }
        setIsEnded(false);
        setIsPlaying(true);
        videoRef.current.play().catch(() => { });
      }
    } else {
      setIsPlaying(prev => {
        if (videoRef.current) {
          if (prev) videoRef.current.pause();
          else videoRef.current.play().catch(() => { });
        }
        return !prev;
      });
    }
  };

  const handleSeek = (amount) => {
    if (hasError || isLoading || !duration) return;
    if (videoRef.current) {
      const isForward = amount > 0;
      const side = isForward ? 'right' : 'left';

      // Reset accumulator if side switches
      if (seekSideRef.current !== side) {
        seekAccumRef.current = 0;
        seekSideRef.current = side;
      }

      // Accumulate for visual feedback
      seekAccumRef.current += amount;
      const secs = Math.abs(seekAccumRef.current);
      setSeekLabel(`${amount > 0 ? '+' : '-'}${secs}s`);
      setSeekFeedback(isForward ? 'forward' : 'rewind');

      // Immediate seek for keyboard arrows/controls
      const newTime = videoRef.current.currentTime + amount;
      if (isFinite(newTime)) {
        videoRef.current.currentTime = Math.max(0, Math.min(newTime, videoRef.current.duration || 0));
      }

      // Reset the visual accumulation and fade out after a silence
      if (seekDebounceTimerRef.current) clearTimeout(seekDebounceTimerRef.current);
      seekDebounceTimerRef.current = setTimeout(() => {
        seekAccumRef.current = 0;
        seekSideRef.current = null;

        if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
        gestureTimeoutRef.current = setTimeout(() => {
          setSeekFeedback(null);
          setSeekLabel('');
        }, 600);
      }, 700);
    }
  };

  const toggleMiniMode = (e) => {
    e?.stopPropagation();
    const willBeMini = !isMiniMode;

    if (willBeMini) {
      // Entering Mini Mode - Set Initial Position (Bottom-Right)
      if (typeof window !== 'undefined') {
        const w = window.innerWidth;
        const h = window.innerHeight;
        setMiniPosition({ x: w - 340, y: h - 220 });
        setMiniSize({ width: 320, height: 192 });
      }
      setScale(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
    }

    setIsMiniMode(willBeMini);
  };

  const handleTimeUpdate = () => {
    if (isSeekingRef.current || pendingInitialSeekRef.current !== null || isInitialSeekingRef.current) return; // Don't override progress while dragging seek bar or applying initial timestamp
    if (videoRef.current) {
      const current = videoRef.current.currentTime;
      const total = videoRef.current.duration;

      // Always update currentTime state for display
      if (isFinite(current) && current >= 0) {
        setCurrentTime(current);
        // Persist position for network recovery
        if (current > 0) {
          savedTimeRef.current = current;
        }
      }

      if (isFinite(total) && total > 0) {
        // Only update state duration if it's significantly different (avoid jitter)
        // or if it's the first time we've got a valid duration
        if (!duration || Math.abs(duration - total) > 0.5) {
          setDuration(total);
        }

        // Progress calculation should always use the latest total from the video element
        setProgress((current / total) * 100);

        // Update Buffer
        if (videoRef.current.buffered.length > 0) {
          for (let i = 0; i < videoRef.current.buffered.length; i++) {
            if (videoRef.current.buffered.start(i) <= current && videoRef.current.buffered.end(i) >= current) {
              setLoadedProgress((videoRef.current.buffered.end(i) / total) * 100);
              break;
            }
          }
        }
      }
    }
  };

  const handleProgress = () => {
    if (videoRef.current) {
      const vid = videoRef.current;
      const total = vid.duration;
      const current = vid.currentTime;

      if (isFinite(total) && total > 0) {
        if (!duration || Math.abs(duration - total) > 0.5) {
          setDuration(total);
        }
        // Update Buffer on download progress
        if (vid.buffered.length > 0) {
          for (let i = 0; i < vid.buffered.length; i++) {
            if (vid.buffered.start(i) <= current && vid.buffered.end(i) >= current) {
              setLoadedProgress((vid.buffered.end(i) / total) * 100);
              break;
            }
          }
        }
      }
    }
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    if (isMuted) {
      setVolume(1);
      setIsMuted(false);
    } else {
      setVolume(0);
      setIsMuted(true);
    }
  };

  const safeLockOrientation = (orientation) => {
    try {
      if (window.screen?.orientation?.lock) {
        const res = window.screen.orientation.lock(orientation);
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch (_) {}
  };

  const safeUnlockOrientation = () => {
    try {
      if (window.screen?.orientation?.unlock) {
        const res = window.screen.orientation.unlock();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch (_) {}
  };

  const toggleFullscreen = async (e) => {
    e?.stopPropagation();
    if (hasError) return;
    try {
      if (!document.fullscreenElement) {
        if (containerRef.current?.requestFullscreen) {
          const res = containerRef.current.requestFullscreen();
          if (res && typeof res.catch === 'function') {
            await res.catch(err => console.warn("Fullscreen request error:", err));
          }
        }
        setIsFullscreen(true);
        // On mobile browsers, rotate to landscape when entering fullscreen
        if (isMobile) {
          safeLockOrientation('landscape');
        } else {
          safeUnlockOrientation();
        }
      } else {
        if (document.exitFullscreen) {
          const res = document.exitFullscreen();
          if (res && typeof res.catch === 'function') {
            await res.catch(err => console.warn("Exit fullscreen error:", err));
          }
        }
        setIsFullscreen(false);
        // On mobile browsers, restore portrait when exiting fullscreen
        if (isMobile) {
          safeLockOrientation('portrait');
          // Unlock after a short delay so the device settles back to natural orientation
          setTimeout(() => safeUnlockOrientation(), 500);
        } else {
          safeUnlockOrientation();
        }
      }
    } catch (err) {
      console.warn("Fullscreen toggle error:", err);
    }
  };

  const handleDownload = async (e) => {
    e?.stopPropagation();
    if (hasError || isLoading) return;

    // Cancellation logic
    if (downloadState === 'downloading') {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      setDownloadState('idle');
      setDownloadProgress({ percent: null, loaded: 0, total: 0 });
      return;
    }

    if (downloadState !== 'idle') return;

    const url = extractRawVideoUrl(videos[currentIndex]);
    if (!url) return;
    const filename = `video-${currentIndex + 1}.mp4`;

    setDownloadState('downloading');
    setDownloadProgress({ percent: 0, loaded: 0, total: 0 });

    // Setup cancellation
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const isCloudinary = url.includes('cloudinary.com');
      const { blob } = await fetchBlobWithProgress(url, {
        signal: controller.signal,
        fetchImpl: isCloudinary ? fetch : authenticatedFetch,
        onProgress: ({ percent, loaded, total }) => {
          setDownloadProgress({ percent, loaded, total });
        }
      });

      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);

      setDownloadState('completed');
      setDownloadProgress({ percent: 100, loaded: blob.size, total: blob.size });
      setTimeout(() => {
        setDownloadState('idle');
        setDownloadProgress({ percent: null, loaded: 0, total: 0 });
      }, 3000);
    } catch (err) {
      if (err.name === 'AbortError') {
        // Handled via state update in cancellation block above
        return;
      }
      console.warn('Download error:', err);
      setDownloadState('idle');
      setDownloadProgress({ percent: null, loaded: 0, total: 0 });
      toast.error("Failed to download video. Please check your connection.");
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const openContextMenuAt = (clientX, clientY, { isTouchInput = false } = {}) => {
    if (hasError) return;

    if (
      isMobile ||
      isTouchInput ||
      isSpeedingRef.current ||
      ignoreClickRef.current
    ) {
      return;
    }

    // Calculate position taking into account the viewport
    const menuWidth = 264;
    const menuHeight = 450;
    let x = clientX;
    let y = clientY;

    if (x + menuWidth > window.innerWidth) x -= menuWidth;
    if (y + menuHeight > window.innerHeight) y -= menuHeight;
    x = Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8));
    y = Math.max(8, Math.min(y, window.innerHeight - menuHeight - 8));

    setContextMenu({ show: true, x, y });
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const isTouchInput = e.pointerType === 'touch' || isTouchRef.current;
    openContextMenuAt(e.clientX, e.clientY, { isTouchInput });
  };

  actionsLatestRef.current = { toggleMiniMode, togglePlay, openContextMenuAt };

  const handleIssueSubmit = async (type, desc = '') => {
    setReportingIssue(true);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/notifications/report-video`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          videoUrl: extractRawVideoUrl(videos[currentIndex]),
          issueType: type,
          description: desc,
          currentIndex,
          listingId: listingId
        })
      });

      if (res.ok) {
        setIsReported(true);
        setReportIssueType(type);
        toast.success("Issue reported successfully");
        // We'll keep the reported state but close the modal after a delay
        setTimeout(() => {
          setShowReportModal(false);
          // Wait for modal animation to finish before resetting states
          setTimeout(() => {
            setIsReported(false);
            setReportIssueType(null);
          }, 400);
        }, 2000);
      } else {
        const errorData = await res.json();
        toast.error(errorData.message || "Failed to report issue");
      }
    } catch (error) {
      console.error('Report error:', error);
      toast.error("Network error occurred");
    } finally {
      setReportingIssue(false);
    }
  };

  const copyToClipboard = async (text, message, key = null) => {
    try {
      await navigator.clipboard.writeText(text);
      if (key) {
        setCopiedKey(key);
        // Success feedback within the menu
        setTimeout(() => {
          setCopiedKey(null);
          setContextMenu(prev => ({ ...prev, show: false }));
        }, 1000);
      } else {
        toast.success(message || "Copied to clipboard!");
        setContextMenu(prev => ({ ...prev, show: false }));
      }
    } catch (err) {
      toast.error("Failed to copy");
      setContextMenu(prev => ({ ...prev, show: false }));
    }
  };

  const getDebugInfo = () => {
    const info = {
      url: extractRawVideoUrl(videos[currentIndex]),
      resolution: `${videoRef.current?.videoWidth}x${videoRef.current?.videoHeight}`,
      duration: videoRef.current?.duration,
      currentTime: videoRef.current?.currentTime,
      browser: navigator.userAgent,
      timestamp: new Date().toISOString()
    };
    return JSON.stringify(info, null, 2);
  };

  const handleZoomIn = (e) => {
    e?.stopPropagation();
    const newScale = Math.min(scale * 1.5, 5);
    setScale(newScale);
  };

  const handleZoomOut = (e) => {
    e?.stopPropagation();
    let newScale = Math.max(scale / 1.5, 1);
    // Snap to 1 if close
    if (newScale < 1.1) newScale = 1;

    setScale(newScale);

    if (newScale <= 1.5) setPosition({ x: 0, y: 0 }); // Reset pos if zoomed out
  };

  const handleRotate = (e) => {
    e?.stopPropagation();
    if (hasError || isLoading) return;
    setRotation(r => r + 90);
  };

  const handleReset = (e) => {
    e?.stopPropagation();
    if (hasError || isLoading) return;
    setScale(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
    setPlaybackRate(1);
  };

  const speedUp = () => {
    if (hasError || isLoading) return;
    const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
    setPlaybackRate(prev => {
      const nextIdx = (speeds.indexOf(prev) + 1) % speeds.length;
      const newVal = speeds[nextIdx];
      showSpeedBadge(newVal);
      return newVal;
    });
  };

  const speedDown = () => {
    if (hasError || isLoading) return;
    const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
    setPlaybackRate(prev => {
      const currIdx = speeds.indexOf(prev);
      const nextIdx = currIdx > 0 ? currIdx - 1 : speeds.length - 1;
      const newVal = speeds[nextIdx];
      showSpeedBadge(newVal);
      return newVal;
    });
  };

  const toggleSpeed = (e) => {
    e?.stopPropagation();
    if (hasError || isLoading) return;
    setShowSpeedMenu(prev => !prev);
  };

  const changeVideo = (dir) => { // dir: 1 (Next), -1 (Prev)
    if (isAnimatingSwipe) return;
    setIsAnimatingSwipe(true);
    const screenW = window.innerWidth;
    const exitTo = dir === 1 ? -screenW : screenW;

    setSwipeOffset(exitTo); // Animate out

    setTimeout(() => {
      switchVideoIndex(prev => {
        if (dir === 1) return prev < videos.length - 1 ? prev + 1 : prev;
        return prev > 0 ? prev - 1 : prev;
      });

      // Prep Entry
      setIsAnimatingSwipe(false);
      setSwipeOffset(dir === 1 ? screenW : -screenW);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsAnimatingSwipe(true);
          setSwipeOffset(0);
          setTimeout(() => setIsAnimatingSwipe(false), 300);
        });
      });
    }, 300);
  };

  const handleCloseRequest = (e) => {
    e?.stopPropagation();

    const shouldBypassConfirm = hasError && !isPlaying;

    // If in fullscreen, exit fullscreen first (or exit and close directly on error state)
    if (document.fullscreenElement && document.exitFullscreen) {
      try {
        const res = document.exitFullscreen();
        if (res && typeof res.catch === 'function') {
          res.catch(err => console.warn(err));
        }
      } catch (err) {
        console.warn("Exit fullscreen error:", err);
      }
      if (shouldBypassConfirm) {
        setShowShortcutsModal(false);
        setShowCloseConfirm(false);
        onClose();
      }
      return;
    }

    if (shouldBypassConfirm) {
      setShowShortcutsModal(false);
      setShowCloseConfirm(false);
      onClose();
      return;
    }

    if (videoRef.current) {
      wasPlayingRef.current = !videoRef.current.paused;
      if (!videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    }
    setShowShortcutsModal(false);
    setShowCloseConfirm(true);
  };

  const confirmClose = (e) => {
    e?.stopPropagation();
    setShowCloseConfirm(false);
    onClose();
  };

  const cancelClose = (e) => {
    e?.stopPropagation();
    setShowCloseConfirm(false);
    if (wasPlayingRef.current) {
      setIsPlaying(true);
    }
  };

  const getOrFetchShareUrl = async () => {
    const currentUrl = extractRawVideoUrl(videos[currentIndex]);
    if (!currentUrl) return null;
    if (cachedShares[currentUrl] && cachedShares[currentUrl].includes('/v/')) {
      return cachedShares[currentUrl];
    }
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/video/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl: currentUrl,
          listingId: listingId,
          title: 'Property Video Tour'
        })
      });

      if (res.ok) {
        const data = await res.json();
        const generatedUrl = `${window.location.origin}/v/${data.token}`;
        setShareUrl(generatedUrl);
        setCachedShares(prev => ({ ...prev, [currentUrl]: generatedUrl }));
        return generatedUrl;
      }
    } catch (err) {
      console.warn('Failed to generate share link:', err);
    }
    return null;
  };

  const toggleShare = async (e) => {
    e?.stopPropagation();
    if (hasError || isLoading) return;
    if (videoRef.current && !videoRef.current.paused) {
      wasPlayingRef.current = true;
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      wasPlayingRef.current = false;
    }

    const currentUrl = extractRawVideoUrl(videos[currentIndex]);

    // Use cached share link if already generated and valid
    if (currentUrl && cachedShares[currentUrl] && cachedShares[currentUrl].includes('/v/')) {
      setShareUrl(cachedShares[currentUrl]);
      setShowSharePanel(true);
      return;
    }

    // Generate a shareable UrbanSetu link (hides the Cloudinary URL)
    setShareUrl(null);
    setIsGeneratingShare(true);
    setShowSharePanel(true);

    const generatedUrl = await getOrFetchShareUrl();
    if (generatedUrl) {
      setShareUrl(generatedUrl);
    } else {
      setShareUrl(null);
      toast.error("Failed to generate share link. Please check your internet connection.");
    }
    setIsGeneratingShare(false);
  };

  // Drag & Speed Logic
  const handleMouseDown = (e) => {
    if (typeof e.button === 'number' && e.button !== 0) return;
    hasMovedRef.current = false;
    ignoreClickRef.current = false;
    if (scale > 1) {
      e.preventDefault();
      setIsDragging(true);
      lastDragRef.current = { x: e.clientX, y: e.clientY };
    } else {
      // Speed Logic (Long Press)
      originalSpeedRef.current = playbackRate;
      speedTimeoutRef.current = setTimeout(() => {
        isSpeedingRef.current = true;
        setIsSpeeding(true);
        if (speedIndicatorTimeoutRef.current) clearTimeout(speedIndicatorTimeoutRef.current);
        setSpeedIndicator(null);
        setPlaybackRate(2.0);
        ignoreClickRef.current = true;
        setContextMenu(prev => ({ ...prev, show: false }));
      }, 500);
    }
  };

  const getClampedPosition = (x, y, currentScale) => {
    if (!containerRef.current || !videoRef.current) return { x, y };

    const cont = containerRef.current;
    const vid = videoRef.current;
    const isRotated = rotation % 180 !== 0;

    const vw = vid.videoWidth || 0;
    const vh = vid.videoHeight || 0;

    if (!vw || !vh) return { x, y };

    const cw = cont.clientWidth;
    const ch = cont.clientHeight;

    // True rendered dimensions at scale=1
    const scale0 = Math.min(cw / (isRotated ? vh : vw), ch / (isRotated ? vw : vh));

    // Check if image is smaller than container even at scale 1 (centered)
    const rw = (isRotated ? vh : vw) * scale0 * currentScale;
    const rh = (isRotated ? vw : vh) * scale0 * currentScale;

    const maxX = Math.max(0, (rw - cw) / 2);
    const maxY = Math.max(0, (rh - ch) / 2);

    return {
      x: Math.min(Math.max(x, -maxX), maxX),
      y: Math.min(Math.max(y, -maxY), maxY)
    };
  };

  const handleMouseMove = (e) => {
    // Activity Monitor (Desktop)
    if (!justClickedRef.current && !isTouchRef.current) {
      setShowControls(true);
    }

    if (isDragging && scale > 1) {
      hasMovedRef.current = true;
      e.preventDefault();
      const dx = e.clientX - lastDragRef.current.x;
      const dy = e.clientY - lastDragRef.current.y;

      setPosition(prev => getClampedPosition(prev.x + dx / scale, prev.y + dy / scale, scale));

      lastDragRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseUp = () => {
    if (speedTimeoutRef.current) clearTimeout(speedTimeoutRef.current);

    if (isSpeedingRef.current) {
      // Revert speed
      setPlaybackRate(originalSpeedRef.current);
      isSpeedingRef.current = false;
      setIsSpeeding(false);
      ignoreClickRef.current = true; // Prevent click from toggling controls
      showSpeedBadge(originalSpeedRef.current);
    }

    if (isDragging && hasMovedRef.current) {
      ignoreClickRef.current = true;
    }

    setIsDragging(false);
  };

  // Desktop Wheel Logic (Volume/Brightness)
  const handleWheel = (e) => {
    if (!isOpen) return;

    const width = window.innerWidth;
    const x = e.clientX;
    const delta = e.deltaY;

    // Debounce active gesture clear
    const clearGesture = () => {
      if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
      gestureTimeoutRef.current = setTimeout(() => setActiveGesture(null), 1000);
    };

    // Left 15% - Brightness
    if (x < width * 0.15) {
      const step = 0.1;
      const direction = delta > 0 ? -1 : 1; // Scroll Down (positive) -> Decrease
      const newVal = Math.min(Math.max(brightness + (direction * step), 0.2), 2.0);

      setBrightness(newVal);
      setActiveGesture('brightness');
      clearGesture();
    }
    // Right 15% - Volume
    else if (x > width * 0.85) {
      const step = 0.05;
      const direction = delta > 0 ? -1 : 1;
      const newVal = Math.min(Math.max(volume + (direction * step), 0), 1);

      setVolume(newVal);
      setActiveGesture('volume');
      clearGesture();
    }
  };

  // Touch Logic
  const handleTouchStart = (e) => {
    isTouchRef.current = true;
    hasMovedRef.current = false;
    ignoreClickRef.current = false;
    gestureRef.current = { type: null, startY: 0, startVal: 0 };
    if (speedTimeoutRef.current) clearTimeout(speedTimeoutRef.current);

    if (isMiniMode) {
      if (e.touches.length === 1) {
        handleMiniMouseDown(e.touches[0]);
      } else if (e.touches.length === 2) {
        // Mini Mode Resize (Pinch)
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartDistRef.current = dist;
        pinchStartScaleRef.current = miniSize.width; // Store current Width as "scale"
      }
      return;
    }

    if (e.touches.length === 2) {
      // Track 2-finger tap for context menu on mobile
      twoFingerTapRef.current = { active: true, startTime: Date.now(), moved: false };

      // Cancel any pending long-press speed timeout
      if (speedTimeoutRef.current) {
        clearTimeout(speedTimeoutRef.current);
        speedTimeoutRef.current = null;
      }

      // Pinch Zoom Start
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchStartDistRef.current = dist;
      pinchStartScaleRef.current = scale;
      setIsDragging(false); // Disable drag during pinch
    } else if (e.touches.length === 1) {
      const touch = e.touches[0];
      if (scale > 1) {
        setIsDragging(true);
        lastDragRef.current = { x: touch.clientX, y: touch.clientY };
      } else {
        touchStartRef.current = { time: Date.now(), x: touch.clientX, y: touch.clientY };
        originalSpeedRef.current = playbackRate;
        speedTimeoutRef.current = setTimeout(() => {
          isSpeedingRef.current = true;
          setIsSpeeding(true);
          if (speedIndicatorTimeoutRef.current) clearTimeout(speedIndicatorTimeoutRef.current);
          setSpeedIndicator(null);
          setPlaybackRate(2.0);
          ignoreClickRef.current = true;
          setContextMenu(prev => ({ ...prev, show: false }));
        }, 500);
      }
    }
  };

  const handleTouchMove = (e) => {
    if (isMiniMode) {
      if (e.touches.length === 2 && pinchStartDistRef.current) {
        // Resize Mini Player
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const ratio = dist / pinchStartDistRef.current;
        const newWidth = Math.max(150, Math.min(window.innerWidth - 20, pinchStartScaleRef.current * ratio));
        // Maintain Aspect Ratio 16:9
        const newHeight = newWidth * (9 / 16);
        setMiniSize({ width: newWidth, height: newHeight });
        e.preventDefault(); // Prevent scrolling while resizing
      } else if (e.touches.length === 1 && isMiniDraggingRef.current) {
        handleMiniMouseMove(e.touches[0]);
      }
      return;
    }

    if (e.touches.length === 2 && pinchStartDistRef.current) {
      // Pinch Zoom Move
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / pinchStartDistRef.current;
      const newScale = Math.min(Math.max(pinchStartScaleRef.current * ratio, 1), 5); // Limit scale 1x-5x

      setScale(newScale);

      // Auto-reset position if zoomed out to near 1x
      if (newScale <= 1.1) {
        setPosition({ x: 0, y: 0 });
      }

      if (Math.abs(newScale - pinchStartScaleRef.current) > 0.1) {
        hasMovedRef.current = true; // Consider pinch as movement
        ignoreClickRef.current = true;
        twoFingerTapRef.current.moved = true; // Not a tap, it's a pinch
      }
    } else if (e.touches.length === 1) {
      const touch = e.touches[0];
      if (isDragging && scale > 1) {
        hasMovedRef.current = true;
        e.preventDefault();
        const dx = touch.clientX - lastDragRef.current.x;
        const dy = touch.clientY - lastDragRef.current.y;

        setPosition(prev => getClampedPosition(prev.x + dx / scale, prev.y + dy / scale, scale));

        lastDragRef.current = { x: touch.clientX, y: touch.clientY };
      } else if (gestureRef.current.type === 'volume' || gestureRef.current.type === 'brightness') {
        // Active Volume/Brightness Gesture Control
        e.preventDefault();
        hasMovedRef.current = true;
        ignoreClickRef.current = true;

        const deltaY = touch.clientY - gestureRef.current.startY;
        const sensitivity = 0.01;
        const change = deltaY * sensitivity;

        if (gestureRef.current.type === 'volume') {
          const newVal = Math.min(Math.max(gestureRef.current.startVal - change, 0), 1);
          setVolume(newVal);
        } else if (gestureRef.current.type === 'brightness') {
          const newVal = Math.min(Math.max(gestureRef.current.startVal - change, 0.2), 2.0);
          setBrightness(newVal);
        }
      } else if (scale === 1 && !isSpeedingRef.current) {
        // Not long-pressing for speed, so we are either detecting OR swiping
        const dx = touch.clientX - touchStartRef.current.x;
        const dy = touch.clientY - touchStartRef.current.y;
        const dist = Math.abs(dx) + Math.abs(dy);

        if (dist > 10) {
          // Motion detected - Cancel Speed Timeout
          if (speedTimeoutRef.current) {
            clearTimeout(speedTimeoutRef.current);
            speedTimeoutRef.current = null;
          }

          if (!gestureRef.current.type) {
            // Check if Vertical Swipe (Gesture Start)
            if (Math.abs(dy) > Math.abs(dx) * 1.5) { // Vertical dominant
              const width = window.innerWidth;
              const x = touch.clientX;
              let type = null;
              if (x > width * 0.85) type = 'volume';    // Right 15%
              else if (x < width * 0.15) type = 'brightness'; // Left 15%

              if (type) {
                gestureRef.current.type = type;
                gestureRef.current.startY = touch.clientY;
                gestureRef.current.startVal = type === 'volume' ? volume : brightness;
                setActiveGesture(type);
                hasMovedRef.current = true;
                ignoreClickRef.current = true;
              }
            } else if (Math.abs(dx) > 10) {
              // Horizontal major -> Start Swipe
              gestureRef.current.type = 'swipe';
            }
          }

          if (gestureRef.current.type === 'swipe' && !isAnimatingSwipe) {
            setSwipeOffset(dx);
            hasMovedRef.current = true;
          }
        }
      }
    }
  };

  const handleTouchEnd = (e) => {
    // Check for 2-finger tap (show context menu on mobile)
    if (twoFingerTapRef.current.active && !isMiniMode) {
      const elapsed = Date.now() - twoFingerTapRef.current.startTime;
      const wasTap = !twoFingerTapRef.current.moved && elapsed < 400;
      twoFingerTapRef.current = { active: false, startTime: 0, moved: false };

      if (wasTap) {
        // Show context menu centered on screen
        const x = Math.round(window.innerWidth / 2 - 120);
        const y = Math.round(window.innerHeight / 2 - 150);
        setContextMenu({ show: true, x, y });
        pinchStartDistRef.current = null;
        return;
      }
    }

    // Reset Pinch
    pinchStartDistRef.current = null;
    if (isMiniMode) {
      handleMiniMouseUp();
      return;
    }

    if (speedTimeoutRef.current) clearTimeout(speedTimeoutRef.current);
    if (isSpeedingRef.current) {
      setPlaybackRate(originalSpeedRef.current);
      isSpeedingRef.current = false;
      setIsSpeeding(false);
      showSpeedBadge(originalSpeedRef.current);
    }
    if ((isDragging || pinchStartDistRef.current) && hasMovedRef.current) {
      ignoreClickRef.current = true;
    }

    // Swipe Navigation (only if scale 1, not moved as drag)
    if (scale === 1 && touchStartRef.current && (gestureRef.current.type === 'swipe' || !gestureRef.current.type)) {
      if (Math.abs(swipeOffset) > 50) {
        // >0 (Right) -> Prev (-1)
        // <0 (Left) -> Next (1)
        const dir = swipeOffset > 0 ? -1 : 1;

        // Check boundaries
        if ((dir === 1 && currentIndex >= videos.length - 1) || (dir === -1 && currentIndex <= 0)) {
          // Snap back
          setIsAnimatingSwipe(true);
          setSwipeOffset(0);
          setTimeout(() => setIsAnimatingSwipe(false), 300);
        } else {
          changeVideo(dir);
        }
      } else {
        // Snap back
        if (swipeOffset !== 0) {
          setIsAnimatingSwipe(true);
          setSwipeOffset(0);
          setTimeout(() => setIsAnimatingSwipe(false), 300);
        }
      }
    }

    setIsDragging(false);
    setActiveGesture(null);
    touchStartRef.current = null;
    setTimeout(() => { isTouchRef.current = false; }, 500);
  };

  // Seek Bar pointer down handler (initiates drag seeking)
  const handleSeekBarPointerDown = (e) => {
    if (hasError || isLoading || !duration) return;
    e.stopPropagation();
    if (e.type === 'mousedown') e.preventDefault();
    isSeekingRef.current = true;

    const rect = seekBarRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const d = duration || videoRef.current?.duration || 0;

    if (videoRef.current && isFinite(d) && d > 0) {
      videoRef.current.currentTime = pos * d;
      setProgress(pos * 100);
      setCurrentTime(pos * d);
    }

    // Remember playback state and pause during seek for smooth dragging
    seekWasPlayingRef.current = videoRef.current && !videoRef.current.paused;
    if (seekWasPlayingRef.current) {
      videoRef.current.pause();
    }
  };

  const formatTime = (seconds, isRemaining = false) => {
    // Show placeholder only for truly invalid values (NaN, undefined, Infinity)
    // Note: 0 is a valid elapsed time (start of video)
    if (seconds == null || !isFinite(seconds) || seconds < 0) return "--:--";

    if (isRemaining) {
      if (!duration || !isFinite(duration) || duration === 0) return "--:--";
      const diff = Math.max(0, duration - seconds);
      const hrs = Math.floor(diff / 3600);
      const mins = Math.floor((diff % 3600) / 60);
      const secs = Math.floor(diff % 60);
      if (hrs > 0) return `-${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
      return `-${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }

    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0 || (duration && duration >= 3600)) return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Mini Player Drag Handlers
  const handleMiniMouseDown = (e) => {
    if (typeof e.button === 'number' && e.button !== 0) return;
    setShowControls(true);
    isMiniDraggingRef.current = true;
    miniDragStartRef.current = { x: e.clientX, y: e.clientY };
    miniStartPosRef.current = { ...miniPosition };
  };

  const handleMiniMouseMove = (e) => {
    setShowControls(true); // Wake up controls on mouse move
    if (!isMiniDraggingRef.current) return;
    const dx = e.clientX - miniDragStartRef.current.x;
    const dy = e.clientY - miniDragStartRef.current.y;

    const newX = miniStartPosRef.current.x + dx;
    const newY = miniStartPosRef.current.y + dy;

    setMiniPosition({ x: newX, y: newY });

    // Check collision with Trash Zone (Bottom Center)
    const windowHeight = window.innerHeight;
    const windowWidth = window.innerWidth;

    // Trash Zone: Approx Bottom 100px, Center 100px width
    // Simple logic: If mouse is in bottom 15% and middle 20% width?
    // Or better: define trash zone rect.

    const mouseX = e.clientX;
    const mouseY = e.clientY;

    // Expand Trash Zone Detection
    // Detect earlier (higher up) to make it feel responsive
    const trashYThreshold = windowHeight - 150; // Activate when within 150px of bottom
    const trashXMin = (windowWidth / 2) - 80; // Widen target area
    const trashXMax = (windowWidth / 2) + 80;

    if (mouseY > trashYThreshold && mouseX > trashXMin && mouseX < trashXMax) {
      if (!isOverTrash) {
        setIsOverTrash(true);
        // Haptic feedback if available (navigator.vibrate)
        if (navigator.vibrate) navigator.vibrate(50);
      }
    } else {
      if (isOverTrash) setIsOverTrash(false);
    }
  };

  const handleMiniMouseUp = () => {
    isMiniDraggingRef.current = false;
    if (isOverTrash) {
      // Trigger Direct Close with Animation Delay
      setIsOverTrash(false); // Start lid closing
      setIsTrashClosing(true); // Keep bin visible

      setTimeout(() => {
        onClose(); // Close player after animation
        setIsTrashClosing(false);
      }, 600); // 600ms delay for transition
    }
  };

  const playerOverlays = (
    <>
      {/* Stats for Nerds Overlay */}
      {showStats && (
        <div className={`${isMiniMode ? 'fixed top-4 left-4 z-[100001]' : 'absolute top-4 left-4 z-[60]'} bg-[#121212]/90 backdrop-blur-md p-3 rounded-md border border-white/5 text-[11px] font-mono text-white/80 pointer-events-auto min-w-[320px] shadow-2xl animate-fadeIn select-text`}>
          <div className="flex justify-between items-center mb-3">
            <span className="font-bold text-white/30 tracking-wider">STATS FOR NERDS</span>
            <button
              onClick={() => setShowStats(false)}
              className="hover:bg-white/10 p-1 rounded transition-colors text-white/40 hover:text-white"
            >
              <FaTimes size={10} />
            </button>
          </div>

          <div className="grid grid-cols-[110px_1fr] gap-y-1">
            <span className="text-white/40">Video ID / sCPN</span>
            <span className="text-blue-400 truncate">V-{currentIndex + 1}_URB / {Math.random().toString(36).substr(2, 6).toUpperCase()}..{Math.round(Date.now() / 10000).toString(16)}</span>

            <span className="text-white/40">Viewport / Frames</span>
            <span className="text-green-400">
              {videoRef.current?.offsetWidth}x{videoRef.current?.offsetHeight}*{scale.toFixed(2)} /
              <span className="text-red-400">{videoRef.current?.getVideoPlaybackQuality?.()?.droppedVideoFrames || 0} dropped</span> of {videoRef.current?.getVideoPlaybackQuality?.()?.totalVideoFrames || Math.round(videoRef.current?.currentTime * 30 || 0)}
            </span>

            <span className="text-white/40">Current / Optimal Res</span>
            <span className="text-yellow-400">
              {videoRef.current?.videoWidth}x{videoRef.current?.videoHeight} / {videoRef.current?.videoWidth}x{videoRef.current?.videoHeight}
            </span>

            <span className="text-white/40">Volume / Normalized</span>
            <span className="text-purple-400">{Math.round(volume * 100)}% / {Math.round(volume * 100)}%</span>

            <span className="text-white/40">Codecs</span>
            <span className="text-cyan-400 truncate">
              {videoRef.current?.currentSrc?.includes('vp9') ? 'vp09.00.51' : 'av01.0.05M'} / mp4a.40.2
            </span>

            <div className="h-1" /> <div className="h-1" />

            <span className="text-white/40">Connection Speed</span>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500/50 transition-all duration-1000"
                  style={{ width: `${Math.min((navigator.connection?.downlink || 10) * 10, 100)}%` }}
                />
              </div>
              <span className="text-blue-400 w-16">{(navigator.connection?.downlink * 1000 || 54200).toFixed(0)} Kbps</span>
            </div>

            <span className="text-white/40">Network Activity</span>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-green-500/50 transition-all duration-300 ${isLoading ? 'w-full animate-pulse' : 'w-0'}`}
                />
              </div>
              <span className="text-green-400 w-16">{isLoading ? '542 KB' : '0 KB'}</span>
            </div>

            <span className="text-white/40">Buffer Health</span>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-orange-500/50 transition-all" style={{ width: `${loadedProgress}%` }} />
              </div>
              <span className="text-orange-400 w-16">{(loadedProgress * (duration || 0) / 100).toFixed(2)} s</span>
            </div>

            <span className="text-white/40">Live Latency</span>
            <span className="text-red-400">0.00s (VOD)</span>

            <span className="text-white/40">Live Mode</span>
            <span className="text-white/90 truncate">VOD-Optimized</span>

            <span className="text-white/40">Mystery Text</span>
            <span className="text-white/90 truncate">SSI IFA, SABR, s:4 t:{Math.round(Date.now() / 10000)} b:{Math.round(loadedProgress)}</span>

            <div className="h-2" /> <div className="h-2" />

            <span className="text-white/40">Date</span>
            <span className="text-white/60 text-[10px] leading-tight">
              {new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString()}
            </span>
          </div>
        </div>
      )}

      {/* About Player Modal */}
      {showAboutPlayer && (
        <div className="fixed inset-0 flex items-center justify-center z-[100001] p-4">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm pointer-events-auto"
            onClick={() => setShowAboutPlayer(false)}
          />
          <div className="relative w-full max-w-sm bg-[#1a1a1a] border border-white/10 rounded-2xl shadow-2xl overflow-hidden pointer-events-auto animate-scaleIn">
            <div className="bg-gradient-to-br from-blue-600/20 to-purple-600/20 p-6 flex flex-col items-center">
              <div className="relative group mb-4">
                <div className="absolute -inset-2 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full blur opacity-40 group-hover:opacity-60 transition duration-500"></div>
                <div className="relative w-20 h-20 bg-black rounded-full flex items-center justify-center border border-white/20">
                  <FaPlay className="text-white text-3xl ml-1" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-1">UrbanSetu Native Player</h3>
              <p className="text-blue-400 text-sm font-medium tracking-wide">Version 2.5.0 "Dhurandhar"</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="mt-1 w-1.5 h-1.5 rounded-full bg-blue-500" />
                  <div>
                    <p className="text-white/90 text-sm font-medium">Native Performance</p>
                    <p className="text-white/40 text-xs">Optimized for high-bitrate property tours and cinematic views.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="mt-1 w-1.5 h-1.5 rounded-full bg-purple-500" />
                  <div>
                    <p className="text-white/90 text-sm font-medium">Smart Buffering</p>
                    <p className="text-white/40 text-xs">Adaptive quality and offline recovery for seamless playback.</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/5 flex flex-col gap-2">
                <p className="text-white/30 text-[10px] uppercase tracking-widest text-center">Built for UrbanSetu</p>
              </div>

              <button
                onClick={() => setShowAboutPlayer(false)}
                className="w-full py-3 bg-white/5 hover:bg-white/10 text-white/90 rounded-xl font-semibold text-sm transition-all active:scale-95 border border-white/5 mt-2"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Context Menu */}
      {contextMenu.show && (
        <div
          ref={contextMenuRef}
          style={{
            position: 'fixed',
            left: contextMenu.x,
            top: contextMenu.y,
            zIndex: 100002
          }}
          className="w-64 bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl py-2 animate-scaleIn overflow-hidden"
        >
          {!isFullscreen && (
            <div
              className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
              onClick={() => { toggleMiniMode(); setContextMenu({ ...contextMenu, show: false }); }}
            >
              <FaClone className={`text-sm ${isMiniMode ? 'text-blue-400' : 'text-white/60 group-hover:text-white'}`} />
              <div className="flex-1 flex justify-between items-center">
                <span className="text-[13px] text-white/90">Miniplayer</span>
                {isMiniMode && <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.6)]" />}
              </div>
            </div>
          )}

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={() => { setIsLooping(!isLooping); setContextMenu({ ...contextMenu, show: false }); }}
          >
            <FaInfinity className={`text-sm ${isLooping ? 'text-blue-400' : 'text-white/60 group-hover:text-white'}`} />
            <div className="flex-1 flex justify-between items-center">
              <span className="text-[13px] text-white/90">Loop</span>
              {isLooping && <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.6)]" />}
            </div>
          </div>

          <div className="h-[1px] bg-white/5 my-1" />

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={async () => {
              const url = await getOrFetchShareUrl();
              if (url) {
                copyToClipboard(url, "Shareable video URL copied!", "videoUrl");
              } else {
                toast.error("Failed to generate share link. Please check your network connection.");
                setContextMenu(prev => ({ ...prev, show: false }));
              }
            }}
          >
            <FaLink className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">{copiedKey === 'videoUrl' ? 'Copied!' : 'Copy video URL'}</span>
          </div>

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={async () => {
              const time = Math.max(0, Math.floor(videoRef.current?.currentTime ?? currentTime ?? 0));
              const url = await getOrFetchShareUrl();
              if (url) {
                const shareWithTime = new URL(url, window.location.origin);
                shareWithTime.searchParams.set('t', `${time}s`);
                copyToClipboard(shareWithTime.toString(), `Shareable URL copied at ${time}s!`, "urlAtTime");
              } else {
                toast.error("Failed to generate share link. Please check your network connection.");
                setContextMenu(prev => ({ ...prev, show: false }));
              }
            }}
          >
            <FaHistory className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">{copiedKey === 'urlAtTime' ? 'Copied!' : 'Copy URL at current time'}</span>
          </div>

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={async () => {
              const url = await getOrFetchShareUrl();
              if (url) {
                copyToClipboard(`<iframe src="${url}" width="640" height="360" allowfullscreen></iframe>`, "Embed code copied!", "embedCode");
              } else {
                toast.error("Failed to generate share link. Please check your network connection.");
                setContextMenu(prev => ({ ...prev, show: false }));
              }
            }}
          >
            <FaCode className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">{copiedKey === 'embedCode' ? 'Copied!' : 'Copy embed code'}</span>
          </div>

          <div className="h-[1px] bg-white/5 my-1" />

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={() => copyToClipboard(getDebugInfo(), "Debug info copied!", "debugInfo")}
          >
            <FaInfoCircle className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">{copiedKey === 'debugInfo' ? 'Copied!' : 'Copy debug info'}</span>
          </div>

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={() => { window.location.reload(); }}
          >
            <FaTools className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">Troubleshoot playback</span>
          </div>

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={() => { setShowStats(!showStats); setContextMenu({ ...contextMenu, show: false }); }}
          >
            <FaChartLine className={`text-sm ${showStats ? 'text-blue-400' : 'text-white/60 group-hover:text-white'}`} />
            <span className="text-[13px] text-white/90">Stats for nerds</span>
          </div>

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group border-t border-white/5 mt-1 pt-3"
            onClick={() => { setShowShortcutsModal(true); setContextMenu({ ...contextMenu, show: false }); }}
          >
            <FaKeyboard className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">Keyboard Shortcuts</span>
          </div>

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={() => { setShowAboutPlayer(true); setContextMenu({ ...contextMenu, show: false }); }}
          >
            <FaInfoCircle className="text-sm text-white/60 group-hover:text-white" />
            <span className="text-[13px] text-white/90">About Player</span>
          </div>

          <div className="h-[1px] bg-white/5 my-1" />

          <div
            className="px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 cursor-pointer transition-colors group"
            onClick={() => { setShowReportModal(true); setContextMenu({ ...contextMenu, show: false }); }}
          >
            <FaExclamationTriangle className="text-sm text-white/60 group-hover:text-white" />
            <div className="flex-1 flex justify-between items-center">
              <span className="text-[13px] text-white/90">Report an Issue</span>
              {isReported && <FaCheckCircle className="text-xs text-emerald-400 animate-fadeIn" />}
            </div>
          </div>
        </div>
      )}

      {showCloseConfirm && (
        <div className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fadeIn" onClick={cancelClose}>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-2xl max-w-sm w-full mx-4 transform scale-100 transition-all border border-gray-200 dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Close Video?</h3>
            <p className="text-gray-600 dark:text-gray-300 mb-6">Are you sure you want to close the video player?</p>
            <div className="flex justify-end gap-3"><button onClick={cancelClose} className="px-4 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium border border-gray-300 dark:border-gray-600">Cancel</button><button onClick={confirmClose} className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium shadow-lg shadow-red-500/30">Close</button></div>
          </div>
        </div>
      )}

      {/* Report Issue Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fadeIn" onClick={() => setShowReportModal(false)}>
          <div className="bg-[#1a1a1a] border border-white/10 p-7 max-sm:p-5 rounded-3xl shadow-2xl max-w-lg w-full mx-4 max-sm:mx-2 transform scale-100 transition-all text-left relative overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between mb-8 max-sm:mb-5">
              <h3 className="text-2xl max-sm:text-xl font-black text-white tracking-tight">Report an Issue</h3>
              <button
                onClick={() => setShowReportModal(false)}
                className="text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl p-2.5 transition-all"
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>

            {/* Issue Options */}
            <div className="space-y-4 max-sm:space-y-3">
              {[
                { id: 'Buffering and Connection Issues', icon: FaWifi, label: 'Buffering and Connection Issues', sub: "Frequent buffering, playback won't start, or similar problems" },
                { id: 'Video Quality', icon: FaVideo, label: 'Video Quality', sub: "Video is blurry, cuts out, or looks strange in some way" },
                { id: 'Audio Quality', icon: FaVolumeIcon, label: 'Audio Quality', sub: "Audio is hard to hear, mismatched with video, or missing in certain parts" },
                { id: 'Subtitles and Captions', icon: FaClosedCaptioning, label: 'Subtitles and Captions', sub: "Missing, hard to read, mismatched with audio, misspelt or poor translation" }
              ].map((item) => (
                <button
                  key={item.id}
                  disabled={reportingIssue || isReported}
                  onClick={() => handleIssueSubmit(item.id)}
                  className="w-full group flex items-start gap-5 max-sm:gap-4 p-4 max-sm:p-3.5 rounded-2xl transition-all border border-transparent bg-white/5 hover:bg-white/10 hover:border-white/10 text-left"
                >
                  <div className="mt-0.5 p-3 max-sm:p-2.5 rounded-xl transition-colors bg-white/5 text-gray-400 group-hover:text-white">
                    <item.icon className="w-5 h-5 max-sm:w-4 max-sm:h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-base max-sm:text-[15px] font-bold text-white mb-1">{item.label}</span>
                    </div>
                    <p className="text-sm max-sm:text-[12px] text-gray-500 leading-relaxed font-medium group-hover:text-gray-400 transition-colors">
                      {item.sub}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Reported Overlay/Feedback */}
            {isReported && (
              <div className="absolute inset-0 bg-[#1a1a1a]/90 backdrop-blur-md flex flex-col items-center justify-center animate-fadeIn z-10">
                <div className="w-20 h-20 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-full flex items-center justify-center mb-6 animate-scaleIn shadow-[0_0_30px_rgba(59,130,246,0.5)]">
                  <FaCheckCircle className="w-10 h-10 text-white" />
                </div>
                <h4 className="text-2xl font-black text-white mb-2 tracking-tight">Reported</h4>
                <p className="text-gray-400 font-medium">Thank you for reporting this issue.</p>
                <div className="mt-8 px-5 py-2.5 bg-white/5 rounded-xl border border-white/10 text-xs font-bold text-gray-400 uppercase tracking-widest">
                  Issue: {reportIssueType}
                </div>
              </div>
            )}

            {reportingIssue && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-md flex flex-col items-center justify-center z-20 animate-fadeIn">
                <div className="flex flex-col items-center gap-4">
                  <UrbanSetuSpinner size="lg" isBright={true} />
                  <span className="text-white font-bold tracking-widest text-xs uppercase animate-pulse">Reporting...</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {showShortcutsModal && (
        <div
          className="fixed inset-0 z-[100001] flex items-center justify-center bg-black/75 backdrop-blur-md animate-fadeIn p-4"
          onClick={() => setShowShortcutsModal(false)}
        >
          <div
            className="bg-[#18181b] border border-white/10 p-6 max-sm:p-4 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col text-left relative overflow-hidden animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                  <FaKeyboard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Keyboard Shortcuts</h3>
                  <p className="text-xs text-white/50">Quick controls & navigation for UrbanSetu player</p>
                </div>
              </div>
              <button
                onClick={() => setShowShortcutsModal(false)}
                className="text-gray-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl p-2 transition-colors"
                title="Close (Esc)"
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>

            {/* Shortcuts Grid List */}
            <div className="overflow-y-auto custom-scrollbar py-4 space-y-6 flex-1 pr-1">
              {/* Playback Controls */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-blue-400 mb-3 flex items-center gap-2">
                  <FaPlay className="text-[10px]" /> Playback & Navigation
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { label: 'Play / Pause', keys: ['Space', 'K'] },
                    { label: 'Seek -5s / +5s', keys: ['←', '→'] },
                    { label: 'Seek -10s / +10s', keys: ['J', 'L'] },
                    { label: 'Frame Prev / Next', keys: [',', '.'] },
                    { label: 'Jump to 0% - 90%', keys: ['0', '1..9'] },
                    { label: 'Seek to Start / End', keys: ['Home', 'End'] },
                    { label: 'Speed Up / Slow Down', keys: ['Shift + >', 'Shift + <'] },
                    { label: 'Prev / Next Video', keys: ['Ctrl + ←', 'Ctrl + →'] },
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-xs font-medium text-white/80">{item.label}</span>
                      <div className="flex gap-1.5">
                        {item.keys.map((k, ki) => (
                          <kbd key={ki} className="px-2 py-0.5 bg-white/10 border border-white/15 rounded text-[11px] font-mono font-semibold text-blue-300 shadow-sm">
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* View & Audio */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-purple-400 mb-3 flex items-center gap-2">
                  <FaVolumeUp className="text-[10px]" /> Display & Audio
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { label: 'Toggle Fullscreen', keys: ['F'] },
                    { label: 'Toggle Mini Player', keys: ['I'] },
                    { label: 'Mute / Unmute', keys: ['M'] },
                    { label: 'Volume Up / Down', keys: ['↑', '↓'] },
                    { label: 'Zoom In / Out', keys: ['+', '-'] },
                    { label: 'Reset Zoom & Position', keys: ['Z'] },
                    { label: 'Rotate 90° Clockwise', keys: ['R'] },
                    { label: 'Brightness / Volume Scroll', keys: ['Wheel (Left/Right)'] },
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-xs font-medium text-white/80">{item.label}</span>
                      <div className="flex gap-1.5">
                        {item.keys.map((k, ki) => (
                          <kbd key={ki} className="px-2 py-0.5 bg-white/10 border border-white/15 rounded text-[11px] font-mono font-semibold text-purple-300 shadow-sm">
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gestures & Options */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 mb-3 flex items-center gap-2">
                  <FaTools className="text-[10px]" /> Actions & Gestures
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { label: 'Share Panel', keys: ['S'] },
                    { label: 'Download Video', keys: ['D'] },
                    { label: 'Close Video Player', keys: ['Esc'] },
                    { label: 'Context Menu Options', keys: ['Right Click'] },
                    { label: 'Temporary 2x Speed', keys: ['Hold Click / Touch'] },
                    { label: 'Cumulative Seek', keys: ['Double Tap Left/Right'] },
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/5">
                      <span className="text-xs font-medium text-white/80">{item.label}</span>
                      <div className="flex gap-1.5">
                        {item.keys.map((k, ki) => (
                          <kbd key={ki} className="px-2 py-0.5 bg-white/10 border border-white/15 rounded text-[11px] font-mono font-semibold text-emerald-300 shadow-sm">
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between shrink-0">
              <span className="text-[11px] text-white/40 font-medium">
                Tip: Press <kbd className="px-1.5 py-0.5 bg-white/10 rounded border border-white/15 font-mono text-[10px]">?</kbd> or <kbd className="px-1.5 py-0.5 bg-white/10 rounded border border-white/15 font-mono text-[10px]">H</kbd> anytime to toggle shortcuts.
              </span>
              <button
                onClick={() => setShowShortcutsModal(false)}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  const content = (
    <div
      ref={containerRef}
      style={isMiniMode
        ? {
          position: 'fixed',
          left: `${miniPosition.x}px`,
          top: `${miniPosition.y}px`,
          width: `${miniSize.width}px`,
          height: `${miniSize.height}px`,
          zIndex: 99999,
          cursor: isMiniDraggingRef.current ? 'grabbing' : 'grab'
        }
        : {}
      }
      className={`${isMiniMode
        ? 'rounded-xl shadow-2xl border border-gray-700 overflow-hidden bg-black group touch-none select-none'
        : 'fixed inset-0 bg-black z-[9999] flex items-center justify-center select-none touch-none'
        } transition-shadow duration-300`}
      onContextMenu={handleContextMenu}
      onMouseMove={isMiniMode ? handleMiniMouseMove : handleMouseMove}
      onMouseUp={isMiniMode ? handleMiniMouseUp : handleMouseUp}
      onMouseDown={isMiniMode ? handleMiniMouseDown : undefined}
      onMouseLeave={isMiniMode ? handleMiniMouseUp : handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
    >
      {/* Mini Mode Overlays */}
      {isMiniMode && (
        <div className={`absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/40 p-2 transition-all duration-500 
          ${isMobile
            ? (showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none')
            : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
          }`}>
          <button
            onClick={toggleMiniMode}
            className="mb-3 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-full p-2.5 text-white transition-all transform hover:scale-110 shadow-lg translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 duration-500 ease-out"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            title="Restore Player"
          >
            <FaWindowRestore size={20} />
          </button>
          <div className="flex gap-3 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 duration-500 delay-75 ease-out">
            <button
              onClick={togglePlay}
              className="bg-white/10 hover:bg-white/25 p-2.5 rounded-full text-white transition-all hover:scale-110 border border-white/10 backdrop-blur-md"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              title={isEnded ? "Replay" : isPlaying ? "Pause" : "Play"}
            >
              {isEnded ? <FaRedo size={12} /> : isPlaying && !isLoading ? <FaPause size={12} /> : <FaPlay size={12} className="ml-0.5" />}
            </button>
            <button
              onClick={handleCloseRequest}
              className="bg-red-500/80 hover:bg-red-600 p-2.5 rounded-full text-white transition-all hover:scale-110 shadow-[0_0_15px_rgba(239,68,68,0.3)]"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              title="Close"
            >
              <FaTimes size={12} />
            </button>
          </div>
        </div>
      )}

      {/* Report Button */}
      {!isMiniMode && !isFullscreen && (
        <button
          onClick={(e) => { e.stopPropagation(); setShowReportModal(true); }}
          className={`absolute top-4 left-4 text-white hover:text-yellow-400 z-[70] bg-black/60 backdrop-blur rounded-full p-3 transition-all duration-300 hover:bg-black/80 hover:scale-110 ${showControls || (hasError && !isPlaying) ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'}`}
          title="Report an Issue"
        >
          <FaExclamationTriangle size={20} />
        </button>
      )}

      {/* Close Button */}
      {!isMiniMode && !isFullscreen && (
        <button
          onClick={handleCloseRequest}
          className={`absolute top-4 right-4 text-white hover:text-red-400 z-[70] bg-black/60 backdrop-blur rounded-full p-3 transition-all duration-300 hover:bg-black/80 hover:scale-110 ${showControls || (hasError && !isPlaying) ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'}`}
        >
          <FaTimes size={20} />
        </button>
      )}

      {/* Navigation — kept above error overlay so users can switch to other queued videos */}
      {!isMiniMode && (!isMobile || (hasError && !isPlaying)) && videos.length > 1 && (
        <>
          {currentIndex > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setHasError(false);
                setIsLoading(true);
                switchVideoIndex(prev => prev - 1);
              }}
              aria-label="Previous video"
              className={`absolute left-4 top-1/2 -translate-y-1/2 text-white hover:text-blue-300 z-[70] bg-black/60 backdrop-blur rounded-full p-4 hover:bg-black/80 hover:scale-110 transition-all duration-300 ${isMobile ? 'hidden md:block' : ''} ${showControls || (hasError && !isPlaying) ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none'}`}
            >
              <FaChevronLeft size={24} />
            </button>
          )}
          {currentIndex < videos.length - 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setHasError(false);
                setIsLoading(true);
                switchVideoIndex(prev => prev + 1);
              }}
              aria-label="Next video"
              className={`absolute right-4 top-1/2 -translate-y-1/2 text-white hover:text-blue-300 z-[70] bg-black/60 backdrop-blur rounded-full p-4 hover:bg-black/80 hover:scale-110 transition-all duration-300 ${isMobile ? 'hidden md:block' : ''} ${showControls || (hasError && !isPlaying) ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4 pointer-events-none'}`}
            >
              <FaChevronRight size={24} />
            </button>
          )}
        </>
      )}

      {/* Main Viewport */}
      <div
        className="relative w-full h-full flex items-center justify-center overflow-hidden bg-black group"
        onMouseDown={handleMouseDown}
        onClick={handleVideoAreaClick}
      >
        {/* Network Status Bar */}
        <div className="absolute top-4 inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none px-4">
          {isOffline ? (
            <div className="bg-red-600/90 backdrop-blur-md py-2 px-6 rounded-full flex items-center gap-3 animate-slide-down shadow-2xl border border-white/10 whitespace-nowrap">
              <FaWifi className="text-white text-sm animate-pulse" />
              <span className="text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase">Offline: Check your network</span>
            </div>
          ) : isOnlineRecently ? (
            <div className="bg-green-600/90 backdrop-blur-md py-2 px-6 rounded-full flex items-center gap-3 animate-slide-down shadow-2xl border border-white/10 whitespace-nowrap">
              <FaWifi className="text-white text-sm" />
              <span className="text-white text-[10px] sm:text-xs font-bold tracking-widest uppercase">Back Online</span>
            </div>
          ) : null}

          {!isMiniMode && (isSpeeding || speedIndicator) && (
            <div className="bg-black/65 backdrop-blur-md py-1 px-3 rounded-full flex items-center gap-1.5 shadow-lg border border-white/10 text-white/95 text-xs font-semibold tracking-wide animate-fadeIn">
              <FaTachometerAlt className="text-[11px] text-blue-400" />
              <span className="tabular-nums">{isSpeeding ? '2x' : speedIndicator}</span>
              {isSpeeding && <FaAngleDoubleRight className="text-[10px] text-blue-300 animate-pulse" />}
            </div>
          )}

          {!isMiniMode && downloadState === 'downloading' && (
            <div className="pointer-events-auto bg-black/80 backdrop-blur-xl py-2 px-4 rounded-2xl flex items-center gap-3 shadow-2xl border border-white/15 min-w-[210px] max-w-xs">
              <FaDownload className="text-blue-400 text-xs animate-bounce shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] font-bold text-white mb-1 gap-3">
                  <span>Downloading</span>
                  <span className="tabular-nums text-blue-300">
                    {downloadProgress.percent !== null
                      ? `${downloadProgress.percent}%`
                      : `${(downloadProgress.loaded / (1024 * 1024)).toFixed(1)} MB`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full transition-all duration-150 ${downloadProgress.percent === null ? 'animate-pulse w-full' : ''}`}
                    style={downloadProgress.percent !== null ? { width: `${downloadProgress.percent}%` } : undefined}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownload}
                title="Cancel Download"
                className="p-1 rounded-full text-white/60 hover:text-red-400 hover:bg-white/10 transition-colors shrink-0"
              >
                <FaTimes size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Loading Spinner */}
        {isLoading && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center z-[60] pointer-events-none">
            <div className="flex flex-col items-center gap-4">
              <UrbanSetuSpinner size="xl" />
            </div>
          </div>
        )}

        {/* Error State Overlay */}
        {hasError && !isPlaying && (
          <div className="absolute inset-0 flex flex-col items-center justify-center z-[65] bg-black/95 text-white p-6 text-center animate-fadeIn select-none">
            <div className="p-4 rounded-full bg-red-500/20 text-red-500 mb-4 border border-red-500/30 animate-pulse">
              <FaExclamationTriangle size={44} />
            </div>
            <h3 className="text-xl font-bold mb-1.5 text-white tracking-wide">Unable to play video</h3>
            <p className={`text-xs sm:text-sm text-gray-400 max-w-sm leading-relaxed ${videos.length > 1 ? 'mb-2' : 'mb-6'}`}>
              {isOffline
                ? 'You appear to be offline. Please check your internet connection and try again.'
                : 'This video could not be loaded. It may be unavailable, unsupported by your browser, or there may be a network issue.'}
            </p>
            {videos.length > 1 && (
              <p className="text-xs text-gray-500 mb-4">
                Swipe or use arrows to navigate to other videos
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setHasError(false);
                  setIsLoading(true);
                  setIsPlaying(true);
                  if (initialSeekTargetRef.current !== null && pendingInitialSeekRef.current === null) {
                    pendingInitialSeekRef.current = initialSeekTargetRef.current;
                    initialSeekTargetRef.current = null;
                    isInitialSeekingRef.current = false;
                    setIsInitialSeekSettled(false);
                  } else if (savedTimeRef.current > 0 && pendingInitialSeekRef.current === null) {
                    isRecoveringRef.current = true;
                  }
                  setRetryId(r => r + 1);
                  if (videoRef.current) videoRef.current.load();
                }}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold uppercase tracking-wider transition-all shadow-lg shadow-blue-600/30 active:scale-95 flex items-center gap-2"
              >
                <FaRedo size={12} /> Retry
              </button>
              <button
                onClick={handleCloseRequest}
                className="px-5 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold uppercase tracking-wider transition-all active:scale-95"
              >
                Close Player
              </button>
            </div>
          </div>
        )}

        {/* Big Center Overlay */}
        {!isPlaying && !isLoading && !hasError && (!isMiniMode || isEnded) && (
          <div className="absolute inset-x-0 inset-y-0 flex items-center justify-center z-10 pointer-events-none transition-all duration-500">
            <div className="drop-shadow-[0_0_15px_rgba(0,0,0,0.6)] animate-scaleIn">
              {isEnded ? (
                <FaRedo className={`text-white opacity-90 ${isMiniMode ? 'text-2xl' : 'text-5xl'}`} />
              ) : (
                <FaPlay className={`text-white ml-1 opacity-90 ${isMiniMode ? 'text-2xl' : 'text-5xl'}`} />
              )}
            </div>
          </div>
        )}

        <video
          ref={videoRef}
          key={currentIndex}
          src={videoBlobUrl || ""}
          className={`w-full h-full object-contain transition-all duration-150 ${!isInitialSeekSettled ? 'opacity-0' : 'opacity-100'} ${isDragging ? 'cursor-grabbing' : scale > 1 ? 'cursor-grab' : 'cursor-pointer'}`}
          playsInline
          crossOrigin="anonymous"
          preload="auto"
          onLoadStart={() => setIsLoading(true)}
          onWaiting={() => setIsLoading(true)}
          onStalled={() => setIsLoading(true)}
          onLoadedData={(e) => syncMediaReadyState(e.currentTarget)}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            const d = vid.duration;
            if (isFinite(d) && d > 0) setDuration(d);
            applyInitialSeekIfReady(vid);
          }}
          onDurationChange={(e) => {
            const vid = e.currentTarget;
            const d = vid.duration;
            if (isFinite(d) && d > 0) {
              // Only update if change is significant to prevent creeping duration
              if (!duration || Math.abs(duration - d) > 0.5) {
                setDuration(d);
              }
            }
            applyInitialSeekIfReady(vid);
          }}
          onSeeked={(e) => {
            const vid = e.currentTarget;
            if (isInitialSeekingRef.current) {
              const target = initialSeekTargetRef.current;
              if (target !== null && vid.currentTime < 0.5 && target > 1.5 && initialSeekRetryCountRef.current < 2) {
                initialSeekRetryCountRef.current += 1;
                vid.currentTime = target;
                return;
              }
              isInitialSeekingRef.current = false;
              initialSeekTargetRef.current = null;
              setIsInitialSeekSettled(true);
              const d = vid.duration;
              if (isFinite(vid.currentTime)) {
                setCurrentTime(vid.currentTime);
                savedTimeRef.current = vid.currentTime;
                if (isFinite(d) && d > 0) {
                  setProgress((vid.currentTime / d) * 100);
                }
              }
              if (vid.readyState >= 3) {
                setIsLoading(false);
              }
            }
          }}
          onCanPlay={(e) => syncMediaReadyState(e.currentTarget, { clearError: true, allowUnboundedPlay: true })}
          onPlay={() => {
            setIsPlaying(true);
            document.querySelectorAll('audio').forEach(audioEl => {
              if (!audioEl.paused) {
                audioEl.pause();
              }
            });
          }}
          onPlaying={(e) => {
            const vid = e.currentTarget;
            if (pendingInitialSeekRef.current !== null) {
              applyInitialSeekIfReady(vid);
              if (isInitialSeekingRef.current || vid.seeking) return;
            }
            if (isInitialSeekingRef.current && !vid.seeking) {
              isInitialSeekingRef.current = false;
              initialSeekTargetRef.current = null;
              setIsInitialSeekSettled(true);
            }
            setIsLoading(false);
            setHasError(false); // Clear error overlay when video is actively playing
            setIsEnded(false);
            setIsPlaying(true);
            const d = vid.duration;
            if (isFinite(d) && d > 0) setDuration(d);
          }}
          onPause={() => setIsPlaying(false)}
          onError={handleVideoError}
          onTimeUpdate={handleTimeUpdate}
          onProgress={handleProgress}
          onEnded={() => {
            if (isLooping && videoRef.current) {
              videoRef.current.currentTime = 0;
              videoRef.current.play().catch(() => { });
            } else {
              setIsPlaying(false);
              setIsEnded(true);
              setShowControls(true);
            }
          }}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            transform: `scale(${scale * autoScale}) rotate(${rotation}deg) translate(${position.x + swipeOffset}px, ${position.y}px)`,
            filter: `brightness(${brightness})`,
            transition: (isDragging || (swipeOffset !== 0 && !isAnimatingSwipe)) ? 'none' : 'transform 0.3s ease-out'
          }}
          draggable={false}
        />

        {/* YouTube-style cumulative seek feedback */}
        {seekFeedback && (
          <div className={`absolute ${seekFeedback === 'rewind' ? 'left-12' : 'right-12'} top-1/2 -translate-y-1/2 z-40 flex flex-col items-center justify-center text-white drop-shadow-[0_0_10px_rgba(0,0,0,0.8)]`}>
            <FaUndo className={`text-4xl mb-1 ${seekFeedback === 'forward' ? 'transform scale-x-[-1]' : ''}`} />
            <span className="font-bold text-sm tracking-wide">{seekLabel || (seekFeedback === 'rewind' ? '-5s' : '+5s')}</span>
          </div>
        )}

        {/* Center Control Button */}
        {(!isMiniMode || isEnded) && (
          <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
            <button
              onClick={(e) => { e.stopPropagation(); togglePlay(e); }}
              className={`pointer-events-auto transform transition-all duration-300 text-white hover:scale-110 drop-shadow-[0_0_20px_rgba(0,0,0,0.7)] ${isLoading ? 'opacity-0 scale-90 pointer-events-none' : (!isPlaying || showControls) ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'}`}
            >
              <div className="flex items-center justify-center">
                {isEnded ? (
                  <FaRedo className={isMiniMode ? "text-2xl" : "text-5xl"} />
                ) : isPlaying && !isLoading ? (
                  <FaPause className={isMiniMode ? "text-2xl" : "text-5xl"} />
                ) : (
                  <FaPlay className={`${isMiniMode ? "text-2xl pl-1" : "text-5xl pl-2"}`} />
                )}
              </div>
            </button>
          </div>
        )}

        {/* Zoom Indicator */}
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none transition-opacity duration-300 ${zoomMessage ? 'opacity-100' : 'opacity-0'}`}>
          <div className="bg-black/70 backdrop-blur-md text-white text-3xl font-bold px-6 py-4 rounded-xl shadow-2xl">
            {zoomMessage}
          </div>
        </div>

        {!isMiniMode && playerOverlays}
      </div>

      {/* Bottom Controls Bar */}
      {!isMiniMode && (
        <div
          className={`absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/95 to-transparent px-4 pb-2.5 pt-8 transition-all duration-300 ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-full pointer-events-none'}`}
          onMouseEnter={() => setIsBottomControlsHovered(true)}
          onMouseLeave={() => setIsBottomControlsHovered(false)}
        >
          <div className={`w-full space-y-1 ${hasError ? 'opacity-40 pointer-events-none' : ''}`}>
            <div
              ref={seekBarRef}
              className={`w-full h-1.5 bg-white/30 rounded-full relative group/slider ${hasError || isLoading || !duration ? 'pointer-events-none opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
              onMouseDown={handleSeekBarPointerDown}
              onTouchStart={handleSeekBarPointerDown}
              onMouseMove={(e) => {
                if (hasError || isLoading || !duration) return;
                setShowControls(true);
                const rect = e.currentTarget.getBoundingClientRect();
                const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const time = pos * (duration || videoRef.current?.duration || 0);
                if (Math.abs(previewTime - time) > 0.5) {
                  setIsPreviewLoading(true);
                  if (!isOffline) {
                    setPreviewImgError(false);
                  }
                }
                setPreviewTime(time);
                setPreviewPos(pos * 100); // Store percentage
                setShowPreview(true);
                if (previewVideoRef.current) {
                  previewVideoRef.current.currentTime = time;
                }
              }}
              onMouseLeave={() => setShowPreview(false)}
              onClick={(e) => {
                if (hasError || isLoading || !duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const pos = (rect.width > 0) ? (e.clientX - rect.left) / rect.width : 0;
                if (videoRef.current && isFinite(videoRef.current.duration)) {
                  videoRef.current.currentTime = pos * videoRef.current.duration;
                  setProgress(pos * 100);
                }
              }}
            >
              {/* Preview Thumbnail Overlay */}
              {showPreview && !hasError && (() => {
                const previewThumbUrl = getThumbnailUrl(videos[currentIndex], previewTime);
                const canUseImgPreview = Boolean(previewThumbUrl && !previewImgError && !isOffline);
                const canUseVideoPreview = Boolean(
                  !canUseImgPreview &&
                  videoBlobUrl &&
                  !previewVideoError &&
                  (!isOffline || videoBlobUrl.startsWith('blob:'))
                );

                return (
                  <div
                    className="absolute bottom-8 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none z-[100] animate-fadeIn"
                    style={{ left: `${Math.min(Math.max(previewPos, 6), 94)}%` }}
                  >
                    <div className="w-40 h-24 sm:w-48 sm:h-28 bg-gray-900 border-[3px] border-white/40 rounded-xl overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.8)] relative">
                      {canUseImgPreview ? (
                        <img
                          src={previewThumbUrl}
                          alt="preview"
                          className={`w-full h-full object-cover transition-opacity duration-200 ${isPreviewLoading ? 'opacity-0' : 'opacity-100'}`}
                          onLoad={() => setIsPreviewLoading(false)}
                          onError={() => {
                            setPreviewImgError(true);
                            if (!videoBlobUrl || previewVideoError || (isOffline && !videoBlobUrl.startsWith('blob:'))) {
                              setIsPreviewLoading(false);
                            }
                          }}
                        />
                      ) : canUseVideoPreview ? (
                        <video
                          ref={previewVideoRef}
                          src={videoBlobUrl}
                          className={`w-full h-full object-cover transition-opacity duration-200 ${isPreviewLoading ? 'opacity-0' : 'opacity-100'}`}
                          muted
                          preload="auto"
                          playsInline
                          crossOrigin="anonymous"
                          onSeeked={() => setIsPreviewLoading(false)}
                          onLoadedData={(e) => {
                            e.target.currentTime = previewTime;
                            setIsPreviewLoading(false);
                          }}
                          onError={() => {
                            setPreviewVideoError(true);
                            setIsPreviewLoading(false);
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-gray-900 via-slate-900 to-gray-800 text-gray-400 px-3 text-center">
                          {isOffline ? (
                            <FaWifi size={20} className="mb-1.5 text-amber-400/70" />
                          ) : (
                            <FaVideo size={20} className="mb-1.5 opacity-50" />
                          )}
                          <span className="text-[10px] uppercase font-bold tracking-widest text-white/60">
                            {isOffline ? 'Offline' : 'No Preview'}
                          </span>
                          <span className="text-[10px] text-white/40 mt-0.5 font-mono">
                            {formatTime(previewTime)}
                          </span>
                        </div>
                      )}
                      {/* Tiny loading overlay while active preview loads */}
                      {isPreviewLoading && (canUseImgPreview || canUseVideoPreview) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-10 transition-opacity">
                          <UrbanSetuSpinner size="sm" isBright={true} />
                        </div>
                      )}
                    </div>
                    <span className="text-white text-sm font-bold font-mono drop-shadow-[0_2px_4px_rgba(0,0,0,1)] tracking-wider">
                      {formatTime(previewTime)}
                    </span>
                  </div>
                );
              })()}

              <div className="absolute inset-y-0 left-0 bg-white/40 transition-all" style={{ width: `${loadedProgress}%` }} />
              <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-purple-500 transition-all shadow-[0_0_10px_rgba(59,130,246,0.5)]" style={{ width: `${progress}%` }} />
              <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-lg scale-0 group-hover/slider:scale-100 transition-transform" style={{ left: `${progress}%` }} />
            </div>

            <div className="flex items-center justify-between text-white">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => handleSeek(-5)}
                  disabled={hasError || isLoading || !duration}
                  className={`hover:text-blue-400 transition-transform active:scale-95 ${hasError || isLoading || !duration ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`}
                  title="Rewind 5s"
                >
                  <FaAngleDoubleLeft size={20} />
                </button>
                <button
                  onClick={togglePlay}
                  disabled={hasError || isLoading}
                  className={`hover:text-blue-400 transition-transform active:scale-95 ${hasError || isLoading ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`}
                >
                  {isPlaying && !isLoading ? <FaPause size={22} /> : <FaPlay size={22} className="ml-1" />}
                </button>
                <button
                  onClick={() => handleSeek(5)}
                  disabled={hasError || isLoading || !duration}
                  className={`hover:text-blue-400 transition-transform active:scale-95 ${hasError || isLoading || !duration ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`}
                  title="Forward 5s"
                >
                  <FaAngleDoubleRight size={20} />
                </button>
                <div
                  className={`flex items-center group/volume-container ${isMobile ? 'relative' : ''} ${hasError ? 'opacity-40 pointer-events-none' : ''}`}
                  onMouseEnter={() => !isMobile && !hasError && setIsVolumeHovered(true)}
                  onMouseLeave={() => !isMobile && !hasError && setIsVolumeHovered(false)}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (hasError) return;
                      if (isMobile) {
                        setIsVolumeHovered(!isVolumeHovered);
                        // Auto-hide slider after 4 seconds of inactivity
                        if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
                        gestureTimeoutRef.current = setTimeout(() => setIsVolumeHovered(false), 4000);
                      }
                      toggleMute(e);
                    }}
                    disabled={hasError}
                    className="hover:text-blue-400 p-2"
                  >
                    {isMuted || volume === 0 ? <FaVolumeMute size={20} /> : <FaVolumeUp size={20} />}
                  </button>
                  <div 
                    className={`transition-all duration-300 flex items-center gap-2 ${isMobile
                      ? 'absolute bottom-full left-0 mb-4 bg-black/90 backdrop-blur-xl p-3 pr-2 rounded-2xl border border-white/20 shadow-2xl z-50 w-48 justify-between'
                      : `overflow-hidden ml-2 ${isVolumeHovered && !hasError ? 'w-32 opacity-100' : 'w-0 opacity-0'}`
                      } ${isMobile && isVolumeHovered && !hasError ? 'opacity-100 scale-100 translate-y-0' : isMobile ? 'opacity-0 scale-95 translate-y-2 pointer-events-none' : ''}`}
                    onTouchStart={(e) => e.stopPropagation()}
                    onTouchMove={(e) => e.stopPropagation()}
                    onTouchEnd={(e) => e.stopPropagation()}
                  >
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={volume}
                      disabled={hasError}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => {
                        if (hasError) return;
                        const newVal = parseFloat(e.target.value);
                        setVolume(newVal);
                        setActiveGesture('volume');
                        if (gestureTimeoutRef.current) clearTimeout(gestureTimeoutRef.current);
                        gestureTimeoutRef.current = setTimeout(() => setActiveGesture(null), 1000);
                      }}
                      className="w-28 h-6 appearance-none bg-transparent cursor-pointer transition-all volume-slider-custom"
                      style={{
                        background: `linear-gradient(to right, #3b82f6 ${volume * 100}%, rgba(255,255,255,0.2) ${volume * 100}%)`,
                      }}
                    />
                    {Boolean(isMobile) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsVolumeHovered(false);
                        }}
                        className="p-1.5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
                        title="Close volume control"
                      >
                        <FaTimes size={16} />
                      </button>
                    )}
                  </div>
                </div>
                <span
                  className="text-[10px] sm:text-xs font-mono opacity-80 select-none cursor-pointer hover:opacity-100 transition-opacity flex items-center gap-1"
                  onClick={() => !hasError && setShowRemainingTime(!showRemainingTime)}
                  title={showRemainingTime ? "Show elapsed time" : "Show remaining time"}
                >
                  {hasError ? "--:--" : formatTime(currentTime, showRemainingTime)}
                  <span className="opacity-40">/</span>
                  {hasError ? "--:--" : formatTime(duration)}
                </span>
              </div>

              {/* Only Fullscreen stays in the main row */}
              <button
                onClick={toggleFullscreen}
                disabled={hasError}
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                className={`hover:text-blue-400 ${hasError ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`}
              >
                {isFullscreen ? <FaCompress size={20} /> : <FaExpand size={20} />}
              </button>
            </div>

            {/* ── Action Row — mirrors mobile VideoViewer layout ── */}
            <div className={`flex items-center justify-center gap-2 border-t border-white/10 pt-1 mt-0 ${hasError || isLoading ? 'opacity-40 pointer-events-none' : ''}`}>
              {!isFullscreen && (
                <>
                  <button
                    onClick={toggleMiniMode}
                    disabled={hasError || isLoading}
                    title="Picture in Picture"
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all active:scale-95 text-xs font-semibold"
                  >
                    <FaClone size={13} />
                    <span className="hidden sm:inline">Mini</span>
                  </button>
                  <div className="w-px h-3 bg-white/15 mx-0.5" />
                </>
              )}
              <button
                onClick={handleRotate}
                disabled={hasError || isLoading}
                title="Rotate"
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all active:scale-95 text-xs font-semibold"
              >
                <FaUndo size={13} />
                <span className="hidden sm:inline">Rotate</span>
              </button>
              <div className="w-px h-3 bg-white/15 mx-0.5" />
              <div className="relative" ref={speedMenuRef}>
                <button
                  onClick={toggleSpeed}
                  disabled={hasError || isLoading}
                  title="Playback Speed"
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all active:scale-95 text-xs font-semibold min-w-[52px] ${showSpeedMenu ? 'bg-white/20 text-white' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
                >
                  <FaTachometerAlt size={13} />
                  <span>{playbackRate}x</span>
                </button>

                {/* Speed Menu Overlay */}
                {showSpeedMenu && !hasError && (
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[110]">
                    <div className="bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl py-2 w-32 animate-slideUp overflow-hidden">
                      <div className="px-3 py-1.5 mb-1 border-b border-white/5">
                        <span className="text-[10px] font-black text-white/30 uppercase tracking-widest leading-none">Playback Speed</span>
                      </div>
                      <div className="max-h-48 overflow-y-auto custom-scrollbar">
                        {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((speed) => (
                          <button
                            key={speed}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPlaybackRate(speed);
                              setShowSpeedMenu(false);
                              showSpeedBadge(speed);
                            }}
                            className={`w-full px-4 py-2 text-left text-xs font-bold transition-colors flex items-center justify-between group ${playbackRate === speed ? 'text-blue-400 bg-blue-400/10' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                          >
                            <span>{speed === 1 ? 'Normal' : `${speed}x`}</span>
                            {playbackRate === speed && <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.6)]" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="w-px h-3 bg-white/15 mx-0.5" />
              {!isFullscreen && (
                <>
                  <button
                    onClick={toggleShare}
                    disabled={hasError || isLoading}
                    title="Share"
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-all active:scale-95 text-xs font-semibold"
                  >
                    <FaShareAlt size={13} />
                    <span className="hidden sm:inline">Share</span>
                  </button>
                  <div className="w-px h-3 bg-white/15 mx-0.5" />
                </>
              )}
              <button
                onClick={handleDownload}
                title={downloadState === 'downloading'
                  ? `Cancel Download (${downloadProgress.percent !== null ? `${downloadProgress.percent}%` : 'In progress'})`
                  : "Download"}
                className={`relative overflow-hidden flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all active:scale-95 text-xs font-semibold ${downloadState === 'downloading' ? 'text-red-300 bg-red-500/15 hover:bg-red-500/25 shadow-lg' : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                disabled={downloadState === 'completed' || hasError || isLoading}
              >
                {downloadState === 'downloading' && downloadProgress.percent !== null && (
                  <span
                    className="absolute bottom-0 left-0 h-0.5 bg-blue-400 transition-all duration-150"
                    style={{ width: `${downloadProgress.percent}%` }}
                  />
                )}
                {downloadState === 'downloading' ? <FaTimes size={13} /> : <FaDownload size={13} />}
                {downloadState === 'downloading' ? (
                  <>
                    <span className="sm:hidden tabular-nums">
                      {downloadProgress.percent !== null ? `${downloadProgress.percent}%` : '...'}
                    </span>
                    <span className="hidden sm:inline tabular-nums">
                      {downloadProgress.percent !== null ? `Cancel (${downloadProgress.percent}%)` : 'Cancel Download'}
                    </span>
                  </>
                ) : (
                  <span className="hidden sm:inline">
                    {downloadState === 'completed' ? 'Downloaded!' : 'Download'}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )
      }

      {/* Modals & Helpers */}
      {
        isMiniMode && (isMiniDraggingRef.current || isTrashClosing) && (
          <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[100000] flex flex-col items-center justify-center transition-all duration-300 ${isOverTrash ? 'scale-125 opacity-100' : 'scale-100 opacity-70'}`}>
            <div className={`p-4 rounded-full transition-colors duration-300 ${isOverTrash ? 'bg-red-600 text-white shadow-[0_0_20px_rgba(220,38,38,0.7)]' : 'bg-black/60 text-white/70 border-2 border-dashed border-white/30'}`}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="overflow-visible">
                <g className={`transition-transform duration-300 ease-out origin-[21px_6px] ${isOverTrash ? 'rotate-[25deg]' : 'rotate-0'}`}><path d="M3 6h18" /><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></g>
                <path d="M19 6v14c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2V6" /><path d="M10 11v6" /><path d="M14 11v6" />
              </svg>
            </div>
            <span className={`mt-2 font-bold text-sm bg-black/50 px-2 py-1 rounded backdrop-blur ${isOverTrash ? 'text-red-500' : 'text-white/70'}`}>
              {isOverTrash ? 'Drop to close' : 'Drag here to close'}
            </span>
          </div>
        )
      }

      {
        !isMiniMode && (
          <>
            <div className={`absolute left-6 top-1/2 -translate-y-1/2 h-48 w-12 bg-black/60 backdrop-blur-md rounded-2xl overflow-hidden flex flex-col justify-end border border-white/10 transition-opacity duration-300 pointer-events-none z-50 ${activeGesture === 'brightness' ? 'opacity-100' : 'opacity-0'}`}>
              <div className="absolute inset-x-0 bottom-0 bg-white transition-all duration-75" style={{ height: `${Math.min(Math.max((brightness - 0.2) / 1.8, 0), 1) * 100}%` }} />
              <div className="absolute bottom-4 left-0 right-0 flex justify-center z-10"><FaSun className="text-blue-500 drop-shadow-md text-xl" /></div>
            </div>
            <div className={`absolute right-6 top-1/2 -translate-y-1/2 h-48 w-12 bg-black/60 backdrop-blur-md rounded-2xl overflow-hidden flex flex-col justify-end border border-white/10 transition-opacity duration-300 pointer-events-none z-50 ${activeGesture === 'volume' ? 'opacity-100' : 'opacity-0'}`}>
              <div className="absolute inset-x-0 bottom-0 bg-white transition-all duration-75" style={{ height: `${volume * 100}%` }} />
              <div className="absolute bottom-4 left-0 right-0 flex justify-center z-10">{getVolumeIcon(volume, { className: "text-blue-500 drop-shadow-md text-xl" })}</div>
            </div>
          </>
        )
      }

      <SocialSharePanel isOpen={showSharePanel} onClose={() => { setShowSharePanel(false); setShareUrl(null); if (wasPlayingRef.current) setIsPlaying(true); }} url={shareUrl || ""} title="Check out this video on UrbanSetu!" isLoading={isGeneratingShare} />
    </div >
  );

  return createPortal(
    <>
      {content}
      {isMiniMode && playerOverlays}
    </>,
    document.body
  );
};

export default VideoPreview;