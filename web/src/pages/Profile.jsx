import React, { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { isMobileDevice } from '../utils/mobileUtils';
import { FaEdit, FaUpload, FaUser, FaEnvelope, FaPhone, FaKey, FaTrash, FaSignOutAlt, FaHome, FaTrophy, FaCalendarAlt, FaHeart, FaEye, FaCrown, FaTimes, FaCheck, FaStar, FaRoute, FaUserFriends, FaCreditCard, FaShieldAlt, FaTools, FaTruck, FaExclamationTriangle, FaCloudUploadAlt, FaClipboardList, FaMobileAlt, FaBookOpen, FaQuestionCircle, FaChartLine, FaInfoCircle, FaCog, FaFileContract, FaGavel, FaMoneyCheckAlt, FaUserTie, FaHeadset, FaMapSigns, FaAward, FaRegGem, FaDove, FaHandshake, FaFire, FaCopy, FaFilm, FaPlay, FaChevronRight } from "react-icons/fa";
import { motion, AnimatePresence } from 'framer-motion';
import UserAvatar from "../components/UserAvatar";
import EncryptedText from "../components/ui/EncryptedText";
import UrbanSetuSpinner from "../components/UrbanSetuSpinner";
import ContactSupportWrapper from "../components/ContactSupportWrapper";
import SetuCoinCard from "../components/SetuCoins/SetuCoinCard";
import AdminCoinCard from "../components/SetuCoins/AdminCoinCard";
import CoinHistory from "../components/SetuCoins/CoinHistory";
import RecaptchaWidget from "../components/RecaptchaWidget";
import SocialSharePanel from "../components/SocialSharePanel";
import { authenticatedFetch, createAuthenticatedFetchOptions } from '../utils/csrf';
import {
  updateUserStart,
  updateUserSuccess,
  updateUserFailure,
  deleteUserStart,
  deleteUserSuccess,
  deleteUserFailure,
  signoutUserStart,
  signoutUserSuccess,
  signoutUserFailure,
} from "../redux/user/userSlice";

import { useWishlist } from "../WishlistContext";
import { toast } from 'react-toastify';
import { persistor } from '../redux/store';
import { reconnectSocket } from '../utils/socket';
import { socket } from '../utils/socket';
import defaultAvatars from '../assets/avatars'; // Assume this is an array of avatar image URLs
import avataaarsSchema from '../data/dicebear-avataaars-schema.json';

import { usePageTitle } from '../hooks/usePageTitle';
import { useSignout } from '../hooks/useSignout';
import { useSeasonalTheme, useAllSeasonalThemes } from "../hooks/useSeasonalTheme.jsx";
import ThemeDetailModal from "../components/ThemeDetailModal";
import BlockchainTrustInfoModal from "../components/BlockchainTrustInfoModal";

const THEME_DECORATIONS = {
  'santa-hat': { icon: '🎅', animate: 'animate-wiggle', size: 'text-2xl', pos: '-top-3 -right-2' },
  'party-hat': { icon: '🎉', animate: 'animate-wiggle', size: 'text-2xl', pos: '-top-4 -right-2' },
  'kite': { icon: '🪁', animate: 'animate-sway', size: 'text-2xl', pos: '-top-4 -right-3' },
  'flag': {
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600" className="w-full h-full rounded-sm shadow-sm overflow-hidden inline-block align-middle" style={{ width: '1.2em', height: '0.8em', verticalAlign: 'middle' }}>
        <path fill="#FF9933" d="M0 0h900v200H0z" />
        <path fill="#FFF" d="M0 200h900v200H0z" />
        <path fill="#138808" d="M0 400h900v200H0z" />
        <g transform="translate(450 300)">
          <circle r="92.5" fill="none" stroke="#000080" strokeWidth="15" />
          <circle r="16" fill="#000080" />
          <g id="d">
            <g id="c">
              <g id="b">
                <g id="a" fill="#000080">
                  <path d="M0-92.5L5.5-8.5l-11 0z" />
                </g>
                <use href="#a" transform="rotate(15)" />
              </g>
              <use href="#b" transform="rotate(30)" />
            </g>
            <use href="#c" transform="rotate(60)" />
          </g>
          <use href="#d" transform="rotate(120)" />
          <use href="#d" transform="rotate(240)" />
        </g>
      </svg>
    ),
    animate: 'animate-flag-wave',
    size: 'text-2xl',
    pos: '-top-3 -right-2'
  },
  'heart': { icon: '❤️', animate: 'animate-grow-shrink', size: 'text-xl', pos: '-top-3 -right-2' },
  'pumpkin': { icon: '🎃', animate: 'animate-bounce', size: 'text-xl', pos: '-top-3 -right-2' },
  'colors': { icon: '🎨', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'mango': { icon: '🥭', animate: 'animate-wiggle-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'moon': { icon: '🌙', animate: 'animate-pulse', size: 'text-xl', pos: '-top-3 -right-2' },
  'bow': { icon: '🏹', animate: 'animate-pulse -rotate-45', size: 'text-xl', pos: '-top-3 -right-2' },
  'rakhi': { icon: '🧵', animate: 'animate-wiggle', size: 'text-xl', pos: '-top-3 -right-2' },
  'modak': { icon: '🥟', animate: 'animate-bounce', size: 'text-xl', pos: '-top-3 -right-2' },
  'flower': { icon: '🌺', animate: 'animate-spin', size: 'text-xl', pos: '-top-3 -right-2', style: { animationDuration: '8s' } },
  'marigold': { icon: '🌼', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'diya': { icon: '🪔', animate: 'animate-flicker', size: 'text-2xl', pos: '-top-3 -right-2' },
  'snow-cap': { icon: '❄️', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'clover': { icon: '☘️', animate: 'animate-wiggle', size: 'text-xl', pos: '-top-3 -right-2' },
  'leaf': { icon: '🌱', animate: 'animate-grow-shrink', size: 'text-xl', pos: '-top-3 -right-2' },
  'glasses': { icon: '👓', animate: 'animate-wiggle-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'turkey': { icon: '🦃', animate: 'animate-bounce', size: 'text-xl', pos: '-top-3 -right-2' },
  'dragon': { icon: '🐉', animate: 'animate-sway', size: 'text-xl', pos: '-top-3 -right-2' },
  'trident': { icon: '🔱', animate: 'animate-pulse', size: 'text-xl', pos: '-top-3 -right-2' },
  'mace': { icon: '🙏', animate: 'animate-wiggle', size: 'text-xl', pos: '-top-3 -right-2' },
  'cross': { icon: '✝️', animate: 'animate-pulse', size: 'text-xl', pos: '-top-3 -right-2' },
  'egg': { icon: '🥚', animate: 'animate-bounce', size: 'text-xl', pos: '-top-3 -right-2' },
  'lantern': { icon: '🕌', animate: 'animate-flicker', size: 'text-xl', pos: '-top-3 -right-2' },
  'chariot': { icon: '🎡', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'flute': { icon: '🪈', animate: 'animate-wiggle', size: 'text-xl', pos: '-top-3 -right-2' },
  'torch': { icon: '🔥', animate: 'animate-flicker', size: 'text-2xl', pos: '-top-3 -right-2' },
  'atom': { icon: '⚛️', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'lotus': { icon: '🪷', animate: 'animate-grow-shrink', size: 'text-xl', pos: '-top-3 -right-2' },
  'book': { icon: '📚', animate: 'animate-wiggle-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'balloon': { icon: '🎈', animate: 'animate-fly', size: 'text-2xl', pos: '-top-3 -right-2' },
  'building': { icon: '🏗️', animate: '', size: 'text-xl', pos: '-top-3 -right-2' },
  'rocket': { icon: '🚀', animate: 'animate-fly', size: 'text-2xl', pos: '-top-3 -right-2' },
  'bonfire': { icon: '🔥', animate: 'animate-flicker', size: 'text-2xl', pos: '-top-3 -right-2' },
  'peace': { icon: '🕉️', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'harvest': { icon: '🌾', animate: 'animate-sway', size: 'text-xl', pos: '-top-3 -right-2' },
  'tie': { icon: '👔', animate: '', size: 'text-xl', pos: '-top-3 -right-2' },
  'khanda': { icon: '☬', animate: 'animate-pulse', size: 'text-xl', pos: '-top-3 -right-2' },
  'gudi': { icon: '🪁', animate: 'animate-sway', size: 'text-2xl', pos: '-top-4 -right-3' },
  'sun': { icon: '☀️', animate: 'animate-spin-slow', size: 'text-xl', pos: '-top-3 -right-2' },
  'venus': { icon: '👩', animate: 'animate-pulse', size: 'text-xl', pos: '-top-3 -right-2' },
  'caduceus': { icon: '⚕️', animate: 'animate-pulse', size: 'text-xl', pos: '-top-3 -right-2' },
};
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Custom keyframe animations to be added to CSS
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
`;

// At the top, add the full list of DiceBear styles and a master filter list:
const dicebearStyles = [
  { key: 'adventurer', label: 'Adventurer' },
  { key: 'adventurer-neutral', label: 'Adventurer Neutral' },
  { key: 'avataaars', label: 'Avataaars' },
  { key: 'avataaars-neutral', label: 'Avataaars Neutral' },
  { key: 'big-ears', label: 'Big Ears' },
  { key: 'big-ears-neutral', label: 'Big Ears Neutral' },
  { key: 'big-smile', label: 'Big Smile' },
  { key: 'bottts', label: 'Bottts' },
  { key: 'bottts-neutral', label: 'Bottts Neutral' },
  { key: 'croodles', label: 'Croodles' },
  { key: 'croodles-neutral', label: 'Croodles Neutral' },
  { key: 'dylan', label: 'Dylan' },
  { key: 'fun-emoji', label: 'Fun Emoji' },
  { key: 'glass', label: 'Glass' },
  { key: 'icons', label: 'Icons' },
  { key: 'identicon', label: 'Identicon' },
  { key: 'initials', label: 'Initials' },
  { key: 'lorelei', label: 'Lorelei' },
  { key: 'lorelei-neutral', label: 'Lorelei Neutral' },
  { key: 'micah', label: 'Micah' },
  { key: 'miniavs', label: 'Miniavs' },
  { key: 'notionists', label: 'Notionists' },
  { key: 'notionists-neutral', label: 'Notionists Neutral' },
  { key: 'open-peeps', label: 'Open Peeps' },
  { key: 'personas', label: 'Personas' },
  { key: 'pixel-art', label: 'Pixel Art' },
  { key: 'pixel-art-neutral', label: 'Pixel Art Neutral' },
  { key: 'rings', label: 'Rings' },
  { key: 'shapes', label: 'Shapes' },
  { key: 'thumbs', label: 'Thumbs' },
];

// Master filter list (union of all known DiceBear filters, including multi-selects)
const dicebearMasterFilters = [
  { key: 'seed', type: 'string', label: 'Seed' },
  { key: 'flip', type: 'boolean', label: 'Flip' },
  { key: 'rotate', type: 'number', label: 'Rotate', min: 0, max: 360 },
  { key: 'scale', type: 'number', label: 'Scale', min: 0, max: 200 },
  { key: 'radius', type: 'number', label: 'Radius', min: 0, max: 50 },
  { key: 'backgroundColor', type: 'array', itemType: 'color', label: 'Background Color (comma separated hex)' },
  { key: 'backgroundType', type: 'array', options: ['solid', 'gradientLinear'], label: 'Background Type (multi)' },
  { key: 'backgroundRotation', type: 'array', itemType: 'number', label: 'Background Rotation (comma separated numbers)' },
  { key: 'translateX', type: 'number', label: 'Translate X', min: -100, max: 100 },
  { key: 'translateY', type: 'number', label: 'Translate Y', min: -100, max: 100 },
  { key: 'clip', type: 'boolean', label: 'Clip' },
  { key: 'randomizeIds', type: 'boolean', label: 'Randomize IDs' },
  // Example multi-selects (add more as needed)
  { key: 'accessories', type: 'array', label: 'Accessories (multi)' },
  { key: 'hair', type: 'array', label: 'Hair (multi)' },
  { key: 'eyes', type: 'array', label: 'Eyes (multi)' },
  { key: 'mouth', type: 'array', label: 'Mouth (multi)' },
  { key: 'nose', type: 'array', label: 'Nose (multi)' },
  { key: 'beard', type: 'array', label: 'Beard (multi)' },
  { key: 'mustache', type: 'array', label: 'Mustache (multi)' },
  { key: 'top', type: 'array', label: 'Top (multi)' },
  { key: 'skinColor', type: 'array', itemType: 'color', label: 'Skin Color (comma separated hex)' },
  { key: 'facialHair', type: 'array', label: 'Facial Hair (multi)' },
  { key: 'clothing', type: 'array', label: 'Clothing (multi)' },
  { key: 'clothesColor', type: 'array', itemType: 'color', label: 'Clothes Color (comma separated hex)' },
  { key: 'hatColor', type: 'array', itemType: 'color', label: 'Hat Color (comma separated hex)' },
  { key: 'hairColor', type: 'array', itemType: 'color', label: 'Hair Color (comma separated hex)' },
  { key: 'facialHairColor', type: 'array', itemType: 'color', label: 'Facial Hair Color (comma separated hex)' },
  // Example single-value enums (add more as needed)
  { key: 'style', type: 'string', label: 'Style (enum)' },
  // Example probabilities
  { key: 'beardProbability', type: 'number', label: 'Beard Probability', min: 0, max: 100 },
  { key: 'mustacheProbability', type: 'number', label: 'Mustache Probability', min: 0, max: 100 },
  { key: 'facialHairProbability', type: 'number', label: 'Facial Hair Probability', min: 0, max: 100 },
  { key: 'accessoriesProbability', type: 'number', label: 'Accessories Probability', min: 0, max: 100 },
  { key: 'topProbability', type: 'number', label: 'Top Probability', min: 0, max: 100 },
  // Add more as needed from all schemas
];

// Only show these filters in this order:
const allowedFilters = [
  'style',
  'seed',
  'flip',
  'rotate',
];

// Helper for color swatch option (improved for dropdowns)
const renderColorOption = (color) => (
  <option key={color} value={color} style={{ backgroundColor: `#${color}`, color: '#000' }}>
    {color}
  </option>
);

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

// Gamification Badge Details
const BADGE_DETAILS = {
  'Elite Resident': {
    description: 'Awarded for maintaining a 6-month rent payment streak. You are a pillar of the UrbanSetu community!',
    icon: <FaRegGem />,
    color: 'text-purple-500',
    bgColor: 'bg-purple-100',
    darkBgColor: 'dark:bg-purple-900/30'
  },
  'Perfect Payer': {
    description: 'The ultimate honor! Awarded for a 12-month perfect payment streak without a single day of delay.',
    icon: <FaHandshake />,
    color: 'text-green-500',
    bgColor: 'bg-green-100',
    darkBgColor: 'dark:bg-green-900/30'
  },
  'Early Bird': {
    description: 'Awarded for paying your rent at least 3 days before the due date. Proactive and responsible!',
    icon: <FaDove />,
    color: 'text-blue-500',
    bgColor: 'bg-blue-100',
    darkBgColor: 'dark:bg-blue-900/30'
  },
  'Trusted Tenant': {
    description: 'Verified tenant with a high trust score from multiple landlords and completed identity verification.',
    icon: <FaShieldAlt />,
    color: 'text-indigo-500',
    bgColor: 'bg-indigo-100',
    darkBgColor: 'dark:bg-indigo-900/30'
  },
  'Service Pro': {
    description: 'Awarded for maintaining your property in excellent condition and reporting issues proactively.',
    icon: <FaTools />,
    color: 'text-orange-500',
    bgColor: 'bg-orange-100',
    darkBgColor: 'dark:bg-orange-900/30'
  },
  'House Proud': {
    description: 'Recognized for contributing to the community and participating in neighborhood initiatives.',
    icon: <FaHome />,
    color: 'text-pink-500',
    bgColor: 'bg-pink-100',
    darkBgColor: 'dark:bg-pink-900/30'
  }
};

const BadgeDetailModal = ({ badge, isOpen, onClose }) => {
  if (!badge) return null;
  const details = BADGE_DETAILS[badge] || {
    description: 'An achievement recognizing your contributions to the community.',
    icon: <FaAward />,
    color: 'text-gray-500',
    bgColor: 'bg-gray-100',
    darkBgColor: 'dark:bg-gray-700'
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8 max-w-sm w-full text-center overflow-hidden border border-white/10"
          >
            {/* Background Accent */}
            <div className={`absolute top-0 left-0 w-full h-2 ${details.bgColor} dark:${details.darkBgColor}`} />

            <div className={`w-20 h-20 mx-auto rounded-full ${details.bgColor} ${details.darkBgColor} flex items-center justify-center text-4xl mb-6 shadow-inner`}>
              <span className={details.color}>{details.icon}</span>
            </div>

            <h3 className="text-2xl font-black text-gray-800 dark:text-white mb-3">
              {badge}
            </h3>

            <p className="text-gray-600 dark:text-gray-300 leading-relaxed mb-8">
              {details.description}
            </p>

            <button
              onClick={onClose}
              className={`w-full py-4 rounded-2xl font-bold text-white shadow-lg transition-transform active:scale-95 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700`}
            >
              Great, thanks!
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

const ProfileInfoTile = ({ icon, iconBg, label, children, className = '' }) => (
  <div className={`rounded-xl border border-gray-200/80 dark:border-gray-700/70 bg-gray-50/70 dark:bg-gray-900/40 p-3.5 hover:border-blue-300/70 dark:hover:border-blue-700/60 transition-colors ${className}`}>
    <div className="flex items-start gap-3">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-0.5">{label}</p>
        <div className="text-sm font-medium text-gray-800 dark:text-gray-100 break-words leading-snug">
          {children}
        </div>
      </div>
    </div>
  </div>
);

const ProfileActionTile = ({ to, onClick, icon, iconBg, label }) => {
  const tileClass = "group flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border border-gray-200/80 dark:border-gray-700/70 bg-gray-50/60 dark:bg-gray-900/35 hover:bg-white dark:hover:bg-gray-700/50 hover:border-blue-300/80 dark:hover:border-blue-600/60 hover:shadow-sm transition-all duration-200 text-left w-full min-h-[56px]";
  const inner = (
    <>
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${iconBg}`}>
        {icon}
      </div>
      <span className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-100 leading-tight flex-1 min-w-0 break-words">
        {label}
      </span>
      <FaChevronRight className="w-3 h-3 text-gray-400 dark:text-gray-500 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all shrink-0 hidden sm:block" />
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={tileClass}>
        {inner}
      </button>
    );
  }
  return (
    <Link to={to} className={tileClass}>
      {inner}
    </Link>
  );
};

export default function Profile() {
  const theme = useSeasonalTheme();
  const allThemes = useAllSeasonalThemes();
  // Set page title
  usePageTitle("My Profile - Account Settings");

  const { currentUser, error } = useSelector((state) => state.user);

  const { wishlist } = useWishlist();
  const { signout, isSigningOut } = useSignout();
  const dispatch = useDispatch();
  const [formData, setFormData] = useState({ avatar: currentUser?.avatar || "" });
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [updateError, setUpdateError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [userStats, setUserStats] = useState({
    listings: 0,
    appointments: 0,
    wishlist: 0,
    watchlist: 0,
    reviews: 0,
    receivedReviews: 0,
    referrals: 0,
    payments: 0,
    contracts: 0,
    loans: 0,
    conversations: 0,
    calls: 0,
    forumPosts: 0,
    routes: 0,
    calculations: 0,
    coinBalance: 0
  });
  const [emailError, setEmailError] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showUpdatePasswordModal, setShowUpdatePasswordModal] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const updatePasswordRef = useRef(null);
  const [updatePassword, setUpdatePassword] = useState("");
  const [updatePasswordError, setUpdatePasswordError] = useState("");

  // Real-time validation states
  const [emailValidation, setEmailValidation] = useState({ loading: false, message: "", available: null });
  const [mobileValidation, setMobileValidation] = useState({ loading: false, message: "", available: null });
  const [emailDebounceTimer, setEmailDebounceTimer] = useState(null);
  const [mobileDebounceTimer, setMobileDebounceTimer] = useState(null);
  const [originalEmail, setOriginalEmail] = useState("");
  const [originalMobile, setOriginalMobile] = useState("");

  // Email verification OTP states
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [emailEditMode, setEmailEditMode] = useState(false);

  // OTP field ref for focus
  const otpInputRef = useRef(null);

  // Timer states for resend OTP
  const [resendTimer, setResendTimer] = useState(0);
  const [canResend, setCanResend] = useState(true);

  // Profile email OTP reCAPTCHA states
  const [profileRecaptchaToken, setProfileRecaptchaToken] = useState(null);
  const [profileRecaptchaError, setProfileRecaptchaError] = useState("");
  const [showProfileRecaptcha, setShowProfileRecaptcha] = useState(false);
  const [profileRequiresCaptcha, setProfileRequiresCaptcha] = useState(false);
  const [profileRecaptchaKey, setProfileRecaptchaKey] = useState(0);
  const profileRecaptchaRef = useRef(null);

  // Animation states
  const [isVisible, setIsVisible] = useState(false);
  const [statsAnimated, setStatsAnimated] = useState(false);

  const navigate = useNavigate();
  const [showThemeInfo, setShowThemeInfo] = useState(false);
  const [showBlockchainInfo, setShowBlockchainInfo] = useState(false);

  // SetuCoins State
  const [coinData, setCoinData] = useState({ balance: 0, streak: 0, expiryDate: null, frozenCoins: 0, rank: null, badges: [], referralCode: null, loading: true, error: null });
  const [showCoinHistory, setShowCoinHistory] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [historyRefreshTrigger, setHistoryRefreshTrigger] = useState(0);
  const [selectedBadge, setSelectedBadge] = useState(null);
  const [showBadgeModal, setShowBadgeModal] = useState(false);
  const [referralCodeCopied, setReferralCodeCopied] = useState(false);
  const [flashbackStatus, setFlashbackStatus] = useState({ available: false, year: null, route: null, isAdmin: false });
  const [walletConnecting, setWalletConnecting] = useState(false);
  const [walletDisconnecting, setWalletDisconnecting] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [dicebearAvatar, setDicebearAvatar] = useState({
    style: 'avataaars',
    filters: {},
  });

  // Handle mobile state updates
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Autofocus update password when modal opens (Desktop only)
  useEffect(() => {
    if (showUpdatePasswordModal && !isMobile && updatePasswordRef.current) {
      setTimeout(() => updatePasswordRef.current?.focus(), 100);
    }
  }, [showUpdatePasswordModal, isMobile]);

  // Fetch SetuCoins Balance
  useEffect(() => {
    const fetchCoins = async () => {
      if (!currentUser) return;
      try {
        // We use the authenticatedFetch helper if possible, or standard fetch
        const res = await authenticatedFetch(`${API_BASE_URL}/api/coins/balance`);
        const data = await res.json();
        if (data.success) {
          setCoinData({
            balance: data.setuCoinsBalance || 0,
            streak: data.currentStreak || 0,
            expiryDate: data.coinsExpiryDate || null,
            frozenCoins: data.frozenCoins || 0,
            rank: data.rank || null,
            badges: data.badges || [],
            referralCode: data.referralCode || null,
            loading: false,
            error: null
          });
        } else {
          setCoinData(prev => ({ ...prev, loading: false, error: data.message || 'Failed to fetch' }));
        }
      } catch (e) {
        console.error("Error fetching SetuCoins:", e);
        setCoinData(prev => ({ ...prev, loading: false, error: 'Connection error' }));
      }
    };
    fetchCoins();
  }, [currentUser, historyRefreshTrigger]); // Added historyRefreshTrigger as a dependency to allow retries

  // Check seasonal Year in Review (Flashback) availability (Dec 20 - Jan 15)
  useEffect(() => {
    let isMounted = true;
    const fetchFlashbackStatus = async () => {
      if (!currentUser) return;
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/year-in-review/status`);
        if (!res.ok) return;
        const data = await res.json();
        if (isMounted && data?.available && data?.route) {
          setFlashbackStatus({
            available: true,
            year: data.year,
            route: data.route,
            isAdmin: Boolean(data.isAdmin)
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

  const getBadgeIcon = (badge) => {
    return BADGE_DETAILS[badge]?.icon || <FaAward className="text-gray-400" />;
  };

  const renderBadges = (badges) => {
    if (!badges || badges.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-2 items-center justify-center sm:justify-start">
        {badges.map((badge, idx) => (
          <span
            key={idx}
            onClick={() => {
              setSelectedBadge(badge);
              setShowBadgeModal(true);
            }}
            className="flex items-center gap-1.5 text-[11px] bg-white dark:bg-gray-700 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-600 font-bold shadow-sm hover:scale-105 hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
            title={`View Achievement: ${badge}`}
          >
            <span className="text-xs">{getBadgeIcon(badge)}</span>
            <span className="text-gray-700 dark:text-gray-200">{badge}</span>
          </span>
        ))}
      </div>
    );
  };

  // Hide My Appointments button in admin context
  const isAdminProfile = window.location.pathname.startsWith('/admin');
  const isAdmin = currentUser && (currentUser.role === 'admin' || currentUser.role === 'rootadmin');
  const isProfileIncomplete = currentUser && currentUser.role === 'user' && (!currentUser.gender || !currentUser.address || !currentUser.mobileNumber);

  // Add custom animations to head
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

  // Trigger stats animation when they change
  useEffect(() => {
    if (userStats.listings > 0 || userStats.appointments > 0 || userStats.wishlist > 0) {
      setStatsAnimated(true);
    }
  }, [userStats]);

  // Set original values when component mounts or user changes
  useEffect(() => {
    if (currentUser) {
      setOriginalEmail(currentUser.email || "");
      setOriginalMobile(currentUser.mobileNumber || "");
      // Pre-fill form data with current user details
      setFormData(prev => ({
        ...prev,
        username: currentUser.username || "",
        email: currentUser.email || "",
        mobileNumber: currentUser.mobileNumber || "",
        avatar: currentUser.avatar || prev.avatar || ""
      }));

      // Set initial email validation state to show green tick for current email
      if (currentUser.email) {
        setEmailValidation({ loading: false, message: "", available: true });
      }

      // Set initial mobile validation state to show green tick for current mobile
      if (currentUser.mobileNumber) {
        setMobileValidation({ loading: false, message: "", available: true });
      }
    }
  }, [currentUser]);

  // Fetch user stats
  useEffect(() => {
    if (currentUser) {
      fetchUserStats();
    }
  }, [currentUser]);

  // Update wishlist count when wishlist changes
  useEffect(() => {
    if (currentUser) {
      setUserStats(prev => ({
        ...prev,
        wishlist: wishlist.length
      }));
    }
  }, [wishlist, currentUser]);

  // Function to fetch watchlist count
  const fetchWatchlistCount = async () => {
    if (!currentUser?._id) return 0;
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/watchlist/user/${currentUser._id}`);
      if (res.ok) {
        const data = await res.json();
        return data.length || 0;
      }
    } catch (error) {
      console.error('Error fetching watchlist count:', error);
    }
    return 0;
  };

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

  // Cleanup debounce timers on unmount
  useEffect(() => {
    return () => {
      if (emailDebounceTimer) {
        clearTimeout(emailDebounceTimer);
      }
      if (mobileDebounceTimer) {
        clearTimeout(mobileDebounceTimer);
      }
    };
  }, [emailDebounceTimer, mobileDebounceTimer]);

  // Listen for storage changes to update email/phone visibility
  const [storageUpdateTrigger, setStorageUpdateTrigger] = useState(0);
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'showEmail' || e.key === 'showPhone' || e.key === 'timezone') {
        setStorageUpdateTrigger(prev => prev + 1);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    // Also listen for custom events (for same-tab updates)
    const handleCustomStorageChange = () => {
      setStorageUpdateTrigger(prev => prev + 1);
    };
    window.addEventListener('settingsUpdated', handleCustomStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('settingsUpdated', handleCustomStorageChange);
    };
  }, []);

  const PROFILE_PASSWORD_ATTEMPT_KEY = 'profileUpdatePwAttempts';

  const fetchUserStats = async () => {
    try {
      if (!currentUser) return;

      const summaryRes = await authenticatedFetch(`${API_BASE_URL}/api/user/summary/${currentUser._id}`);
      const summaryData = await summaryRes.json();

      if (summaryRes.ok && summaryData.success) {
        setUserStats(summaryData.counts);
      } else {
        console.error('Failed to fetch user summary:', summaryData.message);
      }
    } catch (error) {
      console.error('[fetchUserStats] Error fetching user stats:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.id]: e.target.value,
    });
  };

  // Email validation function
  const validateEmail = async (email) => {
    if (!email.trim()) {
      setEmailValidation({ loading: false, message: "", available: null });
      setEmailVerified(false);
      setOtpSent(false);
      setOtp("");
      return;
    }
    // Show format error if no @
    if (!email.includes('@')) {
      setEmailValidation({ loading: false, message: "Enter a valid email", available: false });
      setEmailVerified(false);
      setOtpSent(false);
      setOtp("");
      return;
    }
    // Skip validation if email hasn't changed
    if (email === originalEmail) {
      setEmailValidation({ loading: false, message: "", available: true });
      setEmailVerified(true);
      setOtpSent(false);
      setOtp("");
      return;
    }
    try {
      setEmailValidation({ loading: true, message: "", available: null });
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/check-email/${encodeURIComponent(email.trim())}`);
      const data = await res.json();

      if (data.available === false) {
        // Email already exists
        setEmailValidation({
          loading: false,
          message: "Email already exists. Please use a different one.",
          available: false
        });
        setEmailVerified(false);
        setOtpSent(false);
        setOtp("");
      } else {
        // Email is available, show blue tick and send OTP option
        setEmailValidation({
          loading: false,
          message: "Email is available. Click 'Send OTP' to verify.",
          available: true
        });
        setEmailVerified(false);
        setOtpSent(false);
        setOtp("");
      }
    } catch (error) {
      setEmailValidation({
        loading: false,
        message: "Error checking email availability",
        available: false
      });
      setEmailVerified(false);
      setOtpSent(false);
      setOtp("");
    }
  };

  // Mobile validation function
  const validateMobile = async (mobile) => {
    if (!mobile.trim()) {
      setMobileValidation({ loading: false, message: "", available: null });
      return;
    }
    // Show format error if not 10 digits
    if (!/^[0-9]{10}$/.test(mobile)) {
      setMobileValidation({ loading: false, message: "Enter a valid 10-digit mobile number", available: false });
      return;
    }
    // Skip validation if mobile hasn't changed
    if (mobile === originalMobile) {
      setMobileValidation({ loading: false, message: "", available: true });
      return;
    }
    try {
      setMobileValidation({ loading: true, message: "", available: null });
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/check-mobile/${encodeURIComponent(mobile.trim())}`);
      const data = await res.json();
      setMobileValidation({
        loading: false,
        message: data.message,
        available: data.available
      });
    } catch (error) {
      setMobileValidation({
        loading: false,
        message: "Error checking mobile availability",
        available: false
      });
    }
  };

  // Debounced email validation
  const debouncedEmailValidation = (email) => {
    if (emailDebounceTimer) {
      clearTimeout(emailDebounceTimer);
    }
    const timer = setTimeout(() => validateEmail(email), 300);
    setEmailDebounceTimer(timer);
  };

  // Debounced mobile validation
  const debouncedMobileValidation = (mobile) => {
    if (mobileDebounceTimer) {
      clearTimeout(mobileDebounceTimer);
    }
    const timer = setTimeout(() => validateMobile(mobile), 300);
    setMobileDebounceTimer(timer);
  };

  // Profile email OTP reCAPTCHA handlers
  const handleProfileRecaptchaVerify = (token) => {
    setProfileRecaptchaToken(token);
    setProfileRecaptchaError("");
    // Hide after a brief delay to show the tick
    setTimeout(() => setShowProfileRecaptcha(false), 1000);
  };

  const handleProfileRecaptchaExpire = () => {
    setProfileRecaptchaToken(null);
    setProfileRecaptchaError("reCAPTCHA expired. Please verify again.");
    setProfileRecaptchaKey((k) => k + 1);
    setShowProfileRecaptcha(true);
  };

  const handleProfileRecaptchaError = (error) => {
    setProfileRecaptchaToken(null);
    setProfileRecaptchaError("reCAPTCHA verification failed. Please try again.");
    setProfileRecaptchaKey((k) => k + 1);
    setShowProfileRecaptcha(true);
  };

  const resetProfileRecaptcha = () => {
    if (profileRecaptchaRef.current) {
      profileRecaptchaRef.current.reset();
    }
    setProfileRecaptchaToken(null);
    setProfileRecaptchaError("");
    setProfileRecaptchaKey((k) => k + 1);
  };

  // Send OTP for email verification
  const handleSendOTP = async () => {
    if (!formData.email) {
      setOtpError("Please enter an email address first");
      return;
    }

    if (!canResend) {
      return;
    }

    // Check if reCAPTCHA is required but not completed
    if (profileRequiresCaptcha && !profileRecaptchaToken) {
      setOtpError("Please complete the reCAPTCHA verification first");
      return;
    }

    setOtpLoading(true);
    setOtpError("");

    try {
      const requestBody = { email: formData.email.trim() };

      // Include reCAPTCHA token if required
      if (profileRequiresCaptcha && profileRecaptchaToken) {
        requestBody.recaptchaToken = profileRecaptchaToken;
      }

      const res = await authenticatedFetch(`${API_BASE_URL}/api/auth/send-profile-email-otp`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      const data = await res.json();

      if (data.success) {
        setOtpSent(true);
        toast.success("OTP sent successfully to your email");

        // Update validation message to show OTP sent status
        setEmailValidation({
          loading: false,

          available: true
        });

        // Reset reCAPTCHA after successful OTP send
        if (profileRequiresCaptcha) {
          resetProfileRecaptcha();
          setShowProfileRecaptcha(false);
          setProfileRequiresCaptcha(false);
        }

        // Start timer for resend
        setResendTimer(30); // 30 seconds
        setCanResend(false);

        // Focus on OTP field after a short delay
        setTimeout(() => {
          if (otpInputRef.current) {
            otpInputRef.current.focus();
          }
        }, 100);
      } else {
        // Handle reCAPTCHA requirements
        if (data.requiresCaptcha) {
          setProfileRequiresCaptcha(true);
          setShowProfileRecaptcha(true);
          setProfileRecaptchaError("reCAPTCHA verification is required due to multiple failed attempts or requests");
          // Avoid duplicate messaging in OTP error area
          setOtpError("");
        } else {
          setOtpError(data.message);
        }
      }
    } catch (error) {
      setOtpError("Failed to send OTP. Please try again.");
    } finally {
      setOtpLoading(false);
    }
  };

  // Verify OTP for email verification
  const handleVerifyOTP = async () => {
    if (!otp) {
      setOtpError("Please enter the OTP");
      return;
    }

    setVerifyLoading(true);
    setOtpError("");

    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.email.trim(),
          otp: otp.trim()
        }),
      });

      const data = await res.json();

      if (data.success) {
        setEmailVerified(true);
        toast.success("Email verified successfully!");
        setOtpSent(false);
        setOtp("");
        setEmailEditMode(false); // Make field uneditable after verification
        // Update validation message to show verification success
        setEmailValidation({
          loading: false,
          message: "Email verified successfully!",
          available: true
        });
      } else {
        // Handle reCAPTCHA requirements
        if (data.requiresCaptcha) {
          setProfileRequiresCaptcha(true);
          setShowProfileRecaptcha(true);
          setProfileRecaptchaError("reCAPTCHA verification is required due to multiple failed attempts or requests");
          // Avoid duplicate messaging in OTP error area
          setOtpError("");
        } else {
          setOtpError(data.message);
        }
      }
    } catch (error) {
      setOtpError("Failed to verify OTP. Please try again.");
    } finally {
      setVerifyLoading(false);
    }
  };

  // Enhanced handleChange with validation
  const handleChangeWithValidation = (e) => {
    const { id } = e.target;
    let { value } = e.target;

    // Ensure only digits for mobile number field
    if (id === 'mobileNumber') {
      value = value.replace(/[^0-9]/g, '');
    }

    setFormData({
      ...formData,
      [id]: value,
    });

    // Clear existing errors
    if (id === 'email') {
      setEmailError("");
    } else if (id === 'mobileNumber') {
      setMobileError("");
    }

    // Trigger validation
    if (id === 'email') {
      // If email is changed while in edit mode, reset verification state
      if (emailEditMode) {
        setEmailVerified(false);
        setOtpSent(false);
        setOtp("");
        // Don't set emailEditMode to false here - keep it editable
      }
      debouncedEmailValidation(value);
    } else if (id === 'mobileNumber') {
      debouncedMobileValidation(value);
    }
  };

  const onSubmitForm = async (e) => {
    e.preventDefault();
    setUpdateError("");
    setUpdateSuccess(false);
    setEmailError("");
    setMobileError("");

    // Check if email is provided
    if (!formData.email || !formData.email.trim()) {
      setEmailError("Please provide valid email id");
      return;
    }

    // Check validation status
    if (emailValidation.available === false) {
      setEmailError("Email already exists. Please use a different one.");
      return;
    }

    if (mobileValidation.available === false) {
      setMobileError("Mobile number already exists. Please use a different one.");
      return;
    }

    // Validate mobile number format
    if (!formData.mobileNumber || !/^[0-9]{10}$/.test(formData.mobileNumber)) {
      setMobileError("Please provide a valid 10-digit mobile number");
      return;
    }

    // Check if email needs verification (only if email changed)
    if (formData.email !== originalEmail && !emailVerified) {
      setEmailError("Please verify your new email with OTP before saving.");
      return;
    }

    // Show password modal for confirmation
    localStorage.removeItem(PROFILE_PASSWORD_ATTEMPT_KEY);
    setUpdatePassword("");
    setUpdatePasswordError("");
    setShowUpdatePasswordModal(true);
  };

  const handleConfirmUpdate = async () => {
    setUpdatePasswordError("");
    if (!updatePassword) {
      setUpdatePasswordError("Password is required");
      return;
    }

    setLoading(true);
    try {
      // Step 1: Verify password first
      const verifyRes = await authenticatedFetch(`${API_BASE_URL}/api/auth/verify-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password: updatePassword })
      });

      if (!verifyRes.ok) {
        let errorMsg = "Incorrect password";
        try {
          const errData = await verifyRes.json();
          if (errData.message) errorMsg = errData.message;
        } catch (e) { }

        // If status is NOT 401 (Unauthorized), it might be 400 (No password set) or 500 (Server Error)
        // In these cases, show the error but DO NOT increment the attempt counter or sign out the user.
        if (verifyRes.status !== 401) {
          setUpdatePasswordError(errorMsg);
          setLoading(false);
          return;
        }

        // Password verification failed (401 Unauthorized) only then we count attempts
        const previousAttempts = parseInt(localStorage.getItem(PROFILE_PASSWORD_ATTEMPT_KEY) || '0');
        const nextAttempts = previousAttempts + 1;
        localStorage.setItem(PROFILE_PASSWORD_ATTEMPT_KEY, String(nextAttempts));

        // Keep loading state during error handling, then set to false
        if (nextAttempts >= 3) {
          // Too many attempts - sign out (keep loading during signout process)
          localStorage.removeItem(PROFILE_PASSWORD_ATTEMPT_KEY);
          setShowUpdatePasswordModal(false);
          toast.error("Too many incorrect password attempts. You've been signed out for security.");
          dispatch(signoutUserStart());
          try {
            const signoutRes = await authenticatedFetch(`${API_BASE_URL}/api/auth/signout`);
            const signoutData = await signoutRes.json();
            if (signoutData.success === false) {
              dispatch(signoutUserFailure(signoutData.message));
            } else {
              dispatch(signoutUserSuccess(signoutData));
              if (persistor && persistor.purge) await persistor.purge();
              reconnectSocket();
              localStorage.removeItem('accessToken');
              document.cookie = 'access_token=; Max-Age=0; path=/; domain=' + window.location.hostname + '; secure; samesite=None';
            }
          } catch (err) {
            dispatch(signoutUserFailure(err.message));
          }
          setLoading(false);
          setTimeout(() => {
            navigate("/sign-in", { replace: true });
          }, 800);
          return;
        } else {
          // Show remaining attempts - keep modal open
          const remaining = 3 - nextAttempts;
          const attemptText = remaining === 1 ? 'attempt' : 'attempts';
          setUpdatePasswordError(`Incorrect password. ${remaining} ${attemptText} remaining.`);
          toast.error(`Incorrect password. ${remaining} ${attemptText} left.`);
          setLoading(false);
        }
        setUpdatePassword("");
        return;
      }

      // Step 2: Password verified - proceed with profile update
      dispatch(updateUserStart());
      const apiUrl = `${API_BASE_URL}/api/user/update/${currentUser._id}`;
      const res = await authenticatedFetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          avatar: formData.avatar === undefined ? "" : formData.avatar,
          password: updatePassword,
        }),
      });
      const data = await res.json();

      // Handle backend validation responses
      if (data.status === "email_exists") {
        toast.error("Email already registered. Please use a different one.");
        setEmailError("Email already registered. Please use a different one.");
        dispatch(updateUserFailure("Email already registered. Please use a different one."));
        setLoading(false);
        setUpdatePassword("");
        setUpdatePasswordError("Email already exists. Please change your email and try again.");
        // Keep modal open for retry
        return;
      }
      if (data.status === "mobile_exists") {
        toast.error("Mobile number already in use. Please choose another one.");
        setMobileError("Mobile number already in use. Please choose another one.");
        dispatch(updateUserFailure("Mobile number already in use. Please choose another one."));
        setLoading(false);
        setUpdatePassword("");
        setUpdatePasswordError("Mobile already exists. Please change your mobile number and try again.");
        // Keep modal open for retry
        return;
      }
      if (data.status === "mobile_invalid") {
        setMobileError("Please provide a valid 10-digit mobile number");
        dispatch(updateUserFailure("Please provide a valid 10-digit mobile number"));
        setLoading(false);
        setUpdatePassword("");
        setUpdatePasswordError("Invalid mobile number. Please fix and try again.");
        // Keep modal open for retry
        return;
      }
      if (data.status === "success") {
        // Ensure avatar is always a string (empty if deleted)
        // If mobile number changed, set isGeneratedMobile to false
        localStorage.removeItem(PROFILE_PASSWORD_ATTEMPT_KEY);

        // Check for profile completion bonus (20 SetuCoins)
        if (data.updatedUser?.gamification?.hasReceivedProfileCompletionBonus && !currentUser?.gamification?.hasReceivedProfileCompletionBonus) {
          toast.success("🎉 Congratulations! You earned 20 SetuCoins for completing your profile!");
        }

        // Trigger transaction history refresh
        setHistoryRefreshTrigger(prev => prev + 1);

        const updatedUser = {
          ...data.updatedUser,
          avatar: data.updatedUser.avatar || "",
          isGeneratedMobile: (data.updatedUser.mobileNumber && data.updatedUser.mobileNumber !== originalMobile)
            ? false
            : data.updatedUser.isGeneratedMobile
        };
        dispatch(updateUserSuccess(updatedUser));
        if (data.updatedUser.mobileNumber && data.updatedUser.mobileNumber !== originalMobile) {
          setOriginalMobile(data.updatedUser.mobileNumber);
        }

        // Emit socket event to notify other users about profile update

        // Add acknowledgment callback to see if event is sent successfully
        socket.emit('profileUpdated', {
          userId: updatedUser._id,
          username: updatedUser.username,
          avatar: updatedUser.avatar,
          mobileNumber: updatedUser.mobileNumber,
          email: updatedUser.email
        });

        setUpdateSuccess(true);
        setIsEditing(false);
        setLoading(false);
        setShowUpdatePasswordModal(false);
        setUpdatePassword("");
        toast.success("Profile Updated Successfully!!");
        setTimeout(() => {
          setUpdateSuccess(false);
        }, 3000);
        return;
      }
      // fallback for other errors
      if (data.success === false || data.status === "error") {
        const message = data.message || "Profile Update Failed!";
        setUpdateError(message);
        dispatch(updateUserFailure(message));
        setLoading(false);
        setUpdatePasswordError(message);
        setUpdatePassword("");
        // Keep modal open to allow retry
        return;
      }
      // If we reach here, it means we got an unexpected response
      setUpdateError("Profile Update Failed!");
      setUpdatePasswordError("Profile Update Failed!");
      setLoading(false);
      setUpdatePassword("");
      // Keep modal open for retry
      return;
    } catch (error) {

      setUpdateError("Profile Update Failed!");
      dispatch(updateUserFailure(error.message));
      setLoading(false);
      setUpdatePasswordError(error.message || "Network error");
      setUpdatePassword("");
      // Keep modal open for retry
    }
  };

  const handleShowListings = () => {
    // Redirect to appropriate listings page based on user role
    if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'rootadmin')) {
      navigate("/admin/my-listings");
    } else {
      navigate("/user/my-listings");
    }
  };

  const formatDate = (dateString) => {
    // Ensure we depend on storageUpdateTrigger (implied by component re-render)
    const _ = storageUpdateTrigger;
    const timezone = localStorage.getItem('timezone') || Intl.DateTimeFormat().resolvedOptions().timeZone;
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: timezone
      });
    } catch (e) {
      // Fallback in case of invalid timezone
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }
  };

  // Add this useEffect to initialize formData when entering edit mode
  useEffect(() => {
    if (isEditing && currentUser) {
      setFormData({
        username: currentUser.username || '',
        email: currentUser.email || '',
        mobileNumber: currentUser.mobileNumber ? String(currentUser.mobileNumber) : '',
        address: currentUser.address || '',
        gender: currentUser.gender || '',
        avatar: currentUser.avatar || "",
      });

      // Trigger validation for current values
      if (currentUser.email) {
        validateEmail(currentUser.email);
      }
      if (currentUser.mobileNumber) {
        validateMobile(currentUser.mobileNumber);
      }
    }
  }, [isEditing, currentUser]);

  useEffect(() => {
    // Fetch latest user data on mount if logged in
    async function fetchLatestUser() {
      if (currentUser && currentUser._id) {
        try {

          const res = await authenticatedFetch(`${API_BASE_URL}/api/user/id/${currentUser._id}`);
          if (res.ok) {
            const user = await res.json();

            dispatch({ type: 'user/signInSuccess', payload: user });
          } else {
            console.error("[fetchLatestUser] Failed to fetch user");
          }
        } catch (err) {
          console.error("[fetchLatestUser] Error:", err);
        }
      }
    }
    fetchLatestUser();
  }, []);

  // Fallback render if profile data is missing or incomplete
  if (!currentUser || !currentUser.username || !currentUser.email) {
    return <div className="text-center text-red-600 mt-10">Profile data is missing or could not be loaded. Please refresh or sign in again.</div>;
  }
  // Loader: Only show full-page spinner if not editing
  if (loading && !isEditing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-purple-50/50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 px-4">
        <div className="text-center">
          <div className="relative flex justify-center">
            <UrbanSetuSpinner size="xl" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse">
              <FaUser className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="mt-4 text-gray-600 dark:text-gray-300 font-medium animate-pulse">Loading profile...</p>
        </div>
      </div>
    );
  }

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select an image file');
      return;
    }

    // Validate file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('File size must be less than 5MB');
      return;
    }

    setUploadingAvatar(true);
    setAvatarError('');

    try {
      const uploadFormData = new FormData();
      uploadFormData.append('image', file);

      const res = await authenticatedFetch(`${API_BASE_URL}/api/upload/image`, {
        method: 'POST',
        body: uploadFormData,
      });

      const data = await res.json();

      if (res.ok) {
        // Update the avatar with the uploaded image URL
        setFormData(prev => ({ ...prev, avatar: data.imageUrl }));
        toast.success('Avatar uploaded successfully!');
      } else {
        setAvatarError(data.message || 'Upload failed');
        toast.error(data.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Avatar upload error:', error);
      setAvatarError('Upload failed. Please try again.');
      toast.error('Upload failed. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const buildDicebearUrl = () => {
    const base = `https://api.dicebear.com/9.x/${dicebearAvatar.style}/svg`;
    const params = Object.entries(dicebearAvatar.filters)
      .filter(([k, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => {
        if (Array.isArray(v)) return `${k}=${v.join(',')}`;
        if (typeof v === 'boolean') return `${k}=${v}`;
        return `${k}=${encodeURIComponent(v)}`;
      })
      .join('&');
    return params ? `${base}?${params}` : base;
  };

  const handleConnectWallet = async () => {
    const provider =
      window.ethereum?.providers?.find((p) => p.isMetaMask && !p.isBraveWallet) ||
      window.ethereum?.providers?.find((p) => p.isMetaMask) ||
      window.ethereum;

    if (!provider) {
      toast.error("MetaMask or compatible Web3 wallet not found. Please install a wallet extension.");
      window.open('https://metamask.io/download/', '_blank');
      return;
    }

    let stage = 'connect';
    try {
      setWalletConnecting(true);

      // 1. Check existing unlocked/authorized accounts first, otherwise request permission
      let accounts = await provider.request({ method: 'eth_accounts' }).catch(() => []);
      if (!accounts || accounts.length === 0) {
        accounts = await provider.request({ method: 'eth_requestAccounts' });
      }
      const walletAddress = accounts?.[0];
      if (!walletAddress) {
        toast.error("No MetaMask wallet account selected. Please unlock MetaMask and try again.");
        return;
      }

      // Detect active network
      let detectedNetwork = 'polygon';
      try {
        const chainId = await provider.request({ method: 'eth_chainId' });
        if (chainId === '0x1' || chainId === '0xaa36a7' || chainId === '0x5') {
          detectedNetwork = 'ethereum';
        }
      } catch {
        // Fallback to default polygon label
      }

      // 2. Sign a message to prove cryptographic ownership
      stage = 'sign';
      const message = `Welcome to UrbanSetu! Sign this message to link your account (${currentUser._id}) to this wallet: ${walletAddress.toLowerCase()}`;
      let signature;
      try {
        signature = await provider.request({
          method: 'personal_sign',
          params: [message, walletAddress],
        });
      } catch (signError) {
        // Some injected wallet versions expect hex-encoded UTF-8 data for personal_sign (-32602)
        if (signError?.code === -32602) {
          const hexMessage =
            '0x' +
            Array.from(new TextEncoder().encode(message))
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('');
          signature = await provider.request({
            method: 'personal_sign',
            params: [hexMessage, walletAddress],
          });
        } else {
          throw signError;
        }
      }

      // 3. Send to backend for signature verification & persistence
      stage = 'verify';
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/link-wallet`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          walletAddress,
          signature,
          message,
          network: detectedNetwork
        })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        toast.success("Blockchain Wallet linked successfully!");
        dispatch(updateUserSuccess(data.user));
      } else {
        toast.error(data.message || "Failed to link wallet");
      }
    } catch (error) {
      if (error?.code === 4001) {
        console.warn("MetaMask request cancelled by user or wallet locked:", error.message);
        if (stage === 'connect') {
          toast.error("MetaMask wallet request was cancelled or MetaMask is locked. Please unlock MetaMask and approve the connection.");
        } else {
          toast.error("MetaMask wallet signature request was cancelled. Please approve the signature to link your wallet.");
        }
      } else if (error?.code === -32002) {
        toast.info("MetaMask wallet request is already pending. Check your MetaMask extension icon or open MetaMask tab.");
      } else {
        console.error("Wallet Connection Error:", error);
        toast.error("MetaMask wallet connection failed. Please ensure your wallet extension is unlocked and try again.");
      }
    } finally {
      setWalletConnecting(false);
    }
  };

  const handleDisconnectWallet = async () => {
    try {
      setWalletDisconnecting(true);
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/unlink-wallet`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || "Blockchain Wallet disconnected.");
        dispatch(updateUserSuccess(data.user));
      } else {
        toast.error(data.message || "Failed to disconnect wallet");
      }
    } catch (error) {
      console.error("Wallet Disconnect Error:", error);
      toast.error("Failed to disconnect wallet.");
    } finally {
      setWalletDisconnecting(false);
    }
  };

  const showEmail = localStorage.getItem('showEmail') === 'true';
  const showPhone = localStorage.getItem('showPhone') === 'true';
  let visibleCount = 2; // Gender and Address are always visible
  if (showEmail) visibleCount++;
  if (showPhone) visibleCount++;

  return (
    <div className="bg-gradient-to-br from-slate-50 via-blue-50/40 to-purple-50/50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 min-h-screen py-5 sm:py-8 px-3 sm:px-6 lg:px-8 transition-colors duration-300 overflow-x-clip">
      {/* Signout Loading Modal */}
      {isSigningOut && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-4 max-w-sm w-full">
            <UrbanSetuSpinner size="lg" />
            <p className="text-lg font-semibold text-gray-800 dark:text-gray-200">Signing out...</p>
          </div>
        </div>
      )}
      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Header / Profile Card */}
        <section className={`bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm overflow-hidden transition-all duration-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'}`}>
          {/* Subtle Cover Accent Strip */}
          <div className="h-20 sm:h-24 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 relative overflow-hidden">
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_20%_50%,white_0%,transparent_55%),radial-gradient(circle_at_85%_20%,white_0%,transparent_45%)]" />
          </div>

          <div className="px-4 sm:px-6 lg:px-8 pb-5 sm:pb-7">
            {/* Avatar + Name + Primary Actions */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 mb-5">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3.5 sm:gap-5 min-w-0">
                {/* Avatar */}
                <div className="relative shrink-0 self-start">
                  <div className="rounded-full p-1 bg-white dark:bg-gray-800 shadow-lg ring-1 ring-gray-200/80 dark:ring-gray-700">
                    <UserAvatar
                      user={currentUser}
                      size="h-20 w-20 sm:h-24 sm:w-24"
                      textSize="text-2xl sm:text-3xl"
                    />
                  </div>
                  {currentUser.role === 'admin' && (
                    <div className="absolute bottom-0 right-0 bg-blue-600 text-white rounded-full p-1.5 sm:p-2 shadow-md ring-2 ring-white dark:ring-gray-800 z-20" title="Admin">
                      <FaCrown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </div>
                  )}
                  {currentUser.isDefaultAdmin && (
                    <div className="absolute bottom-0 right-0 bg-red-600 text-white rounded-full p-1.5 sm:p-2 shadow-md ring-2 ring-white dark:ring-gray-800 z-20" title="Default Admin">
                      <FaCrown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    </div>
                  )}
                </div>

                {/* Name, Role, Badges & Member Date */}
                <div className="min-w-0 sm:pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight break-words leading-tight">
                      <EncryptedText text={currentUser.username} />
                    </h1>
                    {theme?.logoDecoration && THEME_DECORATIONS[theme.logoDecoration] && (
                      <span
                        className="text-xl sm:text-2xl drop-shadow-sm cursor-pointer hover:scale-110 transition-transform"
                        style={THEME_DECORATIONS[theme.logoDecoration].style || {}}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowThemeInfo(true);
                        }}
                        title={theme.name}
                      >
                        {THEME_DECORATIONS[theme.logoDecoration].icon}
                      </span>
                    )}
                    {theme?.icon && !theme?.logoDecoration && (
                      <span
                        className="text-xl sm:text-2xl drop-shadow-sm cursor-pointer hover:scale-110 transition-transform"
                        title={theme.name}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setShowThemeInfo(true);
                        }}
                      >
                        {theme.icon}
                      </span>
                    )}
                    {currentUser.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 text-xs px-2.5 py-0.5 rounded-full font-semibold">
                        <FaCrown className="w-2.5 h-2.5" />
                        Admin
                      </span>
                    )}
                    {currentUser.isDefaultAdmin && (
                      <span className="inline-flex items-center gap-1 bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800/60 text-xs px-2.5 py-0.5 rounded-full font-semibold">
                        <FaCrown className="w-2.5 h-2.5" />
                        Default Admin
                      </span>
                    )}
                    {currentUser.role === 'user' && (
                      <span className="inline-flex items-center bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 text-xs px-2.5 py-0.5 rounded-full font-semibold">
                        User
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 flex items-center gap-1.5">
                    <FaCalendarAlt className="w-3 h-3 shrink-0" />
                    <span>Member since {formatDate(currentUser.createdAt)}</span>
                  </p>

                  {/* Badges / Streak */}
                  {((coinData.badges.length > 0 || currentUser.gamification?.badges?.length > 0) || (currentUser.role === 'user' && currentUser.gamification?.currentStreak > 0)) && (
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {renderBadges(coinData.badges.length > 0 ? coinData.badges : currentUser.gamification?.badges)}
                      {currentUser.role === 'user' && currentUser.gamification?.currentStreak > 0 && !(coinData.badges.length > 0 || currentUser.gamification?.badges?.length > 0) && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-orange-700 dark:text-orange-300 font-semibold bg-orange-50 dark:bg-orange-900/30 px-2.5 py-0.5 rounded-full border border-orange-200 dark:border-orange-800/60">
                          <FaFire className="w-3 h-3" /> {currentUser.gamification.currentStreak} Mo Streak
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons (Desktop + Mobile unified) */}
              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 sm:pb-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm min-h-[42px] ${
                    !isEditing && isProfileIncomplete
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : isEditing
                        ? 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-600'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white'
                  }`}
                >
                  {isEditing ? <FaTimes className="w-3.5 h-3.5" /> : <FaEdit className="w-3.5 h-3.5" />}
                  {isEditing ? 'Cancel Edit' : (isProfileIncomplete ? 'Complete Profile' : 'Edit Profile')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate((currentUser.role === 'admin' || currentUser.role === 'rootadmin') ? '/admin/settings' : '/user/settings')}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/60 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors min-h-[42px]"
                  title="Account Settings"
                  aria-label="Account Settings"
                >
                  <FaCog className="w-4 h-4" />
                  <span className="hidden md:inline">Settings</span>
                </button>
              </div>
            </div>

            {/* Profile Completion Alert */}
            {isProfileIncomplete && (
              <div className="mb-4 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-900/25 px-4 py-3 flex items-start gap-2.5">
                <FaExclamationTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-300 font-medium">
                  Complete your profile & earn 20 SetuCoins to unlock rewards!
                </p>
              </div>
            )}

            {/* Contact & Identity Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {showEmail && (
                <ProfileInfoTile
                  icon={<FaEnvelope className="w-4 h-4" />}
                  iconBg="bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                  label="Email"
                >
                  <span className="break-all">{currentUser.email}</span>
                </ProfileInfoTile>
              )}

              {showPhone && (
                <ProfileInfoTile
                  icon={<FaPhone className="w-4 h-4" />}
                  iconBg="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
                  label="Mobile"
                >
                  <span>
                    {currentUser.mobileNumber && currentUser.mobileNumber !== "0000000000"
                      ? `+91 ${currentUser.mobileNumber.slice(0, 5)} ${currentUser.mobileNumber.slice(5)}`
                      : "Not provided"}
                  </span>
                  {currentUser.isGeneratedMobile && (
                    <span className="text-[11px] font-normal text-gray-500 dark:text-gray-400 block mt-0.5">
                      (Generated for Google signup)
                    </span>
                  )}
                </ProfileInfoTile>
              )}

              <ProfileInfoTile
                icon={<FaUser className="w-4 h-4" />}
                iconBg="bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
                label="Gender"
                className={visibleCount === 2 ? 'sm:col-span-2' : ''}
              >
                <span className="capitalize">{currentUser.gender || "Not provided"}</span>
              </ProfileInfoTile>

              <ProfileInfoTile
                icon={<FaHome className="w-4 h-4" />}
                iconBg="bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400"
                label="Address"
                className={visibleCount <= 3 ? 'sm:col-span-2' : ''}
              >
                <span>{currentUser.address || "Not provided"}</span>
              </ProfileInfoTile>
            </div>

            {/* Unified Referral Hub (Non-Admin) */}
            {!isAdmin && (
              <div className="mb-3 rounded-xl border border-amber-200/80 dark:border-amber-700/50 bg-gradient-to-br from-amber-50/80 via-white to-indigo-50/60 dark:from-amber-950/25 dark:via-gray-900/60 dark:to-indigo-950/25 p-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <FaStar className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        Referral Program
                      </p>
                      <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 mt-0.5 leading-relaxed">
                        Invite friends to <span className="font-semibold text-gray-900 dark:text-white">UrbanSetu</span> and earn <span className="font-semibold text-amber-700 dark:text-amber-300">100 SetuCoins</span> — they get <span className="font-semibold text-amber-700 dark:text-amber-300">50 coins</span> too.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    {(coinData.loading || coinData.referralCode || coinData.error) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (coinData.error) {
                            setCoinData(prev => ({ ...prev, loading: true, error: null }));
                            setHistoryRefreshTrigger(prev => prev + 1);
                            return;
                          }
                          if (coinData.loading || !coinData.referralCode) return;
                          navigator.clipboard.writeText(coinData.referralCode);
                          setReferralCodeCopied(true);
                          setTimeout(() => setReferralCodeCopied(false), 2000);
                        }}
                        title={coinData.loading ? "Loading referral code..." : coinData.error ? "Click to retry" : "Click to copy referral code"}
                        className={`inline-flex items-center justify-between sm:justify-center gap-3 px-3.5 py-2 rounded-xl border text-left transition-colors min-h-[42px] ${
                          coinData.error
                            ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                            : 'border-amber-300/80 dark:border-amber-700/60 bg-white/90 dark:bg-gray-800/90 hover:bg-amber-50 dark:hover:bg-amber-900/30 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {coinData.loading ? (
                          <span className="inline-flex items-center gap-2 text-xs font-semibold">
                            <UrbanSetuSpinner size="xs" />
                            Loading code...
                          </span>
                        ) : coinData.error ? (
                          <span className="text-xs font-semibold">{coinData.error} • Retry</span>
                        ) : (
                          <>
                            <span className="font-mono text-sm font-black tracking-[0.22em]">{coinData.referralCode}</span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                              {referralCodeCopied ? <><FaCheck className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" /> Copied</> : <><FaCopy className="w-2.5 h-2.5" /> Copy</>}
                            </span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowReferralModal(true)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition-colors shadow-sm whitespace-nowrap min-h-[42px]"
                    >
                      <FaUserFriends className="w-3.5 h-3.5" />
                      Refer Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Blockchain Trust Layer */}
            <div className="rounded-xl p-4 border border-indigo-200/70 dark:border-indigo-800/50 bg-indigo-50/60 dark:bg-indigo-950/25">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0">
                    <FaShieldAlt className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">Blockchain Trust Layer</p>
                      <button
                        type="button"
                        onClick={() => setShowBlockchainInfo(true)}
                        className="text-indigo-500 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-200 transition-colors p-0.5 rounded-full"
                        title="What is Blockchain Trust Layer? Learn end-to-end details"
                        aria-label="Learn about Blockchain Trust Layer"
                      >
                        <FaInfoCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                      {currentUser.blockchain?.walletAddress
                        ? `Linked: ${currentUser.blockchain.walletAddress.slice(0, 6)}...${currentUser.blockchain.walletAddress.slice(-4)}`
                        : "Secure your identity on-chain"}
                    </h4>
                  </div>
                </div>

                {!currentUser.blockchain?.walletAddress ? (
                  <button
                    type="button"
                    onClick={handleConnectWallet}
                    disabled={walletConnecting}
                    className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-sm w-full sm:w-auto disabled:opacity-60 disabled:cursor-not-allowed min-h-[40px]"
                  >
                    {walletConnecting ? (
                      <>
                        <UrbanSetuSpinner size="xs" isBright={true} />
                        <span>Connecting...</span>
                      </>
                    ) : (
                      <>
                        <FaHandshake className="w-4 h-4" /> Connect Wallet
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap justify-start sm:justify-end">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 dark:bg-emerald-900/35 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50 rounded-xl text-xs font-semibold">
                      <FaCheck className="w-3 h-3" /> Verified on {currentUser.blockchain.network === 'ethereum' ? 'Ethereum' : 'Polygon'}
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnectWallet}
                      disabled={walletDisconnecting}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-900/25 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/50 rounded-xl text-xs font-semibold transition-colors disabled:opacity-60"
                      title="Unlink wallet from this account"
                    >
                      {walletDisconnecting ? (
                        <>
                          <UrbanSetuSpinner size="xs" />
                          <span>Disconnecting...</span>
                        </>
                      ) : (
                        <>
                          <FaTimes className="w-3 h-3" /> Disconnect
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {currentUser.blockchain?.walletAddress && (
                <div className="mt-3 pt-3 border-t border-indigo-200/60 dark:border-indigo-800/40 flex items-center gap-3">
                  <span className="text-[11px] text-gray-500 dark:text-gray-400 uppercase font-bold shrink-0">Trust Score</span>
                  <div className="h-2 flex-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-700"
                      style={{ width: `${currentUser.blockchain.trustScore || 0}%` }}
                    />
                  </div>
                  <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 shrink-0">{currentUser.blockchain.trustScore || 0}/100</span>
                </div>
              )}
            </div>

            {/* Year in Review (Flashback) Card — visible Dec 20 through Jan 15 when unlocked */}
            {flashbackStatus.available && flashbackStatus.route && (
              <div
                onClick={() => navigate(flashbackStatus.route)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(flashbackStatus.route);
                  }
                }}
                className="mt-3 relative overflow-hidden bg-gradient-to-r from-indigo-600/10 via-purple-600/10 to-pink-600/10 dark:from-indigo-900/35 dark:via-purple-900/30 dark:to-pink-900/25 rounded-xl p-4 border border-purple-200/80 dark:border-purple-700/60 hover:border-purple-400 dark:hover:border-purple-500 transition-all cursor-pointer group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0">
                      <FaFilm className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                        ✨ UrbanSetu {flashbackStatus.year} Flashback
                      </p>
                      <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                        {flashbackStatus.isAdmin
                          ? `Your ${flashbackStatus.year} Leadership Recap is ready`
                          : `Your ${flashbackStatus.year} Year in Review is ready`}
                      </h4>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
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
                    className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-sm w-full sm:w-auto whitespace-nowrap min-h-[40px]"
                  >
                    <FaPlay className="text-[10px]" /> Watch Recap
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Edit Profile Form */}
        {isEditing && (
          <section className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6 lg:p-8">
            <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-gray-100 dark:border-gray-700/70">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FaEdit className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white leading-tight">
                    Edit Profile Information
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Update your avatar, contact info, and address</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setEmailVerified(false);
                  setOtpSent(false);
                  setOtp("");
                  setOtpError("");
                  setResendTimer(0);
                  setCanResend(true);
                }}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                aria-label="Close edit form"
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={onSubmitForm} className="space-y-6">
              <div className="flex flex-col items-start mb-6 w-full">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-4 flex items-center self-start">
                  <FaUser className="w-4 h-4 mr-2 text-blue-500" />
                  Select Avatar
                </label>
                <div className="flex flex-col items-center w-full">
                  <div className="mb-2 relative group">
                    <UserAvatar
                      user={{ ...currentUser, avatar: formData.avatar }}
                      size="w-24 h-24"
                      textSize="text-2xl"
                    />
                    {/* Tooltip */}
                    <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2.5 py-1 text-[10px] text-white bg-blue-600/90 dark:bg-blue-600/95 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-50 shadow-md scale-95 group-hover:scale-100 font-semibold tracking-wide">
                      Avatar Preview
                    </span>
                  </div>
                  {isEditing && (
                    <>
                      <div className="flex flex-wrap gap-2 justify-center mt-2">
                        {defaultAvatars.map((url, idx) => (
                          <div key={url} className="relative group">
                            <button
                              type="button"
                              onClick={() => setFormData({ ...formData, avatar: url })}
                              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 transition-all duration-200 hover:scale-105 ${formData.avatar === url ? 'border-blue-600 ring-2 ring-blue-500/30 shadow-md scale-105' : 'border-gray-300 dark:border-gray-600 hover:border-blue-400'} focus:outline-none focus:ring-2 focus:ring-blue-400`}
                            >
                              <img
                                src={url}
                                alt={`Avatar ${idx + 1}`}
                                className="w-full h-full rounded-full object-cover"
                              />
                            </button>
                            {/* Tooltip */}
                            <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 text-[10px] text-white bg-gray-900/90 dark:bg-gray-700/90 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-50 shadow-md scale-95 group-hover:scale-100 font-medium">
                              Use Avatar {idx + 1}
                            </span>
                          </div>
                        ))}
                        <div className="relative group">
                          <label className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-blue-300 dark:border-blue-700/60 flex items-center justify-center cursor-pointer bg-blue-50/80 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-all duration-200 hover:scale-105 hover:border-blue-500 ${uploadingAvatar ? 'opacity-50 cursor-not-allowed' : ''}`}>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleAvatarUpload}
                              disabled={uploadingAvatar}
                            />
                            {uploadingAvatar ? (
                              <UrbanSetuSpinner size="sm" />
                            ) : (
                              <FaUpload className="text-blue-600 dark:text-blue-400 w-4 h-4" />
                            )}
                          </label>
                          {/* Tooltip */}
                          <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 text-[10px] text-white bg-blue-600/95 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-50 shadow-md scale-95 group-hover:scale-100 font-medium">
                            Upload Custom Image
                          </span>
                        </div>
                        <div className="relative group">
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, avatar: "" })}
                            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 border-red-300 dark:border-red-800/70 flex items-center justify-center bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 transition-all duration-200 hover:scale-105 hover:border-red-500"
                          >
                            <FaTrash className="text-red-500 dark:text-red-400 w-4 h-4" />
                          </button>
                          {/* Tooltip */}
                          <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 text-[10px] text-white bg-red-600/95 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-50 shadow-md scale-95 group-hover:scale-100 font-medium">
                            Remove Avatar
                          </span>
                        </div>
                      </div>
                    
                    {/* DiceBear Avatar Customization */}
                    <div className="mt-5 w-full flex flex-col items-center bg-gray-50/80 dark:bg-gray-900/40 p-4 sm:p-5 rounded-2xl border border-gray-200/80 dark:border-gray-700/70 max-w-2xl mx-auto">
                      <div className="font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center gap-1.5 self-start text-base">
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                        Or create a custom DiceBear avatar:
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                        {/* Style Selector */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 capitalize">Style</label>
                          <select
                            className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            value={dicebearAvatar.style}
                            onChange={e => {
                              setDicebearAvatar({ style: e.target.value, filters: {} });
                            }}
                          >
                            {dicebearStyles.map(style => (
                              <option key={style.key} value={style.key}>{style.label}</option>
                            ))}
                          </select>
                        </div>

                        {/* Seed Input */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 capitalize">Seed (Name/Word)</label>
                          <input
                            type="text"
                            className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            value={dicebearAvatar.filters.seed || ''}
                            onChange={e => setDicebearAvatar(prev => ({ ...prev, filters: { ...prev.filters, seed: e.target.value } }))}
                            placeholder="e.g. John, robot, flower..."
                          />
                        </div>

                        {/* Rotate Input */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 capitalize">Rotate (Degrees)</label>
                          <input
                            type="number"
                            className="w-full border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white p-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                            value={dicebearAvatar.filters.rotate ?? avataaarsSchema.properties.rotate.default ?? ''}
                            min={avataaarsSchema.properties.rotate.minimum}
                            max={avataaarsSchema.properties.rotate.maximum}
                            onChange={e => setDicebearAvatar(prev => ({ ...prev, filters: { ...prev.filters, rotate: e.target.value === '' ? undefined : Number(e.target.value) } }))}
                            placeholder="0-360"
                          />
                        </div>

                        {/* Flip Card / Checkbox */}
                        <div className="flex flex-col gap-1.5">
                          <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 capitalize">Mirror Image</label>
                          <label className="flex items-center justify-between border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white p-2.5 rounded-xl cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-650 transition-all select-none h-[46px]">
                            <span className="text-sm text-gray-600 dark:text-gray-300">Flip horizontally</span>
                            <input
                              type="checkbox"
                              checked={!!dicebearAvatar.filters.flip}
                              onChange={e => setDicebearAvatar(prev => ({ ...prev, filters: { ...prev.filters, flip: e.target.checked } }))}
                              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>

                      {/* Preview and Save Button */}
                      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-6 pt-6 border-t border-gray-200/60 dark:border-gray-700/60 w-full">
                        <div className="relative group">
                          <img
                            src={buildDicebearUrl()}
                            alt="DiceBear Avatar Preview"
                            className="w-24 h-24 rounded-full border-4 border-blue-200 dark:border-blue-900/50 shadow-md object-cover bg-white"
                          />
                          {/* Tooltip */}
                          <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2.5 py-1 text-[10px] text-white bg-blue-600/90 dark:bg-blue-600/95 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none whitespace-nowrap z-50 shadow-md scale-95 group-hover:scale-100 font-semibold tracking-wide">
                            Custom Avatar
                          </span>
                        </div>
                        <button
                          type="button"
                          className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl transition-colors shadow-sm font-semibold text-sm flex items-center justify-center gap-2 min-h-[42px]"
                          onClick={async () => {
                            const url = buildDicebearUrl();
                            setFormData({ ...formData, avatar: url });
                            try {
                              const res = await authenticatedFetch(`${API_BASE_URL}/api/user/${currentUser._id}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ avatar: url }),
                              });
                              const data = await res.json();
                              if (data.status === 'success') {
                                toast.success('Avatar updated!');
                              } else if (data.status === 'error') {
                                toast.error(data.message || 'Failed to update avatar.');
                              }
                            } catch (err) {
                              toast.error('Failed to update avatar.');
                            }
                          }}
                        >
                          <FaCheck className="w-4 h-4" /> Use this avatar
                        </button>
                      </div>
                    </div>
                  </>
                )}
                <div className="text-xs text-gray-500 mt-4 text-center">Note: Please upload a profile image below 5MB for best performance.</div>
                {avatarError && (
                  <div className="text-red-500 text-sm mt-2 text-center bg-red-50 p-2 rounded-lg border border-red-200">
                    {avatarError}
                  </div>
                )}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                    <FaUser className="w-4 h-4 mr-2" />
                    Username
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      id="username"
                      placeholder="Enter username"
                      value={formData.username || ''}
                      onChange={handleChangeWithValidation}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all pr-12"
                    />
                    {/* Show green tick for username (always accepted) */}
                    {formData.username && formData.username.trim() && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-green-600 z-20">
                        <FaCheck className="text-xl" />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                    <FaEnvelope className="w-4 h-4 mr-2" />
                    Email Address
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      id="email"
                      placeholder="Enter email address"
                      value={formData.email || ''}
                      onChange={handleChangeWithValidation}
                      readOnly={!emailEditMode || (emailEditMode && otpSent) || otpLoading}
                      disabled={otpLoading}
                      className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:border-transparent transition-all dark:bg-gray-700 dark:text-white ${!emailEditMode || (emailEditMode && otpSent) || otpLoading
                        ? 'bg-gray-100 dark:bg-gray-800 dark:border-gray-600 cursor-not-allowed border-green-500 pr-20'
                        : emailValidation.available === false
                          ? 'border-red-500 focus:ring-red-500 pr-12'
                          : emailValidation.available === true
                            ? 'border-green-500 focus:ring-green-500 pr-12'
                            : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 pr-12'
                        }`}
                    />
                    {emailValidation.loading && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <UrbanSetuSpinner size="sm" />
                      </div>
                    )}
                    {/* Show blue tick when email is available in DB but not yet verified */}
                    {emailValidation.available === true && !emailValidation.loading && !emailVerified && formData.email !== originalEmail && (emailEditMode || otpSent) && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-blue-600 z-20">
                        <FaCheck className="text-xl" />
                      </div>
                    )}
                    {/* Show green tick for current user's email (unchanged) */}
                    {emailValidation.available === true && !emailValidation.loading && formData.email === originalEmail && !emailEditMode && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-2 z-20">
                        <button
                          type="button"
                          onClick={() => setEmailEditMode(true)}
                          className="text-blue-600 hover:text-blue-800 transition-colors duration-200 p-1 rounded hover:bg-blue-50"
                          title="Edit email"
                        >
                          <FaEdit className="text-sm" />
                        </button>
                        <div className="text-green-600">
                          <FaCheck className="text-xl" />
                        </div>
                      </div>
                    )}
                    {/* Show green tick when initially clicked edit icon for current user's email */}
                    {emailValidation.available === true && !emailValidation.loading && formData.email === originalEmail && emailEditMode && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-green-600 z-20">
                        <FaCheck className="text-xl" />
                      </div>
                    )}
                    {/* Show edit icon and blue tick when OTP is sent but not verified */}
                    {emailValidation.available === true && !emailValidation.loading && !emailVerified && formData.email !== originalEmail && otpSent && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-2 z-20">
                        <button
                          type="button"
                          onClick={() => {
                            setEmailEditMode(true);
                            setOtpSent(false);
                            setEmailVerified(false);
                          }}
                          className="text-blue-600 hover:text-blue-800 transition-colors duration-200 p-1 rounded hover:bg-blue-50"
                          title="Edit email"
                        >
                          <FaEdit className="text-sm" />
                        </button>
                        <div className="text-blue-600">
                          <FaCheck className="text-xl" />
                        </div>
                      </div>
                    )}
                    {/* Show Send OTP button only when email is available and not sent yet */}
                    {emailValidation.available === true && !emailValidation.loading && !otpSent && !emailVerified && formData.email !== originalEmail && emailEditMode && (
                      <button
                        type="button"
                        onClick={handleSendOTP}
                        disabled={otpLoading || !canResend || !formData.email || (profileRequiresCaptcha && !profileRecaptchaToken)}
                        className="absolute right-16 top-1/2 transform -translate-y-1/2 px-3 py-1 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap z-10"
                      >
                        {otpLoading ? (
                          <div className="flex items-center gap-2">
                            <UrbanSetuSpinner size="sm" isBright={true} />
                            <span>Sending...</span>
                          </div>
                        ) : "Send OTP"}
                      </button>
                    )}
                    {/* Show green tick and edit icon after successful email verification */}
                    {emailVerified && formData.email !== originalEmail && !emailEditMode && !emailValidation.loading && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-2 z-20">
                        <button
                          type="button"
                          onClick={() => setEmailEditMode(true)}
                          className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors duration-200 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20"
                          title="Edit email"
                        >
                          <FaEdit className="text-sm" />
                        </button>
                        <div className="text-green-600">
                          <FaCheck className="text-xl" />
                        </div>
                      </div>
                    )}
                    {/* Show verification flow when in edit mode */}
                    {emailVerified && formData.email !== originalEmail && emailEditMode && !emailValidation.loading && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 z-20">
                        <div className="text-green-600">
                          <FaCheck className="text-xl" />
                        </div>
                      </div>
                    )}
                    {/* Show red X when email is not available */}
                    {emailValidation.available === false && !emailValidation.loading && emailEditMode && !otpSent && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 z-20">
                        <FaTimes className="h-5 w-5 text-red-500" />
                      </div>
                    )}
                  </div>

                  {/* Show reCAPTCHA below email when OTP field is closed and captcha required */}
                  {showProfileRecaptcha && emailValidation.available === true && !emailValidation.loading && !otpSent && !emailVerified && formData.email !== originalEmail && emailEditMode && (
                    <div className="mt-3">
                      <RecaptchaWidget
                        key={profileRecaptchaKey}
                        ref={profileRecaptchaRef}
                        onVerify={handleProfileRecaptchaVerify}
                        onExpire={handleProfileRecaptchaExpire}
                        onError={handleProfileRecaptchaError}
                        className="flex justify-center"
                      />
                      {profileRecaptchaError && (
                        <p className="text-red-500 text-sm mt-2 text-center">{profileRecaptchaError}</p>
                      )}
                    </div>
                  )}
                  {/* Show OTP errors below email when OTP field is not open (e.g., softbanned/cooldown) */}
                  {otpError && !otpSent && (
                    <p className="text-red-500 text-sm mt-2">{otpError}</p>
                  )}

                  {/* OTP sent message */}
                  {otpSent && !emailVerified && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                      OTP sent to {formData.email}
                    </p>
                  )}

                  {/* OTP Verification Field */}
                  {otpSent && !emailVerified && (
                    <div className="mt-3">
                      <label htmlFor="otp" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Enter OTP
                      </label>
                      <div className="flex flex-row gap-2">
                        <input
                          ref={otpInputRef}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          placeholder="Enter 6-digit OTP"
                          id="otp"
                          value={otp}
                          disabled={verifyLoading}
                          onChange={(e) => {
                            const value = e.target.value.replace(/[^0-9]/g, '');
                            setOtp(value);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (otp && otp.length === 6 && !verifyLoading) {
                                handleVerifyOTP();
                              }
                            }
                          }}
                          className={`flex-1 px-3 py-2 sm:px-4 sm:py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 text-sm sm:text-base dark:bg-gray-700 dark:text-white ${verifyLoading ? 'bg-gray-100 dark:bg-gray-900 cursor-not-allowed' : ''
                            }`}
                          maxLength="6"
                        />
                        <button
                          type="button"
                          onClick={handleVerifyOTP}
                          disabled={verifyLoading || otp.length !== 6}
                          className="px-3 py-2 sm:px-4 sm:py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 text-sm sm:text-base whitespace-nowrap"
                        >
                          {verifyLoading ? (
                            <div className="flex items-center gap-2">
                              <UrbanSetuSpinner size="sm" isBright={true} />
                              <span>Verifying...</span>
                            </div>
                          ) : "Verify"}
                        </button>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Enter the 6-digit code sent to your email
                        </p>
                        <div className="flex items-center gap-2">
                          {resendTimer > 0 ? (
                            <span className="text-xs text-gray-500">
                              Resend in {Math.floor(resendTimer / 60)}:{(resendTimer % 60).toString().padStart(2, '0')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={handleSendOTP}
                              disabled={otpLoading || verifyLoading || (profileRequiresCaptcha && !profileRecaptchaToken)}
                              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                            >
                              {otpLoading ? (
                                <div className="flex items-center gap-2">
                                  <UrbanSetuSpinner size="sm" isBright={false} />
                                  <span>Sending...</span>
                                </div>
                              ) : "Resend OTP"}
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Profile Email OTP reCAPTCHA Widget - Show when required directly under OTP section */}
                      {showProfileRecaptcha && emailValidation.available === true && !emailValidation.loading && formData.email !== originalEmail && emailEditMode && (
                        <div className="mt-3">
                          <RecaptchaWidget
                            key={profileRecaptchaKey}
                            ref={profileRecaptchaRef}
                            onVerify={handleProfileRecaptchaVerify}
                            onExpire={handleProfileRecaptchaExpire}
                            onError={handleProfileRecaptchaError}
                            className="flex justify-center"
                          />
                          {profileRecaptchaError && (
                            <p className="text-red-500 text-sm mt-2 text-center">{profileRecaptchaError}</p>
                          )}
                        </div>
                      )}
                      {/* OTP Error Message */}
                      {otpError && (
                        <p className="text-red-500 text-sm mt-2">{otpError}</p>
                      )}
                    </div>
                  )}

                  {emailError && (
                    <div className="text-red-600 text-sm mt-1">{emailError}</div>
                  )}
                  {emailValidation.message && !emailError && (
                    <div className={`text-sm mt-1 ${emailValidation.available === true ? 'text-green-600 dark:text-green-400' :
                      emailValidation.available === false ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'
                      }`}>
                      {emailValidation.message}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                    <FaPhone className="w-4 h-4 mr-2" />
                    Mobile Number
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      id="mobileNumber"
                      placeholder="Enter 10-digit mobile number"
                      value={formData.mobileNumber || ''}
                      onChange={handleChangeWithValidation}
                      pattern="[0-9]{10}"
                      maxLength="10"
                      className={`w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:border-transparent transition-all dark:bg-gray-700 dark:text-white ${mobileValidation.available === false
                        ? 'border-red-500 focus:ring-red-500'
                        : mobileValidation.available === true
                          ? 'border-green-500 focus:ring-green-500'
                          : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500'
                        }`}
                    />
                    {mobileValidation.loading && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <UrbanSetuSpinner size="sm" />
                      </div>
                    )}
                    {mobileValidation.available === true && !mobileValidation.loading && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <FaCheck className="h-5 w-5 text-green-500" />
                      </div>
                    )}
                    {mobileValidation.available === false && !mobileValidation.loading && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <FaTimes className="h-5 w-5 text-red-500" />
                      </div>
                    )}
                  </div>
                  {mobileError && (
                    <div className="text-red-600 text-sm mt-1">{mobileError}</div>
                  )}
                  {mobileValidation.message && !mobileError && (
                    <div className={`text-sm mt-1 ${mobileValidation.available === true ? 'text-green-600 dark:text-green-400' :
                      mobileValidation.available === false ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'
                      }`}>
                      {mobileValidation.message}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="gender" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                    <FaUser className="w-4 h-4 mr-2" />
                    Gender
                  </label>
                  <div className="relative">
                    <select
                      id="gender"
                      value={formData.gender || ''}
                      onChange={handleChangeWithValidation}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all pr-12"
                    >
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                      <option value="prefer-not-to-say">Prefer not to say</option>
                    </select>
                    {/* Show green tick for gender (always accepted) */}
                    {formData.gender && formData.gender.trim() && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-green-600 z-20">
                        <FaCheck className="text-xl" />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                    <FaHome className="w-4 h-4 mr-2" />
                    Address
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      id="address"
                      placeholder="Enter or fetch your address"
                      value={formData.address || ''}
                      onChange={handleChangeWithValidation}
                      className="w-full p-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all pr-24"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!navigator.geolocation) {
                          toast.error("Geolocation is not supported by your browser");
                          return;
                        }

                        const toastId = toast.loading("Fetching location...");

                        navigator.geolocation.getCurrentPosition(
                          async (position) => {
                            try {
                              const { latitude, longitude } = position.coords;
                              let addressStr = `Lat: ${latitude.toFixed(4)}, Lng: ${longitude.toFixed(4)}`;

                              try {
                                const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
                                if (res.ok) {
                                  const data = await res.json();
                                  if (data.display_name) {
                                    addressStr = data.display_name;
                                  }
                                }
                              } catch (e) {
                                console.error("Reverse geocoding error:", e);
                              }

                              setFormData(prev => ({ ...prev, address: addressStr }));
                              toast.update(toastId, {
                                render: "Location fetched successfully",
                                type: "success",
                                isLoading: false,
                                autoClose: 3000
                              });
                            } catch (error) {
                              toast.update(toastId, {
                                render: "Failed to process location",
                                type: "error",
                                isLoading: false,
                                autoClose: 5000
                              });
                            }
                          },
                          (error) => {
                            console.error("Location error:", error);
                            let errorMsg = "Permission denied or location unavailable.";
                            if (error.code === error.TIMEOUT) {
                              errorMsg = "Location request timed out. Please try again or enter manually.";
                            } else if (error.code === error.PERMISSION_DENIED) {
                              errorMsg = "Location permission denied. Please enable it in your browser settings.";
                            }
                            toast.update(toastId, {
                              render: errorMsg,
                              type: "error",
                              isLoading: false,
                              autoClose: 5000
                            });
                          },
                          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
                        );
                      }}
                      className="absolute right-10 top-1/2 -translate-y-1/2 p-2 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/30 rounded-full transition-colors z-20"
                      title="Get current location"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    </button>
                    {/* Show green tick for address (always accepted) */}
                    {formData.address && formData.address.trim() && (
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-green-600 z-20 pointer-events-none">
                        <FaCheck className="text-xl" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 pt-2 border-t border-gray-100 dark:border-gray-700/70">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    // Reset OTP states when cancelling edit
                    setEmailVerified(false);
                    setOtpSent(false);
                    setOtp("");
                    setOtpError("");
                    setResendTimer(0);
                    setCanResend(true);
                  }}
                  className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 px-5 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors font-semibold text-sm flex items-center justify-center gap-2 min-h-[42px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-2.5 rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-colors shadow-sm font-semibold text-sm flex items-center justify-center gap-2 min-h-[42px] ${loading ||
                    emailValidation.loading ||
                    mobileValidation.loading ||
                    emailValidation.available === false ||
                    mobileValidation.available === false ||
                    (formData.email !== originalEmail && !emailVerified)
                    ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  disabled={
                    loading ||
                    emailValidation.loading ||
                    mobileValidation.loading ||
                    emailValidation.available === false ||
                    mobileValidation.available === false ||
                    (formData.email !== originalEmail && !emailVerified)
                  }
                >
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <UrbanSetuSpinner size="sm" isBright={true} />
                      Saving...
                    </span>
                  ) : (
                    <>
                      <FaCheck className="w-3.5 h-3.5" />
                      Save Changes
                    </>
                  )}
                </button>
              </div>
              {updateError && !emailError && !mobileError && (
                <div className="text-red-600 dark:text-red-400 text-sm mt-3">{updateError}</div>
              )}
            </form>
          </section>
        )}
        {/* Show success message outside the edit form so it's visible after closing */}
        {!isEditing && updateSuccess && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-emerald-700 dark:text-emerald-300 text-sm font-medium flex items-center gap-2">
            <FaCheck className="w-3.5 h-3.5 shrink-0" />
            Profile updated successfully!
          </div>
        )}

        {/* SetuCoins Section */}
        <div>
          {isAdmin ? (
            <AdminCoinCard loading={coinData.loading} />
          ) : (
            <>
              <SetuCoinCard
                balance={coinData.balance}
                streak={coinData.streak}
                expiryDate={coinData.expiryDate}
                frozenCoins={coinData.frozenCoins}
                rank={coinData.rank}
                loading={coinData.loading}
                onViewHistory={() => {
                  setShowCoinHistory(!showCoinHistory);
                  // Ensure it's scrolled into view if opening
                  if (!showCoinHistory) {
                    setTimeout(() => {
                      document.getElementById('recent-transactions')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 100);
                  }
                }}
              />

              {/* Expandable History */}
              <div id="recent-transactions" className={`transition-all duration-500 ease-in-out overflow-hidden ${showCoinHistory ? 'max-h-[1000px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}>
                <div className="bg-white dark:bg-gray-800/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-700/80 p-2">
                  <CoinHistory initialOpen={true} refreshTrigger={historyRefreshTrigger} />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Stats Section */}
        <section className={`grid grid-cols-2 sm:grid-cols-3 ${isAdmin ? 'lg:grid-cols-3' : 'lg:grid-cols-6'} gap-3 sm:gap-4`}>
          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center hover:border-blue-300/80 dark:hover:border-blue-700/60 transition-colors">
            <div className="bg-blue-50 dark:bg-blue-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-blue-600 dark:text-blue-400">
              {isAdmin ? <FaStar className="w-4 h-4" /> : <FaHome className="w-4 h-4" />}
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
              {isAdmin
                ? (statsAnimated ? <AnimatedCounter end={userStats.receivedReviews} delay={300} /> : userStats.receivedReviews)
                : (statsAnimated ? <AnimatedCounter end={userStats.listings} delay={300} /> : userStats.listings)
              }
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">
              {isAdmin ? 'Reviews' : 'My Listings'}
            </p>
          </div>

          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center hover:border-emerald-300/80 dark:hover:border-emerald-700/60 transition-colors">
            <div className="bg-emerald-50 dark:bg-emerald-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-emerald-600 dark:text-emerald-400">
              <FaCalendarAlt className="w-4 h-4" />
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
              {statsAnimated ? <AnimatedCounter end={userStats.appointments} delay={400} /> : userStats.appointments}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Appointments</p>
          </div>

          <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center hover:border-rose-300/80 dark:hover:border-rose-700/60 transition-colors">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 ${isAdmin ? 'bg-indigo-50 dark:bg-indigo-900/35 text-indigo-600 dark:text-indigo-400' : 'bg-rose-50 dark:bg-rose-900/35 text-rose-600 dark:text-rose-400'}`}>
              {isAdmin ? <FaHome className="w-4 h-4" /> : <FaHeart className="w-4 h-4" />}
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
              {isAdmin
                ? (statsAnimated ? <AnimatedCounter end={userStats.listings} delay={500} /> : userStats.listings)
                : (statsAnimated ? <AnimatedCounter end={userStats.wishlist} delay={500} /> : userStats.wishlist)
              }
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">
              {isAdmin ? 'All Properties' : 'Wishlist'}
            </p>
          </div>

          {!isAdmin && (
            <>
              <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center hover:border-orange-300/80 dark:hover:border-orange-700/60 transition-colors">
                <div className="bg-orange-50 dark:bg-orange-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-orange-600 dark:text-orange-400">
                  <FaEye className="w-4 h-4" />
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                  {statsAnimated ? <AnimatedCounter end={userStats.watchlist} delay={600} /> : userStats.watchlist}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Watchlist</p>
              </div>
              <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center hover:border-amber-300/80 dark:hover:border-amber-700/60 transition-colors">
                <div className="bg-amber-50 dark:bg-amber-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-amber-600 dark:text-amber-400">
                  <FaStar className="w-4 h-4" />
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                  {statsAnimated ? <AnimatedCounter end={userStats.reviews} delay={700} /> : userStats.reviews}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Reviews</p>
              </div>
              <div className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 text-center hover:border-indigo-300/80 dark:hover:border-indigo-700/60 transition-colors">
                <div className="bg-indigo-50 dark:bg-indigo-900/35 w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2.5 text-indigo-600 dark:text-indigo-400">
                  <FaUserFriends className="w-4 h-4" />
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tabular-nums">
                  {statsAnimated ? <AnimatedCounter end={userStats.referrals || 0} delay={800} /> : (userStats.referrals || 0)}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-0.5">Referrals</p>
              </div>
            </>
          )}
        </section>

        {/* Quick Actions Section */}
        <section className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-100 dark:border-gray-700/70 flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FaRoute className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">Quick Actions</h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">Jump straight to your tools and workspace</p>
            </div>
          </div>

          <div className="p-4 sm:p-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <ProfileActionTile
              to={isAdmin ? "/admin/help-center" : "/user/help-center"}
              icon={<FaHeadset className="w-4 h-4" />}
              iconBg="bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
              label="Help Center"
            />
            <ProfileActionTile
              to={isAdmin ? "/admin/agents" : "/user/agents"}
              icon={<FaUserTie className="w-4 h-4" />}
              iconBg="bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-400"
              label="Agents"
            />
            {isAdmin && (
              <ProfileActionTile
                onClick={handleShowListings}
                icon={<FaHome className="w-4 h-4" />}
                iconBg="bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                label="My Listings"
              />
            )}
            <ProfileActionTile
              to={isAdmin ? "/admin/appointments" : "/user/my-appointments"}
              icon={<FaCalendarAlt className="w-4 h-4" />}
              iconBg="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
              label={isAdmin ? 'Appointments' : 'My Appointments'}
            />
            {!isAdmin && (
              <ProfileActionTile
                to="/user/wishlist"
                icon={<FaHeart className="w-4 h-4" />}
                iconBg="bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400"
                label="My Wishlist"
              />
            )}
            {!isAdmin && (
              <ProfileActionTile
                to="/user/watchlist"
                icon={<FaEye className="w-4 h-4" />}
                iconBg="bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400"
                label="My Watchlist"
              />
            )}
            {!isAdmin && (
              <ProfileActionTile
                to="/about"
                icon={<FaInfoCircle className="w-4 h-4" />}
                iconBg="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
                label="About"
              />
            )}
            <ProfileActionTile
              to={isAdmin ? "/admin/reviews" : "/user/reviews"}
              icon={<FaStar className="w-4 h-4" />}
              iconBg="bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400"
              label={isAdmin ? 'Reviews' : 'My Reviews'}
            />
            <ProfileActionTile
              to={isAdmin ? "/admin/market-trends" : "/user/market-trends"}
              icon={<FaChartLine className="w-4 h-4" />}
              iconBg="bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400"
              label="Market Trends"
            />

            {isAdmin && (
              <>
                <ProfileActionTile
                  to="/admin/payments?tab=overview"
                  icon={<FaCreditCard className="w-4 h-4" />}
                  iconBg="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
                  label="Payments"
                />
                <ProfileActionTile
                  to="/admin/fraudmanagement"
                  icon={<FaExclamationTriangle className="w-4 h-4" />}
                  iconBg="bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400"
                  label="Fraud Mgmt"
                />
                <ProfileActionTile
                  to="/admin/investment-tools"
                  icon={<FaChartLine className="w-4 h-4" />}
                  iconBg="bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400"
                  label="Investment Tools"
                />
                <ProfileActionTile
                  to="/admin/route-planner"
                  icon={<FaRoute className="w-4 h-4" />}
                  iconBg="bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
                  label="Route Planner"
                />
                <ProfileActionTile
                  to="/admin/security-moderation"
                  icon={<FaShieldAlt className="w-4 h-4" />}
                  iconBg="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
                  label="Security Moderation"
                />
                <ProfileActionTile
                  to="/admin/blogs"
                  icon={<FaBookOpen className="w-4 h-4" />}
                  iconBg="bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                  label="Manage Blogs"
                />
                <ProfileActionTile
                  to="/admin/guides"
                  icon={<FaMapSigns className="w-4 h-4" />}
                  iconBg="bg-cyan-100 dark:bg-cyan-900/40 text-cyan-600 dark:text-cyan-400"
                  label="Manage Guides"
                />
                <ProfileActionTile
                  to="/admin/faqs"
                  icon={<FaQuestionCircle className="w-4 h-4" />}
                  iconBg="bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400"
                  label="Manage FAQs"
                />
                <ProfileActionTile
                  to="/admin/property-verification"
                  icon={<FaShieldAlt className="w-4 h-4" />}
                  iconBg="bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-400"
                  label="Property Verification"
                />
                <ProfileActionTile
                  to="/admin/rental-ratings"
                  icon={<FaStar className="w-4 h-4" />}
                  iconBg="bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400"
                  label="Rental Ratings"
                />
                <ProfileActionTile
                  to="/admin/disputes"
                  icon={<FaGavel className="w-4 h-4" />}
                  iconBg="bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400"
                  label="Disputes"
                />
                <ProfileActionTile
                  to="/admin/rental-contracts"
                  icon={<FaFileContract className="w-4 h-4" />}
                  iconBg="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
                  label="Rental Contracts"
                />
                <ProfileActionTile
                  to="/admin/rental-loans"
                  icon={<FaMoneyCheckAlt className="w-4 h-4" />}
                  iconBg="bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
                  label="Rental Loans"
                />
              </>
            )}

            <ProfileActionTile
              to={isAdmin ? "/admin/services" : "/user/services"}
              icon={<FaTools className="w-4 h-4" />}
              iconBg="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
              label="Services"
            />

            {!isAdmin && (
              <>
                <ProfileActionTile
                  to="/user/investment-tools"
                  icon={<FaChartLine className="w-4 h-4" />}
                  iconBg="bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400"
                  label="Investment Tools"
                />
                <ProfileActionTile
                  to="/user/route-planner"
                  icon={<FaRoute className="w-4 h-4" />}
                  iconBg="bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
                  label="Route Planner"
                />
                <ProfileActionTile
                  to="/user/my-payments"
                  icon={<FaCreditCard className="w-4 h-4" />}
                  iconBg="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400"
                  label="My Payments"
                />
                <ProfileActionTile
                  to="/user/blogs"
                  icon={<FaBookOpen className="w-4 h-4" />}
                  iconBg="bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400"
                  label="Blogs"
                />
                <ProfileActionTile
                  to="/user/guides"
                  icon={<FaMapSigns className="w-4 h-4" />}
                  iconBg="bg-cyan-100 dark:bg-cyan-900/40 text-cyan-600 dark:text-cyan-400"
                  label="Guides"
                />
                <ProfileActionTile
                  to="/user/faqs"
                  icon={<FaQuestionCircle className="w-4 h-4" />}
                  iconBg="bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400"
                  label="FAQs"
                />
                <ProfileActionTile
                  to="/user/property-verification"
                  icon={<FaShieldAlt className="w-4 h-4" />}
                  iconBg="bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-400"
                  label="Property Verification"
                />
                <ProfileActionTile
                  to="/user/rental-ratings"
                  icon={<FaStar className="w-4 h-4" />}
                  iconBg="bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400"
                  label="Rental Ratings"
                />
                <ProfileActionTile
                  to="/user/rental-contracts"
                  icon={<FaFileContract className="w-4 h-4" />}
                  iconBg="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400"
                  label="Rental Contracts"
                />
                <ProfileActionTile
                  to="/user/disputes"
                  icon={<FaGavel className="w-4 h-4" />}
                  iconBg="bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400"
                  label="Disputes"
                />
                <ProfileActionTile
                  to="/user/rental-loans"
                  icon={<FaCreditCard className="w-4 h-4" />}
                  iconBg="bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400"
                  label="Rental Loans"
                />
              </>
            )}
          </div>
        </section>

        {/* Settings Card */}
        <section className="bg-white dark:bg-gray-800/90 border border-gray-200/80 dark:border-gray-700/80 rounded-2xl shadow-sm p-4 sm:p-6">
          <button
            type="button"
            onClick={() => navigate(isAdmin ? '/admin/settings' : '/user/settings')}
            className="w-full flex items-center gap-4 text-left group rounded-xl p-1"
          >
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FaCog className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                Account Settings
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Security, notifications, privacy, language, theme & data export
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 shrink-0">
              <span className="hidden sm:inline">Open</span>
              <FaChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </button>
        </section>
      </div>

      {/* Update Profile Password Modal */}
      {showUpdatePasswordModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-4 animate-[fadeIn_0.3s_ease-out]">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 max-w-md w-full max-h-[90dvh] overflow-y-auto">
            <div className="p-5 sm:p-6">
              <h3 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mb-2">Confirm Profile Update</h3>
              <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">Please enter your password to confirm the profile changes.</p>
              <input
                ref={updatePasswordRef}
                type="password"
                className="w-full p-3 border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white rounded-xl mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-gray-400 dark:placeholder:text-gray-400 disabled:opacity-60 disabled:cursor-not-allowed"
                placeholder="Enter your password"
                value={updatePassword}
                onChange={e => setUpdatePassword(e.target.value)}
                disabled={loading}
                onKeyDown={e => { if (e.key === 'Enter' && !loading) { e.preventDefault(); handleConfirmUpdate(); } }}
              />
              {updatePasswordError && <div className="text-red-600 dark:text-red-400 text-sm mb-3">{updatePasswordError}</div>}
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 mt-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => { localStorage.removeItem(PROFILE_PASSWORD_ATTEMPT_KEY); setShowUpdatePasswordModal(false); setUpdatePassword(""); setUpdatePasswordError(""); }}
                  className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 px-4 py-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >Cancel</button>
                <button
                  type="button"
                  onClick={handleConfirmUpdate}
                  disabled={loading}
                  className="bg-blue-600 text-white px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center text-sm font-semibold"
                >
                  {loading ? (
                    <>
                      <UrbanSetuSpinner size="sm" isBright={true} className="mr-2" />
                      Updating...
                    </>
                  ) : (
                    'Update Profile'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Referral Share Modal */}
      <SocialSharePanel
        isOpen={showReferralModal}
        onClose={() => setShowReferralModal(false)}
        url={coinData.referralCode ? `${window.location.origin}/sign-up?ref=${coinData.referralCode}` : `${window.location.origin}/sign-up?ref=${currentUser._id}`}
        title="Join me on UrbanSetu! 🏠"
        description="Sign up using my link to get started with the best real estate platform and earn exclusive rewards!"
        referralCode={coinData.referralCode}
      />

      {/* Contact Support Wrapper */}
      <ContactSupportWrapper />
      <ThemeDetailModal
        theme={theme}
        themes={allThemes}
        isOpen={showThemeInfo}
        onClose={() => setShowThemeInfo(false)}
      />

      {/* Badge Detail Modal */}
      <BadgeDetailModal
        badge={selectedBadge}
        isOpen={showBadgeModal}
        onClose={() => setShowBadgeModal(false)}
      />

      {/* Blockchain Trust Layer Information Modal */}
      <BlockchainTrustInfoModal
        isOpen={showBlockchainInfo}
        onClose={() => setShowBlockchainInfo(false)}
        blockchainData={currentUser.blockchain}
        onConnectWallet={handleConnectWallet}
        walletConnecting={walletConnecting}
      />
    </div>
  );
}