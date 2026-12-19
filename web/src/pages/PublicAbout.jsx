import React, { useState, useEffect } from 'react';
import { authenticatedFetch } from '../utils/auth';
import { AnimatePresence, motion } from 'framer-motion';
import AboutSkeleton from '../components/skeletons/AboutSkeleton';
import { Link } from 'react-router-dom';
import { FaBullseye, FaGlobe, FaUsers, FaShieldAlt, FaUserFriends, FaStar, FaEye, FaCog, FaRocket, FaHeart, FaLock, FaCheckCircle, FaQuestionCircle, FaChevronDown, FaChevronUp, FaEnvelope } from 'react-icons/fa';
import ContactSupportWrapper from '../components/ContactSupportWrapper';

import SEO from '../components/SEO';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://urbansetu-pvt4.onrender.com';

export default function PublicAbout() {
  // SEO Meta Tags
  const seoTitle = "About UrbanSetu - Our Mission & Vision";
  const seoDescription = "Learn about UrbanSetu, India's most verified real estate platform. Discover our journey, meet our founder Bhavith Tungena, and understand how we ensure property trust.";

  const [aboutData, setAboutData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedFaq, setExpandedFaq] = useState(null);

  const renderFaqAnswer = (text) => {
    if (!text) return null;
    let sanitizedText = text
      .replace(/support@urbansetu\.com/g, 'info.urbansetu@gmail.com')
      .replace(/urbansetu\.noreply@gmail\.com/g, 'info.urbansetu@gmail.com');

    if (!sanitizedText.includes('+1 (970) 446-3758')) {
      sanitizedText = sanitizedText.replace(
        /call our helpline(?:\s+at\s+[\+\d\s\(\)\-]+)?/i,
        'call our helpline at +1 (970) 446-3758'
      );
    }

    const tokenRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+|\+1\s*\(\d{3}\)\s*\d{3}-\d{4})/g;
    const parts = sanitizedText.split(tokenRegex);
    return parts.map((part, i) => {
      if (/^[a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+$/.test(part)) {
        return (
          <a
            key={i}
            href={`mailto:${part}`}
            className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      if (/^\+1\s*\(\d{3}\)\s*\d{3}-\d{4}$/.test(part.trim())) {
        const cleanTel = part.replace(/[^\d+]/g, '');
        return (
          <a
            key={i}
            href={`tel:${cleanTel}`}
            className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return part;
    });
  };

  useEffect(() => {
    const fetchAboutData = async () => {
      try {
        const response = await authenticatedFetch(`${API_BASE_URL}/api/about`, { autoRedirect: false });
        if (response.ok) {
          const data = await response.json();
          setAboutData(data);
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error fetching about data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchAboutData();
  }, []);

  if (loading || !aboutData) {
    return (
      <>
        <SEO
          title={seoTitle}
          description={seoDescription}
          keywords="about urbansetu, real estate platform india, bhavith tungena, property mission"
        />
        <div className="sr-only">
          <h2>About UrbanSetu · India's Verified Real Estate Platform</h2>
          <p>UrbanSetu is a smart real estate ecosystem founded by Bhavith Tungena, dedicated to transforming the property landscape in India. Our mission is to provide unparalleled trust and transparency in property transactions through advanced AI-powered verification, 3D virtual tours, and secure communication channels. We believe that everyone deserves a reliable and efficient way to find their dream home or investment property without the traditional hassles of the real estate market.</p>
          <p>As a technology-first company, UrbanSetu leverages cutting-edge tools to verify Every listing on our platform. From residential apartments in Hyderabad to commercial spaces in Bangalore, our team ensures that users have access to accurate information and high-quality imagery. Our platform is not just about listing properties; it's about building a community where buyers, sellers, and renters can interact with confidence and security.</p>
          <p>Our journey began with a simple goal: to make real estate accessible and transparent. Today, under the leadership of Bhavith Tungena, UrbanSetu has grown into a comprehensive platform offering a wide range of services including Rent Lock, real-time market insights, and expert property guides. We are committed to continuous innovation and excellence, ensuring that UrbanSetu remains the #1 choice for smart real estate in India. Join us as we redefine the future of property transactions.</p>
          <nav>
            <a href="/">Home</a>
            <a href="/search?type=sale">Buy Properties</a>
            <a href="/search?type=rent">Rent Properties</a>
            <a href="/blogs">Latest Real Estate News</a>
            <a href="/guides">First-Time Home Buyer Guides</a>
            <a href="/about">About Us</a>
            <a href="/contact">Get in Touch</a>
          </nav>
        </div>
        <AboutSkeleton />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/40 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 py-6 sm:py-10 px-3 sm:px-6 lg:px-8 relative overflow-x-clip transition-colors duration-300">
      <SEO
        title={seoTitle}
        description={seoDescription}
        keywords="about urbansetu, real estate platform india, bhavith tungena, property verification mission"
      />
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
                from { opacity: 0; transform: translateY(10px); }
                to { opacity: 1; transform: translateY(0); }
            }
            .animate-blob { animation: blob 7s infinite; }
            .animate-fade-in { animation: fadeIn 0.6s ease-out forwards; }
            .animate-fade-in-delay { animation: fadeIn 0.6s ease-out 0.2s forwards; opacity: 0; }
        `}
      </style>

      {/* Abstract Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-400 dark:bg-blue-900 rounded-full mix-blend-multiply dark:mix-blend-overlay filter blur-3xl opacity-20 animate-blob"></div>
        <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-purple-400 dark:bg-purple-900 rounded-full mix-blend-multiply dark:mix-blend-overlay filter blur-3xl opacity-20 animate-blob" style={{ animationDelay: "2s" }}></div>
        <div className="absolute -bottom-32 left-20 w-96 h-96 bg-pink-400 dark:bg-pink-900 rounded-full mix-blend-multiply dark:mix-blend-overlay filter blur-3xl opacity-20 animate-blob" style={{ animationDelay: "4s" }}></div>
      </div>

      <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6 relative z-10 animate-fade-in">

        {/* 1. Introduction / Hero Section */}
        <div className="relative overflow-hidden bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-8 lg:p-10 text-center transition-colors">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />
          <div className="inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 mb-4 shadow-sm">
            <FaGlobe className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-gray-900 dark:text-white mb-3 sm:mb-4">
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400 bg-clip-text text-transparent">
              {aboutData.heroTitle || 'Welcome to UrbanSetu'}
            </span>
          </h1>
          <p className="text-sm sm:text-lg text-slate-600 dark:text-gray-300 font-medium max-w-3xl mx-auto leading-relaxed">
            {aboutData.heroText || ''}
          </p>
        </div>

        {/* 2. Mission & Vision */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <FaBullseye className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Our Mission</h2>
            </div>
            <p className="text-slate-600 dark:text-gray-300 text-sm sm:text-base leading-relaxed">
              {aboutData.mission || ''}
            </p>
          </div>
          <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FaEye className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Our Vision</h2>
            </div>
            <p className="text-slate-600 dark:text-gray-300 text-sm sm:text-base leading-relaxed">
              {aboutData.vision || ''}
            </p>
          </div>
        </div>

        {/* 3. Core Values */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-5 sm:mb-6">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FaHeart className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Our Core Values</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {(aboutData.coreValues || []).map((value, idx) => (
              <div key={idx} className="bg-gray-50/70 dark:bg-gray-800/50 rounded-xl p-4 sm:p-5 border border-gray-200/70 dark:border-gray-700/70 hover:border-blue-300/70 dark:hover:border-blue-700/60 transition-colors">
                <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-1.5">{value.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed">{value.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 4. How UrbanSetu Works */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-5 sm:mb-7">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FaCog className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">How UrbanSetu Works</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            {(aboutData.howItWorks ? Object.entries(aboutData.howItWorks) : []).map(([key, section]) => (
              <div key={key} className="bg-gradient-to-br from-blue-50/70 to-indigo-50/50 dark:from-blue-950/30 dark:to-indigo-950/25 rounded-xl p-5 border border-blue-200/70 dark:border-blue-800/60">
                <h3 className="text-base sm:text-lg font-bold text-blue-900 dark:text-blue-300 mb-3.5 flex items-center gap-2">
                  <FaRocket className="text-blue-600 dark:text-blue-400 shrink-0 w-4 h-4" /> {section.title}
                </h3>
                <ul className="space-y-2.5">
                  {(section.steps || []).map((step, stepIdx) => (
                    <li key={stepIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-gray-300 leading-relaxed">
                      <FaCheckCircle className="text-emerald-500 mt-0.5 flex-shrink-0 w-3.5 h-3.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* 5. Key Features */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-5 sm:mb-6">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FaStar className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Key Features</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(aboutData.features || []).map((feature, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3.5 bg-gray-50/70 dark:bg-gray-800/50 rounded-xl border border-gray-200/70 dark:border-gray-700/70 hover:border-blue-300/70 dark:hover:border-blue-700/60 transition-colors">
                <FaCheckCircle className="text-emerald-500 flex-shrink-0 w-4 h-4" />
                <span className="text-xs sm:text-sm text-slate-700 dark:text-gray-200 font-medium">{feature}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 6. Our Journey */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-3">
            <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <FaRocket className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{aboutData.journey?.title || 'Our Journey'}</h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 dark:text-gray-300 text-center mb-7 max-w-3xl mx-auto leading-relaxed">
            {aboutData.journey?.story || ''}
          </p>
          <div className="relative">
            <div className="absolute left-6 sm:left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-500 to-purple-500 opacity-60"></div>
            <div className="space-y-5 sm:space-y-6">
              {(aboutData.journey?.milestones || []).map((milestone, idx) => (
                <div key={idx} className="relative flex items-start gap-3.5 sm:gap-6">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-xs sm:text-base flex-shrink-0 relative z-10 shadow-md ring-4 ring-white dark:ring-gray-900">
                    {milestone.year}
                  </div>
                  <div className="bg-gray-50/70 dark:bg-gray-800/50 rounded-xl p-4 sm:p-5 border border-gray-200/70 dark:border-gray-700/70 flex-1 min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-1">{milestone.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed">{milestone.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 7. Who We Serve */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-5 sm:mb-6">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FaUsers className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Who We Serve</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-5">
            {(aboutData.whoWeServe || []).map((audience, idx) => (
              <div key={idx} className="bg-gradient-to-br from-emerald-50/70 to-blue-50/50 dark:from-emerald-950/25 dark:to-blue-950/25 rounded-xl p-5 border border-emerald-200/70 dark:border-emerald-800/60 text-center">
                <FaUsers className="text-emerald-600 dark:text-emerald-400 text-2xl mx-auto mb-2.5" />
                <p className="text-xs sm:text-sm text-slate-700 dark:text-gray-200 font-medium leading-relaxed">{audience}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 8. Team Section */}
        <div className="space-y-5 sm:space-y-6">
          {/* CEO Spotlight */}
          <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-8 transition-colors">
            <div className="flex items-center justify-center gap-2.5 mb-6 sm:mb-8">
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <FaUserFriends className="w-4 h-4" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Leadership Spotlight</h2>
            </div>
            <div className="flex flex-col lg:flex-row items-center lg:items-start gap-8 lg:gap-12 max-w-6xl mx-auto">
              {/* Left: Main Profile */}
              <div className="flex-1 text-center lg:text-left">
                <div className="w-40 h-40 sm:w-52 sm:h-52 mx-auto lg:mx-0 relative rounded-full overflow-hidden border-4 border-purple-500/80 shadow-xl mb-5">
                  <img src="/assets/images/bhavith_ceo.png" alt="Bhavith Tungena" className="w-full h-full object-cover" />
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mb-2">Bhavith Tungena</h3>
                <div className="inline-block bg-blue-100 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-800/60 px-3.5 py-1 rounded-full mb-4">
                  <p className="text-blue-700 dark:text-blue-300 font-bold text-sm sm:text-base">CEO & Founder</p>
                </div>
                <p className="text-sm sm:text-lg text-slate-600 dark:text-gray-300 italic mb-5 leading-relaxed">
                  "Innovating at the intersection of Real Estate and Artificial Intelligence."
                </p>
                <div className="bg-gradient-to-br from-purple-50/70 to-blue-50/60 dark:from-purple-950/25 dark:to-blue-950/25 p-4 sm:p-5 rounded-xl border border-purple-200/60 dark:border-purple-800/60 text-left">
                  <h4 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                    <FaRocket className="text-purple-500 w-4 h-4 shrink-0" /> Visionary & Technologist
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 mb-4 leading-relaxed">
                    A visionary leader and motivational speaker with immense experience in real estate and software development.
                    Expertise in <strong>Machine Learning, Data Science, and GenAI</strong>.
                    Currently pursuing engineering at <span className="text-purple-600 dark:text-purple-400 font-medium">Kakatiya Institute of Technology & Science, Warangal (2022-2026)</span>.
                  </p>
                  <a href="https://www.linkedin.com/in/bhavith-tungena-b6689727a/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 text-white bg-blue-600 hover:bg-blue-700 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-sm w-full sm:w-auto">
                    <FaGlobe /> Connect on LinkedIn
                  </a>
                </div>
              </div>

              {/* Right: Featured Moments / Gallery */}
              <div className="flex-1 w-full max-w-md lg:max-w-none">
                <div className="grid grid-cols-2 gap-3 sm:gap-4 relative">
                  <div className="col-span-1 row-span-2 rounded-2xl overflow-hidden shadow-lg h-64 sm:h-80 border border-gray-200/60 dark:border-gray-700">
                    <img src="/assets/images/bhavith_ceo_2.jpg" alt="Bhavith Tungena - Speaking" className="w-full h-full object-cover hover:scale-105 transition-transform duration-500" />
                  </div>
                  <div className="col-span-1 rounded-2xl overflow-hidden shadow-lg h-32 sm:h-36 border border-gray-200/60 dark:border-gray-700">
                    <img src="/assets/images/bhavith_ceo_3.jpg" alt="Bhavith Tungena - Event" className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-500" />
                  </div>
                  <div className="col-span-1 bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center text-white h-[116px] sm:h-40 border border-white/10 shadow-lg">
                    <div className="text-center p-3">
                      <FaStar className="text-2xl sm:text-3xl mx-auto mb-1.5 text-yellow-300" />
                      <span className="font-bold text-xs sm:text-sm leading-snug block">Most Eligible & Motivational Speaker</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
            <div className="flex items-center justify-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <FaUserFriends className="w-4 h-4" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Meet Our Team</h2>
            </div>
            <p className="text-sm sm:text-base text-slate-600 dark:text-gray-300 text-center mb-6 max-w-3xl mx-auto">
              {aboutData.team || ''}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {(aboutData.teamMembers || []).map((member, idx) => (
                <div key={idx} className="bg-gray-50/70 dark:bg-gray-800/50 rounded-xl p-5 border border-gray-200/70 dark:border-gray-700/70 text-center hover:border-purple-300/70 dark:hover:border-purple-700/60 transition-colors">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center text-white text-xl sm:text-2xl font-bold mx-auto mb-3.5 shadow-md">
                    {member.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-0.5">{member.name}</h3>
                  <p className="text-xs sm:text-sm text-blue-600 dark:text-blue-400 font-semibold mb-2">{member.role}</p>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-400 leading-relaxed">{member.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 9. Trust & Security */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FaShieldAlt className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Trust & Security</h2>
          </div>
          <p className="text-sm sm:text-base text-slate-600 dark:text-gray-300 text-center max-w-3xl mx-auto leading-relaxed">
            {aboutData.trust || ''}
          </p>
        </div>

        {/* 10. FAQ Section */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-5 sm:mb-6">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FaQuestionCircle className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-2.5 max-w-4xl mx-auto">
            {(aboutData.faqs || []).map((faq, idx) => (
              <div key={idx} className="border border-gray-200/80 dark:border-gray-700/80 rounded-xl overflow-hidden transition-colors">
                <button
                  onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                  className="w-full p-4 sm:p-5 text-left bg-gray-50/70 dark:bg-gray-800/50 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 transition-colors flex items-center justify-between gap-3"
                >
                  <span className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white leading-snug">{faq.question}</span>
                  {expandedFaq === idx ? (
                    <FaChevronUp className="text-blue-600 dark:text-blue-400 shrink-0 w-3.5 h-3.5" />
                  ) : (
                    <FaChevronDown className="text-gray-400 dark:text-gray-500 shrink-0 w-3.5 h-3.5" />
                  )}
                </button>
                <AnimatePresence>
                  {expandedFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 sm:p-5 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800">
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed">{renderFaqAnswer(faq.answer)}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

        {/* 10.5 Department Contacts Section */}
        <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
          <div className="flex items-center justify-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <FaEnvelope className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Contact Our Departments</h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-400 text-center max-w-2xl mx-auto mb-6">
            Have specific questions? Reach out to our dedicated departments directly for a faster response. We are here to help!
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
            <a
              href="mailto:urbansetu.noreply@gmail.com"
              className="group flex flex-col items-center text-center p-5 rounded-xl border border-blue-200/70 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 hover:border-blue-400/70 dark:hover:border-blue-700 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-3">
                <FaEnvelope className="text-lg" />
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">Support & Feedback</h3>
              <p className="text-xs text-slate-500 dark:text-gray-400 mt-1.5 leading-relaxed">For bug reports, feature suggestions, or general assistance.</p>
              <p className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 mt-3 break-all">urbansetu.noreply@gmail.com</p>
            </a>

            <a
              href="mailto:info.urbansetu@gmail.com"
              className="group flex flex-col items-center text-center p-5 rounded-xl border border-amber-200/70 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 hover:border-amber-400/70 dark:hover:border-amber-700 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-3">
                <span className="text-lg font-bold">ℹ️</span>
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">General Inquiries</h3>
              <p className="text-xs text-slate-500 dark:text-gray-400 mt-1.5 leading-relaxed">For platform information, partnerships, or media inquiries.</p>
              <p className="text-xs sm:text-sm font-semibold text-amber-600 dark:text-amber-400 mt-3 break-all">info.urbansetu@gmail.com</p>
            </a>

            <a
              href="mailto:auth.urbansetu@gmail.com"
              className="group flex flex-col items-center text-center p-5 rounded-xl border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 hover:border-emerald-400/70 dark:hover:border-emerald-700 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-3">
                <FaShieldAlt className="text-lg" />
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">Accounts & Legal</h3>
              <p className="text-xs text-slate-500 dark:text-gray-400 mt-1.5 leading-relaxed">For authentication issues, account recovery, or privacy concerns.</p>
              <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400 mt-3 break-all">auth.urbansetu@gmail.com</p>
            </a>
          </div>
        </div>

        {/* 11. Share Your Feedback */}
        <div className="bg-gradient-to-br from-purple-50/80 via-white to-blue-50/80 dark:from-purple-950/30 dark:via-gray-900 dark:to-blue-950/30 rounded-2xl shadow-sm p-6 sm:p-8 text-center border border-purple-200/70 dark:border-purple-800/50">
          <span className="text-3xl sm:text-4xl mb-2.5 block">📋</span>
          <h2 className="text-xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mb-2">Share Your Feedback</h2>
          <p className="text-slate-600 dark:text-gray-300 text-sm sm:text-base max-w-2xl mx-auto mb-2 leading-relaxed">
            Your voice shapes the future of UrbanSetu. Tell us what you love, what needs improvement, and what features you'd like to see next.
          </p>
          <p className="text-amber-600 dark:text-amber-400 font-semibold text-xs sm:text-sm mb-5">
            🪙 Fill the survey & earn 10 SetuCoins!
          </p>
          <a
            href="https://docs.google.com/forms/d/e/1FAIpQLSfczXodXme_kSsff2XNktDp6y9r0DyXm_abV9VIqK3PcBKhVg/viewform"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-6 sm:px-8 py-3 rounded-xl font-semibold text-sm sm:text-base transition-colors shadow-md w-full sm:w-auto min-h-[46px]"
          >
            📋 Take the 2-Minute Survey
          </a>
          <p className="text-gray-400 dark:text-gray-500 text-xs mt-3">Takes ~2 minutes • Completely anonymous • Helps us build better</p>
        </div>
      </div>
      <ContactSupportWrapper />
    </div>
  );
}
