import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';

const resolveMentionHref = (listingId) => {
    const isAdmin = window.location.pathname.includes('/admin');
    if (listingId.startsWith('blog:')) {
        const id = listingId.split(':')[1];
        return isAdmin ? `/admin/blog/${id}` : `/user/blog/${id}`;
    }
    if (listingId.startsWith('guide:')) {
        const id = listingId.split(':')[1];
        return isAdmin ? `/admin/guide/${id}` : `/user/guide/${id}`;
    }
    if (listingId.startsWith('listing:') || listingId.startsWith('prop:')) {
        const id = listingId.split(':')[1];
        return isAdmin ? `/admin/listing/${id}` : `/user/listing/${id}`;
    }
    return isAdmin ? `/admin/listing/${listingId}` : `/user/listing/${listingId}`;
};

const withMentions = (content) =>
    content.replace(/@\[([^\]]+)\]\(([^)]+)\)/g, (_, name, id) => `[@${name}](${resolveMentionHref(id)})`);

export default function CommunityMarkdown({
    content,
    variant = 'post',
    className = '',
    onImageClick,
    collapsible = false,
    collapsedHeight = 220,
    fadeBgClass = 'from-white dark:from-gray-900'
}) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [isOverflowing, setIsOverflowing] = useState(false);
    const containerRef = useRef(null);

    useEffect(() => {
        setIsExpanded(false);
    }, [content]);

    useEffect(() => {
        if (!collapsible) {
            setIsOverflowing(false);
            return;
        }
        const el = containerRef.current;
        if (!el) return;

        const checkOverflow = () => {
            setIsOverflowing(el.scrollHeight > collapsedHeight + 28);
        };

        checkOverflow();
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(checkOverflow);
            ro.observe(el);
            return () => ro.disconnect();
        }
        window.addEventListener('resize', checkOverflow);
        return () => window.removeEventListener('resize', checkOverflow);
    }, [content, collapsible, collapsedHeight]);

    if (!content) return null;

    const sizeClass = variant === 'comment' ? 'prose-sm' : 'prose-sm sm:prose-base';
    const shouldCollapse = collapsible && isOverflowing && !isExpanded;

    return (
        <div>
            <div
                ref={containerRef}
                style={shouldCollapse ? { maxHeight: `${collapsedHeight}px` } : undefined}
                className={`relative ${shouldCollapse ? 'overflow-hidden' : ''}`}
            >
                <div
                    className={`prose ${sizeClass} prose-blue dark:prose-invert max-w-none
                        prose-headings:font-bold prose-headings:text-gray-900 dark:prose-headings:text-white
                        prose-p:text-gray-600 dark:prose-p:text-gray-300 prose-p:leading-relaxed prose-p:my-2
                        prose-li:text-gray-600 dark:prose-li:text-gray-300 prose-li:my-0.5
                        prose-ul:my-2 prose-ol:my-2
                        prose-strong:text-gray-900 dark:prose-strong:text-white
                        prose-a:text-blue-600 dark:prose-a:text-blue-400 prose-a:font-medium hover:prose-a:underline
                        prose-blockquote:border-blue-200 dark:prose-blockquote:border-blue-800
                        prose-blockquote:text-gray-600 dark:prose-blockquote:text-gray-300
                        last:prose-p:mb-0 ${className}`}
                >
                    <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                            a: ({ href, children }) => {
                                const isInternal = href?.startsWith('/');
                                return (
                                    <a
                                        href={href}
                                        target={isInternal ? '_self' : '_blank'}
                                        rel={isInternal ? undefined : 'noopener noreferrer'}
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        {children}
                                    </a>
                                );
                            },
                            img: ({ src, alt }) => (
                                <img
                                    src={src}
                                    alt={alt || 'Community image'}
                                    onClick={(e) => {
                                        if (onImageClick && src) {
                                            e.stopPropagation();
                                            onImageClick([src], 0);
                                        }
                                    }}
                                    className={`rounded-xl max-h-96 object-contain ${onImageClick ? 'cursor-pointer hover:opacity-95 transition-opacity' : ''}`}
                                />
                            )
                        }}
                    >
                        {withMentions(content)}
                    </ReactMarkdown>
                </div>

                {shouldCollapse && (
                    <div className={`pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t ${fadeBgClass} to-transparent`} />
                )}
            </div>

            {collapsible && isOverflowing && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsExpanded(prev => !prev);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                >
                    <span>{isExpanded ? 'Show less' : 'Read more'}</span>
                    {isExpanded ? <FaChevronUp className="text-[10px]" /> : <FaChevronDown className="text-[10px]" />}
                </button>
            )}
        </div>
    );
}
