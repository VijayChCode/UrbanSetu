import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FaSearch, FaArrowRight, FaChevronLeft, FaEdit, FaPlay, FaTimes, FaFire, FaClock, FaEye, FaThumbsUp, FaLayerGroup, FaHeadset, FaRedo } from 'react-icons/fa';
import { helpCategories } from '../../utils/helpCategories';
import { usePageTitle } from '../../hooks/usePageTitle';
import HelpCenterChat from '../../components/HelpCenterChat';
import { authenticatedFetch } from '../../utils/auth';
import SEO from '../../components/SEO';
import DemoVideoModal from '../../components/DemoVideoModal';
import { HelpCenterArticlesSkeleton } from '../../components/skeletons/HelpCenterSkeleton';

const HelpCenter = () => {
    usePageTitle('Help Center - UrbanSetu');
    const [searchParams, setSearchParams] = useSearchParams();
    const initialCategoryId = searchParams.get('category') || '';
    const initialCategoryObj = helpCategories.find(c => c.id === initialCategoryId) || null;

    const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
    const [selectedCategory, setSelectedCategory] = useState(initialCategoryObj);
    const [sortBy, setSortBy] = useState('popular');
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState(false);
    const [showDemoVideo, setShowDemoVideo] = useState(false);

    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
    const { currentUser } = useSelector((state) => state.user);

    const fetchArticles = async (category = '', search = '', sort = 'popular') => {
        try {
            setLoading(true);
            setFetchError(false);
            let url = `${API_BASE_URL}/api/help?limit=30`;
            if (category) url += `&category=${encodeURIComponent(category)}`;
            if (search) url += `&search=${encodeURIComponent(search)}`;
            if (sort === 'popular') url += `&sort=popular`;

            const res = await authenticatedFetch(url);
            if (!res.ok) {
                setFetchError(true);
                setArticles([]);
                return;
            }
            const data = await res.json();
            setArticles(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error("Failed to fetch articles", error);
            setFetchError(true);
            setArticles([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            fetchArticles(selectedCategory?.id || '', searchTerm.trim(), sortBy);
        }, 250);

        return () => clearTimeout(delayDebounceFn);
    }, [searchTerm, selectedCategory, sortBy]);

    const handleSearch = (e) => {
        e.preventDefault();
        fetchArticles(selectedCategory?.id || '', searchTerm.trim(), sortBy);
    };

    const handleCategoryClick = (category) => {
        setSelectedCategory(category);
        if (category) {
            setSearchParams({ category: category.id });
        } else {
            setSearchParams({});
        }
    };

    const handleResetFilters = () => {
        setSelectedCategory(null);
        setSearchTerm('');
        setSortBy('popular');
        setSearchParams({});
    };

    const hasActiveFilters = Boolean(selectedCategory || searchTerm.trim() || sortBy !== 'popular');
    const isAdmin = currentUser && (currentUser.role === 'admin' || currentUser.role === 'rootadmin');
    const articleBasePath = currentUser && !isAdmin ? '/user/help-center/article' : '/help-center/article';

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
            <SEO
                title="Help Center - Get Support & Documentation | UrbanSetu"
                description="Find answers to your questions about property listings, transactions, AI features, and more on UrbanSetu's Help Center. We're here to help you."
                keywords="UrbanSetu support, real estate help center, property buying guide, transaction support"
            />

            {/* Compact Hero Header */}
            <div className="bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-900 dark:from-gray-900 dark:via-blue-950 dark:to-indigo-950 py-10 sm:py-12 px-4 sm:px-6 lg:px-8 text-center transition-colors relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.12),transparent_55%)] pointer-events-none" />
                <div className="max-w-7xl mx-auto relative z-10">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                        <Link
                            to={!currentUser ? '/' : (isAdmin ? '/admin' : '/user')}
                            className="inline-flex items-center text-blue-100 hover:text-white transition-colors text-sm font-semibold gap-1.5"
                        >
                            <FaChevronLeft className="w-3.5 h-3.5" />
                            {!currentUser ? 'Back to Home' : 'Back to Dashboard'}
                        </Link>
                        {isAdmin && (
                            <Link
                                to="/admin/help-center"
                                className="bg-white/15 hover:bg-white/25 text-white px-3.5 py-1.5 rounded-xl backdrop-blur-sm transition-all text-xs sm:text-sm font-semibold flex items-center gap-2 border border-white/15"
                            >
                                <FaEdit /> Manage Help Center
                            </Link>
                        )}
                    </div>

                    <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-2">
                        How can we help you?
                    </h1>
                    <p className="text-blue-100/90 text-sm sm:text-base max-w-xl mx-auto mb-6">
                        Browse guides, troubleshooting tutorials, and documentation across all UrbanSetu features.
                    </p>

                    <div className="max-w-2xl mx-auto">
                        <form onSubmit={handleSearch}>
                            <div className="relative">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search guides, RentLock, verification, payments..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-11 pr-28 py-3.5 rounded-2xl shadow-xl border border-white/20 bg-white dark:bg-gray-900 focus:ring-4 focus:ring-blue-400/50 focus:outline-none text-gray-900 dark:text-white placeholder-gray-400 text-sm sm:text-base"
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchTerm('')}
                                        className="absolute right-24 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
                                        title="Clear search"
                                    >
                                        <FaTimes className="text-xs" />
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl transition-colors text-xs sm:text-sm font-bold shadow-sm"
                                >
                                    Search
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {/* Slim Walkthrough & Support Strip */}
                <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-purple-600 rounded-2xl p-4 sm:p-5 text-white shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.16),transparent_60%)] pointer-events-none" />
                    <div className="flex items-center gap-3.5 relative z-10">
                        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
                            <FaPlay className="text-sm translate-x-0.5 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20">Video Guide</span>
                                <h2 className="text-base sm:text-lg font-extrabold leading-tight">Complete Platform Walkthrough</h2>
                            </div>
                            <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                                5-minute guide covering AI search, bookings, owner chat, and secure RentLock agreements.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto relative z-10 shrink-0">
                        <button
                            onClick={() => setShowDemoVideo(true)}
                            className="flex-1 md:flex-none px-4 py-2 bg-white text-indigo-700 hover:bg-blue-50 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-sm"
                        >
                            <FaPlay className="text-[10px] text-red-500" />
                            <span>Watch Tutorial</span>
                        </button>
                        <Link
                            to={!currentUser ? '/contact' : (isAdmin ? '/admin/support' : '/user/contact')}
                            className="flex-1 md:flex-none px-4 py-2 bg-white/15 hover:bg-white/25 text-white border border-white/25 rounded-xl font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5"
                        >
                            <FaHeadset className="text-xs" />
                            <span>Support</span>
                        </Link>
                    </div>
                </div>

                {/* Compact Category Filter Chips + Sort Bar */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-200/70 dark:border-gray-700/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                            <FaLayerGroup className="text-blue-500" />
                            <span>Browse by Topic</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center rounded-xl bg-gray-100 dark:bg-gray-900 p-1 border border-gray-200/70 dark:border-gray-700">
                                <button
                                    type="button"
                                    onClick={() => setSortBy('popular')}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                                        sortBy === 'popular'
                                            ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-sm'
                                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <FaFire className="text-[10px] text-orange-500" />
                                    Popular
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSortBy('latest')}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                                        sortBy === 'latest'
                                            ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-sm'
                                            : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                                    }`}
                                >
                                    <FaClock className="text-[10px] text-blue-500" />
                                    Latest
                                </button>
                            </div>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
                                >
                                    <FaRedo className="text-[10px]" />
                                    Reset
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Horizontal Wrapping Topic Chips */}
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => handleCategoryClick(null)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all border ${
                                !selectedCategory
                                    ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/20'
                                    : 'bg-gray-50 dark:bg-gray-900/60 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400'
                            }`}
                        >
                            <span>All Topics</span>
                        </button>
                        {helpCategories.map((category) => {
                            const isActive = selectedCategory?.id === category.id;
                            return (
                                <button
                                    key={category.id}
                                    type="button"
                                    onClick={() => handleCategoryClick(isActive ? null : category)}
                                    title={category.description}
                                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all border ${
                                        isActive
                                            ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/20'
                                            : 'bg-gray-50 dark:bg-gray-900/60 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400'
                                    }`}
                                >
                                    <category.icon className={`text-xs shrink-0 ${isActive ? 'text-white' : 'text-blue-500 dark:text-blue-400'}`} />
                                    <span>{category.title}</span>
                                </button>
                            );
                        })}
                    </div>

                    {selectedCategory && (
                        <div className="pt-2 border-t border-gray-100 dark:border-gray-700/70 flex items-center gap-2 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                            <selectedCategory.icon className="text-blue-500 shrink-0" />
                            <span className="font-semibold text-gray-900 dark:text-white">{selectedCategory.title}:</span>
                            <span>{selectedCategory.description}</span>
                        </div>
                    )}
                </div>

                {/* Articles Feed / Results Section */}
                <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            {searchTerm.trim()
                                ? `Search Results for "${searchTerm.trim()}"`
                                : selectedCategory
                                    ? selectedCategory.title
                                    : sortBy === 'popular'
                                        ? 'Popular Help Articles'
                                        : 'Latest Help Articles'}
                        </h2>
                        {!loading && !fetchError && (
                            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                                {articles.length} {articles.length === 1 ? 'article' : 'articles'}
                            </span>
                        )}
                    </div>

                    {loading ? (
                        <HelpCenterArticlesSkeleton />
                    ) : fetchError ? (
                        <div className="text-center py-12 px-6 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-red-100 dark:border-red-900/40">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Unable to load help articles (N/A)</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">Please check your connection and try again.</p>
                            <button
                                type="button"
                                onClick={() => fetchArticles(selectedCategory?.id || '', searchTerm.trim(), sortBy)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-colors"
                            >
                                <FaRedo className="text-xs" /> Retry
                            </button>
                        </div>
                    ) : articles.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {articles.map((article) => (
                                <Link
                                    key={article._id}
                                    to={`${articleBasePath}/${article.slug}`}
                                    className="group bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm hover:shadow-md border border-gray-100 dark:border-gray-700/80 hover:border-blue-300 dark:hover:border-blue-700 transition-all flex flex-col justify-between gap-3"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2.5">
                                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 border border-blue-100 dark:border-blue-800">
                                                {article.category}
                                            </span>
                                            <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                                {new Date(article.updatedAt).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors mb-1.5 line-clamp-2">
                                            {article.title}
                                        </h3>
                                        {article.description && (
                                            <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm line-clamp-2 leading-relaxed">
                                                {article.description}
                                            </p>
                                        )}
                                    </div>

                                    <div className="pt-3 border-t border-gray-100 dark:border-gray-700/60 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                                        <div className="flex items-center gap-3">
                                            <span className="inline-flex items-center gap-1">
                                                <FaEye className="text-[11px]" /> {article.views || 0}
                                            </span>
                                            {(article.helpfulCount || 0) > 0 && (
                                                <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400 font-medium">
                                                    <FaThumbsUp className="text-[10px]" /> {article.helpfulCount}
                                                </span>
                                            )}
                                        </div>
                                        <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                                            Read guide <FaArrowRight className="text-[10px]" />
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="flex justify-center py-8">
                            <div className="max-w-md w-full text-center bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-sm border border-gray-100 dark:border-gray-700 transition-all duration-300">
                                <div className="inline-flex items-center justify-center mb-5">
                                    <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="56" height="56" viewBox="0 0 64 64">
                                        <path fill="#008aa9" d="M55,47.491H44V18h8c1.657,0,3,1.343,3,3V47.491z"></path>
                                        <ellipse cx="32" cy="61" opacity=".3" rx="18.75" ry="3"></ellipse>
                                        <path fill="#37d0ee" d="M49.994,53H15c-3.314,0-6-2.686-6-6V14c0-1.657,1.343-3,3-3h29c1.657,0,3,1.343,3,3v33.505L49.994,53z"></path>
                                        <circle cx="49.5" cy="47.5" r="5.5" fill="#008aa9"></circle>
                                        <path d="M50,28l0,19.491c0,0.069,0.001,0.14,0.004,0.21c0.073,1.858,1.173,3.437,2.737,4.236C54.108,50.936,55,49.324,55,47.5c0-0.003,0-0.006,0-0.009h0V23C52.239,23,50,25.239,50,28z" opacity=".15"></path>
                                        <path fill="#fff" d="M30,11C30,11,30,11,30,11l-18,0c-1.657,0-3,1.343-3,3v17c2.761,0,5-2.239,5-5V16h11C27.761,16,30,13.761,30,11z" opacity=".3"></path>
                                        <rect width="25" height="10" x="14" y="16" fill="#a0effe"></rect>
                                        <rect width="10" height="4" x="14" y="30" fill="#a0effe"></rect>
                                        <rect width="11" height="4" x="28" y="30" fill="#a0effe"></rect>
                                        <rect width="10" height="4" x="14" y="38" fill="#a0effe"></rect>
                                        <rect width="11" height="4" x="28" y="38" fill="#a0effe"></rect>
                                        <polyline fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeMiterlimit="10" strokeWidth="3" points="12.5,20.5 12.5,14.5 16.5,14.5"></polyline>
                                    </svg>
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                                    No Articles Found
                                </h3>
                                <p className="text-gray-600 dark:text-gray-400 mb-6 text-sm leading-relaxed">
                                    {selectedCategory
                                        ? `We couldn't find any articles in "${selectedCategory.title}"${searchTerm.trim() ? ` matching "${searchTerm.trim()}"` : ''}.`
                                        : `We couldn't find any articles matching "${searchTerm}". Try checking your spelling or different keywords.`
                                    }
                                </p>
                                <button
                                    onClick={handleResetFilters}
                                    className="inline-flex items-center justify-center w-full px-6 py-2.5 border border-transparent text-sm font-bold rounded-xl text-white bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all duration-200"
                                >
                                    Show all articles
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Contact Support CTA */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-200/70 dark:border-gray-700/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-center sm:text-left">
                        <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                            Still can&apos;t find what you&apos;re looking for?
                        </h3>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                            Reach out directly to our UrbanSetu support team for personalized help.
                        </p>
                    </div>
                    <Link
                        to={!currentUser ? '/contact' : (isAdmin ? '/admin/support' : '/user/contact')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl shadow-sm text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shrink-0"
                    >
                        <FaHeadset className="text-xs" /> Contact Support
                    </Link>
                </div>
            </div>
            {/* Floating Chat Widget */}
            <HelpCenterChat />
            <DemoVideoModal isOpen={showDemoVideo} onClose={() => setShowDemoVideo(false)} />
        </div>
    );
};

export default HelpCenter;