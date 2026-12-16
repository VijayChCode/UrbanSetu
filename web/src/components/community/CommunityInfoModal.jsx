import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
    FaUsers, FaInfoCircle, FaShieldAlt, FaBullhorn, FaCheckCircle,
    FaExclamationTriangle, FaTimes, FaCamera, FaVideo, FaTag,
    FaAt, FaThumbsUp, FaFlag, FaLock, FaThumbtack, FaArrowRight, FaEnvelope
} from 'react-icons/fa';

export default function CommunityInfoModal({
    isOpen,
    onClose,
    isAdminView = false,
    onStartDiscussion
}) {
    const { currentUser } = useSelector((state) => state.user);
    const isAdmin = isAdminView || currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';
    const guidelinesPath = isAdmin
        ? '/admin/community-guidelines'
        : currentUser
            ? '/user/community-guidelines'
            : '/community-guidelines';

    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            window.addEventListener('keydown', handleEsc);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            window.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const modalContent = (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm animate-[fadeIn_0.25s_ease-out]"
                onClick={onClose}
            />

            {/* Modal Container */}
            <div className="bg-white dark:bg-gray-900 max-w-2xl w-full rounded-[2rem] shadow-2xl overflow-hidden relative z-10 animate-[scaleIn_0.3s_cubic-bezier(0.175,0.885,0.32,1.275)] flex flex-col max-h-[90vh] border border-blue-100 dark:border-gray-800">
                {/* Header */}
                <div className="bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 p-6 md:p-7 text-white relative shrink-0">
                    <FaUsers className="absolute -bottom-3 -right-3 text-8xl text-white/15 rotate-12 pointer-events-none" />
                    <button
                        type="button"
                        onClick={onClose}
                        className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
                        aria-label="Close modal"
                    >
                        <FaTimes size={14} />
                    </button>

                    <div className="flex items-center gap-3 mb-1.5 pr-8">
                        <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20 shrink-0">
                            <FaInfoCircle className="text-xl text-blue-100" />
                        </div>
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-blue-100 block">
                                {isAdmin ? 'Admin Moderation & Community Guide' : 'Neighborhood Community Hub'}
                            </span>
                            <h2 className="text-xl md:text-2xl font-black leading-tight">
                                About UrbanSetu Community
                            </h2>
                        </div>
                    </div>
                    <p className="text-white/90 text-xs md:text-sm font-medium mt-2 max-w-xl">
                        A trusted space for neighbors, tenants, buyers, and property owners to share hyper-local updates, safety alerts, recommendations, and verified property insights.
                    </p>
                </div>

                {/* Body */}
                <div className="p-6 md:p-7 space-y-6 overflow-y-auto text-sm">
                    {/* Community Intentions */}
                    <section>
                        <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2.5 flex items-center gap-2">
                            <FaBullhorn className="text-blue-500" /> Our Intentions &amp; Categories
                        </h3>
                        <p className="text-slate-600 dark:text-gray-300 leading-relaxed text-xs md:text-sm mb-3">
                            UrbanSetu Community is designed to build transparent, supportive neighborhoods around real estate and everyday living:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700">
                                <span className="font-bold text-slate-800 dark:text-white block">General &amp; Neighborhood</span>
                                <span className="text-slate-500 dark:text-gray-400">Discuss local infrastructure, builder track records, utilities, metro updates, and locality insights.</span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700">
                                <span className="font-bold text-slate-800 dark:text-white block">Events &amp; Recommendations</span>
                                <span className="text-slate-500 dark:text-gray-400">Discover society meetups, local services, trusted ISPs, packers, and neighborhood favorites.</span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700">
                                <span className="font-bold text-slate-800 dark:text-white block">Safety Alerts</span>
                                <span className="text-slate-500 dark:text-gray-400">Share verified safety advisories, scam warnings, and neighborhood alertness updates promptly.</span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700">
                                <span className="font-bold text-slate-800 dark:text-white block">Marketplace</span>
                                <span className="text-slate-500 dark:text-gray-400">Exchange furniture, appliances, or trusted community offers with nearby residents cleanly.</span>
                            </div>
                        </div>
                    </section>

                    {/* What You Can Do */}
                    <section>
                        <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <FaCheckCircle className="text-emerald-500" /> What You Can Do Here
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/60">
                                <FaCamera className="text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">Rich Media Posts</span>
                                    <span className="text-slate-600 dark:text-gray-400">Upload up to 6 photos (max 10MB each) and 2 videos (max 100MB each), or attach external &amp; UrbanSetu <code className="font-mono">/i/</code> &amp; <code className="font-mono">/v/</code> links.</span>
                                </div>
                            </div>
                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/60">
                                <FaAt className="text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">@Mention Properties &amp; Links</span>
                                    <span className="text-slate-600 dark:text-gray-400">Type <code className="font-mono">@</code> while writing posts, comments, or replies to link verified UrbanSetu properties with rich Markdown formatting.</span>
                                </div>
                            </div>
                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-purple-50/70 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-800/60">
                                <FaTag className="text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">#Hashtags, City &amp; Filters</span>
                                    <span className="text-slate-600 dark:text-gray-400">Add up to 6 <code className="font-mono">#tags</code>, specify City &amp; Neighborhood, filter by media/pinned/unanswered posts, or sort by Trending, Most Liked, or Most Discussed.</span>
                                </div>
                            </div>
                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/60">
                                <FaThumbsUp className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">Nested Discussions &amp; Voting</span>
                                    <span className="text-slate-600 dark:text-gray-400">Like/dislike posts, post threaded comments and replies, edit your own contributions, or report rule-breaking content.</span>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Core Rules */}
                    <section>
                        <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2.5 flex items-center gap-2">
                            <FaShieldAlt className="text-amber-500" /> Community Rules &amp; Etiquette
                        </h3>
                        <div className="bg-amber-50/60 dark:bg-amber-900/15 border border-amber-200/70 dark:border-amber-800/60 rounded-2xl p-4 space-y-2 text-xs text-slate-700 dark:text-gray-300">
                            <p className="flex items-start gap-2">
                                <FaCheckCircle className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                                <span><strong>Be Respectful &amp; Constructive:</strong> No harassment, hate speech, slurs, personal attacks, or discriminatory language.</span>
                            </p>
                            <p className="flex items-start gap-2">
                                <FaCheckCircle className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                                <span><strong>No Spam, Scams or Misinformation:</strong> Do not post deceptive broker pitches, phishing URLs, fake alerts, or repetitive promotional flooding.</span>
                            </p>
                            <p className="flex items-start gap-2">
                                <FaCheckCircle className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                                <span><strong>Protect Personal Privacy:</strong> Never share phone numbers, flat/gate passcodes, Aadhaar/PAN documents, or private photos without consent. Private-profile members appear anonymously as <em>UrbanSetu Member</em>.</span>
                            </p>
                            <p className="flex items-start gap-2">
                                <FaFlag className="text-red-500 mt-0.5 shrink-0" />
                                <span><strong>Report Responsibly:</strong> Use the flag icon on posts, comments, or replies to alert moderators; admins receive instant notifications and review every report.</span>
                            </p>
                        </div>
                    </section>

                    {/* Admin Moderation Overview */}
                    <section>
                        <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2.5 flex items-center gap-2">
                            <FaExclamationTriangle className="text-red-500" /> {isAdmin ? 'Admin Moderation Powers' : 'How Moderation Works'}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700 flex items-start gap-2">
                                <FaThumbtack className="text-blue-500 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">Pin Announcements</span>
                                    <span className="text-slate-500 dark:text-gray-400">Admins pin important notices to keep them at the top of the feed.</span>
                                </div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700 flex items-start gap-2">
                                <FaLock className="text-orange-500 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">Lock Discussions</span>
                                    <span className="text-slate-500 dark:text-gray-400">Escalated or resolved threads can be locked against new replies.</span>
                                </div>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-800/80 border border-slate-200/70 dark:border-gray-700 flex items-start gap-2">
                                <FaVideo className="text-red-500 mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold text-slate-800 dark:text-white block">Audit &amp; Email Alerts</span>
                                    <span className="text-slate-500 dark:text-gray-400">Authors receive automated email alerts if a post is edited, locked, or removed.</span>
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-slate-50 dark:bg-gray-800/90 border-t border-slate-200/70 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                        <Link
                            to={guidelinesPath}
                            onClick={onClose}
                            className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                            Full Community Guidelines <FaArrowRight className="text-[10px]" />
                        </Link>
                        <a
                            href="mailto:urbansetu.noreply@gmail.com"
                            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400"
                        >
                            <FaEnvelope className="text-[11px]" /> Support
                        </a>
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                        {onStartDiscussion && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onStartDiscussion();
                                }}
                                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors shadow-sm"
                            >
                                Start a Discussion
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 rounded-xl bg-gray-200/80 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 text-xs font-bold transition-colors"
                        >
                            Got It
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
}
