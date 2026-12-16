import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
    FaThumbsUp, FaThumbsDown, FaChevronLeft, FaChevronRight,
    FaCalendarAlt, FaEye, FaClock, FaTag, FaArrowRight, FaHeadset, FaBookOpen, FaCheck
} from 'react-icons/fa';
import { Share2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'react-toastify';
import { usePageTitle } from '../../hooks/usePageTitle';
import { authenticatedFetch } from '../../utils/auth';
import { getErrorCode } from '../../utils/errorRegistry';
import SEO from '../../components/SEO';
import GuestSignInModal from '../../components/GuestSignInModal';
import SocialSharePanel from '../../components/SocialSharePanel';
import HelpCenterChat from '../../components/HelpCenterChat';
import { ArticleViewSkeleton } from '../../components/skeletons/HelpCenterSkeleton';

const ArticleView = () => {
    const { currentUser } = useSelector((state) => state.user);
    const { slug } = useParams();
    const [title, setTitle] = useState('Help Center - UrbanSetu');
    usePageTitle(title);
    const [article, setArticle] = useState(null);
    const [relatedArticles, setRelatedArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [voteStatus, setVoteStatus] = useState(null); // 'helpful', 'not_helpful' or null
    const [authModal, setAuthModal] = useState({ isOpen: false, action: 'rate-article' });
    const [shareModal, setShareModal] = useState({ isOpen: false, url: '', title: '', description: '' });
    const [copiedLink, setCopiedLink] = useState(false);

    const voteQueueRef = useRef(Promise.resolve());
    const pendingVotesRef = useRef(0);

    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
    const isAdmin = currentUser && (currentUser.role === 'admin' || currentUser.role === 'rootadmin');
    const helpCenterPath = !currentUser ? '/help-center' : (isAdmin ? '/admin/help-center' : '/user/help-center');
    const articleBasePath = currentUser && !isAdmin ? '/user/help-center/article' : '/help-center/article';

    useEffect(() => {
        const fetchArticle = async () => {
            try {
                setLoading(true);
                setError(null);
                setVoteStatus(null);
                const res = await authenticatedFetch(`${API_BASE_URL}/api/help/article/${slug}`);
                const data = await res.json();

                if (!res.ok) throw new Error(data.message || 'Article not found');

                setArticle(data);
                setTitle(`${data.title} - UrbanSetu Help`);
                setVoteStatus(data.userVote || null);

                // Load related articles in the same category
                if (data.category) {
                    try {
                        const relRes = await authenticatedFetch(
                            `${API_BASE_URL}/api/help?category=${encodeURIComponent(data.category)}&limit=6&sort=popular`
                        );
                        if (relRes.ok) {
                            const relData = await relRes.json();
                            if (Array.isArray(relData)) {
                                setRelatedArticles(relData.filter(a => a._id !== data._id).slice(0, 4));
                            }
                        }
                    } catch (relErr) {
                        console.error('Failed to fetch related articles', relErr);
                    }
                }
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchArticle();
    }, [slug]);

    const handleVote = (type) => {
        if (!currentUser) {
            setAuthModal({ isOpen: true, action: 'rate-article' });
            return;
        }
        if (!article?._id) return;

        const articleId = article._id;
        const previousStatus = voteStatus;
        const previousHelpful = article.helpfulCount || 0;
        const previousNotHelpful = article.notHelpfulCount || 0;

        const newStatus = previousStatus === type ? null : type;
        const deltaHelpful = (newStatus === 'helpful' ? 1 : 0) - (previousStatus === 'helpful' ? 1 : 0);
        const deltaNotHelpful = (newStatus === 'not_helpful' ? 1 : 0) - (previousStatus === 'not_helpful' ? 1 : 0);

        // Immediate optimistic UI update
        setVoteStatus(newStatus);
        setArticle(prev => prev ? {
            ...prev,
            helpfulCount: Math.max(0, (prev.helpfulCount || 0) + deltaHelpful),
            notHelpfulCount: Math.max(0, (prev.notHelpfulCount || 0) + deltaNotHelpful)
        } : prev);

        pendingVotesRef.current += 1;
        voteQueueRef.current = voteQueueRef.current.then(async () => {
            try {
                const res = await authenticatedFetch(`${API_BASE_URL}/api/help/${articleId}/vote`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ type })
                });

                if (res.ok) {
                    const data = await res.json();
                    if (pendingVotesRef.current === 1) {
                        setVoteStatus(data.userVote || null);
                        setArticle(prev => prev && prev._id === articleId ? {
                            ...prev,
                            helpfulCount: data.helpfulCount,
                            notHelpfulCount: data.notHelpfulCount
                        } : prev);
                    }
                } else {
                    setVoteStatus(previousStatus);
                    setArticle(prev => prev && prev._id === articleId ? {
                        ...prev,
                        helpfulCount: previousHelpful,
                        notHelpfulCount: previousNotHelpful
                    } : prev);
                    if (res.status === 401) {
                        setAuthModal({ isOpen: true, action: 'rate-article' });
                    } else {
                        const errData = await res.json().catch(() => ({}));
                        toast.error(errData.message || 'Failed to save feedback');
                    }
                }
            } catch (err) {
                console.error("Failed to vote", err);
                setVoteStatus(previousStatus);
                setArticle(prev => prev && prev._id === articleId ? {
                    ...prev,
                    helpfulCount: previousHelpful,
                    notHelpfulCount: previousNotHelpful
                } : prev);
                toast.error('Failed to save feedback');
            } finally {
                pendingVotesRef.current = Math.max(0, pendingVotesRef.current - 1);
            }
        });
    };

    const handleShare = () => {
        if (!article) return;
        setShareModal({
            isOpen: true,
            url: `${window.location.origin}/help-center/article/${article.slug}`,
            title: article.title,
            description: article.description || article.content?.replace(/[#*`_]/g, '').slice(0, 140)
        });
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/help-center/article/${article.slug}`);
            setCopiedLink(true);
            toast.success('Article link copied!');
            setTimeout(() => setCopiedLink(false), 2000);
        } catch {
            toast.error('Could not copy link');
        }
    };

    const readingTimeMinutes = article?.content
        ? Math.max(1, Math.ceil(article.content.trim().split(/\s+/).length / 200))
        : 1;

    if (loading) {
        return <ArticleViewSkeleton />;
    }

    if (error || !article) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4 transition-colors duration-300">
                <div className="max-w-md w-full text-center bg-white dark:bg-gray-800 rounded-2xl p-8 shadow-lg border border-gray-100 dark:border-gray-700 transition-all duration-300">
                    <div className="inline-flex items-center justify-center mb-6">
                        <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="64" height="64" viewBox="0 0 64 64">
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
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                        Article Not Found
                    </h1>
                    <p className="text-gray-600 dark:text-gray-400 mb-2 leading-relaxed">
                        {error || "The article you are looking for does not exist or may have been moved."}
                    </p>
                    <p className="text-red-600 dark:text-red-400 font-mono text-xs mb-8 transition-colors">
                        Error Code: {getErrorCode(error || "Article not found")}
                    </p>
                    <Link
                        to={!currentUser ? '/help-center' : (currentUser.role === 'admin' || currentUser.role === 'rootadmin' ? '/admin/help-center' : '/user/help-center')}
                        className="inline-flex items-center justify-center w-full px-6 py-3 border border-transparent text-base font-medium rounded-xl text-white bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all duration-200"
                    >
                        Return to Help Center
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-20 pb-14 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
            <SEO
                title={article?.title ? `${article.title} - UrbanSetu Help Center` : "Help Center Article - UrbanSetu"}
                description={article?.content ? article.content.substring(0, 160).replace(/[#*`_]/g, '') : "Read detailed guides and help articles on UrbanSetu."}
                keywords={`UrbanSetu help, ${article?.title || 'support article'}, property guide, help center`}
            />
            <div className="max-w-6xl mx-auto">
                {/* Breadcrumb & Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                    <nav className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400">
                        <Link
                            to={helpCenterPath}
                            className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline font-semibold"
                        >
                            <FaChevronLeft className="text-[11px]" />
                            Help Center
                        </Link>
                        {!isAdmin && (
                            <>
                                <FaChevronRight className="text-[10px] opacity-60" />
                                <Link
                                    to={`${helpCenterPath}?category=${encodeURIComponent(article.category)}`}
                                    className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                >
                                    {article.category}
                                </Link>
                            </>
                        )}
                        <FaChevronRight className="text-[10px] opacity-60 hidden sm:inline" />
                        <span className="text-gray-700 dark:text-gray-300 truncate max-w-[240px] sm:max-w-md hidden sm:inline">
                            {article.title}
                        </span>
                    </nav>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleCopyLink}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-sm"
                        >
                            {copiedLink ? <FaCheck className="text-green-500 text-[11px]" /> : <Share2 className="w-3.5 h-3.5" />}
                            <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleShare}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors shadow-sm"
                        >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Main Article Column */}
                    <div className="lg:col-span-8">
                        <article className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200/70 dark:border-gray-700/80 overflow-hidden">
                            {/* Top accent header */}
                            <div className="p-6 sm:p-10 border-b border-gray-100 dark:border-gray-700/80 bg-gradient-to-br from-blue-50/50 via-white to-indigo-50/40 dark:from-gray-800 dark:via-gray-800 dark:to-blue-950/20">
                                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                                    <Link
                                        to={`${helpCenterPath}${!isAdmin ? `?category=${encodeURIComponent(article.category)}` : ''}`}
                                        className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-full text-xs font-bold border border-blue-200/70 dark:border-blue-800 hover:bg-blue-200 dark:hover:bg-blue-900/60 transition-colors"
                                    >
                                        {article.category}
                                    </Link>
                                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 bg-white/80 dark:bg-gray-900/60 px-2.5 py-1 rounded-full border border-gray-200/60 dark:border-gray-700">
                                        <FaClock className="text-[11px] text-blue-500" />
                                        {readingTimeMinutes} min read
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 bg-white/80 dark:bg-gray-900/60 px-2.5 py-1 rounded-full border border-gray-200/60 dark:border-gray-700">
                                        <FaEye className="text-[11px] text-indigo-500" />
                                        {article.views || 0} views
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                                        <FaCalendarAlt className="text-[11px]" />
                                        Updated {new Date(article.updatedAt).toLocaleDateString()}
                                    </span>
                                </div>

                                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 dark:text-white leading-tight tracking-tight">
                                    {article.title}
                                </h1>
                                {article.description && (
                                    <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {article.description}
                                    </p>
                                )}
                            </div>

                            <div className="p-6 sm:p-10">
                                {/* Markdown Content with clean code-pill styling (no raw backticks) */}
                                <div className="prose prose-base sm:prose-lg max-w-none dark:prose-invert prose-headings:font-bold prose-headings:text-gray-900 dark:prose-headings:text-white prose-h1:text-2xl prose-h2:text-xl prose-h3:text-lg prose-p:text-gray-700 dark:prose-p:text-gray-300 prose-li:text-gray-700 dark:prose-li:text-gray-300 prose-strong:text-gray-900 dark:prose-strong:text-white prose-a:text-blue-600 dark:prose-a:text-blue-400 prose-img:rounded-2xl prose-code:before:content-none prose-code:after:content-none prose-code:bg-blue-50 dark:prose-code:bg-blue-900/30 prose-code:text-blue-700 dark:prose-code:text-blue-300 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:font-mono prose-code:text-sm prose-code:font-semibold prose-pre:bg-gray-900 prose-pre:border prose-pre:border-gray-700 prose-pre:rounded-xl prose-blockquote:border-blue-500 prose-blockquote:bg-blue-50/40 dark:prose-blockquote:bg-blue-900/15 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-xl transition-colors mb-10">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{article.content}</ReactMarkdown>
                                </div>

                                {/* Tags */}
                                {article.tags && article.tags.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 pb-8 mb-8 border-b border-gray-100 dark:border-gray-700/80">
                                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5 mr-1">
                                            <FaTag className="text-[11px]" /> Topics:
                                        </span>
                                        {article.tags.map((tag, idx) => (
                                            <Link
                                                key={idx}
                                                to={`${helpCenterPath}?q=${encodeURIComponent(tag)}`}
                                                className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300 text-xs font-medium hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-300 transition-colors"
                                            >
                                                #{tag}
                                            </Link>
                                        ))}
                                    </div>
                                )}

                                {/* Voting Section */}
                                <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/80 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <div className="text-center sm:text-left">
                                        <span className="font-bold text-gray-900 dark:text-white block">Was this article helpful?</span>
                                        {voteStatus ? (
                                            <span className="text-xs text-green-600 dark:text-green-400 font-medium">
                                                Thanks for your feedback!
                                            </span>
                                        ) : (
                                            <span className="text-xs text-gray-500 dark:text-gray-400">
                                                Your feedback helps us improve our guides.
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleVote('helpful')}
                                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all active:scale-95 ${
                                                voteStatus === 'helpful'
                                                    ? 'bg-green-600 text-white border-green-600 shadow-sm shadow-green-500/20'
                                                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-green-50 dark:hover:bg-green-900/20 hover:text-green-600 border border-gray-200 dark:border-gray-600'
                                            }`}
                                        >
                                            <FaThumbsUp className="text-xs" />
                                            <span>Yes</span>
                                            {(article.helpfulCount || 0) > 0 && (
                                                <span className={`px-1.5 py-0.5 rounded-md text-xs ${
                                                    voteStatus === 'helpful'
                                                        ? 'bg-white/20 text-white'
                                                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                                                }`}>
                                                    {article.helpfulCount}
                                                </span>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleVote('not_helpful')}
                                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all active:scale-95 ${
                                                voteStatus === 'not_helpful'
                                                    ? 'bg-red-600 text-white border-red-600 shadow-sm shadow-red-500/20'
                                                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 border border-gray-200 dark:border-gray-600'
                                            }`}
                                        >
                                            <FaThumbsDown className="text-xs" />
                                            <span>No</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </article>
                    </div>

                    {/* Right Sidebar: Related Guides & Direct Support */}
                    <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                        {/* Related Articles */}
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200/70 dark:border-gray-700/80 p-5">
                            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                                <FaBookOpen className="text-blue-500 text-xs" />
                                Related in {article.category}
                            </h2>
                            {relatedArticles.length > 0 ? (
                                <ul className="space-y-2.5">
                                    {relatedArticles.map((rel) => (
                                        <li key={rel._id}>
                                            <Link
                                                to={`${articleBasePath}/${rel.slug}`}
                                                className="group block p-3 rounded-xl bg-gray-50 dark:bg-gray-900/50 hover:bg-blue-50 dark:hover:bg-blue-900/20 border border-gray-100 dark:border-gray-700/60 hover:border-blue-200 dark:hover:border-blue-800 transition-all"
                                            >
                                                <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2">
                                                    {rel.title}
                                                </h3>
                                                <div className="flex items-center justify-between mt-1.5 text-[11px] text-gray-400">
                                                    <span>{rel.views || 0} views</span>
                                                    <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold group-hover:translate-x-0.5 transition-transform">
                                                        Read <FaArrowRight className="text-[9px]" />
                                                    </span>
                                                </div>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    No other articles in this category yet.
                                </p>
                            )}
                            <Link
                                to={`${helpCenterPath}${!isAdmin ? `?category=${encodeURIComponent(article.category)}` : ''}`}
                                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                            >
                                Browse all {article.category} guides <FaArrowRight className="text-[10px]" />
                            </Link>
                        </div>

                        {/* Contact CTA Card */}
                        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-5 text-white shadow-md relative overflow-hidden">
                            <div className="absolute top-0 right-0 w-24 h-24 bg-white opacity-10 rounded-full blur-2xl -mr-8 -mt-8 pointer-events-none" />
                            <div className="relative z-10">
                                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                                    <FaHeadset className="text-lg" />
                                </div>
                                <h3 className="text-base font-bold mb-1">Need more help?</h3>
                                <p className="text-xs text-blue-100 mb-4 leading-relaxed">
                                    Still stuck or have account-specific questions? Our UrbanSetu support team is ready to assist.
                                </p>
                                <Link
                                    to={!currentUser ? '/contact' : (isAdmin ? '/admin/support' : '/user/contact')}
                                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-white text-blue-700 hover:bg-blue-50 rounded-xl font-bold text-xs sm:text-sm transition-colors shadow-sm"
                                >
                                    Contact Support <FaArrowRight className="text-[10px]" />
                                </Link>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            <GuestSignInModal
                isOpen={authModal.isOpen}
                onClose={() => setAuthModal(prev => ({ ...prev, isOpen: false }))}
                action={authModal.action}
            />
            <SocialSharePanel
                isOpen={shareModal.isOpen}
                onClose={() => setShareModal(prev => ({ ...prev, isOpen: false }))}
                url={shareModal.url}
                title={shareModal.title}
                description={shareModal.description}
            />
            <HelpCenterChat />
        </div>
    );
};

export default ArticleView;