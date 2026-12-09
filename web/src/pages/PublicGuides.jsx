import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import PublicBlogsSkeleton from '../components/skeletons/PublicBlogsSkeleton';
import { toast } from 'react-hot-toast';
import {
    Search as SearchIcon, Filter, BookOpen, Clock, Lightbulb,
    ArrowRight, ChevronLeft, ChevronRight, Mail, Star, MapPin,
    TrendingUp, GraduationCap, Home, FileText, CheckCircle, Info, X, Tag, RotateCcw,
    Heart
} from 'lucide-react';

import { usePageTitle } from '../hooks/usePageTitle';
import { authenticatedFetch } from '../utils/auth';
import SEO from '../components/SEO';
import RecaptchaWidget from '../components/RecaptchaWidget';
import { useRef } from 'react';
import AdvancedImage from '../components/AdvancedImage';
import UrbanSetuSpinner from '../components/UrbanSetuSpinner';

const PublicGuides = () => {
    // Set page title
    usePageTitle("Real Estate Guides - Learning Hub");

    const [guides, setGuides] = useState([]);
    const [upcomingPost, setUpcomingPost] = useState(null);
    const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
    const [featuredGuides, setFeaturedGuides] = useState([]);
    const [loading, setLoading] = useState(true);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [isInitialLoad, setIsInitialLoad] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [pagination, setPagination] = useState({ current: 1, pages: 1, total: 0 });

    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [showLikedOnly, setShowLikedOnly] = useState(false);

    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://urbansetu-pvt4.onrender.com';

    const GUIDE_CATEGORIES = [
        { name: 'All', icon: BookOpen },
        { name: 'Home Buying', icon: Home },
        { name: 'Rent', icon: CheckCircle }, // 'Rent' matches existing DB content better than 'Renting' if strictly mapped, but let's try to map generic logic if needed.
        { name: 'Home Selling', icon: TrendingUp },
        { name: 'Legal', icon: FileText },
        { name: 'Investment', icon: MapPin },
        { name: 'City Guide', icon: MapPin },
    ];

    const [email, setEmail] = useState('');
    const [isSubscribed, setIsSubscribed] = useState(false);
    const { currentUser } = useSelector((state) => state.user);
    const [subscriptionStatus, setSubscriptionStatus] = useState(null);

    // Subscription OTP State
    const [subscribeStep, setSubscribeStep] = useState('INPUT_EMAIL'); // 'INPUT_EMAIL', 'VERIFY_OTP'
    const [subscribeOtp, setSubscribeOtp] = useState('');
    const [otpLoading, setOtpLoading] = useState(false);

    // Unsubscribe OTP State
    const [showOptOutModal, setShowOptOutModal] = useState(false);
    const [optOutReason, setOptOutReason] = useState('');

    const [tags, setTags] = useState([]);
    const [selectedTags, setSelectedTags] = useState([]);
    const [unsubscribeStep, setUnsubscribeStep] = useState('REASON'); // 'REASON', 'VERIFY_OTP'
    const [unsubscribeOtp, setUnsubscribeOtp] = useState('');
    const [otpError, setOtpError] = useState(''); // Error message for OTP verification
    const [resendTimer, setResendTimer] = useState(0);
    const [canResend, setCanResend] = useState(true);
    const [sendingOtp, setSendingOtp] = useState(false);
    const [verifyingOtp, setVerifyingOtp] = useState(false);

    // reCAPTCHA states
    const [recaptchaToken, setRecaptchaToken] = useState(null);
    const [showRecaptcha, setShowRecaptcha] = useState(false);
    const [requiresCaptcha, setRequiresCaptcha] = useState(false);
    const [recaptchaKey, setRecaptchaKey] = useState(0);
    const recaptchaRef = useRef(null);

    // Unsubscribe reCAPTCHA states
    const [unsubRecaptchaToken, setUnsubRecaptchaToken] = useState(null);
    const [showUnsubRecaptcha, setShowUnsubRecaptcha] = useState(false);
    const [unsubRequiresCaptcha, setUnsubRequiresCaptcha] = useState(false);
    const [unsubRecaptchaKey, setUnsubRecaptchaKey] = useState(0);
    const unsubRecaptchaRef = useRef(null);

    // Timer effect for resend OTP
    useEffect(() => {
        let interval = null;
        if (resendTimer > 0) {
            interval = setInterval(() => {
                setResendTimer((prevTimer) => {
                    if (prevTimer <= 1) {
                        setCanResend(true);
                        return 0;
                    }
                    return prevTimer - 1;
                });
            }, 1000);
        }
        return () => {
            if (interval) clearInterval(interval);
        };
    }, [resendTimer]);


    useEffect(() => {
        fetchFeaturedGuides();
        fetchTags();
        fetchGuides(1, false);
        fetchUpcomingPost();

        if (currentUser) {
            fetchSubscriptionStatus();
            setEmail(currentUser.email); // Default to current user's email but allow editing
        } else {
            const subscribed = localStorage.getItem('newsletter_subscribed');
            if (subscribed) {
                setIsSubscribed(true);
            }
        }
    }, [currentUser]);

    useEffect(() => {
        if (!upcomingPost || !upcomingPost.scheduledAt) return;

        const timer = setInterval(() => {
            const now = new Date().getTime();
            const target = new Date(upcomingPost.scheduledAt).getTime();
            const diff = target - now;

            if (diff <= 0) {
                clearInterval(timer);
                setUpcomingPost(null);
                fetchGuides(1, false);
                fetchFeaturedGuides();
            } else {
                const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const seconds = Math.floor((diff % (1000 * 60)) / 1000);
                setTimeLeft({ days, hours, minutes, seconds });
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [upcomingPost]);

    // Debounced search effect
    useEffect(() => {
        const timeoutId = setTimeout(() => {
            if (searchTerm.trim().length > 0) {
                setShowLikedOnly(false);
                fetchSuggestions();
            } else {
                setSuggestions([]);
            }
            fetchGuides(1, false);
        }, 500); // 500ms debounce

        return () => clearTimeout(timeoutId);
    }, [searchTerm]);

    // Click outside to close suggestions
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!event.target.closest('.search-container')) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Immediate filter effects
    useEffect(() => {
        fetchGuides(1, false);
    }, [selectedCategory, selectedTags, showLikedOnly]);

    // Infinite scroll observer effect
    useEffect(() => {
        if (!hasMore || loadingMore || loading) return;

        const observer = new IntersectionObserver((entries) => {
            const first = entries[0];
            if (first.isIntersecting) {
                fetchGuides(pagination.current + 1, true);
            }
        }, {
            root: null,
            rootMargin: '100px',
            threshold: 0.1
        });

        const target = document.getElementById('infinite-scroll-trigger');
        if (target) {
            observer.observe(target);
        }

        return () => {
            if (target) {
                observer.unobserve(target);
            }
        };
    }, [hasMore, loadingMore, loading, pagination.current]);

    const fetchSuggestions = async () => {
        try {
            const params = new URLSearchParams({
                published: 'true',
                type: 'guide',
                search: searchTerm,
                limit: 5
            });

            const response = await authenticatedFetch(`${API_BASE_URL}/api/blogs?${params}`, { autoRedirect: false });

            if (response.ok) {
                const data = await response.json();
                setSuggestions(data.data);
            }
        } catch (error) {
            console.error('Error fetching suggestions:', error);
        }
    };

    const toggleCategory = (categoryName) => {
        setShowLikedOnly(false);
        if (categoryName === 'All') {
            setSelectedCategory('All');
        } else {
            setSelectedCategory(categoryName);
        }
    };

    const toggleTag = (tag) => {
        setShowLikedOnly(false);
        if (tag === 'all') {
            setSelectedTags([]);
            return;
        }
        setSelectedTags(prev => {
            if (prev.includes(tag)) {
                return prev.filter(t => t !== tag);
            } else {
                return [...prev, tag];
            }
        });
    };

    const fetchSubscriptionStatus = async () => {
        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/subscription/my-status`, { autoRedirect: false });
            if (response.ok) {
                const data = await response.json();
                if (data.data && data.data.status) {
                    // If approved but not subscribed to GUIDE, treat as not subscribed
                    if (data.data.status === 'approved' && (!data.data.preferences || !data.data.preferences.guide)) {
                        // Check if they have a pending guide request while already being approved for something else
                        if (data.data.pendingPreferences?.guide) {
                            setSubscriptionStatus('pending');
                        } else {
                            setSubscriptionStatus('not_subscribed');
                        }
                    }
                    // If pending, check if it's specifically for guide (modern or legacy)
                    else if (data.data.status === 'pending') {
                        if (data.data.pendingPreferences?.guide || data.data.preferences?.guide) {
                            setSubscriptionStatus('pending');
                        } else {
                            setSubscriptionStatus('not_subscribed');
                        }
                    }
                    // If verifying (OTP sent), treat as not subscribed in this check.
                    // The local UI state 'subscribeStep' handles showing the OTP input on the current page.
                    // This also prevents a Blog verification from showing "Verifying" on the Guides page.
                    else if (data.data.status === 'verifying') {
                        setSubscriptionStatus('not_subscribed');
                    }
                    else {
                        setSubscriptionStatus(data.data.status);
                    }
                } else {
                    setSubscriptionStatus('not_subscribed');
                }
            }
        } catch (error) {
            console.error('Error fetching subscription status:', error);
        }
    };

    const handleSendSubscribeOtp = async () => {
        setOtpError('');
        // Always validate the email field, regardless of login status
        if (!email || !email.includes('@')) {
            setOtpError('Please enter a valid email address');
            return;
        }

        if (requiresCaptcha && !recaptchaToken) {
            setOtpError('Please verify you are not a robot');
            setShowRecaptcha(true);
            return;
        }

        // Always use the email field value, not currentUser.email
        // This allows logged-in users to subscribe with a different email
        setSendingOtp(true);

        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/subscription/send-subscribe-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email,
                    source: 'guides_page',
                    ...(recaptchaToken && { recaptchaToken })
                })
            });
            const data = await response.json();

            if (response.ok && data.success) {
                toast.success(data.message);
                setSubscribeStep('VERIFY_OTP');
                setResendTimer(30);
                setCanResend(false);
                setRequiresCaptcha(false);
                setRecaptchaToken(null);
            } else {
                if (data.requiresCaptcha) {
                    setRequiresCaptcha(true);
                    setShowRecaptcha(true);
                    setOtpError('reCAPTCHA verification is required');
                } else {
                    setOtpError(data.message || 'Failed to send OTP');
                    toast.error(data.message || 'Failed to send OTP');
                }
            }
        } catch (error) {
            setOtpError('Failed to send OTP. Please try again.');
            toast.error('Failed to send OTP');
        } finally {
            setSendingOtp(false);
        }
    };

    const handleVerifySubscribeOtp = async () => {
        setOtpError('');
        if (!subscribeOtp) {
            setOtpError('Please enter OTP');
            return;
        }

        // Use the email field value, not currentUser.email
        setVerifyingOtp(true);

        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/subscription/verify-subscribe-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, otp: subscribeOtp, source: 'guides_page' })
            });
            const data = await response.json();

            if (response.ok && data.success) {
                toast.success(data.message);
                localStorage.setItem('newsletter_subscribed', 'true');
                setIsSubscribed(true);
                if (currentUser) fetchSubscriptionStatus();
                setSubscribeStep('INPUT_EMAIL');
                setSubscribeOtp('');
            } else {
                if (data.message && data.message.toLowerCase().includes("too many failed attempts")) {
                    setOtpError("Too many failed attempts. Please try again in 15 minutes.");
                } else {
                    setOtpError(data.message || 'Invalid OTP');
                    toast.error(data.message || 'Verification failed');
                }
            }
        } catch (error) {
            setOtpError('Verification failed. Please try again.');
            toast.error('Verification failed');
        } finally {
            setVerifyingOtp(false);
        }
    };

    const handleUnsubscribeClick = () => {
        setShowOptOutModal(true);
        setOptOutReason('');
        setUnsubscribeStep('REASON');
        setUnsubscribeOtp('');
    };

    const handleSendUnsubscribeOtp = async () => {
        setOtpError('');

        if (unsubRequiresCaptcha && !unsubRecaptchaToken) {
            setOtpError('Please verify you are not a robot');
            setShowUnsubRecaptcha(true);
            return;
        }

        setSendingOtp(true);
        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/subscription/send-unsubscribe-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: currentUser?.email,
                    ...(unsubRecaptchaToken && { recaptchaToken: unsubRecaptchaToken })
                })
            });
            const data = await response.json();
            if (response.ok && data.success) {
                toast.success('OTP sent for verification');
                setUnsubscribeStep('VERIFY_OTP');
                setResendTimer(30);
                setCanResend(false);
                setUnsubRequiresCaptcha(false);
                setUnsubRecaptchaToken(null);
            } else {
                if (data.requiresCaptcha) {
                    setUnsubRequiresCaptcha(true);
                    setShowUnsubRecaptcha(true);
                    setOtpError('reCAPTCHA verification is required');
                } else {
                    setOtpError(data.message || 'Failed to send OTP');
                    toast.error(data.message || 'Failed to send OTP');
                }
            }
        } catch (error) {
            setOtpError('Failed to send OTP');
            toast.error('Failed to send OTP');
        } finally {
            setSendingOtp(false);
        }
    };

    const handleVerifyUnsubscribeOtp = async () => {
        setOtpError(''); // Clear any previous errors
        setVerifyingOtp(true);
        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/subscription/verify-unsubscribe-otp`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: currentUser?.email, reason: optOutReason, otp: unsubscribeOtp })
            });
            const data = await response.json();
            if (response.ok && data.success) {
                toast.success('Unsubscribed successfully');
                setSubscriptionStatus('opted_out');
                setIsSubscribed(false);
                localStorage.removeItem('newsletter_subscribed');
                setShowOptOutModal(false);
                setOptOutReason('');
                setUnsubscribeOtp('');
                setUnsubscribeStep('REASON');
                setOtpError('');
            } else {
                if (data.message && data.message.toLowerCase().includes("too many failed attempts")) {
                    setOtpError("Too many failed attempts. Please try again in 15 minutes.");
                } else {
                    const errorMsg = data.message || 'Invalid OTP. Please try again.';
                    setOtpError(errorMsg);
                    toast.error(errorMsg);
                }
            }
        } catch (error) {
            const errorMsg = 'Failed to verify OTP. Please try again.';
            setOtpError(errorMsg);
            toast.error(errorMsg);
        } finally {
            setVerifyingOtp(false);
        }
    };

    const fetchFeaturedGuides = async () => {
        try {
            const params = new URLSearchParams({
                published: 'true',
                type: 'guide',
                featured: 'true',
                limit: 3
            });
            const response = await authenticatedFetch(`${API_BASE_URL}/api/blogs?${params}`, { autoRedirect: false });
            if (response.ok) {
                const data = await response.json();
                setFeaturedGuides(data.data);
            }
        } catch (error) {
            console.error('Error fetching featured guides:', error);
        }
    };

    const fetchTags = async () => {
        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/blogs/tags?type=guide`, { autoRedirect: false });
            if (response.ok) {
                const data = await response.json();
                setTags(data.data);
            }
        } catch (error) {
            console.error('Error fetching tags:', error);
        }
    };

    const fetchUpcomingPost = async () => {
        try {
            const response = await authenticatedFetch(`${API_BASE_URL}/api/blogs?scheduled=true&type=guide&limit=1`, { autoRedirect: false });
            if (response.ok) {
                const data = await response.json();
                if (data.data && data.data.length > 0) {
                    setUpcomingPost(data.data[0]);
                } else {
                    setUpcomingPost(null);
                }
            }
        } catch (err) {
            console.error('Error fetching upcoming post:', err);
        }
    };

    const fetchGuides = async (pageNumber = 1, isLoadMore = false) => {
        try {
            if (isLoadMore) {
                setLoadingMore(true);
            } else {
                setLoading(true);
            }

            const params = new URLSearchParams({
                page: pageNumber,
                limit: 9
            });

            let endpoint = `${API_BASE_URL}/api/blogs`;

            if (showLikedOnly) {
                endpoint = `${API_BASE_URL}/api/blogs/user/liked`;
                params.append('type', 'guide');
            } else {
                params.append('published', 'true');
                params.append('type', 'guide');
                if (searchTerm) params.append('search', searchTerm);
                if (selectedCategory !== 'All') {
                    params.append('category', selectedCategory);
                }
                if (selectedTags.length > 0) {
                    params.append('tag', selectedTags.join(','));
                }
            }

            const response = await authenticatedFetch(`${endpoint}?${params}`, { autoRedirect: false });

            if (response.ok) {
                const data = await response.json();
                if (isLoadMore) {
                    setGuides(prev => {
                        const existingIds = new Set(prev.map(g => g._id));
                        const newGuides = data.data.filter(g => !existingIds.has(g._id));
                        return [...prev, ...newGuides];
                    });
                } else {
                    setGuides(data.data);
                }
                setPagination(data.pagination);
                setHasMore(data.pagination.current < data.pagination.pages);
            }
        } catch (error) {
            console.error('Error fetching guides:', error);
        } finally {
            if (isLoadMore) {
                setLoadingMore(false);
            } else {
                setLoading(false);
                setIsInitialLoad(false);
            }
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        setPagination(prev => ({ ...prev, current: 1 }));
        fetchGuides();
    };

    const truncateText = (text, maxLength) => {
        if (!text) return "";
        if (text.length <= maxLength) return text;
        return text.slice(0, maxLength) + '...';
    };

    const calculateReadTime = (content) => {
        const wordsPerMinute = 200;
        const words = content ? content.split(/\s+/).length : 0;
        const minutes = Math.ceil(words / wordsPerMinute);
        return `${minutes} min read`;
    };

    if (loading && guides.length === 0 && featuredGuides.length === 0) {
        return <PublicBlogsSkeleton variant="guides" />;
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col font-sans text-slate-800 dark:text-gray-100 transition-colors duration-300">
            <SEO
                title="Real Estate Guides - Learning Hub | UrbanSetu"
                description="Master the Indian property market with UrbanSetu's comprehensive real estate guides. Learn about home buying, renting, legal procedures, and investment strategies."
                keywords="real estate guides India, home buying tips, renting guide, property investment search, RERA guide, house selling tips"
            />

            {/* 1. Hero Section */}
            <div className="bg-gradient-to-b from-purple-700 to-indigo-800 text-white pt-12 pb-24 px-4 relative overflow-hidden">
                {/* Abstract Background */}
                <div className="absolute top-0 left-0 w-full h-full">
                    <div className="absolute top-[-10%] right-[-5%] w-96 h-96 bg-purple-500 rounded-full mix-blend-overlay filter blur-3xl opacity-30 animate-pulse"></div>
                    <div className="absolute bottom-[-10%] left-[-5%] w-96 h-96 bg-blue-500 rounded-full mix-blend-overlay filter blur-3xl opacity-30 animate-pulse" style={{ animationDelay: '2s' }}></div>
                </div>

                <div className="max-w-7xl mx-auto relative z-30 text-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-xs font-bold uppercase tracking-widest mb-6 animate-fade-in-up">
                        <GraduationCap className="w-4 h-4 text-yellow-300" />
                        <span>UrbanSetu Academy</span>
                    </div>

                    <h1 className="text-4xl md:text-6xl font-black mb-6 tracking-tight animate-fade-in-up delay-100">
                        Property <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-orange-300">Guides</span>
                    </h1>

                    <p className="text-xl text-purple-100 max-w-2xl mx-auto font-light leading-relaxed mb-6 animate-fade-in-up delay-200">
                        Learn everything about buying, renting, selling, and investing in property. Expert advice, simplified for you.
                    </p>

                    {/* Navigation Button */}
                    <div className="mb-10 flex justify-center animate-fade-in-up delay-250">
                        <Link
                            to="/blogs"
                            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:-translate-y-1 transition-all duration-300 flex items-center gap-2"
                        >
                            <FileText className="w-5 h-5" />
                            Read Blogs
                        </Link>
                    </div>

                    {/* Search Bar */}
                    <div className="max-w-2xl mx-auto relative animate-fade-in-up delay-300">
                        <form onSubmit={handleSearch}>
                            <div className="relative search-container">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <SearchIcon className="h-5 w-5 text-gray-400" />
                                </div>
                                <input
                                    type="text"
                                    placeholder="Search guides (e.g., 'RERA', 'First time buyer')..."
                                    value={searchTerm}
                                    onChange={(e) => {
                                        setSearchTerm(e.target.value);
                                        setShowSuggestions(true);
                                    }}
                                    onFocus={() => setShowSuggestions(true)}
                                    className="block w-full pl-12 pr-4 py-4 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 text-white placeholder-purple-200 focus:outline-none focus:ring-4 focus:ring-purple-500/50 shadow-2xl transition-all"
                                />

                                {/* Suggestions Dropdown */}
                                {showSuggestions && searchTerm.trim().length > 0 && (
                                    <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden z-50 animate-fade-in-up">
                                        {suggestions.length > 0 ? (
                                            <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                                                {suggestions.map((suggestion) => (
                                                    <li key={suggestion._id}>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSearchTerm(suggestion.title);
                                                                setShowSuggestions(false);
                                                                setPagination(prev => ({ ...prev, current: 1 }));
                                                            }}
                                                            className="w-full px-6 py-4 text-left hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors flex items-center justify-between group"
                                                        >
                                                            <div>
                                                                <h4 className="font-bold text-gray-800 dark:text-gray-200 line-clamp-1 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors text-sm">
                                                                    {suggestion.title}
                                                                </h4>
                                                                <span className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-medium">
                                                                    {suggestion.category}
                                                                </span>
                                                            </div>
                                                            <ArrowRight className="w-4 h-4 text-gray-400 opacity-0 group-hover:opacity-100 transition-all transform -translate-x-2 group-hover:translate-x-0" />
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <div className="p-6 text-center text-gray-500 dark:text-gray-400 text-sm">
                                                No guides found matching "{searchTerm}"
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <main className="flex-grow max-w-7xl mx-auto px-4 w-full -mt-16 relative z-10 pb-20">

                {/* Stay Tuned Countdown for Scheduled Post */}
                {upcomingPost && (new Date(upcomingPost.scheduledAt).getTime() - new Date().getTime() < 24 * 60 * 60 * 1000) && (
                    <div className="bg-gradient-to-r from-purple-900/60 via-indigo-900/60 to-blue-900/60 backdrop-blur-md border border-purple-500/30 rounded-3xl p-6 md:p-8 mb-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl animate-fade-in-up">
                        {/* Background glowing decorations */}
                        <div className="absolute -top-10 -left-10 w-40 h-40 bg-pink-500/10 rounded-full blur-2xl animate-pulse"></div>
                        <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-purple-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }}></div>
                        
                        <div className="relative z-10 text-center md:text-left flex-1">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 animate-pulse uppercase tracking-wider mb-4">
                                <Clock className="w-3.5 h-3.5 animate-[spin_8s_linear_infinite]" /> STAY TUNED
                            </span>
                            <h3 className="text-xl md:text-3xl font-black text-white leading-tight mb-2 tracking-tight">
                                Next Guide Arriving Soon!
                            </h3>
                            <p className="text-gray-300 font-medium text-sm md:text-base break-words">
                                "{upcomingPost.title}"
                            </p>
                        </div>

                        <div className="relative z-10 flex items-center gap-2 md:gap-3">
                            <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                                <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{timeLeft.days}</span>
                                <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Days</span>
                            </div>
                            <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                            <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                                <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{timeLeft.hours}</span>
                                <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Hours</span>
                            </div>
                            <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                            <div className="flex flex-col items-center bg-black/40 border border-white/10 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg">
                                <span className="text-2xl md:text-3xl font-black text-white tracking-tight leading-none mb-1">{timeLeft.minutes}</span>
                                <span className="text-[9px] md:text-[10px] uppercase font-bold text-gray-400 tracking-wider">Mins</span>
                            </div>
                            <span className="text-2xl font-bold text-white/40 leading-none -translate-y-1">:</span>
                            <div className="flex flex-col items-center bg-pink-600/20 border border-pink-500/30 px-3.5 md:px-5 py-3 rounded-2xl min-w-[64px] md:min-w-[76px] shadow-lg animate-pulse">
                                <span className="text-2xl md:text-3xl font-black text-pink-400 tracking-tight leading-none mb-1">{timeLeft.seconds}</span>
                                <span className="text-[9px] md:text-[10px] uppercase font-bold text-pink-300 tracking-wider">Secs</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. Category Tabs */}
                <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-800 p-4 mb-12 flex flex-wrap justify-center gap-2 overflow-x-auto custom-scrollbar animate-fade-in-up">
                    {GUIDE_CATEGORIES.map((cat) => (
                        <button
                            key={cat.name}
                            onClick={() => toggleCategory(cat.name)}
                            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm whitespace-nowrap transition-all duration-300 ${selectedCategory === cat.name && !showLikedOnly
                                ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/30'
                                : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:text-purple-600 dark:hover:text-purple-400'
                                }`}
                        >
                            <cat.icon className="w-4 h-4" />
                            {cat.name}
                        </button>
                    ))}
                    {currentUser && (
                        <button
                            onClick={() => {
                                setSelectedCategory('All');
                                setSelectedTags([]);
                                setShowLikedOnly(!showLikedOnly);
                            }}
                            className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm whitespace-nowrap transition-all duration-300 ${showLikedOnly
                                ? 'bg-red-600 text-white shadow-lg shadow-red-500/30'
                                : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400'
                                }`}
                        >
                            <Heart className={`w-4 h-4 ${showLikedOnly ? 'fill-current' : ''}`} />
                            Liked Guides
                        </button>
                    )}
                </div>

                {/* 2.5 Tags */}
                <div className="max-w-7xl mx-auto px-4 mb-12 animate-fade-in-up delay-100">
                    <div className="flex items-center justify-center gap-2 mb-4">
                        <Tag className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Popular Tags</span>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                        <button
                            onClick={() => toggleTag('all')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ${selectedTags.length === 0
                                ? 'bg-purple-600 text-white shadow-md shadow-purple-200 dark:shadow-purple-900/40'
                                : 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/40'
                                }`}
                        >
                            All
                        </button>
                        {tags.slice(0, 15).map(tag => (
                            <button
                                key={tag}
                                onClick={() => toggleTag(tag)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ${selectedTags.includes(tag)
                                    ? 'bg-purple-600 text-white shadow-md shadow-purple-200 dark:shadow-purple-900/40'
                                    : 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/40'
                                    }`}
                            >
                                {tag}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 3. Featured Guides Section */}
                {featuredGuides.length > 0 && !searchTerm && selectedCategory === 'All' && selectedTags.length === 0 && pagination.current === 1 && (
                    <div className="mb-16 animate-fade-in-up">
                        <h2 className="text-2xl font-black text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                            <Star className="w-6 h-6 text-yellow-500 fill-yellow-500" /> Featured Collections
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {featuredGuides.map((guide, idx) => (
                                <Link to={`/guide/${guide.slug || guide._id}`} key={guide._id} className="group relative h-96 rounded-3xl overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-500 cursor-pointer">
                                    <AdvancedImage
                                        src={guide.thumbnail || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=1073&q=80'} // Fallback 
                                        alt={guide.title}
                                        className="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-110"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>
                                    <div className="absolute bottom-0 left-0 p-8 w-full">
                                        <div className="flex items-center gap-3 text-xs font-bold text-purple-300 uppercase tracking-wider mb-3">
                                            <span className="bg-purple-600/90 backdrop-blur-md px-2 py-1 rounded-md">{guide.category}</span>
                                            <span>•</span>
                                            <span>{calculateReadTime(guide.content)}</span>
                                        </div>
                                        <h3 className="text-2xl font-bold text-white mb-3 group-hover:text-purple-300 transition-colors leading-tight">
                                            {guide.title}
                                        </h3>
                                        <p className="text-gray-300 text-sm line-clamp-2 mb-4 opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-500">
                                            {truncateText(guide.excerpt, 100)}
                                        </p>
                                        <div className="flex items-center gap-2 text-white font-bold text-sm">
                                            Read Guide <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </div>
                )}

                {/* 4. Filtered Guides List */}
                <div>
                    <div className="flex items-center justify-between mb-8">
                        <h2 className="text-2xl font-black text-gray-800 dark:text-white capitalize">
                            {showLikedOnly ? 'My Liked Guides' : (selectedCategory === 'All' ? 'Latest Guides' : `${selectedCategory} Guides`)}
                        </h2>
                        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                            {pagination.total} articles found
                        </span>
                    </div>

                    {guides.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-16 bg-white dark:bg-gray-900 rounded-3xl border-2 border-dashed border-gray-100 dark:border-gray-800 text-center animate-fade-in-up w-full">
                            <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 ${showLikedOnly ? 'bg-red-50 dark:bg-red-950/30' : 'bg-gray-50 dark:bg-gray-800'}`}>
                                {showLikedOnly ? (
                                    <Heart className="w-10 h-10 text-red-500" />
                                ) : (
                                    <BookOpen className="w-10 h-10 text-gray-300 dark:text-gray-600" />
                                )}
                            </div>
                            <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-2">
                                {showLikedOnly ? 'No liked guides yet' : 'No guides found'}
                            </h3>
                            <p className="text-gray-500 mb-6 max-w-md mx-auto">
                                {showLikedOnly 
                                    ? 'Guides you like will appear here. Start exploring and click the heart icon on any guide detail page!'
                                    : 'Try adjusting your filters or search terms.'}
                            </p>
                            {showLikedOnly && (
                                <button
                                    onClick={() => setShowLikedOnly(false)}
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-colors shadow-lg shadow-red-200 dark:shadow-red-900/40"
                                >
                                    Explore Guides
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {guides.map((guide) => (
                                <Link to={`/guide/${guide.slug || guide._id}`} key={guide._id} className="bg-white dark:bg-gray-900 rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl border border-gray-100 dark:border-gray-800 transition-all duration-300 group flex flex-col h-full hover:-translate-y-1">
                                    {/* Card Image */}
                                    <div className="h-56 overflow-hidden relative">
                                        {guide.thumbnail ? (
                                            <AdvancedImage
                                                src={guide.thumbnail}
                                                alt={guide.title}
                                                className="w-full h-full transition-transform duration-500 group-hover:scale-105"
                                            />
                                        ) : (
                                            <div className="w-full h-full bg-gray-50 dark:bg-gray-900/40 flex items-center justify-center transition-colors duration-300">
                                                <div className="text-center text-gray-400 dark:text-gray-500 flex flex-col items-center">
                                                    <div className="text-4xl opacity-80">🏠</div>
                                                </div>
                                            </div>
                                        )}
                                        <div className="absolute top-4 left-4">
                                            <span className="px-3 py-1 bg-white/90 dark:bg-gray-900/90 backdrop-blur-md rounded-lg text-xs font-bold uppercase tracking-wide text-purple-600 dark:text-purple-400 shadow-sm">
                                                {guide.category}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Card Content */}
                                    <div className="p-6 flex-grow flex flex-col">
                                        <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 mb-3 font-medium">
                                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {calculateReadTime(guide.content)}</span>
                                            <span>•</span>
                                            <span>{new Date(guide.publishedAt || guide.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                        </div>

                                        <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-3 line-clamp-2 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                                            {guide.title}
                                        </h3>

                                        <p className="text-gray-500 dark:text-gray-400 text-sm line-clamp-3 mb-6 flex-grow leading-relaxed">
                                            {truncateText(guide.excerpt, 120)}
                                        </p>

                                        <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between mt-auto">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center text-purple-600 dark:text-purple-400 font-bold text-[10px]">
                                                    {guide.author?.username?.[0]?.toUpperCase() || 'U'}
                                                </div>
                                                <span className="text-xs font-bold text-gray-600 dark:text-gray-400">UrbanSetu Team</span>
                                            </div>
                                            <span className="text-purple-600 dark:text-purple-400 font-bold text-sm group-hover:underline">Read Guide</span>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}

                    {/* Infinite Scroll Trigger and Skeleton */}
                    {hasMore && (
                        <div id="infinite-scroll-trigger" className="pt-4 pb-8 flex justify-center w-full">
                            {loadingMore && (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 w-full mt-8 animate-pulse">
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border border-gray-100 dark:border-gray-700 overflow-hidden flex flex-col h-full animate-pulse transition-colors duration-300">
                                            <div className="h-56 bg-gray-200 dark:bg-gray-700 transition-colors duration-300"></div>
                                            <div className="p-6 flex-grow flex flex-col">
                                                <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-3 transition-colors duration-300"></div>
                                                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full mb-2 transition-colors duration-300"></div>
                                                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3 mb-4 transition-colors duration-300"></div>
                                                <div className="border-t border-gray-100 dark:border-gray-700 pt-4 mt-auto">
                                                    <div className="flex justify-between mb-4">
                                                        <div className="h-4 w-20 bg-gray-200 dark:bg-gray-700 rounded transition-colors duration-300"></div>
                                                        <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded transition-colors duration-300"></div>
                                                    </div>
                                                    <div className="flex gap-2 mb-4">
                                                        <div className="h-6 w-12 bg-gray-200 dark:bg-gray-700 rounded transition-colors duration-300"></div>
                                                        <div className="h-6 w-12 bg-gray-200 dark:bg-gray-700 rounded transition-colors duration-300"></div>
                                                    </div>
                                                    <div className="h-12 w-full bg-gray-200 dark:bg-gray-700 rounded-xl transition-colors duration-300"></div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                </div>

                {/* Newsletter / CTA */}
                <div className="mt-20 bg-gray-900 rounded-3xl p-10 md:p-16 relative overflow-hidden text-center text-white shadow-2xl">
                    <div className="absolute top-0 right-0 w-full h-full opacity-20 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
                    <div className="absolute -top-24 -left-24 w-64 h-64 bg-purple-600 rounded-full blur-[100px] opacity-40"></div>
                    <div className="relative z-10 max-w-2xl mx-auto">
                        <Lightbulb className="w-12 h-12 text-yellow-400 mx-auto mb-6" />
                        {(() => {
                            const hasActiveSub = isSubscribed || (currentUser && subscriptionStatus && ['approved', 'pending'].includes(subscriptionStatus));

                            if (hasActiveSub) {
                                return (
                                    <>
                                        <h2 className="text-3xl md:text-4xl font-black mb-4">
                                            {subscriptionStatus === 'pending' ? "Journey Starting Soon!" : "Your Path to Mastery"}
                                        </h2>
                                        <p className="text-gray-400 mb-8 text-lg">
                                            {subscriptionStatus === 'pending'
                                                ? "We've received your request to join our guide community. Quality insights are worth the wait!"
                                                : "Glad to have you on board! You'll receive our deep-dive guides and investment strategies as they drop."}
                                        </p>
                                    </>
                                );
                            }

                            return (
                                <>
                                    <h2 className="text-3xl md:text-4xl font-black mb-4">Master Real Estate Investment</h2>
                                    <p className="text-gray-400 mb-8 text-lg">Join 10,000+ subscribers getting our weekly deep-dive guides and market analysis.</p>
                                </>
                            );
                        })()}

                        {currentUser && subscriptionStatus && subscriptionStatus !== 'not_subscribed' ? (
                            <div className="bg-white/10 backdrop-blur-md border border-green-500/30 rounded-2xl p-6 inline-flex flex-col items-center animate-fade-in-up">
                                <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 shadow-lg 
                                  ${subscriptionStatus === 'approved' ? 'bg-green-500 shadow-green-500/20' :
                                        subscriptionStatus === 'pending' ? 'bg-orange-500 shadow-orange-500/20' :
                                            subscriptionStatus === 'rejected' ? 'bg-red-500 shadow-red-500/20' :
                                                'bg-gray-500 shadow-gray-500/20'}`}>
                                    {subscriptionStatus === 'approved' ? <CheckCircle className="w-8 h-8 text-white" /> :
                                        subscriptionStatus === 'pending' ? <Clock className="w-8 h-8 text-white" /> :
                                            <Info className="w-8 h-8 text-white" />}
                                </div>
                                <h3 className="text-xl font-bold text-white mb-2 capitalize">
                                    {subscriptionStatus === 'approved' ? 'Subscribed' : subscriptionStatus.replace('_', ' ')}
                                </h3>
                                <p className="text-gray-300 mb-4">
                                    {/* Derived Status Message */}
                                    {(() => {
                                        if (subscriptionStatus === 'pending') return 'Your guide subscription is awaiting approval.';
                                        if (subscriptionStatus === 'approved') return 'You will receive updates for new guides.';
                                        if (subscriptionStatus === 'rejected') return 'Your subscription was unfortunately rejected.';
                                        if (subscriptionStatus === 'revoked') return 'Your subscription has been revoked.';
                                        if (subscriptionStatus === 'opted_out') return 'You have opted out of emails.';
                                        return '';
                                    })()}
                                </p>

                                {subscriptionStatus === 'approved' && (
                                    <button
                                        onClick={handleUnsubscribeClick}
                                        className="px-4 py-2 bg-red-500/80 hover:bg-red-600 text-white text-sm font-medium rounded-lg transition-colors border border-red-400/30"
                                    >
                                        Unsubscribe
                                    </button>
                                )}
                                {subscriptionStatus === 'opted_out' && (
                                    <button
                                        onClick={() => {
                                            // Reset states to show subscription flow properly
                                            setSubscriptionStatus(null);
                                            setSubscribeStep('INPUT_EMAIL');
                                            setEmail(currentUser?.email || '');
                                            // Send OTP after resetting states
                                            setTimeout(() => handleSendSubscribeOtp(), 100);
                                        }}
                                        className="px-4 py-2 bg-purple-500/80 hover:bg-purple-600 text-white text-sm font-medium rounded-lg transition-colors border border-purple-400/30"
                                    >
                                        Resubscribe
                                    </button>
                                )}
                            </div>
                        ) : isSubscribed ? (
                            <div className="bg-white/10 backdrop-blur-md border border-green-500/30 rounded-2xl p-6 inline-flex flex-col items-center animate-fade-in-up">
                                <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mb-4 shadow-lg shadow-green-500/20">
                                    <CheckCircle className="w-8 h-8 text-white" />
                                </div>
                                <h3 className="text-xl font-bold text-white mb-2">You're Subscribed!</h3>
                                <p className="text-gray-300">Keep an eye on your inbox for our next guide.</p>
                            </div>
                        ) : (
                            <>
                                {subscribeStep === 'INPUT_EMAIL' ? (
                                    <>
                                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                                            <input
                                                type="email"
                                                placeholder="Enter your email"
                                                value={email}
                                                onChange={(e) => {
                                                    setEmail(e.target.value);
                                                    setOtpError('');
                                                }}
                                                className={`px-6 py-4 rounded-xl bg-white/10 border ${otpError ? 'border-red-400' : 'border-white/20'} text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 w-full sm:w-auto`}
                                            />
                                            <button
                                                onClick={handleSendSubscribeOtp}
                                                disabled={sendingOtp || (requiresCaptcha && !recaptchaToken)}
                                                className="px-8 py-4 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl transition-colors shadow-lg shadow-purple-900/20 w-full sm:w-auto hover:-translate-y-1 disabled:opacity-70 disabled:cursor-not-allowed whitespace-nowrap"
                                            >
                                                {sendingOtp ? 'Sending...' : 'Subscribe'}
                                            </button>
                                        </div>

                                        {showRecaptcha && (
                                            <div className="mt-4 flex justify-center">
                                                <RecaptchaWidget
                                                    key={recaptchaKey}
                                                    onVerify={(token) => {
                                                        setRecaptchaToken(token);
                                                        setOtpError('');
                                                    }}
                                                    onExpire={() => {
                                                        setRecaptchaToken(null);
                                                        setRecaptchaKey(k => k + 1);
                                                    }}
                                                    onError={() => {
                                                        setRecaptchaToken(null);
                                                        setRecaptchaKey(k => k + 1);
                                                    }}
                                                />
                                            </div>
                                        )}

                                        {otpError && <p className="text-red-300 text-sm mt-2 text-center font-medium animate-pulse">{otpError}</p>}
                                    </>
                                ) : (
                                    <>
                                        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto animate-fade-in">
                                            <input
                                                type="text"
                                                placeholder="Enter OTP"
                                                value={subscribeOtp}
                                                onChange={(e) => {
                                                    const value = e.target.value.replace(/\D/g, '');
                                                    setSubscribeOtp(value);
                                                    setOtpError('');
                                                }}
                                                maxLength={6}
                                                className={`flex-1 px-6 py-4 rounded-xl bg-white/10 backdrop-blur border ${otpError ? 'border-red-400' : 'border-white/20'} text-white placeholder-blue-200 focus:outline-none focus:bg-white/20 focus:border-white/40 transition-all font-medium text-center tracking-widest text-xl`}
                                            />
                                            <button
                                                onClick={handleVerifySubscribeOtp}
                                                disabled={verifyingOtp || sendingOtp}
                                                className="px-8 py-4 bg-white text-blue-600 font-bold rounded-xl hover:bg-blue-50 transition-all transform hover:scale-105 shadow-lg shadow-blue-900/20 disabled:opacity-70 disabled:cursor-not-allowed whitespace-nowrap min-w-[120px] flex items-center justify-center gap-2"
                                            >
                                                {verifyingOtp ? (
                                                    <>
                                                        <UrbanSetuSpinner size="sm" />
                                                        <span>Verifying...</span>
                                                    </>
                                                ) : 'Verify'}
                                            </button>
                                        </div>
                                        {otpError && <p className="text-red-300 text-sm mt-2 text-center font-medium animate-pulse">{otpError}</p>}
                                        <div className="flex items-center justify-between mt-4 max-w-md mx-auto">
                                            <div className="flex items-center gap-2">
                                                {resendTimer > 0 ? (
                                                    <span className="text-sm text-blue-100 italic transition-all animate-pulse">
                                                        Resend OTP in {resendTimer}s
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={handleSendSubscribeOtp}
                                                        disabled={sendingOtp || verifyingOtp || !canResend}
                                                        className="text-sm text-white hover:text-blue-100 font-bold underline transition-colors disabled:opacity-50 flex items-center gap-1.5"
                                                    >
                                                    {sendingOtp ? (
                                                        <UrbanSetuSpinner size="sm" isBright={true} />
                                                    ) : (
                                                        <RotateCcw className="w-4 h-4" />
                                                    )}
                                                    {sendingOtp ? 'Sending...' : 'Resend OTP'}
                                                    </button>
                                                )}
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setSubscribeStep('INPUT_EMAIL');
                                                    setResendTimer(0);
                                                    setCanResend(true);
                                                }}
                                                className="text-sm text-white/70 hover:text-white font-medium underline transition-colors"
                                            >
                                                Change Email
                                            </button>
                                        </div>
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </div>

            </main>
            {/* Opt-Out Modal */}
            {showOptOutModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-scale-in">
                        <div className="p-6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Unsubscribe</h3>
                                <button onClick={() => setShowOptOutModal(false)} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                            <p className="text-gray-600 dark:text-gray-400 mb-4">
                                {unsubscribeStep === 'REASON'
                                    ? "We're sorry to see you go! Please let us know why you are unsubscribing (optional):"
                                    : `We've sent a verification code to your email. Please enter it below to confirm unsubscription.`}
                            </p>

                            {unsubscribeStep === 'REASON' ? (
                                <>
                                    <div className="mb-4">
                                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 block uppercase tracking-wider mb-1">Unsubscribing Email:</span>
                                        <span className="text-sm font-medium text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-800/60 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 block">{currentUser?.email}</span>
                                    </div>
                                    <textarea
                                        value={optOutReason}
                                        onChange={(e) => setOptOutReason(e.target.value)}
                                        placeholder="Reason for unsubscribing..."
                                        className="w-full h-32 px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-white text-sm mb-4"
                                    />

                                    {showUnsubRecaptcha && (
                                        <div className="mb-4 flex justify-center">
                                            <RecaptchaWidget
                                                key={unsubRecaptchaKey}
                                                onVerify={(token) => {
                                                    setUnsubRecaptchaToken(token);
                                                    setOtpError('');
                                                }}
                                                onExpire={() => {
                                                    setUnsubRecaptchaToken(null);
                                                    setUnsubRecaptchaKey(k => k + 1);
                                                }}
                                                onError={() => {
                                                    setUnsubRecaptchaToken(null);
                                                    setUnsubRecaptchaKey(k => k + 1);
                                                }}
                                            />
                                        </div>
                                    )}

                                    {otpError && <p className="text-red-600 dark:text-red-400 text-xs mt-1 mb-4 text-center font-medium animate-pulse">{otpError}</p>}

                                    <div className="flex justify-end gap-3">
                                        <button
                                            onClick={() => setShowOptOutModal(false)}
                                            className="px-4 py-2 text-gray-600 dark:text-gray-400 font-semibold hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                                            disabled={sendingOtp}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleSendUnsubscribeOtp}
                                            disabled={sendingOtp || (unsubRequiresCaptcha && !unsubRecaptchaToken)}
                                            className="px-4 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors disabled:opacity-70 flex items-center justify-center gap-2 min-w-[80px]"
                                        >
                                            {sendingOtp ? (
                                                <>
                                                    <UrbanSetuSpinner size="sm" isBright={true} />
                                                    <span>Sending...</span>
                                                </>
                                            ) : 'Next'}
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="mb-4">
                                        <input
                                            type="text"
                                            value={unsubscribeOtp}
                                            onChange={(e) => {
                                                // Only allow numeric input
                                                const value = e.target.value.replace(/\D/g, '');
                                                setUnsubscribeOtp(value);
                                                setOtpError(''); // Clear error when user types
                                            }}
                                            placeholder="Enter 6-digit OTP"
                                            maxLength={6}
                                            className={`w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-900 border ${otpError ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'} focus:outline-none focus:ring-2 ${otpError ? 'focus:ring-red-500' : 'focus:ring-purple-500'} text-gray-900 dark:text-white text-lg tracking-widest text-center`}
                                        />
                                        {otpError && (
                                            <p className="mt-2 text-sm text-red-600 dark:text-red-400 flex items-center gap-1">
                                                <X className="w-4 h-4" />
                                                {otpError}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-col gap-4">
                                        <button
                                            onClick={handleVerifyUnsubscribeOtp}
                                            disabled={verifyingOtp || !unsubscribeOtp || unsubscribeOtp.length !== 6}
                                            className="w-full py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                        >
                                            {verifyingOtp ? (
                                                <>
                                                    <UrbanSetuSpinner size="sm" isBright={true} />
                                                    <span>Verifying...</span>
                                                </>
                                            ) : 'Confirm Unsubscribe'}
                                        </button>

                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                {resendTimer > 0 ? (
                                                    <span className="text-xs text-gray-500 dark:text-gray-400 italic">
                                                        Resend in {resendTimer}s
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={handleSendUnsubscribeOtp}
                                                        disabled={sendingOtp || verifyingOtp || !canResend}
                                                        className="text-xs text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-bold underline transition-colors disabled:opacity-50 flex items-center gap-1"
                                                    >
                                                    {sendingOtp ? (
                                                        <UrbanSetuSpinner size="sm" />
                                                    ) : (
                                                        <RotateCcw className="w-3 h-3" />
                                                    )}
                                                    {sendingOtp ? 'Sending...' : 'Resend'}
                                                    </button>
                                                )}
                                            </div>

                                            <button
                                                onClick={() => {
                                                    setUnsubscribeStep('REASON');
                                                    setResendTimer(0);
                                                    setCanResend(true);
                                                }}
                                                disabled={otpLoading}
                                                className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 font-medium underline transition-colors"
                                            >
                                                Back
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PublicGuides;
