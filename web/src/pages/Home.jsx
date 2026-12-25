import React, { useEffect, useState, useRef, useMemo } from "react";
import HomeSkeleton from "../components/skeletons/HomeSkeleton";
import { Link, useNavigate } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination, EffectFade } from "swiper/modules";
import "swiper/css/bundle";
import "swiper/css/effect-fade";
import "swiper/css/pagination";
import ListingItem from "../components/ListingItem";
import ListingSkeletonGrid from "../components/skeletons/ListingSkeletonGrid";
import { useSelector, useDispatch } from "react-redux";
import { clearWelcomeBack } from "../redux/user/userSlice.js";
import EncryptedText from "../components/ui/EncryptedText";
import ContactSupportWrapper from "../components/ContactSupportWrapper";
import AdvancedImage from "../components/AdvancedImage";
import GeminiAIWrapper from "../components/GeminiAIWrapper";
import { usePageTitle } from '../hooks/usePageTitle';
import Typewriter from "../components/ui/Typewriter";
import { FaEye, FaEyeSlash, FaChevronLeft, FaChevronRight, FaCalendarAlt, FaListAlt, FaBell, FaCommentDots, FaExclamationTriangle, FaArrowDown, FaSearch, FaHome, FaHeart, FaStar, FaMapMarkerAlt, FaPhone, FaEnvelope, FaShieldAlt, FaAward, FaUsers, FaChartLine, FaLightbulb, FaRocket, FaGem, FaQuoteLeft, FaQuoteRight, FaCheckCircle, FaClock, FaHandshake, FaGlobe, FaMobile, FaDesktop, FaTablet, FaInfoCircle, FaArrowRight, FaRobot, FaThumbsUp, FaComment, FaBookOpen, FaNewspaper, FaGraduationCap, FaFire, FaTimes, FaPlay, FaFilm } from "react-icons/fa";
import SeasonalEffects from "../components/SeasonalEffects";
import DailyQuote from "../components/DailyQuote";
import { useSeasonalTheme, useAllSeasonalThemes } from "../hooks/useSeasonalTheme";
import ThemeDetailModal from "../components/ThemeDetailModal";
import DemoVideoModal from "../components/DemoVideoModal";
import EducationalProjectBanner from "../components/EducationalProjectBanner";
import { authenticatedFetch } from "../utils/auth";
import { getLiveRecommendations, getInteractionHistory, restoreFromServer } from "../utils/sentinelLiveEngine";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Animation CSS classes from Profile.jsx
const animationClasses = {
  fadeInUp: "animate-[fadeInUp_0.6s_ease-out_forwards] opacity-0 translate-y-8",
  fadeInLeft: "animate-[fadeInLeft_0.6s_ease-out_forwards] opacity-0 -translate-x-8",
  fadeInRight: "animate-[fadeInRight_0.6s_ease-out_forwards] opacity-0 translate-x-8",
  fadeIn: "animate-[fadeIn_0.6s_ease-out_forwards] opacity-0",
  scaleIn: "animate-[scaleIn_0.5s_ease-out_forwards] opacity-0 scale-95",
  slideInUp: "animate-[slideInUp_0.5s_ease-out_forwards] opacity-0 translate-y-4",
  staggerDelay: (index) => `animation-delay-${index * 150}ms`,
  bounceIn: "animate-[bounceIn_0.7s_ease-out_forwards] opacity-0 scale-50",
  pulse: "animate-pulse",
  spin: "animate-spin",
  bounce: "animate-bounce",
  wiggle: "animate-[wiggle_1s_ease-in-out_infinite]",
  heartbeat: "animate-[heartbeat_1.5s_ease-in-out_infinite]",
  float: "animate-[float_3s_ease-in-out_infinite]",
  shimmer: "animate-[shimmer_2s_linear_infinite]",
};

// Custom keyframe animations from Profile.jsx
const customAnimations = `
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(30px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes fadeInLeft {
  from { opacity: 0; transform: translateX(-30px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes fadeInRight {
  from { opacity: 0; transform: translateX(30px); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes scaleIn {
  from { opacity: 0; transform: scale(0.8); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes slideInUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes bounceIn {
  0% { opacity: 0; transform: scale(0.3); }
  50% { opacity: 1; transform: scale(1.05); }
  70% { transform: scale(0.9); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes wiggle {
  0%, 7% { transform: rotateZ(0); }
  15% { transform: rotateZ(-15deg); }
  20% { transform: rotateZ(10deg); }
  25% { transform: rotateZ(-10deg); }
  30% { transform: rotateZ(6deg); }
  35% { transform: rotateZ(-4deg); }
  40%, 100% { transform: rotateZ(0); }
}
@keyframes heartbeat {
  0%, 50%, 100% { transform: scale(1); }
  25% { transform: scale(1.1); }
}
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}
@keyframes shimmer {
  0% { background-position: -200px 0; }
  100% { background-position: calc(200px + 100%) 0; }
}
@keyframes countUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
.animation-delay-0 { animation-delay: 0ms; }
.animation-delay-150 { animation-delay: 150ms; }
.animation-delay-300 { animation-delay: 300ms; }
.animation-delay-450 { animation-delay: 450ms; }
.animation-delay-600 { animation-delay: 600ms; }
.animation-delay-750 { animation-delay: 750ms; }
.animation-delay-800 { animation-delay: 800ms; }
.animation-delay-850 { animation-delay: 850ms; }
.animation-delay-900 { animation-delay: 900ms; }
`;

// Custom Counter Component with Animation
const AnimatedCounter = ({ end, duration = 1000, delay = 0 }) => {
  const [count, setCount] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setStarted(true);
      let start = 0;
      const increment = end / (duration / 50);
      const counter = setInterval(() => {
        start += increment;
        if (start >= end) {
          setCount(end);
          clearInterval(counter);
        } else {
          setCount(Math.floor(start));
        }
      }, 50);
      return () => clearInterval(counter);
    }, delay);

    return () => clearTimeout(timer);
  }, [end, duration, delay]);

  return (
    <span className={`${started ? 'animate-[countUp_0.6s_ease-out_forwards]' : 'opacity-0'}`}>
      {count}
    </span>
  );
};

export default function Home() {
  const theme = useSeasonalTheme();
  const allThemes = useAllSeasonalThemes();
  // Set page title
  usePageTitle("Dashboard - Find Your Dream Home");

  const { currentUser } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const [showWelcomeBackAlert, setShowWelcomeBackAlert] = useState(false);
  const [featuredListings, setFeaturedListings] = useState([]);
  const [visibleFeaturedCount, setVisibleFeaturedCount] = useState(4);
  const [loadingMoreFeatured, setLoadingMoreFeatured] = useState(false);
  const [hasMoreFeatured, setHasMoreFeatured] = useState(true);
  const [featuredOffset, setFeaturedOffset] = useState(0);
  const [newlyLoadedFeaturedIds, setNewlyLoadedFeaturedIds] = useState(new Set());
  const [offerListings, setOfferListings] = useState([]);
  const [saleListings, setSaleListings] = useState([]);
  const [rentListings, setRentListings] = useState([]);
  const [recommendedListings, setRecommendedListings] = useState([]);
  const [liveRecommendations, setLiveRecommendations] = useState([]);
  const [trendingListings, setTrendingListings] = useState([]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [isSliderVisible, setIsSliderVisible] = useState(false);
  const [stats, setStats] = useState({ properties: 0, users: 0, transactions: 0, satisfaction: 0 });
  const swiperRef = useRef(null);
  const navigate = useNavigate();
  const [showThemeInfo, setShowThemeInfo] = useState(false);
  const [showDemoVideo, setShowDemoVideo] = useState(false);
  const [showDashboardWalkthrough, setShowDashboardWalkthrough] = useState(localStorage.getItem('dismissedDashboardWalkthrough') !== 'true');
  const [flashbackStatus, setFlashbackStatus] = useState({ available: false, year: null, route: null, isAdmin: false });

  // New State for Enhanced Recommendations
  const [wishlistItems, setWishlistItems] = useState([]);
  const [watchlistItems, setWatchlistItems] = useState([]);
  const [visibleRecsCount, setVisibleRecsCount] = useState(4);
  const [loadingMoreRecs, setLoadingMoreRecs] = useState(false);
  const [newlyLoadedIds, setNewlyLoadedIds] = useState(new Set());
  const [hasMoreRecs, setHasMoreRecs] = useState(true);
  const [sentinelCandidates, setSentinelCandidates] = useState([]);
  const [sentinelPreferences, setSentinelPreferences] = useState([]);

  // Dashboard sections state
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [myListingsCount, setMyListingsCount] = useState(0);
  const [upcomingAppointments, setUpcomingAppointments] = useState([]);
  const [quickSearchCities, setQuickSearchCities] = useState([]);
  const [priceDropListings, setPriceDropListings] = useState([]);
  const [totalUnreadMessages, setTotalUnreadMessages] = useState(0);
  const [recentlyViewedListings, setRecentlyViewedListings] = useState([]);
  const [detectedCity, setDetectedCity] = useState(null);
  const [isRealtimeGPS, setIsRealtimeGPS] = useState(false);
  const [userCoordinates, setUserCoordinates] = useState(null);
  const [nearbyCities, setNearbyCities] = useState([]);
  const [nearbyListings, setNearbyListings] = useState([]);
  const [nearbyListingsLoading, setNearbyListingsLoading] = useState(false);
  const [overdueContracts, setOverdueContracts] = useState([]);
  const [hideOverdueAlerts, setHideOverdueAlerts] = useState(localStorage.getItem('hideOverdueAlerts') === 'true');
  const [upcomingReminders, setUpcomingReminders] = useState([]);
  const [hideUpcomingReminders, setHideUpcomingReminders] = useState(localStorage.getItem('hideUpcomingReminders') === 'true');

  // Community, Blogs & Guides section state
  const [homeFeaturedBlogs, setHomeFeaturedBlogs] = useState([]);
  const [homeFeaturedGuides, setHomeFeaturedGuides] = useState([]);
  const [homeTrendingPosts, setHomeTrendingPosts] = useState([]);
  const [insightsTab, setInsightsTab] = useState('community');
  const [upcomingBlog, setUpcomingBlog] = useState(null);
  const [upcomingGuide, setUpcomingGuide] = useState(null);
  const [blogTimeLeft, setBlogTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [guideTimeLeft, setGuideTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  // Check seasonal Year in Review (Flashback) availability (same Dec 20 - Jan 15 window as Profile.jsx)
  useEffect(() => {
    let isMounted = true;
    const fetchFlashbackStatus = async () => {
      if (!currentUser) {
        if (isMounted) {
          setFlashbackStatus({ available: false, year: null, route: null, isAdmin: false });
        }
        return;
      }
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/year-in-review/status`);
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data?.available && data?.route) {
          setFlashbackStatus({
            available: true,
            year: data.year,
            route: data.route,
            isAdmin: Boolean(data.isAdmin),
          });
        } else if (isMounted) {
          setFlashbackStatus({ available: false, year: null, route: null, isAdmin: false });
        }
      } catch {
        // Silently ignore if status check fails
      }
    };
    fetchFlashbackStatus();
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  // Animation states for dashboard
  const [isVisible, setIsVisible] = useState(false);
  const [statsAnimated, setStatsAnimated] = useState(false);

  // Recently Viewed Slider State
  const scrollRef = useRef(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);
  const [numDots, setNumDots] = useState(0);
  const [activeDot, setActiveDot] = useState(0);

  const updateDots = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    
    setShowLeftArrow(scrollLeft > 10);
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 10);

    const cards = scrollRef.current.children;
    if (cards && cards.length > 0) {
      const cardWidth = cards[0].offsetWidth;
      const gap = 24; // gap-6 is 24px
      const step = cardWidth + gap;
      
      const maxScroll = scrollWidth - clientWidth;
      if (maxScroll <= 0) {
        setNumDots(0);
        setActiveDot(0);
        return;
      }

      const stepsCount = Math.round(maxScroll / step);
      const totalDots = stepsCount + 1;
      setNumDots(totalDots > 1 ? totalDots : 0);

      const currentStep = Math.round(scrollLeft / step);
      setActiveDot(Math.min(currentStep, stepsCount));
    }
  };

  const handleScroll = () => {
    updateDots();
  };

  const scrollDirection = (direction) => {
    if (!scrollRef.current) return;
    const cards = scrollRef.current.children;
    if (cards && cards.length > 0) {
      const cardWidth = cards[0].offsetWidth;
      const gap = 24;
      const step = cardWidth + gap;
      const currentScroll = scrollRef.current.scrollLeft;
      
      const targetScroll = direction === 'left' 
        ? currentScroll - step 
        : currentScroll + step;
        
      scrollRef.current.scrollTo({
        left: targetScroll,
        behavior: 'smooth'
      });
    }
  };

  const scrollToDot = (index) => {
    if (!scrollRef.current) return;
    const cards = scrollRef.current.children;
    if (cards && cards.length > 0) {
      const cardWidth = cards[0].offsetWidth;
      const gap = 24;
      const step = cardWidth + gap;
      scrollRef.current.scrollTo({
        left: index * step,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      updateDots();
    }, 100);

    window.addEventListener('resize', updateDots);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateDots);
    };
  }, [recentlyViewedListings]);

  // Properties Near You Slider State
  const nearbyScrollRef = useRef(null);
  const [showNearbyLeftArrow, setShowNearbyLeftArrow] = useState(false);
  const [showNearbyRightArrow, setShowNearbyRightArrow] = useState(true);
  const [nearbyNumDots, setNearbyNumDots] = useState(0);
  const [nearbyActiveDot, setNearbyActiveDot] = useState(0);

  const updateNearbyDots = () => {
    if (!nearbyScrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = nearbyScrollRef.current;
    
    setShowNearbyLeftArrow(scrollLeft > 10);
    setShowNearbyRightArrow(scrollLeft + clientWidth < scrollWidth - 10);

    const cards = nearbyScrollRef.current.children;
    if (cards && cards.length > 0) {
      const cardWidth = cards[0].offsetWidth;
      const gap = 24; // gap-6 is 24px
      const step = cardWidth + gap;
      
      const maxScroll = scrollWidth - clientWidth;
      if (maxScroll <= 0) {
        setNearbyNumDots(0);
        setNearbyActiveDot(0);
        return;
      }

      const stepsCount = Math.round(maxScroll / step);
      const totalDots = stepsCount + 1;
      setNearbyNumDots(totalDots > 1 ? totalDots : 0);

      const currentStep = Math.round(scrollLeft / step);
      setNearbyActiveDot(Math.min(currentStep, stepsCount));
    }
  };

  const handleNearbyScroll = () => {
    updateNearbyDots();
  };

  const scrollNearbyDirection = (direction) => {
    if (!nearbyScrollRef.current) return;
    const cards = nearbyScrollRef.current.children;
    if (cards && cards.length > 0) {
      const cardWidth = cards[0].offsetWidth;
      const gap = 24;
      const step = cardWidth + gap;
      const currentScroll = nearbyScrollRef.current.scrollLeft;
      
      const targetScroll = direction === 'left' 
        ? currentScroll - step 
        : currentScroll + step;
        
      nearbyScrollRef.current.scrollTo({
        left: targetScroll,
        behavior: 'smooth'
      });
    }
  };

  const scrollNearbyToDot = (index) => {
    if (!nearbyScrollRef.current) return;
    const cards = nearbyScrollRef.current.children;
    if (cards && cards.length > 0) {
      const cardWidth = cards[0].offsetWidth;
      const gap = 24;
      const step = cardWidth + gap;
      nearbyScrollRef.current.scrollTo({
        left: index * step,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      updateNearbyDots();
    }, 100);

    window.addEventListener('resize', updateNearbyDots);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateNearbyDots);
    };
  }, [nearbyListings]);

  // Helper to determine if we are in user dashboard context for links
  const isUser = true; // Since this is Home.jsx, it usually implies a logged-in user context or main entry. 
  // Original code checked window.location.pathname.startsWith('/user'). 
  const linkPrefix = currentUser ? "/user" : "";

  useEffect(() => {
    if (currentUser?.showWelcomeBack) {
      setShowWelcomeBackAlert(true);
      dispatch(clearWelcomeBack());
    }
  }, [currentUser, dispatch]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        setLoading(true);

        // Parallel fetching of all initial data
        const [
          featuredRes,
          offerRes,
          rentRes,
          saleRes,
          trendingRes,
          statsRes
        ] = await Promise.all([
          authenticatedFetch(`${API_BASE_URL}/api/listing/get?promoted=true&visibility=public&limit=8&startIndex=0`),
          authenticatedFetch(`${API_BASE_URL}/api/listing/get?offer=true&visibility=public&limit=12`),
          authenticatedFetch(`${API_BASE_URL}/api/listing/get?type=rent&visibility=public&limit=12`),
          authenticatedFetch(`${API_BASE_URL}/api/listing/get?type=sale&visibility=public&limit=12`),
          authenticatedFetch(`${API_BASE_URL}/api/watchlist/top?limit=12`),
          Promise.all([
            authenticatedFetch(`${API_BASE_URL}/api/listing/count`),
            authenticatedFetch(`${API_BASE_URL}/api/user/count`)
          ])
        ]);

        const featuredData = featuredRes.ok ? await featuredRes.json() : [];
        const offerData = offerRes.ok ? await offerRes.json() : [];
        const rentData = rentRes.ok ? await rentRes.json() : [];
        const saleData = saleRes.ok ? await saleRes.json() : [];

        const featured = Array.isArray(featuredData) ? featuredData : [];
        const offers = Array.isArray(offerData) ? offerData : [];
        const rents = Array.isArray(rentData) ? rentData : [];
        const sales = Array.isArray(saleData) ? saleData : [];

        // Handle Trending Data safely
        let trendingData = [];
        if (trendingRes.ok) {
          const tData = await trendingRes.json();
          trendingData = Array.isArray(tData) ? tData : (tData?.listings || []);
        }

        // Handle Stats Data
        const [propsRes, usersRes] = statsRes;
        const propsData = propsRes.ok ? await propsRes.json() : {};
        const uData = usersRes.ok ? await usersRes.json() : {};

        setFeaturedListings(featured);
        setFeaturedOffset(featured.length);
        setVisibleFeaturedCount(4);
        setHasMoreFeatured(featured.length > 4);
        setOfferListings(offers);
        setRentListings(rents);
        setSaleListings(sales);
        setTrendingListings(trendingData);

        setStats({
          properties: Number(propsData.count) || 1250,
          users: Number(uData.count) || 5000,
          transactions: 2500,
          satisfaction: 98
        });

        // 📍 Fetch Location, User Lists & AI Recommendations while Skeleton is active
        if (currentUser?._id && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin') {
          try {
            const [aiRecsRes, userProfileRes, wishRes, watchRes] = await Promise.allSettled([
              authenticatedFetch(`${API_BASE_URL}/api/ai/recommendations?userId=${currentUser._id}&limit=12`),
              authenticatedFetch(`${API_BASE_URL}/api/user/id/${currentUser._id}`),
              authenticatedFetch(`${API_BASE_URL}/api/wishlist/user/${currentUser._id}`),
              authenticatedFetch(`${API_BASE_URL}/api/watchlist/user/${currentUser._id}`)
            ]);

            if (aiRecsRes.status === 'fulfilled' && aiRecsRes.value?.ok) {
              const aiData = await aiRecsRes.value.json();
              setRecommendedListings(Array.isArray(aiData) ? aiData : (aiData?.listings || []));
            }

            let fetchedCity = null;

            // 🌐 Tier 1: Real-Time IP Address Location Detection
            try {
              const ipRes = await fetch('https://ipapi.co/json/').catch(() => null);
              if (ipRes && ipRes.ok) {
                const ipData = await ipRes.json();
                if (ipData && ipData.city) {
                  fetchedCity = ipData.city;
                  setIsRealtimeGPS(true); // Tag as real-time live location
                }
              }
            } catch (ipErr) {
              console.warn('Real-time IP location lookup error:', ipErr);
            }

            // 🌐 Tier 2: Profile / Last Login Location Fallback
            if (!fetchedCity && userProfileRes.status === 'fulfilled' && userProfileRes.value?.ok) {
              const userData = await userProfileRes.value.json();
              if (userData.lastLoginLocation && userData.lastLoginLocation !== 'Unknown' && userData.lastLoginLocation !== 'Local Development' && userData.lastLoginLocation !== 'Private Network') {
                const parts = userData.lastLoginLocation.split(',').map(s => s.trim());
                if (parts[0]) {
                  fetchedCity = parts[0];
                  setIsRealtimeGPS(false);
                }
              }

              if (!fetchedCity && userData.activeSessions?.length > 0) {
                for (const session of userData.activeSessions) {
                  if (session.location && session.location !== 'Unknown' && session.location !== 'Local Development' && session.location !== 'Private Network') {
                    const c = session.location.split(',')[0]?.trim();
                    if (c) {
                      fetchedCity = c;
                      break;
                    }
                  }
                }
              }

              if (userData.activeSessions?.length > 0) {
                const sessionCities = [];
                const seen = new Set();
                userData.activeSessions.forEach(session => {
                  if (session.location && session.location !== 'Unknown' && session.location !== 'Local Development' && session.location !== 'Private Network') {
                    const c = session.location.split(',')[0]?.trim();
                    if (c && !seen.has(c.toLowerCase())) {
                      sessionCities.push({ city: c, type: 'session' });
                      seen.add(c.toLowerCase());
                    }
                  }
                });
                if (sessionCities.length > 0) setNearbyCities(sessionCities);
              }
            }

            // 🌐 Tier 3: Database Property Location Fallback (Any available location in DB)
            const candidates = [...offers, ...rents, ...sales];
            if (!fetchedCity) {
              const listingWithCity = candidates.find(l => l && l.city && String(l.city).trim());
              if (listingWithCity) {
                fetchedCity = String(listingWithCity.city).trim();
              } else {
                fetchedCity = 'Hyderabad';
              }
              setIsRealtimeGPS(false);
            }

            setDetectedCity(fetchedCity);

            let userWishlist = [];
            let userWatchlist = [];

            if (wishRes.status === 'fulfilled' && wishRes.value?.ok) {
              const wData = await wishRes.value.json();
              userWishlist = Array.isArray(wData) ? wData.filter(x => x.listingId).map(x => x.listingId) : [];
              setWishlistItems(userWishlist);
            }

            if (watchRes.status === 'fulfilled' && watchRes.value?.ok) {
              const wtData = await watchRes.value.json();
              userWatchlist = Array.isArray(wtData) ? wtData.filter(x => x.listingId).map(x => x.listingId) : [];
              setWatchlistItems(userWatchlist);
            }

            // Fetch Nearby Properties for detected / fallback city
            let nearbyResults = [];
            if (fetchedCity) {
              try {
                const nearbyRes = await authenticatedFetch(
                  `${API_BASE_URL}/api/listing/get?city=${encodeURIComponent(fetchedCity)}&visibility=public&limit=16`
                );
                if (nearbyRes.ok) {
                  const nData = await nearbyRes.json();
                  nearbyResults = (Array.isArray(nData) ? nData : []).filter(
                    (l) => l.userRef !== currentUser._id && l.sellerId !== currentUser._id
                  );
                }
              } catch (e) {
                console.error('Error fetching nearby listings during init:', e);
              }
            }

            // If detected city yielded 0 results, fall back to any available city in DB
            if (nearbyResults.length === 0 && candidates.length > 0) {
              const fallbackListing = candidates.find(l => l && l.city && String(l.city).trim());
              const fallbackCity = fallbackListing?.city || 'Hyderabad';
              if (fallbackCity && fallbackCity !== fetchedCity) {
                setDetectedCity(fallbackCity);
                try {
                  const fallbackRes = await authenticatedFetch(
                    `${API_BASE_URL}/api/listing/get?city=${encodeURIComponent(fallbackCity)}&visibility=public&limit=16`
                  );
                  if (fallbackRes.ok) {
                    const fbData = await fallbackRes.json();
                    nearbyResults = (Array.isArray(fbData) ? fbData : []).filter(
                      (l) => l.userRef !== currentUser._id && l.sellerId !== currentUser._id
                    );
                  }
                } catch (e) {}
              }
            }

            // Ultimate Fallback: if still 0 results, use general candidates
            if (nearbyResults.length === 0 && candidates.length > 0) {
              nearbyResults = candidates.filter(l => l.userRef !== currentUser._id && l.sellerId !== currentUser._id);
            }

            setNearbyListings(nearbyResults.slice(0, 8));

            // Calculate Sentinel AI Live Recommendations
            let uniqueCandidates = Array.from(new Map(candidates.filter(c => c && c._id).map(item => [item._id, item])).values());
            uniqueCandidates = uniqueCandidates.filter(c => c.userRef !== currentUser._id && c.sellerId !== currentUser._id);

            const taggedWishlist = userWishlist.map(item => ({ ...item, _sentinelType: 'wishlist' }));
            const taggedWatchlist = userWatchlist.map(item => ({ ...item, _sentinelType: 'watchlist' }));
            const userPreferences = Array.from(new Map([...taggedWishlist, ...taggedWatchlist].filter(p => p && p._id).map(item => [item._id, item])).values());

            setSentinelCandidates(uniqueCandidates);
            setSentinelPreferences(userPreferences);

            const recs = await getLiveRecommendations(uniqueCandidates, 8, userPreferences, currentUser._id);
            setLiveRecommendations(recs);

            // Personalize Featured Spotlight ordering using Sentinel preference affinity + promotion priority
            if (featured.length > 0) {
              try {
                const scoredFeatured = await getLiveRecommendations(
                  featured.filter((f) => f.userRef !== currentUser._id && f.sellerId !== currentUser._id),
                  featured.length,
                  userPreferences,
                  currentUser._id
                );
                if (scoredFeatured.length > 0) {
                  const scoredMap = new Map(scoredFeatured.map((s) => [s._id, s]));
                  const personalizedFeatured = featured
                    .map((f) => {
                      const match = scoredMap.get(f._id);
                      return match ? { ...f, sentinelScore: match.sentinelScore, isLiveMatch: match.isLiveMatch } : f;
                    })
                    .sort((a, b) => {
                      const scoreDiff = Number(b.sentinelScore || 0) - Number(a.sentinelScore || 0);
                      if (Math.abs(scoreDiff) > 0.05) return scoreDiff;
                      return Number(b.promotion?.boostWeight || 0) - Number(a.promotion?.boostWeight || 0);
                    });
                  setFeaturedListings(personalizedFeatured);
                }
              } catch (_) {}
            }
            setHasMoreRecs(recs.length >= 8);
            setVisibleRecsCount(4);
          } catch (recErr) {
            console.error('Error initializing recommendations:', recErr);
          }
        }

        // Fetch Community, Blogs & Guides data in parallel (non-blocking)
        Promise.allSettled([
          authenticatedFetch(`${API_BASE_URL}/api/blogs?published=true&type=blog&featured=true&limit=3`).then(r => r.ok ? r.json() : null),
          authenticatedFetch(`${API_BASE_URL}/api/blogs?published=true&type=blog&limit=30`).then(r => r.ok ? r.json() : null),
          authenticatedFetch(`${API_BASE_URL}/api/blogs?published=true&type=guide&featured=true&limit=3`).then(r => r.ok ? r.json() : null),
          authenticatedFetch(`${API_BASE_URL}/api/blogs?published=true&type=guide&limit=30`).then(r => r.ok ? r.json() : null),
          authenticatedFetch(`${API_BASE_URL}/api/forum?limit=3`).then(r => r.ok ? r.json() : null),
          authenticatedFetch(`${API_BASE_URL}/api/blogs?scheduled=true&type=blog&limit=1`).then(r => r.ok ? r.json() : null),
          authenticatedFetch(`${API_BASE_URL}/api/blogs?scheduled=true&type=guide&limit=1`).then(r => r.ok ? r.json() : null),
        ]).then(([featBlogsR, allBlogsR, featGuidesR, allGuidesR, postsResult, upcomingBlogR, upcomingGuideR]) => {
          const mergeAndFill = (featuredResult, allResult) => {
            const featured = featuredResult.status === 'fulfilled' && featuredResult.value?.data ? featuredResult.value.data : [];
            const all = allResult.status === 'fulfilled' && allResult.value?.data ? allResult.value.data : [];
            
            const ids = new Set(featured.map(f => f._id));
            const nonFeatured = all.filter(item => !ids.has(item._id));
            
            const shuffledNonFeatured = [...nonFeatured];
            for (let i = shuffledNonFeatured.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [shuffledNonFeatured[i], shuffledNonFeatured[j]] = [shuffledNonFeatured[j], shuffledNonFeatured[i]];
            }
            
            const merged = [...featured];
            for (const item of shuffledNonFeatured) {
              if (merged.length >= 3) break;
              merged.push(item);
            }
            return merged.slice(0, 3);
          };

          const fBlogs = mergeAndFill(featBlogsR, allBlogsR);
          const fGuides = mergeAndFill(featGuidesR, allGuidesR);
          setHomeFeaturedBlogs(fBlogs);
          setHomeFeaturedGuides(fGuides);
          
          const hasCommunity = postsResult.status === 'fulfilled' && postsResult.value?.posts && postsResult.value.posts.length > 0;
          if (hasCommunity) {
            setHomeTrendingPosts(postsResult.value.posts);
          }
          
          let uBlog = null;
          let uGuide = null;
          if (upcomingBlogR.status === 'fulfilled' && upcomingBlogR.value?.data?.[0]) {
            uBlog = upcomingBlogR.value.data[0];
            setUpcomingBlog(uBlog);
          }
          if (upcomingGuideR.status === 'fulfilled' && upcomingGuideR.value?.data?.[0]) {
            uGuide = upcomingGuideR.value.data[0];
            setUpcomingGuide(uGuide);
          }

          if (!hasCommunity) {
            if (fBlogs.length > 0 || uBlog) {
              setInsightsTab('blogs');
            } else if (fGuides.length > 0 || uGuide) {
              setInsightsTab('guides');
            }
          }
        }).catch(() => { /* silent */ });

      } catch (error) {
        console.error("Error fetching home data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, [currentUser?._id, currentUser?.role]);



  // Dashboard: Fetch recently viewed, user's listings count, appointments, price drops, unread messages
  useEffect(() => {
    if (!currentUser?._id || currentUser.role === 'admin' || currentUser.role === 'rootadmin') return;

    // Recently viewed from Sentinel localStorage + Quick Search Cities
    const history = getInteractionHistory(currentUser._id);
    const viewedIds = history.slice(0, 8).map(h => h._id);
    const uniqueViewedIds = [...new Set(viewedIds)];
    setRecentlyViewed(uniqueViewedIds);

    // Extract top cities from browsing history for Quick Search
    const cityFreq = {};
    history.forEach(h => {
      if (h.city) {
        const city = h.city.charAt(0).toUpperCase() + h.city.slice(1);
        cityFreq[city] = (cityFreq[city] || 0) + 1;
      }
    });
    const topCities = Object.entries(cityFreq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([city]) => city);
    setQuickSearchCities(topCities);



    // Fetch user's own listings count
    const fetchMyListings = async () => {
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/user/listing/${currentUser._id}`);
        if (res.ok) {
          const data = await res.json();
          setMyListingsCount(Array.isArray(data) ? data.length : 0);
        }
      } catch (e) { console.error("Dashboard: listings count error", e); }
    };

    // Fetch upcoming appointments + unread message count
    const fetchAppointments = async () => {
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/bookings/my`);
        if (res.ok) {
          const data = await res.json();
          const allAppts = Array.isArray(data) ? data : (data.appointments || []);
          const now = new Date();
          const upcoming = allAppts
            .filter(b => {
              if (!b.date) return false;
              const apptDate = new Date(b.date);
              return apptDate >= now && (b.status === 'pending' || b.status === 'accepted');
            })
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .slice(0, 3);
          setUpcomingAppointments(upcoming);

          // Calculate total unread messages across all appointments
          let unread = 0;
          allAppts.forEach(appt => {
            const isBuyer = appt.buyerId?._id === currentUser._id || appt.buyerId === currentUser._id;
            const isSeller = appt.sellerId?._id === currentUser._id || appt.sellerId === currentUser._id;
            if (isBuyer && appt.buyerUnreadMessageCount > 0) unread += appt.buyerUnreadMessageCount;
            if (isSeller && appt.sellerUnreadMessageCount > 0) unread += appt.sellerUnreadMessageCount;
          });
          setTotalUnreadMessages(unread);
        }
      } catch (e) { console.error("Dashboard: appointments error", e); }
    };

    // Fetch watchlist items to detect price drops
    const fetchPriceDrops = async () => {
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/watchlist/user/${currentUser._id}`);
        if (res.ok) {
          const data = await res.json();
          const drops = (Array.isArray(data) ? data : [])
            .filter(w => {
              if (!w.listingId || w.effectivePriceAtAdd == null) return false;
              const current = w.listingId.offer && w.listingId.discountPrice
                ? w.listingId.discountPrice : w.listingId.regularPrice;
              return current != null && current < w.effectivePriceAtAdd;
            })
            .map(w => ({
              ...w.listingId,
              baselinePrice: w.effectivePriceAtAdd,
              currentPrice: w.listingId.offer && w.listingId.discountPrice
                ? w.listingId.discountPrice : w.listingId.regularPrice
            }))
            .slice(0, 4);
          setPriceDropListings(drops);
        }
      } catch (e) { console.error("Dashboard: price drops error", e); }
    };
    
    // Fetch active contracts to check for overdue payments
    const fetchOverdueRent = async () => {
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/contracts?status=active`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.contracts) {
            const overdue = data.contracts.filter(contract => {
              const isTenant = contract.tenantId?._id === currentUser._id || contract.tenantId === currentUser._id;
              if (!isTenant || !contract.wallet?.paymentSchedule) return false;

              const now = new Date();
              return contract.wallet.paymentSchedule.some(p => {
                const dueDate = new Date(p.dueDate);
                dueDate.setHours(23, 59, 59, 999);
                return (p.status === 'pending' || p.status === 'overdue') && dueDate < now;
              });
            });
            setOverdueContracts(overdue);

            const upcoming = data.contracts.filter(contract => {
              const isTenant = contract.tenantId?._id === currentUser._id || contract.tenantId === currentUser._id;
              if (!isTenant || !contract.wallet?.paymentSchedule) return false;

              const now = new Date();
              return contract.wallet.paymentSchedule.some(p => {
                if (p.status !== 'pending') return false;
                const dueDate = new Date(p.dueDate);
                const diffTime = dueDate.getTime() - now.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return diffDays >= 0 && diffDays <= 10;
              });
            });
            setUpcomingReminders(upcoming);
          }
        }
      } catch (e) { console.error("Dashboard: fetchOverdueRent error", e); }
    };

    fetchMyListings();
    fetchAppointments();
    fetchPriceDrops();
    fetchOverdueRent();

    // Fetch recently viewed listings by their IDs
    const fetchRecentlyViewed = async () => {
      if (uniqueViewedIds.length === 0) return;
      try {
        const fetched = await Promise.all(
          uniqueViewedIds.slice(0, 8).map(async (id) => {
            try {
              const res = await authenticatedFetch(`${API_BASE_URL}/api/listing/get/${id}`);
              if (res.ok) return await res.json();
            } catch { /* skip failed */ }
            return null;
          })
        );
        setRecentlyViewedListings(fetched.filter(Boolean));
      } catch (e) { console.error("Dashboard: recently viewed error", e); }
    };
    fetchRecentlyViewed();
  }, [currentUser?._id, currentUser?.role]);

  // Fetch nearby listings when detectedCity is available
  useEffect(() => {
    if (!detectedCity || !currentUser?._id || currentUser.role === 'admin' || currentUser.role === 'rootadmin') {
      setNearbyListings([]);
      return;
    }
    const fetchNearbyListings = async () => {
      setNearbyListingsLoading(true);
      try {
        const res = await authenticatedFetch(
          `${API_BASE_URL}/api/listing/get?city=${encodeURIComponent(detectedCity)}&visibility=public&limit=16`
        );
        if (res.ok) {
          const data = await res.json();
          // Filter out user's own listings
          const filtered = (Array.isArray(data) ? data : []).filter(
            (l) => l.userRef !== currentUser._id && l.sellerId !== currentUser._id
          );
          setNearbyListings(filtered.slice(0, 8));
        }
      } catch (e) {
        console.error('Dashboard: nearby listings error', e);
      } finally {
        setNearbyListingsLoading(false);
      }
    };
    fetchNearbyListings();
  }, [detectedCity, currentUser?._id, currentUser?.role]);

  // STN-LIVE: Restore preferences from server (DB) on mount for returning users
  // This ensures localStorage is populated from DB after a logout/login cycle
  useEffect(() => {
    if (!currentUser?._id || currentUser.role === 'admin' || currentUser.role === 'rootadmin') return;
    restoreFromServer(currentUser._id).catch(() => { /* silent */ });
  }, [currentUser?._id, currentUser?.role]);



  // Lazy/On-demand Loader for Featured Spotlight Properties (matches Sentinel recommendations pattern)
  const handleLoadMoreFeatured = async () => {
    if (loadingMoreFeatured) return;
    setLoadingMoreFeatured(true);

    try {
      // Reveal buffered items first if already fetched
      if (featuredListings.length > visibleFeaturedCount) {
        const nextBatch = featuredListings.slice(visibleFeaturedCount, visibleFeaturedCount + 4);
        setNewlyLoadedFeaturedIds(new Set(nextBatch.map((item) => item._id)));
        const nextVisible = visibleFeaturedCount + 4;
        setVisibleFeaturedCount(nextVisible);
        setHasMoreFeatured(featuredListings.length > nextVisible || featuredOffset >= 8);
        setTimeout(() => setNewlyLoadedFeaturedIds(new Set()), 800);
        setLoadingMoreFeatured(false);
        return;
      }

      // Fetch next page from backend on demand
      const [res] = await Promise.all([
        authenticatedFetch(`${API_BASE_URL}/api/listing/get?promoted=true&visibility=public&limit=8&startIndex=${featuredOffset}`),
        new Promise((resolve) => setTimeout(resolve, 400)),
      ]);

      if (!res.ok) {
        setHasMoreFeatured(false);
        setLoadingMoreFeatured(false);
        return;
      }

      const rawNext = await res.json();
      const nextItems = Array.isArray(rawNext) ? rawNext : [];
      if (nextItems.length === 0) {
        setHasMoreFeatured(false);
        setLoadingMoreFeatured(false);
        return;
      }

      let processedNext = nextItems;
      if (currentUser?._id && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin') {
        try {
          const scoredNext = await getLiveRecommendations(
            nextItems.filter((f) => f.userRef !== currentUser._id && f.sellerId !== currentUser._id),
            nextItems.length,
            sentinelPreferences,
            currentUser._id
          );
          const scoredMap = new Map(scoredNext.map((s) => [s._id, s]));
          processedNext = nextItems
            .map((f) => {
              const match = scoredMap.get(f._id);
              return match ? { ...f, sentinelScore: match.sentinelScore, isLiveMatch: match.isLiveMatch } : f;
            })
            .sort((a, b) => Number(b.sentinelScore || 0) - Number(a.sentinelScore || 0));
        } catch (_) {}
      }

      const existingIds = new Set(featuredListings.map((l) => l._id));
      const uniqueNext = processedNext.filter((item) => !existingIds.has(item._id));

      if (uniqueNext.length === 0) {
        setHasMoreFeatured(false);
        setLoadingMoreFeatured(false);
        return;
      }

      setNewlyLoadedFeaturedIds(new Set(uniqueNext.slice(0, 4).map((item) => item._id)));
      setFeaturedListings((prev) => [...prev, ...uniqueNext]);
      setFeaturedOffset((prev) => prev + nextItems.length);
      setVisibleFeaturedCount((prev) => prev + 4);
      setHasMoreFeatured(uniqueNext.length > 4 || nextItems.length >= 8);
      setTimeout(() => setNewlyLoadedFeaturedIds(new Set()), 800);
    } catch (err) {
      console.error('Failed to load more Featured Spotlight listings:', err);
      setHasMoreFeatured(false);
    } finally {
      setLoadingMoreFeatured(false);
    }
  };

  // Handler for loading more Sentinel recommendations in batches
  const handleLoadMoreRecs = async () => {
    if (loadingMoreRecs || !currentUser) return;
    setLoadingMoreRecs(true);

    try {
      // If we already have more pre-fetched items to reveal, just show them
      if (liveRecommendations.length > visibleRecsCount) {
        const nextBatch = liveRecommendations.slice(visibleRecsCount, visibleRecsCount + 4);
        const newIds = new Set(nextBatch.map(r => r._id));
        setNewlyLoadedIds(newIds);
        setVisibleRecsCount(prev => prev + 4);

        // Clear animation markers after animation completes
        setTimeout(() => setNewlyLoadedIds(new Set()), 800);
        setLoadingMoreRecs(false);
        return;
      }

      // Fetch a new batch from the engine (next 8 items, excluding already shown)
      const excludeIds = new Set(liveRecommendations.map(r => r._id));
      const remainingCandidates = sentinelCandidates.filter(c => !excludeIds.has(c._id));

      if (remainingCandidates.length === 0) {
        setHasMoreRecs(false);
        setLoadingMoreRecs(false);
        return;
      }

      // Simulate a brief loading period for skeleton visibility (min 600ms)
      const [recs] = await Promise.all([
        getLiveRecommendations(remainingCandidates, 8, sentinelPreferences, currentUser._id),
        new Promise(resolve => setTimeout(resolve, 600))
      ]);

      if (recs.length === 0) {
        setHasMoreRecs(false);
        setLoadingMoreRecs(false);
        return;
      }

      // Track newly loaded IDs for animation
      const newIds = new Set(recs.map(r => r._id));
      setNewlyLoadedIds(newIds);

      // Append new recommendations
      setLiveRecommendations(prev => [...prev, ...recs]);
      setVisibleRecsCount(prev => prev + 4);
      setHasMoreRecs(recs.length >= 8);

      // Clear animation markers after animation completes
      setTimeout(() => setNewlyLoadedIds(new Set()), 800);
    } catch (error) {
      console.error('Sentinel: Failed to load more recommendations', error);
    } finally {
      setLoadingMoreRecs(false);
    }
  };

  // Add custom animations to head and trigger visibility
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = customAnimations;
    document.head.appendChild(style);

    // Trigger visibility for animations
    const timer = setTimeout(() => setIsVisible(true), 100);

    return () => {
      document.head.removeChild(style);
      clearTimeout(timer);
    };
  }, []);

  // Trigger stats animation when data is loaded
  useEffect(() => {
    if (!loading && (recentlyViewed.length > 0 || wishlistItems.length > 0 || watchlistItems.length > 0 || myListingsCount > 0 || upcomingAppointments.length > 0)) {
      setStatsAnimated(true);
    }
  }, [loading, recentlyViewed.length, wishlistItems.length, watchlistItems.length, myListingsCount, upcomingAppointments.length]);

  // Countdown timers for scheduled blog & guide posts
  useEffect(() => {
    if (!upcomingBlog || !upcomingBlog.scheduledAt) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const target = new Date(upcomingBlog.scheduledAt).getTime();
      const diff = target - now;

      if (diff <= 0) {
        clearInterval(timer);
        setUpcomingBlog(null);
        // Refresh home featured blogs list
        authenticatedFetch(`${API_BASE_URL}/api/blogs?published=true&type=blog&featured=true&limit=3`)
          .then(r => r.ok ? r.json() : null)
          .then(res => {
            if (res && res.data) {
              setHomeFeaturedBlogs(res.data);
            }
          });
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setBlogTimeLeft({ days, hours, minutes, seconds });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [upcomingBlog]);

  useEffect(() => {
    if (!upcomingGuide || !upcomingGuide.scheduledAt) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const target = new Date(upcomingGuide.scheduledAt).getTime();
      const diff = target - now;

      if (diff <= 0) {
        clearInterval(timer);
        setUpcomingGuide(null);
        // Refresh home featured guides list
        authenticatedFetch(`${API_BASE_URL}/api/blogs?published=true&type=guide&featured=true&limit=3`)
          .then(r => r.ok ? r.json() : null)
          .then(res => {
            if (res && res.data) {
              setHomeFeaturedGuides(res.data);
            }
          });
      } else {
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setGuideTimeLeft({ days, hours, minutes, seconds });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [upcomingGuide]);

  const handleSlideChange = (swiper) => {
    setCurrentSlideIndex(swiper.realIndex);
  };

  const goToSlide = (index) => {
    if (swiperRef.current && swiperRef.current.swiper) {
      swiperRef.current.swiper.slideToLoop(index);
    }
  };

  // Get one slide per listing (first image) — ensures each dot = one property
  const allSliderImages = Array.isArray(offerListings) ? offerListings
    .filter(listing => listing.imageUrls && listing.imageUrls.length > 0)
    .map(listing => ({
      url: listing.imageUrls[0],
      listingId: listing._id,
      title: listing.name || 'Featured Property',
      price: listing.offer && listing.discountPrice ? listing.discountPrice : listing.regularPrice,
      type: listing.type
    }))
  : [];

  if (loading) {
    return <HomeSkeleton />;
  }

  const isBlogCountdownVisible = upcomingBlog && (new Date(upcomingBlog.scheduledAt).getTime() - new Date().getTime() < 24 * 60 * 60 * 1000);
  const isGuideCountdownVisible = upcomingGuide && (new Date(upcomingGuide.scheduledAt).getTime() - new Date().getTime() < 24 * 60 * 60 * 1000);

  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen relative overflow-hidden font-sans transition-colors duration-300">
      <SeasonalEffects />
      <DailyQuote />
      {/* Background Animations */}
      <style>
        {`
            @keyframes blob {
                0% { transform: translate(0px, 0px) scale(1); }
                33% { transform: translate(30px, -50px) scale(1.1); }
                66% { transform: translate(-20px, 20px) scale(0.9); }
                100% { transform: translate(0px, 0px) scale(1); }
            }
            @keyframes fadeIn {
                from { opacity: 0; transform: translateY(20px); }
                to { opacity: 1; transform: translateY(0); }
            }
            @keyframes float {
                0% { transform: translateY(0px); }
                50% { transform: translateY(-10px); }
                100% { transform: translateY(0px); }
            }
            .animate-blob { animation: blob 10s infinite; }
            .animate-fade-in { animation: fadeIn 0.8s ease-out forwards; }
            .animate-fade-in-delay { animation: fadeIn 0.8s ease-out 0.2s forwards; opacity: 0; }
            .animate-float { animation: float 6s ease-in-out infinite; }
            .glass-card { background: rgba(255, 255, 255, 0.8); backdrop-filter: blur(10px); border: 1px solid rgba(255, 255, 255, 0.3); }
            .dark .glass-card { background: rgba(31, 41, 55, 0.8); border: 1px solid rgba(255, 255, 255, 0.1); }
        `}
      </style>

      {/* Abstract Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-300 dark:bg-blue-900 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob"></div>
        <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-purple-300 dark:bg-purple-900 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob" style={{ animationDelay: "2s" }}></div>
        <div className="absolute top-[20%] left-[20%] w-72 h-72 bg-pink-300 dark:bg-pink-900 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob" style={{ animationDelay: "4s" }}></div>
        <div className="absolute bottom-[-10%] right-[20%] w-96 h-96 bg-yellow-200 dark:bg-yellow-900 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-blob" style={{ animationDelay: "6s" }}></div>
      </div>

      <div className="relative z-10 overflow-x-clip">

        {/* Re-engagement Welcome Back Banner */}
        {showWelcomeBackAlert && currentUser && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 animate-fade-in relative z-50">
            <div className="relative overflow-hidden bg-gradient-to-r from-orange-500 via-pink-500 to-indigo-600 text-white rounded-3xl p-6 md:p-8 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6 border border-white/20">
              {/* Background light effects */}
              <div className="absolute inset-0 bg-white/10 opacity-30 backdrop-blur-sm pointer-events-none"></div>
              <div className="absolute top-[-50%] left-[-20%] w-80 h-80 bg-white/20 rounded-full filter blur-2xl pointer-events-none animate-pulse"></div>

              <div className="flex items-center gap-5 relative z-10 text-left">
                <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-4xl shadow-inner animate-bounce">
                  🎉
                </div>
                <div>
                  <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                    Welcome Back, {currentUser.firstName || currentUser.username || 'Friend'}!
                  </h2>
                  <p className="text-white/90 text-sm md:text-base font-semibold mt-1">
                    We've missed you! The UrbanSetu community has grown with premium listings, active discussions, and new updates since your last visit. 🏙️✨
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 relative z-10 w-full md:w-auto shrink-0 justify-end">
                <Link
                  to="/search"
                  onClick={() => setShowWelcomeBackAlert(false)}
                  className="px-6 py-3 bg-white text-indigo-600 hover:bg-indigo-50 rounded-2xl font-bold text-sm shadow-md hover:scale-105 transition-all duration-200"
                >
                  Explore New Properties 🔍
                </Link>
                <button
                  onClick={() => setShowWelcomeBackAlert(false)}
                  className="p-3 bg-white/15 hover:bg-white/25 rounded-2xl font-bold text-white transition-all text-sm border border-white/10"
                  aria-label="Dismiss greeting"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <div className="relative pt-10 pb-12 sm:pt-16 sm:pb-16 lg:pt-24 lg:pb-24 overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative text-center">

            {/* User Greeting */}
            {currentUser && (
              <div className="mb-5 sm:mb-7 animate-fade-in flex justify-center">
                <div
                  className="w-full sm:w-auto max-w-2xl inline-flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-3 rounded-2xl sm:rounded-full bg-white/85 dark:bg-gray-800/85 backdrop-blur-lg shadow-sm border border-gray-200/80 dark:border-gray-700/80 transition-colors"
                >
                  {(() => {
                    const name = currentUser.firstName || currentUser.username || currentUser.name || currentUser.fullName || 'Friend';
                    const hour = new Date().getHours();
                    const greet = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
                    // Use seasonal icon if available, otherwise time-based emoji
                    const emoji = theme ? theme.icon : (hour < 12 ? '☀️' : hour < 18 ? '🌤️' : '🌙');

                    return (
                      <span className="text-lg sm:text-xl font-bold flex flex-wrap items-center justify-center text-center gap-x-2 gap-y-1">
                        <span className="flex flex-wrap items-center justify-center gap-x-1 transition-all duration-300">
                          <span className="text-gray-700 dark:text-gray-200">
                            {(theme?.greeting || greet).split(' ')[0]}
                          </span>
                          <span className="flex items-center">
                            {allThemes.length > 1
                              ? (
                                allThemes.map((t, idx) => {
                                  const parts = t.greeting.replace(/[.!]$/, '').split(' ');
                                  const festivalName = parts.slice(1).join(' ');
                                  return (
                                    <span key={idx} className="flex items-center">
                                      <span className="ml-1 text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">
                                        {festivalName}
                                      </span>
                                      {idx < allThemes.length - 2 ?
                                        <span className="text-gray-700 dark:text-gray-200">, </span> :
                                        idx === allThemes.length - 2 ?
                                          <span className="text-gray-700 dark:text-gray-200 mx-1">&</span> : ''
                                      }
                                    </span>
                                  );
                                })
                              )
                              : (
                                (theme?.greeting || greet).split(' ').length > 1 && (
                                  <span className="ml-1 text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">
                                    {(theme?.greeting || greet).split(' ').slice(1).join(' ').replace(/[.!]$/, '')}
                                  </span>
                                )
                              )
                            }
                          </span>
                          <span className="text-gray-700 dark:text-gray-200">,</span>
                        </span>
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 break-words max-w-[200px] sm:max-w-none truncate">
                          <EncryptedText text={`${name}!`} />
                        </span>
                        <span
                          className={`inline-block ml-1 text-2xl filter drop-shadow-md cursor-pointer hover:scale-110 transition-transform flex items-center gap-1`}
                          onClick={() => theme && setShowThemeInfo(true)}
                          title={allThemes.length > 1 ? allThemes.map(t => t.name).join(' & ') : (theme?.name || "Greetings")}
                        >
                          {allThemes.length > 1 ? (
                            allThemes.map((t, i) => (
                              <span key={i}>{t.icon}</span>
                            ))
                          ) : (
                            <span>{emoji}</span>
                          )}
                        </span>
                      </span>
                    );
                  })()}
                </div>
              </div>
            )}

            <div className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-md text-blue-600 dark:text-blue-400 text-xs sm:text-sm font-semibold mb-5 sm:mb-6 animate-fade-in border border-blue-200/70 dark:border-blue-800/70 shadow-sm">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
              </span>
              #1 Real Estate Platform
            </div>

            <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-4 sm:mb-6 animate-fade-in-delay transition-colors min-h-[2.6em] sm:min-h-[2.4em] md:min-h-[1.2em] flex items-center justify-center px-1 leading-tight">
              <Typewriter
                words={[
                  "Find Your Dream Home",
                  "Discover Perfect Spaces",
                  "Search Verified Listings",
                  "Experience Luxury Living",
                  "Unlock Exclusive Deals",
                  "Invest In Your Future",
                  "Explore Smart Properties"
                ]}
                splitFirstWord={true}
                gradientClassName="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400"
              />
            </h1>

            <p className="mt-2 sm:mt-4 max-w-2xl mx-auto text-base sm:text-lg md:text-xl text-gray-600 dark:text-gray-300 mb-7 sm:mb-10 animate-fade-in-delay px-2 leading-relaxed" style={{ animationDelay: "0.4s" }}>
              Discover an exclusive selection of the finest properties.
              <br className="hidden md:block" />
              Smart search, verified listings, and seamless transactions.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 sm:gap-3.5 justify-center items-stretch sm:items-center animate-fade-in-delay max-w-md sm:max-w-none mx-auto" style={{ animationDelay: "0.6s" }}>
              <Link
                to="/search"
                className="w-full sm:w-auto px-6 sm:px-7 py-3.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-semibold text-sm sm:text-base shadow-md shadow-blue-500/25 hover:shadow-lg transition-all duration-200 flex items-center justify-center gap-2 min-h-[48px]"
              >
                <FaRocket className="w-4 h-4" /> Start Exploring
              </Link>
              <Link
                to="/about"
                className="w-full sm:w-auto px-6 sm:px-7 py-3.5 bg-white dark:bg-gray-800/90 text-gray-700 dark:text-gray-200 border border-gray-200/80 dark:border-gray-700 rounded-xl font-semibold text-sm sm:text-base hover:bg-gray-50 dark:hover:bg-gray-700 transition-all duration-200 flex items-center justify-center gap-2 shadow-sm min-h-[48px]"
              >
                <FaInfoCircle className="w-4 h-4" /> Learn More
              </Link>
            </div>

            {/* Educational & Major Project Highlight Banner */}
            <div className="mt-8 sm:mt-12 max-w-5xl mx-auto animate-fade-in-delay" style={{ animationDelay: "0.7s" }}>
              <EducationalProjectBanner isUser={true} />
            </div>

            {/* Stats Cards */}
            <div className="mt-8 sm:mt-12 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-5xl mx-auto animate-fade-in-delay" style={{ animationDelay: "0.8s" }}>
              {[
                { icon: FaHome, label: "Properties", value: stats.properties, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-900/30" },
                { icon: FaUsers, label: "Happy Users", value: stats.users, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/30" },
                { icon: FaChartLine, label: "Transactions", value: stats.transactions, color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-900/30" },
                { icon: FaStar, label: "Satisfaction", value: `${stats.satisfaction}%`, color: "text-amber-500 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-900/30" }
              ].map((stat, index) => (
                <div key={index} className="glass-card p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-200/70 dark:border-gray-700/70 hover:border-blue-300/60 dark:hover:border-blue-700/60 hover:-translate-y-0.5 transition-all duration-200">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 ${stat.bg} rounded-xl flex items-center justify-center mx-auto mb-2.5 sm:mb-3`}>
                    <stat.icon className={`text-lg sm:text-2xl ${stat.color}`} />
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">{typeof stat.value === 'number' ? stat.value.toLocaleString() + '+' : stat.value}</div>
                  <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-medium mt-0.5">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Featured Slider */}
        {allSliderImages.length > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-fade-in">
            <div className="flex flex-col items-center mb-6 sm:mb-8 gap-3 sm:gap-4 text-center">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mb-1.5 tracking-tight">Featured Properties</h2>
                <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">Handpicked premium properties just for you</p>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                {allSliderImages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => goToSlide(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${currentSlideIndex === idx ? 'w-7 sm:w-8 bg-blue-600 dark:bg-blue-500' : 'w-2 bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500'}`}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-2xl sm:rounded-3xl overflow-hidden shadow-xl border border-gray-200/50 dark:border-gray-800 relative group bg-gray-900">
              <Swiper
                key={allSliderImages.map(img => img.listingId).join(',')}
                ref={swiperRef}
                modules={[Autoplay, Pagination, EffectFade]}
                effect="fade"
                fadeEffect={{ crossFade: true }}
                autoplay={{ delay: 5000, disableOnInteraction: false }}
                speed={1000}
                loop={true}
                onSlideChange={handleSlideChange}
                className="h-[300px] sm:h-[400px] md:h-[500px] lg:h-[560px] w-full"
              >
                {allSliderImages.map((image) => (
                  <SwiperSlide key={image.listingId} className="relative">
                    <div className="absolute inset-0 bg-black/40 z-10" />
                    <img
                      src={image.url}
                      alt={image.title}
                      className="w-full h-full object-cover transform transition-transform duration-[10s] hover:scale-110"
                      style={{ animation: 'panImage 20s linear infinite alternate' }}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?ixlib=rb-1.2.1&auto=format&fit=crop&w=1200&q=80';
                      }}
                    />
                    <div className="absolute bottom-0 left-0 w-full p-8 md:p-12 z-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                      <div className="max-w-3xl animate-fade-in-up text-left">
                        <div className="flex flex-wrap items-center gap-3 mb-3">
                          <span className="px-3 py-1 bg-blue-600/90 backdrop-blur-md text-white text-xs font-bold rounded-full uppercase tracking-wider">
                            {image.type === 'rent' ? 'For Rent' : 'For Sale'}
                          </span>
                          {image.price && (
                            <span className="px-3 py-1 bg-white/20 backdrop-blur-md text-white text-xs font-bold rounded-full border border-white/30">
                              ₹ {image.price.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                        <h3 className="text-2xl md:text-4xl lg:text-5xl font-bold text-white mb-2 leading-tight">
                          {image.title}
                        </h3>
                        <Link
                          to={`/listing/${image.listingId}`}
                          className="inline-flex items-center gap-2 text-white hover:text-blue-300 font-medium mt-2 transition-colors group/link"
                        >
                          View Details <FaArrowRight className="group-hover/link:translate-x-1 transition-transform" />
                        </Link>
                      </div>
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>
          </div>
        )}

        {/* Categories / Listings Sections */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 py-10 sm:py-14">

          {/* ─── Year in Review (Flashback) Banner — same Dec 20 to Jan 15 availability as Profile.jsx ─── */}
          {currentUser && flashbackStatus.available && flashbackStatus.route && (
            <section
              onClick={() => navigate(flashbackStatus.route)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(flashbackStatus.route);
                }
              }}
              className="relative overflow-hidden bg-gradient-to-r from-indigo-600/10 via-purple-600/10 to-pink-600/10 dark:from-indigo-900/35 dark:via-purple-900/30 dark:to-pink-900/25 rounded-2xl p-5 sm:p-6 border border-purple-200/80 dark:border-purple-700/60 hover:border-purple-400 dark:hover:border-purple-500 shadow-sm hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0">
                    <FaFilm className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                      ✨ UrbanSetu {flashbackStatus.year} Flashback
                    </p>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-snug">
                      {flashbackStatus.isAdmin
                        ? `Your ${flashbackStatus.year} Leadership Recap is ready`
                        : `Your ${flashbackStatus.year} Year in Review is ready`}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-0.5">
                      Relive your milestones & top moments • Available until Jan 15
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(flashbackStatus.route);
                  }}
                  className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-xl transition-all shadow-sm group-hover:scale-[1.02] w-full sm:w-auto whitespace-nowrap min-h-[42px]"
                >
                  <FaPlay className="text-[10px]" /> Watch Recap
                </button>
              </div>
            </section>
          )}

          {/* ─── Quick Activity Dashboard (logged-in regular users) ─── */}
          {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && (
            <section className="animate-fade-in">
              {showDashboardWalkthrough && (
                <div className="relative mb-8 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-purple-500/10 dark:from-blue-500/20 dark:via-indigo-500/20 dark:to-purple-500/20 backdrop-blur-md rounded-2xl p-6 border border-blue-500/20 dark:border-blue-400/30 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg">
                  <button
                    onClick={() => {
                      localStorage.setItem('dismissedDashboardWalkthrough', 'true');
                      setShowDashboardWalkthrough(false);
                    }}
                    className="absolute top-3 right-3 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white transition-colors"
                    aria-label="Dismiss banner"
                  >
                    <FaTimes className="text-xs" />
                  </button>

                  <div className="flex items-center gap-4 text-left">
                    <div className="w-12 h-12 rounded-xl bg-blue-500/15 dark:bg-blue-400/20 flex items-center justify-center text-blue-600 dark:text-blue-400 text-xl flex-shrink-0 animate-pulse">
                      <FaLightbulb />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                        New to UrbanSetu?
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-300">
                        Watch our 5-minute walkthrough video guide to master AI property searches, booking, route planning, RentLock, and more!
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setShowDemoVideo(true)}
                    className="w-full md:w-auto px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-semibold text-sm shadow-md hover:scale-105 transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <FaPlay className="text-xs" /> Watch Walkthrough
                  </button>
                </div>
              )}

              <div className="flex items-center gap-3 mb-6">
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                  <span className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-xl shadow-lg">
                    <FaChartLine className="text-lg" />
                  </span>
                  Your Dashboard
                </h2>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
                {/* Recently Viewed */}
                <Link
                  to={`${linkPrefix}/search`}
                  className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center group hover:border-blue-300/80 dark:hover:border-blue-700/60 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="bg-blue-50 dark:bg-blue-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-blue-600 dark:text-blue-400">
                    <FaEye className="w-4 h-4" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                    {statsAnimated ? <AnimatedCounter end={recentlyViewed.length} delay={300} /> : recentlyViewed.length}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Recently Viewed</p>
                </Link>

                {/* Wishlist */}
                <Link
                  to={`${linkPrefix}/wishlist`}
                  className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center group hover:border-rose-300/80 dark:hover:border-rose-700/60 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="bg-rose-50 dark:bg-rose-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-rose-600 dark:text-rose-400">
                    <FaHeart className="w-4 h-4" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                    {statsAnimated ? <AnimatedCounter end={wishlistItems.length} delay={400} /> : wishlistItems.length}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Wishlist</p>
                </Link>

                {/* Watchlist */}
                <Link
                  to={`${linkPrefix}/watchlist`}
                  className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center group hover:border-orange-300/80 dark:hover:border-orange-700/60 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="bg-orange-50 dark:bg-orange-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-orange-600 dark:text-orange-400">
                    <FaBell className="w-4 h-4" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                    {statsAnimated ? <AnimatedCounter end={watchlistItems.length} delay={500} /> : watchlistItems.length}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Watchlist</p>
                </Link>

                {/* My Listings */}
                <Link
                  to={`${linkPrefix}/my-listings`}
                  className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center group hover:border-emerald-300/80 dark:hover:border-emerald-700/60 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="bg-emerald-50 dark:bg-emerald-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-emerald-600 dark:text-emerald-400">
                    <FaListAlt className="w-4 h-4" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                    {statsAnimated ? <AnimatedCounter end={myListingsCount} delay={600} /> : myListingsCount}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">My Listings</p>
                </Link>

                {/* Upcoming Appointments */}
                <Link
                  to={`${linkPrefix}/my-appointments`}
                  className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center group hover:border-purple-300/80 dark:hover:border-purple-700/60 hover:-translate-y-0.5 transition-all duration-200 col-span-2 md:col-span-2 lg:col-span-1"
                >
                  <div className="bg-purple-50 dark:bg-purple-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-purple-600 dark:text-purple-400">
                    <FaCalendarAlt className="w-4 h-4" />
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                    {statsAnimated ? <AnimatedCounter end={upcomingAppointments.length} delay={700} /> : upcomingAppointments.length}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Upcoming Appts</p>
                </Link>
              </div>

              {/* Upcoming Appointments Preview */}
              {upcomingAppointments.length > 0 && (
                <div className="mt-6 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
                  <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
                    <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2 text-sm">
                      <FaCalendarAlt className="text-purple-500" /> Upcoming Appointments
                    </h3>
                    <Link to={`${linkPrefix}/my-appointments`} className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline">View All</Link>
                  </div>
                  <div className="divide-y divide-gray-50 dark:divide-gray-700/50">
                    {upcomingAppointments.map((appt, idx) => (
                      <Link key={appt._id || idx} to={`${linkPrefix}/my-appointments`} className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold ${appt.status === 'accepted' ? 'bg-green-50 dark:bg-green-900/30 text-green-600' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600'}`}>
                          {new Date(appt.date).getDate()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                            {appt.propertyName || appt.listingId?.name || 'Property Viewing'}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {new Date(appt.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {appt.time || 'TBD'}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${appt.status === 'accepted' ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400' : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400'}`}>
                          {appt.status}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* ─── Unread Messages Quick Access ─── */}
              {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && totalUnreadMessages > 0 && (
                <Link
                  to={`${linkPrefix}/my-appointments`}
                  className="group block bg-gradient-to-r from-blue-500 to-indigo-600 rounded-2xl p-5 shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 animate-fade-in mt-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                          <FaCommentDots className="text-xl text-white" />
                        </div>
                        <span className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg animate-pulse">
                          {totalUnreadMessages > 9 ? '9+' : totalUnreadMessages}
                        </span>
                      </div>
                      <div>
                        <p className="text-white font-bold text-lg">
                          {totalUnreadMessages} Unread Message{totalUnreadMessages !== 1 ? 's' : ''}
                        </p>
                        <p className="text-white/70 text-xs font-medium">Tap to view your appointment chats</p>
                      </div>
                    </div>
                    <FaArrowRight className="text-white/60 group-hover:text-white group-hover:translate-x-1 transition-all" />
                  </div>
                </Link>
              )}

              {/* ─── Price Drop Alerts ─── */}
              {priceDropListings.length > 0 && (
                <div className="mt-6 animate-fade-in">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                      <span className="p-1.5 bg-gradient-to-br from-green-500 to-emerald-600 text-white rounded-xl shadow-lg">
                        <FaArrowDown className="text-base" />
                      </span>
                      Price Drop Alerts
                      <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 text-[10px] font-black rounded-full uppercase ml-1">
                        {priceDropListings.length} drop{priceDropListings.length !== 1 ? 's' : ''}
                      </span>
                    </h3>
                    <Link to={`${linkPrefix}/watchlist`} className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1 group">
                      View Watchlist <FaArrowRight className="text-[10px] group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {priceDropListings.map((listing) => (
                      <ListingItem key={listing._id} listing={listing} />
                    ))}
                  </div>
                </div>
              )}

              {/* ─── Rent Payment Overdue Alerts ─── */}
              {overdueContracts.length > 0 && (
                <div className="mt-6 animate-fade-in space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                      <span className="p-1.5 bg-gradient-to-br from-red-500 to-rose-600 text-white rounded-xl shadow-lg">
                        <FaExclamationTriangle className="text-base" />
                      </span>
                      Rent Overdue Alerts
                      <span className="px-2 py-0.5 bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-[10px] font-black rounded-full uppercase ml-1 animate-pulse">
                        Action Required
                      </span>
                    </h3>
                    <button
                      onClick={() => {
                        const newVal = !hideOverdueAlerts;
                        setHideOverdueAlerts(newVal);
                        localStorage.setItem('hideOverdueAlerts', String(newVal));
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 bg-gray-100 dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-all duration-300 shadow-sm border border-gray-200/50 dark:border-gray-700/50 cursor-pointer active:scale-95"
                    >
                      {hideOverdueAlerts ? (
                        <>
                          <FaEye className="text-sm" /> Show Alerts
                        </>
                      ) : (
                        <>
                          <FaEyeSlash className="text-sm" /> Hide Alerts
                        </>
                      )}
                    </button>
                  </div>
                  <div className={`space-y-4 transition-all duration-500 ease-in-out overflow-hidden transform origin-top ${
                    hideOverdueAlerts
                      ? 'max-h-0 opacity-0 scale-95 pointer-events-none'
                      : 'max-h-[2000px] opacity-100 scale-100'
                  }`}>
                    {overdueContracts.map((contract) => {
                      const now = new Date();
                      const overduePayments = contract.wallet?.paymentSchedule?.filter(p => {
                        const dueDate = new Date(p.dueDate);
                        dueDate.setHours(23, 59, 59, 999);
                        return (p.status === 'pending' || p.status === 'overdue') && dueDate < now;
                      }) || [];

                      const totalOverdue = overduePayments.reduce((sum, p) => sum + p.amount + (p.penaltyAmount || 0), 0);

                      // Find the oldest overdue payment to show days overdue
                      let maxDaysOverdue = 0;
                      overduePayments.forEach(p => {
                        const dueDate = new Date(p.dueDate);
                        const days = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
                        if (days > maxDaysOverdue) maxDaysOverdue = days;
                      });

                      return (
                        <div
                          key={contract._id}
                          className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-red-100 dark:border-red-900/50 shadow-md p-5 flex flex-col md:flex-row items-center justify-between gap-6 transform hover:scale-[1.005] hover:shadow-lg transition-all duration-300"
                        >
                          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 flex-1 min-w-0">
                            <div className="w-14 h-14 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center shrink-0">
                              <FaExclamationTriangle className="text-2xl animate-bounce" />
                            </div>
                            <div className="text-center sm:text-left min-w-0 flex-1">
                              <span className="inline-flex items-center gap-1 bg-red-100 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider mb-2">
                                Overdue by {maxDaysOverdue} days
                              </span>
                              <h4 className="font-extrabold text-gray-900 dark:text-white text-lg truncate">
                                {contract.listingId?.name || "Property Rent Payment"}
                              </h4>
                              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                Contract ID: <span className="font-mono text-xs">{contract.contractId}</span>
                              </p>
                              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3">
                                <span className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs px-2.5 py-1 rounded-lg font-bold">
                                  {overduePayments.length} Payment{overduePayments.length > 1 ? 's' : ''} Pending
                                </span>
                                {contract.maintenanceCharges > 0 && (
                                  <span className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs px-2.5 py-1 rounded-lg font-medium">
                                    Incl. ₹{contract.maintenanceCharges} Maintenance
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-col items-center md:items-end gap-3 w-full md:w-auto">
                            <div className="text-center md:text-right">
                              <p className="text-xs text-gray-400 dark:text-gray-500 uppercase font-bold tracking-wider mb-0.5">Total Overdue</p>
                              <p className="text-3xl font-black text-red-600 dark:text-red-400 flex items-center justify-center md:justify-end gap-1.5">
                                ₹{totalOverdue.toLocaleString('en-IN')}
                              </p>
                            </div>
                            <Link
                              to={`/user/rent-wallet?contractId=${contract._id}&tab=schedule`}
                              className="w-full sm:w-auto px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-sm text-center shadow-lg shadow-red-500/20 hover:shadow-xl transition-all duration-300 flex items-center justify-center gap-2 active:scale-95"
                            >
                              Pay Rent Now <FaArrowRight />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ─── Rent Payment Upcoming Reminders ─── */}
              {upcomingReminders.length > 0 && (
                <div className="mt-6 animate-fade-in space-y-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                      <span className="p-1.5 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-xl shadow-lg">
                        <FaBell className="text-base" />
                      </span>
                      Upcoming Rent Reminders
                      <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 text-[10px] font-black rounded-full uppercase ml-1">
                        Upcoming Due
                      </span>
                    </h3>
                    <button
                      onClick={() => {
                        const newVal = !hideUpcomingReminders;
                        setHideUpcomingReminders(newVal);
                        localStorage.setItem('hideUpcomingReminders', String(newVal));
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 bg-gray-100 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-xl transition-all duration-300 shadow-sm border border-gray-200/50 dark:border-gray-700/50 cursor-pointer active:scale-95"
                    >
                      {hideUpcomingReminders ? (
                        <>
                          <FaEye className="text-sm" /> Show Reminders
                        </>
                      ) : (
                        <>
                          <FaEyeSlash className="text-sm" /> Hide Reminders
                        </>
                      )}
                    </button>
                  </div>
                  <div className={`space-y-4 transition-all duration-500 ease-in-out overflow-hidden transform origin-top ${
                    hideUpcomingReminders
                      ? 'max-h-0 opacity-0 scale-95 pointer-events-none'
                      : 'max-h-[2000px] opacity-100 scale-100'
                  }`}>
                    {upcomingReminders.map((contract) => {
                      const now = new Date();
                      // Find the next upcoming payment within 10 days
                      const upcomingPayment = contract.wallet?.paymentSchedule?.find(p => {
                        if (p.status !== 'pending') return false;
                        const dueDate = new Date(p.dueDate);
                        const diffTime = dueDate.getTime() - now.getTime();
                        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                        return diffDays >= 0 && diffDays <= 10;
                      });

                      if (!upcomingPayment) return null;

                      const dueDate = new Date(upcomingPayment.dueDate);
                      const diffTime = dueDate.getTime() - now.getTime();
                      const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                      const totalDue = upcomingPayment.amount;

                      return (
                        <div
                          key={contract._id}
                          className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-blue-100 dark:border-blue-900/50 shadow-md p-5 flex flex-col md:flex-row items-center justify-between gap-6 transform hover:scale-[1.005] hover:shadow-lg transition-all duration-300 animate-in fade-in"
                        >
                          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 flex-1 min-w-0">
                            <div className="w-14 h-14 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0">
                              <FaClock className="text-2xl animate-pulse" />
                            </div>
                            <div className="text-center sm:text-left min-w-0 flex-1">
                              <span className="inline-flex items-center gap-1 bg-blue-100 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider mb-2">
                                Due in {daysRemaining === 0 ? "Today" : `${daysRemaining} Day${daysRemaining !== 1 ? 's' : ''}`}
                              </span>
                              <h4 className="font-extrabold text-gray-900 dark:text-white text-lg truncate">
                                {contract.listingId?.name || "Property Rent Payment"}
                              </h4>
                              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                Contract ID: <span className="font-mono text-xs">{contract.contractId}</span>
                              </p>
                              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3">
                                <span className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs px-2.5 py-1 rounded-lg font-bold">
                                  Due Date: {dueDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                                {contract.maintenanceCharges > 0 && (
                                  <span className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs px-2.5 py-1 rounded-lg font-medium">
                                    Incl. ₹{contract.maintenanceCharges} Maintenance
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-col items-center md:items-end gap-3 w-full md:w-auto">
                            <div className="text-center md:text-right">
                              <p className="text-xs text-gray-400 dark:text-gray-500 uppercase font-bold tracking-wider mb-0.5">Upcoming Rent</p>
                              <p className="text-3xl font-black text-blue-600 dark:text-blue-400 flex items-center justify-center md:justify-end gap-1.5">
                                ₹{totalDue.toLocaleString('en-IN')}
                              </p>
                            </div>
                            <Link
                              to={`/user/rent-wallet?contractId=${contract._id}&tab=schedule`}
                              className="w-full sm:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm text-center shadow-lg shadow-blue-500/20 hover:shadow-xl transition-all duration-300 flex items-center justify-center gap-2 active:scale-95"
                            >
                              Pay Rent Now <FaArrowRight />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Recently Viewed Properties */}
              {recentlyViewedListings.length > 0 && (
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                      <span className="p-1.5 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-xl shadow-lg">
                        <FaEye className="text-base" />
                      </span>
                      Recently Viewed
                    </h3>
                    <Link to={`${linkPrefix}/search`} className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1 group">
                      Browse More <FaArrowRight className="text-[10px] group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                  
                  <div className="relative group/slider select-none">
                    {/* Left Arrow */}
                    {showLeftArrow && (
                      <button
                        onClick={() => scrollDirection('left')}
                        className="absolute left-0 top-[40%] -translate-y-1/2 -ml-4 z-20 hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/95 dark:bg-gray-800/95 text-gray-800 dark:text-white shadow-xl border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 active:scale-95 hover:scale-105 transition-all duration-300 cursor-pointer"
                        aria-label="Previous properties"
                      >
                        <FaChevronLeft className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </button>
                    )}

                    {/* Scroll Container */}
                    <div
                      ref={scrollRef}
                      onScroll={handleScroll}
                      className="flex gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                    >
                      {recentlyViewedListings.map((listing) => (
                        <div 
                          key={listing._id} 
                          className="w-[280px] sm:w-[320px] md:w-[290px] lg:w-[280px] xl:w-[270px] shrink-0 snap-start"
                        >
                          <ListingItem listing={listing} />
                        </div>
                      ))}
                    </div>

                    {/* Right Arrow */}
                    {showRightArrow && (
                      <button
                        onClick={() => scrollDirection('right')}
                        className="absolute right-0 top-[40%] -translate-y-1/2 -mr-4 z-20 hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/95 dark:bg-gray-800/95 text-gray-800 dark:text-white shadow-xl border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 active:scale-95 hover:scale-105 transition-all duration-300 cursor-pointer"
                        aria-label="Next properties"
                      >
                        <FaChevronRight className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </button>
                    )}

                    {/* Dots Pagination */}
                    {numDots > 1 && (
                      <div className="flex justify-center items-center gap-2 mt-4">
                        {Array.from({ length: numDots }).map((_, idx) => (
                          <button
                            key={idx}
                            onClick={() => scrollToDot(idx)}
                            className={`h-2.5 rounded-full transition-all duration-300 ${
                              activeDot === idx
                                ? 'w-6 bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 shadow-md shadow-blue-500/20'
                                : 'w-2.5 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-600'
                            }`}
                            aria-label={`Go to slide ${idx + 1}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ─── Quick Search Shortcuts (login location + browsing history) ─── */}
          {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && (() => {
            // Build merged, deduplicated city list: detected city first, then session cities, then history cities
            const allCities = [];
            const seen = new Set();
            // Get actually clicked city links from localStorage (not browsing history)
            const clickedCitiesKey = `urbansetu_clicked_cities_${currentUser._id}`;
            let clickedCities = new Set();
            try {
              const stored = JSON.parse(localStorage.getItem(clickedCitiesKey) || '[]');
              clickedCities = new Set(stored.map(c => c.toLowerCase()));
            } catch { /* silent */ }

            // Helper to add city with viewed check based on actual clicks
            const addCity = (cityName, type) => {
              const key = cityName.toLowerCase();
              if (!seen.has(key)) {
                allCities.push({
                  city: cityName,
                  type,
                  isViewed: clickedCities.has(key)
                });
                seen.add(key);
              }
            };

            // 1. Current login city (highlighted)
            if (detectedCity) addCity(detectedCity, 'detected');

            // 2. Cities from other active sessions (login locations from DB)
            nearbyCities.forEach(nc => addCity(nc.city, 'nearby'));

            // 3. Browsing history cities (already marked as viewed)
            quickSearchCities.forEach(city => addCity(city, 'history'));

            // 4. Fallback popular cities (ensure we always have a good selection)
            const fallbackCities = ['Hyderabad', 'Bangalore', 'Mumbai', 'Delhi', 'Pune'];
            fallbackCities.forEach(city => {
              if (allCities.length < 8) addCity(city, 'fallback');
            });

            // Limit to 5 city pills (Present + 4 others) for a richer variety
            const displayCities = allCities.slice(0, 5);

            return (
              <section className="animate-fade-in">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                    <span className="p-1.5 bg-gradient-to-br from-indigo-500 to-blue-600 text-white rounded-xl shadow-lg">
                      <FaSearch className="text-base" />
                    </span>
                    Quick Search
                    {detectedCity && (
                      <span className="text-xs font-medium text-gray-400 dark:text-gray-500 ml-1">• Near {detectedCity}</span>
                    )}
                  </h3>
                  <Link to={`${linkPrefix}/search`} className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1 group">
                    Advanced Search <FaArrowRight className="text-[10px] group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
                <div className="flex flex-wrap gap-3">
                  {displayCities.map((item, i) => (
                    <Link
                      key={item.city}
                      to={`/search?city=${encodeURIComponent(item.city)}`}
                      onClick={() => {
                        // Track this city click in localStorage for "Viewed" badge
                        try {
                          const stored = JSON.parse(localStorage.getItem(clickedCitiesKey) || '[]');
                          const cityLower = item.city.toLowerCase();
                          if (!stored.includes(cityLower)) {
                            stored.push(cityLower);
                            localStorage.setItem(clickedCitiesKey, JSON.stringify(stored));
                          }
                        } catch { /* silent */ }
                      }}
                      className={`group flex items-center gap-2 px-4 py-2.5 rounded-xl border shadow-sm hover:shadow-md transition-all duration-300 animate-sentinel-fade-in ${item.type === 'detected'
                          ? 'bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 border-indigo-200 dark:border-indigo-700 ring-1 ring-indigo-100 dark:ring-indigo-800'
                          : item.type === 'nearby'
                            ? 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 hover:border-indigo-200 dark:hover:border-indigo-700'
                            : 'bg-gray-50 dark:bg-gray-800/60 border-gray-100 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-700'
                        }`}
                      style={{ animationDelay: `${i * 80}ms` }}
                    >
                      <FaMapMarkerAlt className={`group-hover:scale-110 transition-transform text-sm ${item.type === 'detected' ? 'text-indigo-600 dark:text-indigo-400' : 'text-indigo-500'
                        }`} />
                      <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                        {item.type === 'detected' ? `📍 Properties in ${item.city}` : `Properties in ${item.city}`}
                      </span>
                      {item.count && (
                        <span className="text-[10px] bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded-full font-bold">
                          {item.count}
                        </span>
                      )}
                      {item.isViewed && (
                        <span className="text-[9px] bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded-full font-bold uppercase">
                          Viewed
                        </span>
                      )}
                    </Link>
                  ))}
                  {/* Quick type filters */}
                  <Link
                    to="/search?type=rent"
                    className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-xl border border-emerald-100 dark:border-emerald-800 shadow-sm hover:shadow-md transition-all duration-300"
                  >
                    <FaHome className="text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform text-sm" />
                    <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">For Rent</span>
                  </Link>
                  <Link
                    to="/search?type=sale"
                    className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-50 to-sky-50 dark:from-blue-900/20 dark:to-sky-900/20 rounded-xl border border-blue-100 dark:border-blue-800 shadow-sm hover:shadow-md transition-all duration-300"
                  >
                    <FaHome className="text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform text-sm" />
                    <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">For Sale</span>
                  </Link>
                  <Link
                    to="/search?offer=true"
                    className="group flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl border border-amber-100 dark:border-amber-800 shadow-sm hover:shadow-md transition-all duration-300"
                  >
                    <FaStar className="text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform text-sm" />
                    <span className="text-sm font-semibold text-amber-700 dark:text-amber-300">Special Offers</span>
                  </Link>
                </div>
              </section>
            );
          })()}

          {/* ─── Properties Near You (based on detected login city) ─── */}
          {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && detectedCity && (
            <section className="animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="p-1.5 bg-gradient-to-br from-rose-500 to-pink-600 text-white rounded-xl shadow-lg shrink-0">
                    <FaMapMarkerAlt className="text-base" />
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
                      Properties Near You
                    </h3>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] sm:text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 px-2 py-0.5 rounded-full border border-rose-100/50 dark:border-rose-900/20">
                        📍 {detectedCity}
                      </span>
                      {nearbyListings.length > 0 && (
                        <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-400 text-[10px] font-black rounded-full uppercase">
                          {nearbyListings.length} found
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <Link
                  to={`${linkPrefix}/search?city=${encodeURIComponent(detectedCity)}`}
                  className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1 group self-start sm:self-auto"
                >
                  View All <FaArrowRight className="text-[10px] group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>

              {nearbyListingsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  <ListingSkeletonGrid count={4} />
                </div>
              ) : nearbyListings.length > 0 ? (
                <div className="relative group/slider select-none">
                  {/* Left Arrow */}
                  {showNearbyLeftArrow && (
                    <button
                      onClick={() => scrollNearbyDirection('left')}
                      className="absolute left-0 top-[40%] -translate-y-1/2 -ml-4 z-20 hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/95 dark:bg-gray-800/95 text-gray-800 dark:text-white shadow-xl border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 active:scale-95 hover:scale-105 transition-all duration-300 cursor-pointer"
                      aria-label="Previous properties"
                    >
                      <FaChevronLeft className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    </button>
                  )}

                  {/* Scroll Container */}
                  <div
                    ref={nearbyScrollRef}
                    onScroll={handleNearbyScroll}
                    className="flex gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {nearbyListings.map((listing) => (
                      <div 
                        key={listing._id} 
                        className="w-[280px] sm:w-[320px] md:w-[290px] lg:w-[280px] xl:w-[270px] shrink-0 snap-start"
                      >
                        <ListingItem listing={listing} />
                      </div>
                    ))}
                  </div>

                  {/* Right Arrow */}
                  {showNearbyRightArrow && (
                    <button
                      onClick={() => scrollNearbyDirection('right')}
                      className="absolute right-0 top-[40%] -translate-y-1/2 -mr-4 z-20 hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/95 dark:bg-gray-800/95 text-gray-800 dark:text-white shadow-xl border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 active:scale-95 hover:scale-105 transition-all duration-300 cursor-pointer"
                      aria-label="Next properties"
                    >
                      <FaChevronRight className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    </button>
                  )}

                  {/* Dots Pagination */}
                  {nearbyNumDots > 1 && (
                    <div className="flex justify-center items-center gap-2 mt-4">
                      {Array.from({ length: nearbyNumDots }).map((_, idx) => (
                        <button
                          key={idx}
                          onClick={() => scrollNearbyToDot(idx)}
                          className={`h-2.5 rounded-full transition-all duration-300 ${
                            nearbyActiveDot === idx
                              ? 'w-6 bg-gradient-to-r from-rose-500 to-pink-600 dark:from-rose-400 dark:to-pink-400 shadow-md shadow-rose-500/20'
                              : 'w-2.5 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-600'
                          }`}
                          aria-label={`Go to slide ${idx + 1}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl border border-gray-100 dark:border-gray-700">
                  <div className="w-16 h-16 bg-rose-50 dark:bg-rose-900/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <FaMapMarkerAlt className="text-2xl text-rose-400 dark:text-rose-500" />
                  </div>
                  <p className="text-gray-700 dark:text-gray-200 font-semibold">No properties found near {detectedCity} yet</p>
                  <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Check back soon or explore other locations</p>
                  <Link
                    to={`${linkPrefix}/search`}
                    className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-rose-500/20 hover:shadow-xl hover:scale-105 transition-all duration-300"
                  >
                    <FaSearch className="text-xs" /> Explore All Properties
                  </Link>
                </div>
              )}
            </section>
          )}




          {/* Sentinel Live Section (Real-time Session Based) - regular users only */}
          {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && (
            <section className="relative overflow-hidden p-1 bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-blue-600/10 rounded-[2.5rem] mt-[-2rem]">
              <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-xl p-8 rounded-[2.4rem] border border-white/50 dark:border-gray-700/50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                  <div className="flex flex-col md:flex-row md:items-center gap-4">
                    <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                      <span className="p-2 bg-blue-600 text-white rounded-xl shadow-lg ring-4 ring-blue-50 dark:ring-blue-900/10">
                        <FaRobot className="animate-pulse" />
                      </span>
                      Sentinel Live
                    </h2>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800 rounded-full w-fit">
                        <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest flex items-center gap-2">
                          {liveRecommendations.length > 0 ? "PERSONALIZED RECOMMENDATIONS BASED ON YOUR ACTIVITY & LIKES" : "AI PERSONALIZATION ENGINE"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 ml-1 font-medium italic">Tensor-mode active</p>
                    </div>
                  </div>
                  {liveRecommendations.length > 0 && (
                    <Link
                      to={`${linkPrefix}/search`}
                      className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold hover:text-blue-700 dark:hover:text-blue-300 transition-all hover:translate-x-1"
                    >
                      View All <FaArrowRight />
                    </Link>
                  )}
                </div>

                {liveRecommendations.length > 0 ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {liveRecommendations.slice(0, visibleRecsCount).map((listing, index) => (
                        <div
                          key={`live-${listing._id}`}
                          className={`relative group overflow-visible transition-all duration-500 ${newlyLoadedIds.has(listing._id)
                            ? 'animate-sentinel-fade-in'
                            : ''
                            }`}
                          style={{
                            animationDelay: newlyLoadedIds.has(listing._id)
                              ? `${(index % 4) * 120}ms`
                              : '0ms'
                          }}
                        >
                          {listing.isLiveMatch && (
                            <div className="absolute -top-2 -right-2 z-20 bg-blue-600 text-white text-[10px] font-black px-2 py-1 rounded-lg shadow-lg transform rotate-12 group-hover:rotate-0 transition-transform">
                              {Number.isFinite(listing.sentinelScore) && listing.sentinelScore > 0
                                ? `${Math.round(listing.sentinelScore * 100)}% MATCH`
                                : 'TOP PICK'}
                            </div>
                          )}
                          <ListingItem listing={listing} />
                        </div>
                      ))}

                      {/* Skeleton cards while loading more */}
                      {loadingMoreRecs && (
                        [...Array(4)].map((_, i) => (
                          <div key={`skel-${i}`} className="animate-pulse rounded-2xl overflow-hidden bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-lg">
                            <div className="aspect-[16/10] bg-gray-200 dark:bg-gray-700" />
                            <div className="p-4 space-y-3">
                              <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded-lg w-3/4" />
                              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                              <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-lg w-2/3" />
                              <div className="flex gap-3">
                                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16" />
                                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16" />
                              </div>
                              <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl w-full mt-2" />
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* View More Button */}
                    {hasMoreRecs && !loadingMoreRecs && (liveRecommendations.length > visibleRecsCount || sentinelCandidates.length > liveRecommendations.length) && (
                      <div className="mt-8 text-center">
                        <button
                          onClick={handleLoadMoreRecs}
                          className="px-6 py-3 bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 font-bold rounded-xl shadow-lg border border-blue-100 dark:border-blue-900 hover:bg-blue-50 dark:hover:bg-gray-700 transition-all transform hover:scale-105 active:scale-95 flex items-center gap-2 mx-auto"
                        >
                          <FaRobot className="text-sm" />
                          View More Recommendations
                          <FaArrowRight />
                        </button>
                      </div>
                    )}

                    {/* End of recommendations message */}
                    {!hasMoreRecs && liveRecommendations.length > 4 && (
                      <div className="mt-8 text-center">
                        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium italic">
                          ✨ You've seen all personalized recommendations
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-12 px-6 text-center animate-fade-in">
                    <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/30 rounded-3xl flex items-center justify-center mx-auto mb-6 transform -rotate-6">
                      <FaRocket className="text-4xl text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Sentinel is getting ready! 🤖</h3>
                    <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
                      Start exploring properties, adding items to your wishlist, or tracking listings to unlock your personalized **Sentinel Live** recommendations tailored to your unique tastes.
                    </p>
                    <Link
                      to="/search"
                      className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-bold rounded-xl shadow-lg hover:bg-blue-700 transition-all hover:scale-105 active:scale-95"
                    >
                      Start Exploring <FaSearch />
                    </Link>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Recommended Listings (signed-in regular users only) */}
          {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && recommendedListings.length > 0 && (
            <section>
              <div className="flex flex-row items-center justify-between gap-4 mb-8">
                <div className="flex flex-col md:flex-row md:items-center gap-4">
                  <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                    <span className="p-2 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-lg">
                      <FaStar className="text-lg sm:text-xl" />
                    </span>
                    Recommended for You
                  </h2>
                  <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-full h-fit w-fit">
                    <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest flex items-center gap-2">
                      <FaRobot className="animate-pulse text-xs" /> Powered by Sentinel
                    </span>
                  </div>
                </div>
                <Link to={`${linkPrefix}/search`} className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:text-blue-800 dark:hover:text-blue-300 transition-colors text-sm sm:text-base whitespace-nowrap">
                  See More<span className="hidden sm:inline">Recommendations</span> <FaArrowRight />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {recommendedListings.map((listing) => (
                  <ListingItem key={listing._id} listing={listing} />
                ))}
              </div>
            </section>
          )}

          {/* Featured Spotlight Listings (Sentinel-Ranked + Progressive On-Demand Loading) */}
          {featuredListings.length > 0 && (
            <section>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8">
                <div className="flex flex-col md:flex-row md:items-center gap-3">
                  <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                    <span className="p-2 bg-gradient-to-br from-amber-500 to-orange-600 text-white rounded-xl shadow-lg">
                      <FaRocket className="text-lg sm:text-xl" />
                    </span>
                    Featured Spotlight
                  </h2>
                  {currentUser && currentUser.role !== 'admin' && currentUser.role !== 'rootadmin' && (
                    <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 dark:bg-amber-900/20 border border-amber-200/80 dark:border-amber-800/60 rounded-full w-fit">
                      <FaRobot className="text-amber-600 dark:text-amber-400 text-xs" />
                      <span className="text-[10px] font-black text-amber-700 dark:text-amber-300 uppercase tracking-wider">
                        Ranked for Your Interests
                      </span>
                    </div>
                  )}
                </div>
                <Link
                  to={`${linkPrefix}/search?promoted=true`}
                  className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-medium hover:text-amber-700 dark:hover:text-amber-300 transition-colors text-sm sm:text-base whitespace-nowrap"
                >
                  Explore Featured <FaArrowRight />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {featuredListings.slice(0, visibleFeaturedCount).map((listing, index) => (
                  <div
                    key={listing._id}
                    className={`relative group ${
                      newlyLoadedFeaturedIds.has(listing._id) ? 'animate-[fadeInUp_0.5s_ease-out_forwards]' : ''
                    }`}
                    style={{
                      animationDelay: newlyLoadedFeaturedIds.has(listing._id) ? `${(index % 4) * 100}ms` : '0ms',
                    }}
                  >
                    {listing.isLiveMatch && Number(listing.sentinelScore) > 0 && (
                      <div className="absolute -top-2 -right-2 z-20 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[10px] font-black px-2 py-1 rounded-lg shadow-lg transform rotate-6 group-hover:rotate-0 transition-transform">
                        {Math.round(listing.sentinelScore * 100)}% MATCH
                      </div>
                    )}
                    <ListingItem listing={listing} />
                  </div>
                ))}

                {loadingMoreFeatured && (
                  [...Array(4)].map((_, i) => (
                    <div key={`feat-skel-${i}`} className="animate-pulse rounded-2xl overflow-hidden bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-lg">
                      <div className="aspect-[16/10] bg-gray-200 dark:bg-gray-700" />
                      <div className="p-4 space-y-3">
                        <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded-lg w-3/4" />
                        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                        <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-lg w-2/3" />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {(hasMoreFeatured || featuredListings.length > visibleFeaturedCount) && !loadingMoreFeatured && (
                <div className="mt-8 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMoreFeatured}
                    className="px-6 py-3 bg-white dark:bg-gray-800 text-amber-600 dark:text-amber-400 font-bold rounded-xl shadow-lg border border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-gray-700 transition-all transform hover:scale-105 active:scale-95 inline-flex items-center gap-2 mx-auto"
                  >
                    <FaRocket className="text-sm" />
                    Load More Spotlight Properties
                    <FaArrowRight />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Trending Listings */}
          {(trendingListings.length > 0 || offerListings.length > 0) && (
            <section>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                  <span className="p-2 bg-gradient-to-br from-red-500 to-pink-600 text-white rounded-xl shadow-lg">
                    <FaChartLine className="text-lg sm:text-xl" />
                  </span>
                  {trendingListings.length > 0 ? 'Popular / Trending' : 'Featured Properties'}
                </h2>
                <Link to={`${linkPrefix}/search`} className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:text-blue-800 dark:hover:text-blue-300 transition-colors text-sm sm:text-base whitespace-nowrap">
                  See More <FaArrowRight />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {trendingListings.length > 0 ? (
                  trendingListings.map((listing) => (
                    <ListingItem key={listing._id} listing={listing} />
                  ))
                ) : (
                  offerListings.slice(0, 12).map((listing) => (
                    <ListingItem key={listing._id} listing={listing} />
                  ))
                )}
              </div>
            </section>
          )}

          {/* Offer Listings */}
          {offerListings.length > 0 && (
            <section>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                  <span className="p-2 bg-gradient-to-br from-orange-500 to-amber-600 text-white rounded-xl shadow-lg">
                    <FaGem className="text-lg sm:text-xl" />
                  </span>
                  Exclusive Offers
                </h2>
                <Link to={`${linkPrefix}/search?offer=true`} className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:text-blue-800 dark:hover:text-blue-300 transition-colors text-sm sm:text-base whitespace-nowrap">
                  View All <span className="hidden sm:inline">Offers</span> <FaArrowRight />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {offerListings.map((listing) => (
                  <ListingItem key={listing._id} listing={listing} />
                ))}
              </div>
            </section>
          )}

          {/* Rent Listings */}
          {rentListings.length > 0 && (
            <section>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                  <span className="p-2 bg-gradient-to-br from-green-500 to-teal-600 text-white rounded-xl shadow-lg">
                    <FaHome className="text-lg sm:text-xl" />
                  </span>
                  Homes for Rent
                </h2>
                <Link to={`${linkPrefix}/search?type=rent`} className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:text-blue-800 dark:hover:text-blue-300 transition-colors text-sm sm:text-base whitespace-nowrap">
                  View All <span className="hidden sm:inline">Rentals</span> <FaArrowRight />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {rentListings.map((listing) => (
                  <ListingItem key={listing._id} listing={listing} />
                ))}
              </div>
            </section>
          )}

          {/* Sale Listings */}
          {saleListings.length > 0 && (
            <section>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                  <span className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-xl shadow-lg">
                    <FaHome className="text-lg sm:text-xl" />
                  </span>
                  Homes for Sale
                </h2>
                <Link to={`${linkPrefix}/search?type=sale`} className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium hover:text-blue-800 dark:hover:text-blue-300 transition-colors text-sm sm:text-base whitespace-nowrap">
                  View All <span className="hidden sm:inline">Sales</span> <FaArrowRight />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {saleListings.map((listing) => (
                  <ListingItem key={listing._id} listing={listing} />
                ))}
              </div>
            </section>
          )}

          {/* ─── Explore & Learn: Community, Blogs & Guides ─── */}
          {(homeTrendingPosts.length > 0 || homeFeaturedBlogs.length > 0 || homeFeaturedGuides.length > 0 || isBlogCountdownVisible || isGuideCountdownVisible) && (
            <section className="animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white flex items-center gap-3">
                    <span className="p-2 bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white rounded-xl shadow-lg">
                      <FaLightbulb className="text-lg sm:text-xl" />
                    </span>
                    Explore &amp; Learn
                  </h2>
                  <p className="text-gray-500 dark:text-gray-400 text-sm mt-1 ml-[52px]">Trending discussions, expert insights, and curated guides</p>
                </div>
              </div>

              {/* Tab Switcher */}
              <div className="flex gap-2 mb-8 overflow-x-auto pb-1 hide-scrollbar">
                {[
                  { id: 'community', label: 'Community', icon: FaUsers, count: homeTrendingPosts.length, bg: '#2563eb', shadow: 'rgba(37,99,235,0.25)' },
                  { id: 'blogs', label: 'Blog Insights', icon: FaNewspaper, count: homeFeaturedBlogs.length + (isBlogCountdownVisible ? 1 : 0), bg: '#4f46e5', shadow: 'rgba(79,70,229,0.25)' },
                  { id: 'guides', label: 'Guides', icon: FaGraduationCap, count: homeFeaturedGuides.length + (isGuideCountdownVisible ? 1 : 0), bg: '#9333ea', shadow: 'rgba(147,51,234,0.25)' },
                ].filter(t => t.count > 0).map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setInsightsTab(tab.id)}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap transition-all duration-300 border ${
                      insightsTab === tab.id
                        ? 'text-white border-transparent'
                        : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                    style={insightsTab === tab.id ? {
                      backgroundColor: tab.bg,
                      borderColor: tab.bg,
                      boxShadow: `0 10px 15px -3px ${tab.shadow}`
                    } : {}}
                  >
                    <tab.icon className="text-sm" />
                    {tab.label}
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                      insightsTab === tab.id
                        ? 'bg-white/20 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Community Trending Posts */}
              {insightsTab === 'community' && homeTrendingPosts.length > 0 && (
                <div className="space-y-4 animate-fade-in">
                  {homeTrendingPosts.map((post, idx) => (
                    <div
                      key={post._id}
                      className="group bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-xl border border-gray-100 dark:border-gray-700 p-5 transition-all duration-300 hover:-translate-y-0.5"
                      style={{ animationDelay: `${idx * 100}ms` }}
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg flex-shrink-0 shadow-lg">
                          {post.author?.username?.[0]?.toUpperCase() || 'U'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="font-bold text-gray-900 dark:text-white text-sm">{post.author?.username || 'Community Member'}</span>
                            <span className="text-[10px] text-gray-400 dark:text-gray-500">•</span>
                            <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                              {new Date(post.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                            </span>
                            {post.category && (
                              <span className="text-[10px] bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold uppercase">
                                {post.category}
                              </span>
                            )}
                          </div>
                          <h3 className="font-bold text-gray-900 dark:text-white mb-1 line-clamp-1">
                            {post.title}
                          </h3>
                          <p className="text-gray-500 dark:text-gray-400 text-sm line-clamp-2 leading-relaxed">
                            {post.content?.replace(/@\[[^\]]+\]\([^)]+\)/g, '').substring(0, 150)}
                          </p>
                          <div className="flex items-center gap-4 mt-3">
                            <span className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 font-medium">
                              <FaThumbsUp className="text-[10px]" /> {post.likes?.length || 0}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 font-medium">
                              <FaComment className="text-[10px]" /> {post.comments?.length || 0}
                            </span>
                            <Link
                              to={currentUser ? `/user/community/post/${post._id}` : `/community/post/${post._id}`}
                              className="ml-auto text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1"
                            >
                              Join Discussion <FaArrowRight className="text-[10px] group-hover:translate-x-1 transition-transform" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="text-center mt-4">
                    <Link
                      to={currentUser ? '/user/community' : '/community'}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-bold text-sm rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors border border-blue-100 dark:border-blue-800"
                    >
                      <FaUsers className="text-sm" /> View All Discussions <FaArrowRight className="text-xs" />
                    </Link>
                  </div>
                </div>
              )}

              {/* Featured Blog Insights */}
              {insightsTab === 'blogs' && (homeFeaturedBlogs.length > 0 || isBlogCountdownVisible) && (
                <div className="animate-fade-in">
                  {/* Stay Tuned Countdown for Scheduled Blog */}
                  {isBlogCountdownVisible && (
                    <div className="bg-gradient-to-r from-blue-900/60 via-indigo-900/60 to-purple-900/60 backdrop-blur-md border border-indigo-500/30 rounded-3xl p-6 md:p-8 mb-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl animate-fade-in-up text-left">
                      {/* Background glowing decorations */}
                      <div className="absolute -top-10 -left-10 w-40 h-40 bg-pink-500/10 rounded-full blur-2xl animate-pulse"></div>
                      <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-blue-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }}></div>
                      
                      <div className="relative z-10 text-center md:text-left flex-1">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 animate-pulse uppercase tracking-wider mb-4">
                          <FaClock className="w-3.5 h-3.5 text-pink-400 animate-[spin_8s_linear_infinite]" /> STAY TUNED
                        </span>
                        <h3 className="text-xl md:text-3xl font-black text-white leading-tight mb-2 tracking-tight">
                          Next Story Arriving Soon!
                        </h3>
                        <p className="text-gray-300 font-medium text-sm md:text-base break-words">
                          "{upcomingBlog.title}"
                        </p>
                      </div>

                      <div className="relative z-10 flex items-center gap-2 md:gap-3">
                        <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                          <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{blogTimeLeft.days}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Days</span>
                        </div>
                        <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                        <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                          <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{blogTimeLeft.hours}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Hours</span>
                        </div>
                        <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                        <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                          <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{blogTimeLeft.minutes}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Mins</span>
                        </div>
                        <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                        <div className="flex flex-col items-center bg-pink-600/20 border border-pink-500/30 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg animate-pulse">
                          <span className="text-2xl md:text-3xl font-black text-pink-400 tracking-tight leading-none mb-1">{blogTimeLeft.seconds}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-pink-300 tracking-wider">Secs</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {homeFeaturedBlogs.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {homeFeaturedBlogs.map((blog, idx) => (
                        <Link
                          to={`/blog/${blog.slug || blog._id}`}
                          key={blog._id}
                          className="group relative h-80 md:h-96 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500 cursor-pointer border border-gray-100 dark:border-gray-800"
                          style={{ animationDelay: `${idx * 120}ms` }}
                        >
                          <AdvancedImage
                            src={blog.thumbnail || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=1073&q=80'}
                            alt={blog.title}
                            className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-110"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>
                          <div className="absolute bottom-0 left-0 p-6 w-full">
                            <div className="flex items-center gap-3 text-xs font-bold text-blue-300 uppercase tracking-wider mb-3">
                              <span className="bg-blue-600/90 backdrop-blur-md px-2 py-1 rounded-md">{blog.category}</span>
                              <span>•</span>
                              <span>{Math.ceil((blog.content ? blog.content.split(/\s+/).length : 0) / 200)} min read</span>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2 group-hover:text-blue-300 transition-colors leading-tight line-clamp-2">
                              {blog.title}
                            </h3>
                            <p className="text-gray-300 text-sm line-clamp-2 mb-3 opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-500">
                              {blog.excerpt || (blog.content ? blog.content.substring(0, 100) : '')}
                            </p>
                            <div className="flex items-center gap-2 text-white font-bold text-sm">
                              Read Article <FaArrowRight className="group-hover:translate-x-1 transition-transform" />
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  <div className="text-center mt-6">
                    <Link
                      to="/user/blogs"
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-bold text-sm rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors border border-indigo-100 dark:border-indigo-800"
                    >
                      <FaNewspaper className="text-sm" /> Browse All Blogs <FaArrowRight className="text-xs" />
                    </Link>
                  </div>
                </div>
              )}

              {/* Featured Guide Collections */}
              {insightsTab === 'guides' && (homeFeaturedGuides.length > 0 || isGuideCountdownVisible) && (
                <div className="animate-fade-in">
                  {/* Stay Tuned Countdown for Scheduled Guide */}
                  {isGuideCountdownVisible && (
                    <div className="bg-gradient-to-r from-purple-900/60 via-indigo-900/60 to-blue-900/60 backdrop-blur-md border border-purple-500/30 rounded-3xl p-6 md:p-8 mb-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl animate-fade-in-up text-left">
                      {/* Background glowing decorations */}
                      <div className="absolute -top-10 -left-10 w-40 h-40 bg-pink-500/10 rounded-full blur-2xl animate-pulse"></div>
                      <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-purple-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }}></div>
                      
                      <div className="relative z-10 text-center md:text-left flex-1">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 animate-pulse uppercase tracking-wider mb-4">
                          <FaClock className="w-3.5 h-3.5 text-pink-400 animate-[spin_8s_linear_infinite]" /> STAY TUNED
                        </span>
                        <h3 className="text-xl md:text-3xl font-black text-white leading-tight mb-2 tracking-tight">
                          Next Guide Arriving Soon!
                        </h3>
                        <p className="text-gray-300 font-medium text-sm md:text-base break-words">
                          "{upcomingGuide.title}"
                        </p>
                      </div>

                      <div className="relative z-10 flex items-center gap-2 md:gap-3">
                        <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                          <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{guideTimeLeft.days}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Days</span>
                        </div>
                        <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                        <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                          <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{guideTimeLeft.hours}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Hours</span>
                        </div>
                        <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                        <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                          <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{guideTimeLeft.minutes}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Mins</span>
                        </div>
                        <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                        <div className="flex flex-col items-center bg-pink-600/20 border border-pink-500/30 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg animate-pulse">
                          <span className="text-2xl md:text-3xl font-black text-pink-400 tracking-tight leading-none mb-1">{guideTimeLeft.seconds}</span>
                          <span className="text-[9px] md:text-[10px] uppercase font-bold text-pink-300 tracking-wider">Secs</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {homeFeaturedGuides.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {homeFeaturedGuides.map((guide, idx) => (
                        <Link
                          to={`/guide/${guide.slug || guide._id}`}
                          key={guide._id}
                          className="group relative h-80 md:h-96 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-500 cursor-pointer border border-gray-100 dark:border-gray-800"
                          style={{ animationDelay: `${idx * 120}ms` }}
                        >
                          <AdvancedImage
                            src={guide.thumbnail || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=1073&q=80'}
                            alt={guide.title}
                            className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-110"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>
                          <div className="absolute bottom-0 left-0 p-6 w-full">
                            <div className="flex items-center gap-3 text-xs font-bold text-purple-300 uppercase tracking-wider mb-3">
                              <span className="bg-purple-600/90 backdrop-blur-md px-2 py-1 rounded-md">{guide.category}</span>
                              <span>•</span>
                              <span>{Math.ceil((guide.content ? guide.content.split(/\s+/).length : 0) / 200)} min read</span>
                            </div>
                            <h3 className="text-xl font-bold text-white mb-2 group-hover:text-purple-300 transition-colors leading-tight line-clamp-2">
                              {guide.title}
                            </h3>
                            <p className="text-gray-300 text-sm line-clamp-2 mb-3 opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-500">
                              {guide.excerpt || (guide.content ? guide.content.substring(0, 100) : '')}
                            </p>
                            <div className="flex items-center gap-2 text-white font-bold text-sm">
                              Read Guide <FaArrowRight className="group-hover:translate-x-1 transition-transform" />
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  <div className="text-center mt-6">
                    <Link
                      to="/user/guides"
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 font-bold text-sm rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors border border-purple-100 dark:border-purple-800"
                    >
                      <FaGraduationCap className="text-sm" /> Explore All Guides <FaArrowRight className="text-xs" />
                    </Link>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Marketing sections — only shown for public/guest visitors */}
          {!currentUser && (
            <>
              {/* How It Works Section */}
              <section>
                <div className="text-center mb-8 sm:mb-10">
                  <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-white mb-2 sm:mb-3 tracking-tight">How It Works</h2>
                  <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">Your journey to a new home in 4 simple steps.</p>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                  {[
                    { icon: FaSearch, title: "Search", desc: "Filter and find your dream property.", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-900/30" },
                    { icon: FaHeart, title: "Save", desc: "Shortlist your favorites easily.", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/30" },
                    { icon: FaPhone, title: "Connect", desc: "Contact agents or owners directly.", color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-900/30" },
                    { icon: FaHandshake, title: "Deal", desc: "Close the deal securely.", color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-900/30" }
                  ].map((step, idx) => (
                    <div key={idx} className="relative bg-white dark:bg-gray-800/90 p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-700/80 text-center hover:border-blue-300/70 dark:hover:border-blue-700/60 hover:-translate-y-0.5 transition-all duration-200">
                      <span className="absolute top-3 right-3 text-[10px] font-bold text-gray-400 dark:text-gray-600 tabular-nums">0{idx + 1}</span>
                      <div className={`w-12 h-12 sm:w-14 sm:h-14 ${step.bg} rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4`}>
                        <step.icon className={`text-lg sm:text-xl ${step.color}`} />
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-1">{step.title}</h3>
                      <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm leading-relaxed">{step.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Why Choose Us */}
              <section className="bg-white dark:bg-gray-800/90 rounded-2xl sm:rounded-3xl shadow-sm border border-gray-200/80 dark:border-gray-700/80 p-5 sm:p-8 md:p-10 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-bl-full -mr-20 -mt-20 opacity-50 pointer-events-none"></div>

                <div className="text-center mb-8 sm:mb-10 relative z-10">
                  <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-white mb-2 sm:mb-3 tracking-tight">Why Choose UrbanSetu?</h2>
                  <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">We provide a premium, secure, and seamless real estate experience tailored to your needs.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5 relative z-10">
                  {[
                    { icon: FaSearch, title: "Smart Search", desc: "AI-powered search filters to find exactly what you need.", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-900/30" },
                    { icon: FaShieldAlt, title: "Secure & Verified", desc: "All listings are verified for your peace of mind.", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/30" },
                    { icon: FaRocket, title: "Fast Processing", desc: "Quick documentation and approval process.", color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-900/30" },
                    { icon: FaHeart, title: "24/7 Support", desc: "Dedicated support team available round the clock.", color: "text-rose-500 dark:text-rose-400", bg: "bg-rose-50 dark:bg-rose-900/30" },
                    { icon: FaDesktop, title: "Cross-Platform", desc: "Seamless experience across Mobile, Tablet, and Desktop.", color: "text-indigo-600 dark:text-indigo-400", bg: "bg-indigo-50 dark:bg-indigo-900/30" },
                    { icon: FaGem, title: "Premium Listings", desc: "Access to exclusive luxury properties.", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-900/30" }
                  ].map((feature, idx) => (
                    <div key={idx} className="flex gap-3.5 p-4 rounded-2xl border border-gray-100 dark:border-gray-700/70 bg-gray-50/60 dark:bg-gray-900/35 hover:border-blue-200 dark:hover:border-blue-700/60 transition-colors duration-200">
                      <div className={`w-11 h-11 ${feature.bg} rounded-xl flex-shrink-0 flex items-center justify-center`}>
                        <feature.icon className={`text-lg ${feature.color}`} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-gray-900 dark:text-white mb-0.5">{feature.title}</h3>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed">{feature.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Multi-Platform Access */}
              <section className="py-4 sm:py-6">
                <div className="text-center mb-8">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mb-2 tracking-tight">Access From Anywhere</h2>
                  <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">Enjoy a seamless experience across all your favorite devices.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                  {[
                    { icon: FaDesktop, title: "Desktop", desc: "Full-featured experience." },
                    { icon: FaMobile, title: "Mobile", desc: "Optimized for your pocket." },
                    { icon: FaTablet, title: "Tablet", desc: "Perfect for browsing on the go." }
                  ].map((platform, idx) => (
                    <div key={idx} className="bg-white dark:bg-gray-800/90 p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-700/80 flex flex-col items-center hover:-translate-y-0.5 hover:border-blue-300/70 dark:hover:border-blue-700/60 transition-all">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 bg-gray-100 dark:bg-gray-700 rounded-2xl flex items-center justify-center mb-3 text-gray-700 dark:text-gray-200 text-xl sm:text-2xl">
                        <platform.icon />
                      </div>
                      <h3 className="font-bold text-gray-900 dark:text-white">{platform.title}</h3>
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">{platform.desc}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Testimonials */}
              <section>
                <div className="text-center mb-8 sm:mb-10">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mb-2 tracking-tight">Trusted by Thousands</h2>
                  <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">See what our community has to say about their experience.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                  {[
                    { name: "Priya Sharma", role: "Home Buyer", quote: "Found my dream apartment in just 2 days! The interface is so intuitive.", bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-600 dark:text-blue-400" },
                    { name: "Rajesh Kumar", role: "Property Investor", quote: "The best platform for real estate analytics and verified listings.", bg: "bg-emerald-100 dark:bg-emerald-900/30", text: "text-emerald-600 dark:text-emerald-400" },
                    { name: "Anjali Patel", role: "Tenant", quote: "Seamless rental process. The support team was incredibly helpful.", bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-600 dark:text-purple-400" }
                  ].map((t, i) => (
                    <div key={i} className="bg-white dark:bg-gray-800/90 p-5 sm:p-7 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-700/80 hover:-translate-y-1 transition-all duration-200 flex flex-col">
                      <FaQuoteLeft className={`text-2xl sm:text-3xl ${t.text} opacity-25 mb-3`} />
                      <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 italic mb-5 leading-relaxed flex-1">"{t.quote}"</p>
                      <div className="flex items-center gap-0.5 mb-4">
                        {[...Array(5)].map((_, starIndex) => (
                          <FaStar key={starIndex} className="text-amber-400 text-xs sm:text-sm" />
                        ))}
                      </div>
                      <div className="flex items-center gap-3 pt-3 border-t border-gray-100 dark:border-gray-700/70">
                        <div className={`w-10 h-10 rounded-full ${t.bg} flex items-center justify-center font-bold ${t.text}`}>
                          {t.name[0]}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-gray-900 dark:text-white">{t.name}</h4>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-wide">{t.role}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* CTA Section */}
              <section className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-700 to-purple-700 text-white shadow-xl">
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80')] opacity-10 bg-cover bg-center"></div>
                <div className="relative z-10 px-5 sm:px-8 py-12 sm:py-16 md:py-20 text-center max-w-4xl mx-auto">
                  <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold mb-3 sm:mb-5 tracking-tight">Ready to Start Your Journey?</h2>
                  <p className="text-blue-100 text-sm sm:text-lg md:text-xl mb-7 sm:mb-9">Join thousands of satisfied users who have found their perfect property with UrbanSetu.</p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md sm:max-w-none mx-auto">
                    <Link to="/search" className="px-7 py-3.5 bg-white text-blue-700 rounded-xl font-bold text-sm sm:text-base hover:bg-gray-100 transition-colors shadow-lg min-h-[48px] inline-flex items-center justify-center">
                      Find a Home
                    </Link>
                    <Link to="/about" className="px-7 py-3.5 bg-white/10 backdrop-blur-sm border border-white/40 text-white rounded-xl font-bold text-sm sm:text-base hover:bg-white hover:text-blue-700 transition-all min-h-[48px] inline-flex items-center justify-center">
                      Learn More
                    </Link>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Ads Section */}
          <div className="text-center py-6">
            <p className="text-xs text-gray-400 mb-2 font-mono">SPONSORED CONTENT Coming Soon...</p>
          </div>
        </div>

      </div>

      <ContactSupportWrapper />
      <GeminiAIWrapper />
      <ThemeDetailModal
        theme={theme}
        themes={allThemes}
        isOpen={showThemeInfo}
        onClose={() => setShowThemeInfo(false)}
      />
      <DemoVideoModal
        isOpen={showDemoVideo}
        onClose={() => setShowDemoVideo(false)}
      />
    </div>
  );
}