import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import EmojiPicker from 'emoji-picker-react';
import {
    FaTimes, FaSmile, FaImage, FaVideo, FaCloudUploadAlt,
    FaTag, FaPlus, FaMapMarkerAlt, FaLink
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import { uploadWithProgress, uploadVideoDirectToCloudinary } from '../../utils/csrf';
import UrbanSetuSpinner from '../UrbanSetuSpinner';
import VideoMessageBubble from '../VideoMessageBubble';
import ImageMessageBubble from '../ImageMessageBubble';

const MAX_IMAGES = 6;
const MAX_VIDEOS = 2;
const MAX_TAGS = 6;

/**
 * Shared Create / Edit Discussion modal for Community & AdminCommunity.
 * Supports Title, Category, City, Neighborhood, Tags, Content (@ mentions + Emoji),
 * and Cloudinary Image/Video uploads with live upload progress.
 */
export default function DiscussionModal({
    isOpen,
    editingPost,
    newPost,
    setNewPost,
    categories,
    isPosting,
    onClose,
    onSubmit,
    handleInputChange,
    showMentionSuggestions,
    renderMentionsPanel,
    showEmojiPicker,
    setShowEmojiPicker,
    handleEmojiClick,
    onPreviewImage,
    onPreviewVideo,
    isAdminView = false
}) {
    const [tagInput, setTagInput] = useState('');
    const [showMediaUrlInput, setShowMediaUrlInput] = useState(false);
    const [mediaUrlInput, setMediaUrlInput] = useState('');
    const [mediaUrlType, setMediaUrlType] = useState('auto'); // 'auto' | 'image' | 'video'
    const [resolvingUrl, setResolvingUrl] = useState(false);
    const [imageUploads, setImageUploads] = useState([]); // [{ id, name, progress }]
    const [videoUploads, setVideoUploads] = useState([]); // [{ id, name, progress }]

    const imageInputRef = useRef(null);
    const videoInputRef = useRef(null);
    const formScrollRef = useRef(null);
    const contentBoxRef = useRef(null);
    const [popoverCoords, setPopoverCoords] = useState(null);
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

    const isMentionOpen = Boolean(showMentionSuggestions?.show && showMentionSuggestions?.type === 'post');
    const isEmojiOpen = Boolean(showEmojiPicker?.show && showEmojiPicker?.type === 'post');

    const updatePopoverCoords = useCallback(() => {
        const el = contentBoxRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        const margin = 12;
        const spaceBelow = Math.max(0, vh - rect.bottom - margin);
        const spaceAbove = Math.max(0, rect.top - margin);
        // Prefer opening below Content unless space above is significantly larger and spaceBelow is tight
        const openBelow = spaceBelow >= 260 || spaceBelow >= spaceAbove;
        setPopoverCoords({
            left: Math.max(margin, rect.left),
            right: Math.max(margin, vw - rect.right),
            top: openBelow ? rect.bottom + 8 : null,
            bottom: openBelow ? null : vh - rect.top + 8,
            maxHeight: Math.max(180, (openBelow ? spaceBelow : spaceAbove) - 8),
            maxWidth: Math.max(240, vw - margin * 2),
            openBelow
        });
    }, []);

    useEffect(() => {
        if (!isOpen || (!isMentionOpen && !isEmojiOpen)) return;
        updatePopoverCoords();
        const formEl = formScrollRef.current;
        window.addEventListener('resize', updatePopoverCoords);
        formEl?.addEventListener('scroll', updatePopoverCoords, { passive: true });
        return () => {
            window.removeEventListener('resize', updatePopoverCoords);
            formEl?.removeEventListener('scroll', updatePopoverCoords);
        };
    }, [isOpen, isMentionOpen, isEmojiOpen, updatePopoverCoords]);

    useEffect(() => {
        if (!isOpen) {
            setTagInput('');
            setShowMediaUrlInput(false);
            setMediaUrlInput('');
            setMediaUrlType('auto');
            setResolvingUrl(false);
            setImageUploads([]);
            setVideoUploads([]);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const currentImages = Array.isArray(newPost.images) ? newPost.images : [];
    const currentVideos = Array.isArray(newPost.videos) ? newPost.videos : [];
    const currentTags = Array.isArray(newPost.tags) ? newPost.tags : [];
    const isUploadingMedia = imageUploads.length > 0 || videoUploads.length > 0;

    const handleAddTag = () => {
        const cleanTag = tagInput.trim().replace(/^#+/, '').slice(0, 24);
        if (!cleanTag) return;
        if (currentTags.length >= MAX_TAGS) {
            toast.info(`Maximum ${MAX_TAGS} tags allowed per discussion.`);
            return;
        }
        if (!currentTags.some(t => t.toLowerCase() === cleanTag.toLowerCase())) {
            setNewPost(prev => ({ ...prev, tags: [...(prev.tags || []), cleanTag] }));
        }
        setTagInput('');
    };

    const handleRemoveTag = (idx) => {
        setNewPost(prev => ({
            ...prev,
            tags: (prev.tags || []).filter((_, i) => i !== idx)
        }));
    };

    const handleImageFilesSelected = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        const remainingSlots = MAX_IMAGES - currentImages.length;
        if (remainingSlots <= 0) {
            toast.error(`Maximum ${MAX_IMAGES} images allowed per post.`);
            return;
        }

        const selectedFiles = files.slice(0, remainingSlots);
        if (files.length > remainingSlots) {
            toast.info(`Only ${remainingSlots} more image(s) can be added (max ${MAX_IMAGES}).`);
        }

        for (const file of selectedFiles) {
            if (!file.type.startsWith('image/')) {
                toast.error(`${file.name} is not a valid image file.`);
                continue;
            }
            if (file.size > 10 * 1024 * 1024) {
                toast.error(`${file.name} exceeds 10MB limit.`);
                continue;
            }

            const uploadId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setImageUploads(prev => [...prev, { id: uploadId, name: file.name, progress: 0 }]);

            try {
                const formData = new FormData();
                formData.append('image', file);

                const data = await uploadWithProgress(`${API_BASE_URL}/api/upload/image`, formData, {
                    onProgress: (percent) => {
                        setImageUploads(prev =>
                            prev.map(u => (u.id === uploadId ? { ...u, progress: percent } : u))
                        );
                    }
                });

                if (data?.imageUrl) {
                    setNewPost(prev => ({
                        ...prev,
                        images: [...(prev.images || []), data.imageUrl]
                    }));
                }
            } catch (err) {
                console.error('Image upload error:', err);
                toast.error(err.message || `Failed to upload ${file.name}`);
            } finally {
                setImageUploads(prev => prev.filter(u => u.id !== uploadId));
            }
        }
    };

    const handleVideoFilesSelected = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        const remainingSlots = MAX_VIDEOS - currentVideos.length;
        if (remainingSlots <= 0) {
            toast.error(`Maximum ${MAX_VIDEOS} videos allowed per post.`);
            return;
        }

        const selectedFiles = files.slice(0, remainingSlots);
        if (files.length > remainingSlots) {
            toast.info(`Only ${remainingSlots} more video(s) can be added (max ${MAX_VIDEOS}).`);
        }

        for (const file of selectedFiles) {
            if (!file.type.startsWith('video/')) {
                toast.error(`${file.name} is not a valid video file.`);
                continue;
            }
            if (file.size > 100 * 1024 * 1024) {
                toast.error(`${file.name} exceeds 100MB limit.`);
                continue;
            }

            const uploadId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            setVideoUploads(prev => [...prev, { id: uploadId, name: file.name, progress: 0 }]);

            try {
                const data = await uploadVideoDirectToCloudinary(file, {
                    onProgress: (percent) => {
                        setVideoUploads(prev =>
                            prev.map(u => (u.id === uploadId ? { ...u, progress: percent } : u))
                        );
                    }
                });

                if (data?.videoUrl) {
                    setNewPost(prev => ({
                        ...prev,
                        videos: [...(prev.videos || []), data.videoUrl]
                    }));
                }
            } catch (err) {
                console.error('Video upload error:', err);
                toast.error(err.message || `Failed to upload ${file.name}`);
            } finally {
                setVideoUploads(prev => prev.filter(u => u.id !== uploadId));
            }
        }
    };

    const inferUrlMediaKind = (url) => {
        const lower = url.toLowerCase();
        if (lower.includes('/video/upload/') || /\.(mp4|webm|ogg|mov|m4v|avi|mkv)(\?|#|$)/i.test(lower)) {
            return 'video';
        }
        return 'image';
    };

    const handleAddMediaUrl = async () => {
        const trimmed = mediaUrlInput.trim();
        if (!trimmed || resolvingUrl) return;

        if (!/^https?:\/\/.+/i.test(trimmed)) {
            toast.error('Please enter a valid http/https photo or video URL.');
            return;
        }

        let targetType = mediaUrlType;
        let finalUrl = trimmed;

        try {
            const parsed = new URL(trimmed);
            const videoEmbedMatch = parsed.pathname.match(/^\/(?:user\/|admin\/)?v\/([A-Za-z0-9_-]+)\/?$/);
            const imageEmbedMatch = parsed.pathname.match(/^\/(?:user\/|admin\/)?i\/([A-Za-z0-9_-]+)\/?$/);

            if (videoEmbedMatch) {
                setResolvingUrl(true);
                const res = await fetch(`${API_BASE_URL}/api/video/resolve/${encodeURIComponent(videoEmbedMatch[1])}`);
                const data = await res.json();
                if (!res.ok || !data?.videoUrl) {
                    toast.error(data?.message || 'Could not resolve video link.');
                    return;
                }
                finalUrl = data.videoUrl;
                targetType = 'video';
            } else if (imageEmbedMatch) {
                setResolvingUrl(true);
                const res = await fetch(`${API_BASE_URL}/api/image/resolve/${encodeURIComponent(imageEmbedMatch[1])}`);
                const data = await res.json();
                if (!res.ok || !data?.imageUrl) {
                    toast.error(data?.message || 'Could not resolve image link.');
                    return;
                }
                finalUrl = data.imageUrl;
                targetType = 'image';
            }
        } catch (err) {
            console.error('Media URL resolution error:', err);
            toast.error('Failed to resolve media link.');
            return;
        } finally {
            setResolvingUrl(false);
        }

        if (targetType === 'auto') {
            targetType = inferUrlMediaKind(finalUrl);
        }

        if (targetType === 'video') {
            if (currentVideos.length >= MAX_VIDEOS) {
                toast.error(`Maximum ${MAX_VIDEOS} videos allowed.`);
                return;
            }
            if (currentVideos.includes(finalUrl)) {
                toast.info('This video is already attached.');
                return;
            }
            setNewPost(prev => ({ ...prev, videos: [...(prev.videos || []), finalUrl] }));
        } else {
            if (currentImages.length >= MAX_IMAGES) {
                toast.error(`Maximum ${MAX_IMAGES} images allowed.`);
                return;
            }
            if (currentImages.includes(finalUrl)) {
                toast.info('This photo is already attached.');
                return;
            }
            setNewPost(prev => ({ ...prev, images: [...(prev.images || []), finalUrl] }));
        }

        setMediaUrlInput('');
        setMediaUrlType('auto');
        setShowMediaUrlInput(false);
    };

    const removeImage = (idx) => {
        setNewPost(prev => ({
            ...prev,
            images: (prev.images || []).filter((_, i) => i !== idx)
        }));
    };

    const removeVideo = (idx) => {
        setNewPost(prev => ({
            ...prev,
            videos: (prev.videos || []).filter((_, i) => i !== idx)
        }));
    };

    return (
        <div className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border border-gray-200/70 dark:border-gray-800 animate-in fade-in zoom-in duration-200 transition-colors">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">
                            {editingPost ? 'Edit Discussion' : 'Start a Discussion'}
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            Share local updates, photos, videos, or tag verified UrbanSetu properties with @
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isPosting || isUploadingMedia}
                        className="p-2 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors disabled:opacity-40"
                        aria-label="Close modal"
                    >
                        <FaTimes />
                    </button>
                </div>

                {/* Scrollable Body */}
                <form
                    ref={formScrollRef}
                    onSubmit={onSubmit}
                    className="p-6 space-y-4 overflow-y-auto flex-1"
                >
                    {/* Title */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Title <span className="text-red-500">*</span>
                            </label>
                            <span className="text-[11px] text-gray-400">
                                {(newPost.title || '').length}/150
                            </span>
                        </div>
                        <input
                            type="text"
                            maxLength={150}
                            value={newPost.title}
                            onChange={(e) => setNewPost(prev => ({ ...prev, title: e.target.value }))}
                            className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                            placeholder="What's happening in your neighborhood?"
                            required
                        />
                    </div>

                    {/* Category, City, Neighborhood */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Category
                            </label>
                            <select
                                value={newPost.category}
                                onChange={(e) => setNewPost(prev => ({ ...prev, category: e.target.value }))}
                                className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                            >
                                {categories.filter(c => c.id !== 'All' && c.id !== 'Reported').map(cat => (
                                    <option key={cat.id} value={cat.id}>{cat.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                City
                            </label>
                            <div className="relative">
                                <FaMapMarkerAlt className="absolute left-3 top-1/2 -translate-y-1/2 text-red-400 text-xs" />
                                <input
                                    type="text"
                                    value={newPost.location?.city || ''}
                                    onChange={(e) => setNewPost(prev => ({
                                        ...prev,
                                        location: { ...(prev.location || {}), city: e.target.value }
                                    }))}
                                    className="w-full pl-8 pr-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                                    placeholder="e.g. Mumbai"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Neighborhood / Area
                            </label>
                            <input
                                type="text"
                                value={newPost.location?.neighborhood || ''}
                                onChange={(e) => setNewPost(prev => ({
                                    ...prev,
                                    location: { ...(prev.location || {}), neighborhood: e.target.value }
                                }))}
                                className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                                placeholder="e.g. Bandra West"
                            />
                        </div>
                    </div>

                    {/* Content */}
                    <div className="relative">
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                Content <span className="text-red-500">*</span>
                            </label>
                            <span className="text-[11px] text-gray-400">
                                {(newPost.content || '').length}/5000 · Use @ to mention a property
                            </span>
                        </div>
                        <div ref={contentBoxRef} className="relative">
                            <textarea
                                maxLength={5000}
                                value={newPost.content}
                                onChange={(e) => handleInputChange(e, 'post')}
                                className="w-full px-4 py-3 pr-10 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none h-32 resize-y bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm"
                                placeholder="Share details, ask neighbors, or use @ to link a property..."
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowEmojiPicker(prev => ({
                                    show: prev.type === 'post' ? !prev.show : true,
                                    type: 'post',
                                    id: 'new-post'
                                }))}
                                className="absolute right-2.5 bottom-2.5 p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-full transition-all"
                                title="Add Emoji"
                            >
                                <FaSmile className="text-lg" />
                            </button>
                        </div>
                    </div>

                    {/* Portal Floating Overlays (@ Mentions & Emoji Picker) so they are never clipped by modal header or scroll area */}
                    {isMentionOpen && popoverCoords && (() => {
                        const mentionsNode = renderMentionsPanel('!static !m-0 w-72 max-w-full');
                        if (!mentionsNode) return null;
                        return createPortal(
                            <div
                                style={{
                                    position: 'fixed',
                                    left: `${Math.min(popoverCoords.left, window.innerWidth - Math.min(288, popoverCoords.maxWidth) - 12)}px`,
                                    ...(popoverCoords.top !== null ? { top: `${popoverCoords.top}px` } : { bottom: `${popoverCoords.bottom}px` }),
                                    maxWidth: `${popoverCoords.maxWidth}px`,
                                    maxHeight: `${popoverCoords.maxHeight}px`,
                                    zIndex: 120
                                }}
                                className="shadow-2xl rounded-xl overflow-hidden"
                            >
                                {mentionsNode}
                            </div>,
                            document.body
                        );
                    })()}

                    {isEmojiOpen && popoverCoords && createPortal(
                        <div
                            style={{
                                position: 'fixed',
                                right: `${popoverCoords.right}px`,
                                ...(popoverCoords.top !== null ? { top: `${popoverCoords.top}px` } : { bottom: `${popoverCoords.bottom}px` }),
                                maxWidth: `${popoverCoords.maxWidth}px`,
                                zIndex: 120
                            }}
                            className="shadow-2xl animate-fade-in bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden"
                        >
                            <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-700 px-3 py-2 border-b border-gray-100 dark:border-gray-600">
                                <span className="text-xs font-semibold text-gray-500 dark:text-gray-300">Pick an emoji</span>
                                <button
                                    type="button"
                                    onClick={() => setShowEmojiPicker({ show: false, type: null, id: null })}
                                    className="text-gray-400 hover:text-red-500 transition-colors"
                                >
                                    <FaTimes size={12} />
                                </button>
                            </div>
                            <EmojiPicker
                                onEmojiClick={(emojiData) => handleEmojiClick(emojiData, 'post', 'new-post')}
                                width={Math.min(300, popoverCoords.maxWidth)}
                                height={Math.min(320, Math.max(220, popoverCoords.maxHeight - 36))}
                                theme={document.documentElement.classList.contains('dark') ? 'dark' : 'light'}
                                searchDisabled={false}
                                skinTonesDisabled
                                previewConfig={{ showPreview: false }}
                            />
                        </div>,
                        document.body
                    )}

                    {/* Tags Input */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                                <FaTag className="text-xs text-blue-500" />
                                Tags <span className="text-xs font-normal text-gray-400">(optional, up to {MAX_TAGS})</span>
                            </label>
                        </div>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ',') {
                                        e.preventDefault();
                                        handleAddTag();
                                    }
                                }}
                                placeholder="e.g. MetroUpdate, RentLock, Maintenance"
                                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs sm:text-sm"
                            />
                            <button
                                type="button"
                                onClick={handleAddTag}
                                disabled={!tagInput.trim() || currentTags.length >= MAX_TAGS}
                                className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 border border-gray-200 dark:border-gray-700 text-xs font-bold transition-colors disabled:opacity-40 inline-flex items-center gap-1"
                            >
                                <FaPlus className="text-[10px]" /> Add
                            </button>
                        </div>
                        {currentTags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {currentTags.map((tag, idx) => (
                                    <span
                                        key={idx}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800 text-xs font-semibold"
                                    >
                                        #{tag}
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveTag(idx)}
                                            className="hover:text-red-500 transition-colors"
                                            title="Remove tag"
                                        >
                                            <FaTimes className="text-[10px]" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Media Upload Section (Photos & Videos -> Cloudinary) */}
                    <div className="rounded-2xl border border-gray-200/80 dark:border-gray-700/80 bg-gray-50/70 dark:bg-gray-800/40 p-4 space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <FaCloudUploadAlt className="text-blue-500 text-base" />
                                <span className="text-sm font-bold text-gray-800 dark:text-white">
                                    Photos &amp; Videos
                                </span>
                                <span className="text-[11px] text-gray-400">
                                    (Images {currentImages.length}/{MAX_IMAGES} · Videos {currentVideos.length}/{MAX_VIDEOS})
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    ref={imageInputRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={handleImageFilesSelected}
                                    disabled={currentImages.length >= MAX_IMAGES}
                                />
                                <input
                                    ref={videoInputRef}
                                    type="file"
                                    accept="video/*"
                                    multiple
                                    className="hidden"
                                    onChange={handleVideoFilesSelected}
                                    disabled={currentVideos.length >= MAX_VIDEOS}
                                />
                                <button
                                    type="button"
                                    onClick={() => imageInputRef.current?.click()}
                                    disabled={currentImages.length >= MAX_IMAGES}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors disabled:opacity-40 shadow-sm"
                                >
                                    <FaImage className="text-[11px]" /> Upload Photos
                                </button>
                                <button
                                    type="button"
                                    onClick={() => videoInputRef.current?.click()}
                                    disabled={currentVideos.length >= MAX_VIDEOS}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors disabled:opacity-40 shadow-sm"
                                >
                                    <FaVideo className="text-[11px]" /> Upload Video
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowMediaUrlInput(prev => !prev)}
                                    disabled={currentImages.length >= MAX_IMAGES && currentVideos.length >= MAX_VIDEOS}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 text-xs font-semibold transition-colors disabled:opacity-40"
                                    title="Add photo or video URL"
                                >
                                    <FaLink className="text-[10px]" /> URL
                                </button>
                            </div>
                        </div>

                        {showMediaUrlInput && (
                            <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                    value={mediaUrlType}
                                    onChange={(e) => setMediaUrlType(e.target.value)}
                                    aria-label="Media URL type"
                                    className="px-2.5 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs font-semibold text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 shrink-0"
                                >
                                    <option value="auto">Auto Detect</option>
                                    <option value="image">Photo URL</option>
                                    <option value="video">Video URL</option>
                                </select>
                                <input
                                    type="url"
                                    value={mediaUrlInput}
                                    onChange={(e) => setMediaUrlInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAddMediaUrl();
                                        }
                                    }}
                                    placeholder="Paste image/video URL (e.g. .jpg, .mp4, or UrbanSetu /v/ or /i/ link)"
                                    className="flex-1 px-3 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddMediaUrl}
                                    disabled={resolvingUrl || !mediaUrlInput.trim()}
                                    className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
                                >
                                    {resolvingUrl ? (
                                        <>
                                            <UrbanSetuSpinner size="xs" isBright={true} /> Adding...
                                        </>
                                    ) : (
                                        'Add'
                                    )}
                                </button>
                            </div>
                        )}

                        {/* Active Cloudinary Upload Progress Bars */}
                        {(imageUploads.length > 0 || videoUploads.length > 0) && (
                            <div className="space-y-2">
                                {imageUploads.map((item) => (
                                    <div key={item.id} className="bg-white dark:bg-gray-900 rounded-xl p-2.5 border border-blue-100 dark:border-blue-900/40">
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="truncate font-medium text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                                                <UrbanSetuSpinner size="xs" /> Uploading photo: {item.name}
                                            </span>
                                            <span className="font-bold text-blue-600 dark:text-blue-400 ml-2 shrink-0">
                                                {item.progress}%
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-200"
                                                style={{ width: `${item.progress}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                                {videoUploads.map((item) => (
                                    <div key={item.id} className="bg-white dark:bg-gray-900 rounded-xl p-2.5 border border-indigo-100 dark:border-indigo-900/40">
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="truncate font-medium text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                                                <UrbanSetuSpinner size="xs" /> Uploading video to cloud: {item.name}
                                            </span>
                                            <span className="font-bold text-indigo-600 dark:text-indigo-400 ml-2 shrink-0">
                                                {item.progress}%
                                            </span>
                                        </div>
                                        <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 transition-all duration-200"
                                                style={{ width: `${item.progress}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Uploaded Image Thumbnails */}
                        {currentImages.length > 0 && (
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                                {currentImages.map((url, idx) => (
                                    <div key={idx} className="relative">
                                        <ImageMessageBubble
                                            imageUrl={url}
                                            alt={`Upload ${idx + 1}`}
                                            onClick={() => onPreviewImage && onPreviewImage(currentImages, idx)}
                                            className="relative group w-full"
                                            innerClassName="relative w-full aspect-square rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-900 cursor-pointer border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-all flex items-center justify-center"
                                            mediaClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                        />
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeImage(idx);
                                            }}
                                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-600/95 hover:bg-red-700 text-white flex items-center justify-center shadow-md z-20"
                                            title="Remove photo"
                                        >
                                            <FaTimes className="text-[10px]" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Uploaded Video Previews */}
                        {currentVideos.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {currentVideos.map((url, idx) => (
                                    <div key={idx} className="relative">
                                        <VideoMessageBubble
                                            videoUrl={url}
                                            onClick={() => onPreviewVideo && onPreviewVideo(currentVideos, idx)}
                                            className="relative group w-full"
                                            innerClassName="relative w-full aspect-video rounded-xl overflow-hidden bg-black cursor-pointer border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-all flex items-center justify-center"
                                            mediaClassName="w-full h-full object-cover"
                                        />
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                removeVideo(idx);
                                            }}
                                            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-600/95 hover:bg-red-700 text-white flex items-center justify-center shadow-md z-20"
                                            title="Remove video"
                                        >
                                            <FaTimes className="text-[10px]" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Footer Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                        <span className="text-xs text-gray-400">
                            {isUploadingMedia ? 'Please wait for media uploads to finish...' : 'Max 10MB/photo · 100MB/video'}
                        </span>
                        <div className="flex items-center gap-2 ml-auto">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isPosting || isUploadingMedia}
                                className="px-5 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isPosting || isUploadingMedia}
                                className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:shadow-lg hover:shadow-blue-500/25 transition-all text-sm font-bold disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-w-[150px]"
                            >
                                {isPosting ? (
                                    <>
                                        <UrbanSetuSpinner size="sm" isBright={true} />
                                        <span>{editingPost ? 'Saving...' : 'Posting...'}</span>
                                    </>
                                ) : isUploadingMedia ? (
                                    <>
                                        <UrbanSetuSpinner size="sm" isBright={true} />
                                        <span>Uploading...</span>
                                    </>
                                ) : (
                                    editingPost ? 'Save Changes' : 'Post Discussion'
                                )}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
