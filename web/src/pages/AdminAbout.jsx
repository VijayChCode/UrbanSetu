import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import AboutSkeleton from '../components/skeletons/AboutSkeleton';
import { FaBullseye, FaGlobe, FaUsers, FaShieldAlt, FaUserFriends, FaStar, FaEdit, FaEye, FaCog, FaRocket, FaHeart, FaLock, FaCheckCircle, FaQuestionCircle, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { useSelector } from 'react-redux';
import { authenticatedFetch } from '../utils/auth';

import { usePageTitle } from '../hooks/usePageTitle';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://urbansetu-pvt4.onrender.com';

export default function AdminAbout() {
  // Set page title
  usePageTitle("About Management - Admin Panel");

  const [aboutData, setAboutData] = useState(null);
  const [editData, setEditData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState(null);
  const { currentUser } = useSelector((state) => state.user) || {};
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const fetchAboutData = async () => {
      try {
        const response = await authenticatedFetch(`${API_BASE_URL}/api/about`);
        if (response.ok) {
          const data = await response.json();
          setAboutData(data);
        }
      } catch (err) {
        setError('Failed to fetch About data.');
      } finally {
        setLoading(false);
      }
    };
    fetchAboutData();
  }, []);

  const handleEdit = () => {
    setEditData({
      heroTitle: aboutData.heroTitle || 'Welcome to UrbanSetu',
      heroText: aboutData.heroText || '',
      mission: aboutData.mission || '',
      vision: aboutData.vision || '',
      features: aboutData.features ? [...aboutData.features] : [],
      whoWeServe: aboutData.whoWeServe ? [...aboutData.whoWeServe] : [],
      coreValues: aboutData.coreValues ? [...aboutData.coreValues] : [],
      howItWorks: aboutData.howItWorks || {
        buyers: { title: '', steps: [] },
        sellers: { title: '', steps: [] },
        admins: { title: '', steps: [] }
      },
      journey: aboutData.journey || { title: '', story: '', milestones: [] },
      team: aboutData.team || '',
      teamMembers: aboutData.teamMembers ? [...aboutData.teamMembers] : [],
      faqs: aboutData.faqs ? [...aboutData.faqs] : [],
      trust: aboutData.trust || '',
      contact: aboutData.contact || '',
      socialLinks: aboutData.socialLinks || {
        email: '',
        instagram: '',
        x: '',
        facebook: '',
        youtube: ''
      },
      customFields: aboutData.customFields ? [...aboutData.customFields] : [],
    });
    setEditMode(true);
    setSuccess(false);
    setError('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setEditData((prev) => ({ ...prev, [name]: value }));
  };

  const handleListChange = (name, idx, value) => {
    setEditData((prev) => ({
      ...prev,
      [name]: prev[name].map((item, i) => (i === idx ? value : item)),
    }));
  };

  const handleAddListItem = (name) => {
    setEditData((prev) => ({ ...prev, [name]: [...prev[name], ''] }));
  };

  const handleRemoveListItem = (name, idx) => {
    setEditData((prev) => ({ ...prev, [name]: prev[name].filter((_, i) => i !== idx) }));
  };

  const handleSave = () => {
    setShowPasswordModal(true);
    setPassword('');
    setPasswordError('');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    if (!password) {
      setPasswordError('Password is required');
      return;
    }
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/verify-password/${currentUser._id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        // Password correct, proceed to save changes
        setShowPasswordModal(false);
        await doSaveEdit();
      } else {
        setPasswordError('Incorrect password, no information changed');
      }
    } catch (err) {
      setPasswordError('Incorrect password, no information changed');
    }
  };

  const doSaveEdit = async () => {
    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/about`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editData),
      });
      if (res.ok) {
        setAboutData(editData);
        setEditMode(false);
        setSuccess(true);
        setTimeout(() => setSuccess(false), 2000);
      } else {
        setError('Failed to save changes.');
      }
    } catch (err) {
      setError('Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditMode(false);
    setEditData(null);
    setError('');
    setSuccess(false);
  };

  // Custom fields handlers
  const handleCustomFieldChange = (idx, field, value) => {
    setEditData((prev) => ({
      ...prev,
      customFields: prev.customFields.map((item, i) => i === idx ? { ...item, [field]: value } : item)
    }));
  };
  const handleAddCustomField = () => {
    setEditData((prev) => ({
      ...prev,
      customFields: [...prev.customFields, { key: '', value: '' }]
    }));
  };
  const handleRemoveCustomField = (idx) => {
    setEditData((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((_, i) => i !== idx)
    }));
  };

  if (loading || !aboutData) {
    return <AboutSkeleton />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/40 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 py-6 sm:py-10 px-3 sm:px-6 lg:px-8 relative overflow-x-clip transition-colors duration-300">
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
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-400 dark:bg-blue-600 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 dark:opacity-10 animate-blob"></div>
        <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-purple-400 dark:bg-purple-600 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 dark:opacity-10 animate-blob" style={{ animationDelay: "2s" }}></div>
        <div className="absolute -bottom-32 left-20 w-96 h-96 bg-pink-400 dark:bg-pink-600 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-20 dark:opacity-10 animate-blob" style={{ animationDelay: "4s" }}></div>
      </div>

      <div className="max-w-6xl mx-auto relative z-10 animate-fade-in">
        {/* Admin Management Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-gray-900/90 border border-gray-200/80 dark:border-gray-800 rounded-2xl p-4 sm:px-6 shadow-sm mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <FaGlobe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-gray-900 dark:text-white leading-tight">About Page Manager</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Preview and edit public About page content</p>
            </div>
          </div>
          {!editMode && (
            <button
              onClick={handleEdit}
              className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-5 py-2.5 rounded-xl transition-colors shadow-sm font-semibold text-sm flex items-center justify-center gap-2 min-h-[42px]"
            >
              <FaEdit className="w-3.5 h-3.5" /> Edit Content
            </button>
          )}
        </div>
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-400">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            <FaCheckCircle className="w-4 h-4 shrink-0" /> Saved successfully!
          </div>
        )}
        {/* VIEW MODE */}
        {!editMode && (
          <div className="space-y-5 sm:space-y-6">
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
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300 leading-relaxed">{faq.answer}</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </div>

            {/* 12. Additional Information (Custom Fields) */}
            {aboutData.customFields && aboutData.customFields.length > 0 && (
              <div className="bg-white dark:bg-gray-900/90 rounded-2xl shadow-sm border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 transition-colors">
                <div className="flex items-center justify-center gap-2.5 mb-5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <FaGlobe className="w-4 h-4" />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Additional Information</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {aboutData.customFields.map((item, idx) => (
                    <div key={idx} className="bg-gray-50/70 dark:bg-gray-800/50 rounded-xl p-4 border border-gray-200/70 dark:border-gray-700/70">
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-1">{item.key}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-gray-300">{item.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 12. Share Your Feedback */}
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
        )}
        {/* EDIT MODE */}
        {editMode && (
          <div className="bg-white dark:bg-gray-900/90 border border-gray-200/80 dark:border-gray-800 rounded-2xl shadow-sm p-4 sm:p-6 lg:p-8 space-y-5">
            <div className="flex items-center gap-2 mb-6">
              <FaEdit className="text-blue-600 dark:text-blue-400" />
              <h2 className="text-2xl font-bold text-blue-700 dark:text-blue-400">Edit Information</h2>
            </div>
            {/* Hero Section */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 dark:text-gray-200">Hero Title</label>
              <input name="heroTitle" value={editData.heroTitle} onChange={handleChange} className="w-full border rounded p-2 mb-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" />
              <label className="block font-semibold mb-1 dark:text-gray-200">Hero Text</label>
              <textarea name="heroText" value={editData.heroText} onChange={handleChange} className="w-full border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" rows={2} />
            </div>
            {/* Mission */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 flex items-center gap-2 dark:text-gray-200"><FaBullseye className="text-purple-500" /> Our Mission</label>
              <textarea name="mission" value={editData.mission} onChange={handleChange} className="w-full border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" rows={2} />
            </div>
            {/* Features */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 flex items-center gap-2 dark:text-gray-200"><FaStar className="text-yellow-500" /> What We Offer</label>
              {editData.features.map((item, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input value={item} onChange={e => handleListChange('features', idx, e.target.value)} className="w-full border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" />
                  <button type="button" onClick={() => handleRemoveListItem('features', idx)} className="text-red-500 font-bold">&times;</button>
                </div>
              ))}
              <button type="button" onClick={() => handleAddListItem('features')} className="text-blue-600 dark:text-blue-400 underline">+ Add Feature</button>
            </div>
            {/* Who We Serve */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 flex items-center gap-2 dark:text-gray-200"><FaUsers className="text-green-500" /> Who We Serve</label>
              {editData.whoWeServe.map((item, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input value={item} onChange={e => handleListChange('whoWeServe', idx, e.target.value)} className="w-full border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" />
                  <button type="button" onClick={() => handleRemoveListItem('whoWeServe', idx)} className="text-red-500 font-bold">&times;</button>
                </div>
              ))}
              <button type="button" onClick={() => handleAddListItem('whoWeServe')} className="text-blue-600 dark:text-blue-400 underline">+ Add Audience</button>
            </div>
            {/* Trust & Transparency */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 flex items-center gap-2 dark:text-gray-200"><FaShieldAlt className="text-blue-500" /> Trust & Transparency</label>
              <textarea name="trust" value={editData.trust} onChange={handleChange} className="w-full border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" rows={2} />
            </div>
            {/* Our Team */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 flex items-center gap-2 dark:text-gray-200"><FaUserFriends className="text-purple-500" /> Our Team</label>
              <textarea name="team" value={editData.team} onChange={handleChange} className="w-full border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white" rows={2} />
            </div>

            {/* Additional Information (Custom Fields) */}
            <div className="mb-6">
              <label className="block font-semibold mb-1 flex items-center gap-2 dark:text-gray-200"><FaGlobe className="text-blue-400" /> Additional Information</label>
              {(editData.customFields || []).map((item, idx) => (
                <div key={idx} className="flex gap-2 mb-2">
                  <input
                    placeholder="Field Name"
                    value={item.key}
                    onChange={e => handleCustomFieldChange(idx, 'key', e.target.value)}
                    className="w-1/3 border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                  />
                  <input
                    placeholder="Field Value"
                    value={item.value}
                    onChange={e => handleCustomFieldChange(idx, 'value', e.target.value)}
                    className="w-2/3 border rounded p-2 dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                  />
                  <button type="button" onClick={() => handleRemoveCustomField(idx)} className="text-red-500 font-bold">&times;</button>
                </div>
              ))}
              <button type="button" onClick={handleAddCustomField} className="text-blue-600 dark:text-blue-400 underline">+ Add Field</button>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 justify-end">
              <button onClick={handleCancel} disabled={saving} className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 min-h-[42px]">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-blue-700 disabled:opacity-50 min-h-[42px]">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}
        {/* Password Modal */}
        {showPasswordModal && (
          <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50 p-3 sm:p-4">
            <form onSubmit={handlePasswordSubmit} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl p-5 sm:p-6 w-full max-w-sm flex flex-col gap-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2"><FaEdit className="text-blue-600 dark:text-blue-400" /> Confirm Password</h3>
              <input
                type="password"
                className="border border-gray-300 dark:border-gray-600 rounded-xl p-3 w-full bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoFocus
              />
              {passwordError && <div className="text-red-600 dark:text-red-400 text-sm">{passwordError}</div>}
              <div className="flex flex-col-reverse sm:flex-row gap-2 justify-end">
                <button type="button" onClick={() => setShowPasswordModal(false)} className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 font-semibold text-sm">Cancel</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700">Confirm</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
