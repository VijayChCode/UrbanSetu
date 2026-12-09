import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaShieldAlt,
  FaFileContract,
  FaUserShield,
  FaCheckCircle,
  FaExternalLinkAlt,
  FaSignOutAlt,
  FaArrowLeft
} from 'react-icons/fa';
import { updateUserSuccess } from '../redux/user/userSlice';
import { authenticatedFetch } from '../utils/auth';
import { socket } from '../utils/socket';
import { useSignout } from '../hooks/useSignout';
import UrbanSetuSpinner from './UrbanSetuSpinner';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const POLICY_READABLE_PATHS = [
  '/terms',
  '/user/terms',
  '/admin/terms',
  '/privacy',
  '/user/privacy',
  '/admin/privacy',
  '/cookie-policy',
  '/user/cookie-policy',
  '/admin/cookie-policy',
  '/account-conflict'
];

const isVersionRecordedAccepted = (user, version) => {
  if (!user || !version) return false;
  const consent = user.policyConsent;
  if (!consent) return false;
  if (consent.lastAcceptedVersion === version) return true;
  if (Array.isArray(consent.acceptedVersions)) {
    return consent.acceptedVersions.some((item) => item && item.version === version);
  }
  return false;
};

const PolicyConsentGate = ({ sessionChecked = false }) => {
  const { currentUser, isSigningOut } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { signout } = useSignout();

  const [policyState, setPolicyState] = useState(null);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [returnPathBeforeRead, setReturnPathBeforeRead] = useState(null);

  // In-session guard prevents in-flight API responses or duplicate renders from re-opening an already-accepted version
  const acceptedVersionsRef = useRef(new Set());
  const lastFetchAtRef = useRef(0);
  const isFetchingRef = useRef(false);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';
  const termsRoute = isAdmin ? '/admin/terms' : '/user/terms';
  const privacyRoute = isAdmin ? '/admin/privacy' : '/user/privacy';

  const isLegalReadRoute = POLICY_READABLE_PATHS.some((p) => location.pathname.startsWith(p));
  const isAuthOrRecoveryRoute = ['/sign-in', '/sign-up', '/forgot-password', '/account-revocation', '/restore-property'].some((p) =>
    location.pathname.startsWith(p)
  );

  const applyEvaluatedStatus = useCallback((status, userObj = currentUserRef.current) => {
    if (!status || !status.requiresAcceptance || !status.version) {
      setPolicyState(null);
      return;
    }

    if (
      acceptedVersionsRef.current.has(status.version) ||
      isVersionRecordedAccepted(userObj, status.version)
    ) {
      setPolicyState(null);
      return;
    }

    setPolicyState(status);
  }, []);

  const fetchPolicyStatus = useCallback(async ({ force = false } = {}) => {
    const userObj = currentUserRef.current;
    if (!userObj?._id || isFetchingRef.current) return;

    const now = Date.now();
    if (!force && now - lastFetchAtRef.current < 5 * 60 * 1000) {
      return;
    }

    isFetchingRef.current = true;
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/policy-status`, {
        method: 'GET',
        autoRedirect: false
      });
      if (!res.ok) return;
      const data = await res.json();
      lastFetchAtRef.current = Date.now();

      if (data?.success && data.policyStatus) {
        if (!data.policyStatus.requiresAcceptance && data.policyStatus.version) {
          acceptedVersionsRef.current.add(data.policyStatus.version);
        }
        applyEvaluatedStatus(data.policyStatus, {
          ...userObj,
          policyConsent: data.policyConsent ?? userObj.policyConsent
        });
      }
    } catch {
      // Non-blocking: avoid interrupting user on transient network failure
    } finally {
      isFetchingRef.current = false;
    }
  }, [applyEvaluatedStatus]);

  // Reset local guard cleanly when user changes or logs out
  useEffect(() => {
    if (!currentUser?._id) {
      acceptedVersionsRef.current.clear();
      lastFetchAtRef.current = 0;
      setPolicyState(null);
      setHasReviewed(false);
      setErrorMsg('');
      setReturnPathBeforeRead(null);
      return;
    }

    if (currentUser.policyStatus) {
      if (!currentUser.policyStatus.requiresAcceptance && currentUser.policyStatus.version) {
        acceptedVersionsRef.current.add(currentUser.policyStatus.version);
      }
      applyEvaluatedStatus(currentUser.policyStatus, currentUser);
    } else if (sessionChecked) {
      // Fallback check when persisted/partial Redux user lacks policyStatus
      fetchPolicyStatus({ force: true });
    }
  }, [currentUser, sessionChecked, applyEvaluatedStatus, fetchPolicyStatus]);

  // Listen for real-time batch dispatches, tab focus, periodic rollover (e.g. midnight Dec 15 / Jan 5), and cross-tab sync
  useEffect(() => {
    if (!currentUser?._id) return;

    const handleSocketPolicyUpdate = (payload) => {
      if (payload?.version && acceptedVersionsRef.current.has(payload.version)) {
        return;
      }
      fetchPolicyStatus({ force: true });
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchPolicyStatus({ force: false });
      }
    };

    const handleStorageSync = (e) => {
      if (e.key === `urbansetu_policy_accepted_${currentUser._id}` && e.newValue) {
        acceptedVersionsRef.current.add(e.newValue);
        setPolicyState(null);
        setHasReviewed(false);
        setErrorMsg('');
      }
    };

    if (socket) {
      socket.on('policyUpdateRequired', handleSocketPolicyUpdate);
    }
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageSync);

    const intervalId = setInterval(() => {
      fetchPolicyStatus({ force: true });
    }, 30 * 60 * 1000); // Re-check every 30 minutes for long-lived tabs

    return () => {
      if (socket) {
        socket.off('policyUpdateRequired', handleSocketPolicyUpdate);
      }
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageSync);
      clearInterval(intervalId);
    };
  }, [currentUser?._id, fetchPolicyStatus]);

  const activeModal = Boolean(
    currentUser?._id &&
      !isSigningOut &&
      !isAuthOrRecoveryRoute &&
      sessionChecked &&
      policyState?.requiresAcceptance &&
      policyState?.version &&
      !acceptedVersionsRef.current.has(policyState.version) &&
      !isVersionRecordedAccepted(currentUser, policyState.version)
  );

  // Lock page scrolling while blocking modal is visible
  useEffect(() => {
    if (activeModal && !isLegalReadRoute) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = previousOverflow;
      };
    }
    return undefined;
  }, [activeModal, isLegalReadRoute]);

  const handleOpenPolicyInSameTab = (targetRoute) => {
    if (!isLegalReadRoute) {
      setReturnPathBeforeRead(location.pathname + location.search);
    }
    navigate(targetRoute);
  };

  const handleAccept = async (e) => {
    e?.preventDefault();
    if (!policyState?.version || !hasReviewed || submitting) return;

    setSubmitting(true);
    setErrorMsg('');
    const targetVersion = policyState.version;

    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/user/accept-policy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ version: targetVersion }),
        autoRedirect: false
      });

      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.message || 'Unable to record acceptance. Please try again.');
        return;
      }

      // Immediately lock this version locally so in-flight checks cannot re-trigger the modal
      acceptedVersionsRef.current.add(targetVersion);
      try {
        localStorage.setItem(`urbansetu_policy_accepted_${currentUser._id}`, targetVersion);
      } catch {
        // Ignore storage errors
      }

      setPolicyState(null);
      setHasReviewed(false);
      setReturnPathBeforeRead(null);

      dispatch(
        updateUserSuccess({
          ...currentUser,
          policyConsent: data.policyConsent,
          policyStatus: data.policyStatus
        })
      );

      toast.success('Updated Terms & Privacy Policy accepted. Thank you!');
    } catch {
      setErrorMsg('Network error while saving your consent. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!activeModal) return null;

  // When reading /terms or /privacy, replace the full blocker with a slim sticky bar so the full text is readable
  if (isLegalReadRoute) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-[10040] flex justify-center pointer-events-none">
        <div className="pointer-events-auto max-w-xl w-full bg-slate-900/95 backdrop-blur-md text-white border border-blue-500/40 rounded-2xl px-4 py-3 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-center sm:text-left">
            <FaShieldAlt className="text-blue-400 shrink-0 text-lg" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-300">
                {policyState.periodLabel} Policy Review
              </p>
              <p className="text-xs text-slate-300">
                Finished reviewing? Return to accept and unlock full access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(returnPathBeforeRead || (isAdmin ? '/admin' : '/user'))}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg transition-all active:scale-95"
          >
            <FaArrowLeft className="text-[10px]" /> Return & Accept
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[10050] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-consent-title"
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-gray-200 dark:border-slate-700/80 overflow-hidden my-auto">
        {/* Top gradient accent */}
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600" />

        <form onSubmit={handleAccept} className="p-6 sm:p-8">
          {/* Header */}
          <div className="flex items-start gap-4 mb-5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 shrink-0">
              <FaShieldAlt className="text-xl" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
                  {policyState.type === 'annual' ? 'Annual Policy Review' : 'Quarterly Policy Review'}
                </span>
                {policyState.effectiveDate && (
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                    Effective {policyState.effectiveDate}
                  </span>
                )}
              </div>
              <h2
                id="policy-consent-title"
                className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white leading-tight"
              >
                {policyState.title || 'Updated Terms & Privacy Policy'}
              </h2>
            </div>
          </div>

          <p className="text-sm text-gray-600 dark:text-slate-300 leading-relaxed mb-5">
            {policyState.subtitle ||
              'We have updated our Terms & Conditions and Privacy Policy. Please review the changes and confirm your acceptance before continuing.'}
          </p>

          {/* Key Highlights */}
          {Array.isArray(policyState.highlights) && policyState.highlights.length > 0 && (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 rounded-2xl p-4 mb-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                What you are reviewing ({policyState.periodLabel})
              </p>
              <ul className="space-y-2">
                {policyState.highlights.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-gray-700 dark:text-slate-200">
                    <FaCheckCircle className="text-emerald-500 mt-0.5 shrink-0 text-xs" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Direct Links to Full Documents */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <button
              type="button"
              onClick={() => handleOpenPolicyInSameTab(termsRoute)}
              className="flex items-center justify-between gap-2 p-3 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/80 dark:hover:bg-blue-900/40 text-left transition-colors group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FaFileContract className="text-blue-600 dark:text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900 dark:text-white truncate">Terms & Conditions</p>
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 truncate">Read full terms</p>
                </div>
              </div>
              <FaExternalLinkAlt className="text-[10px] text-blue-500 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenPolicyInSameTab(privacyRoute)}
              className="flex items-center justify-between gap-2 p-3 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/40 text-left transition-colors group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FaUserShield className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-gray-900 dark:text-white truncate">Privacy Policy</p>
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 truncate">Read full privacy</p>
                </div>
              </div>
              <FaExternalLinkAlt className="text-[10px] text-indigo-500 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Consent Checkbox */}
          <label
            htmlFor="policy-update-checkbox"
            className="flex items-start gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-gray-50/80 dark:bg-slate-800/40 cursor-pointer select-none mb-5 hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
          >
            <input
              id="policy-update-checkbox"
              type="checkbox"
              checked={hasReviewed}
              onChange={(e) => {
                setHasReviewed(e.target.checked);
                if (errorMsg) setErrorMsg('');
              }}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
            />
            <span className="text-xs sm:text-sm text-gray-700 dark:text-slate-200 leading-snug">
              I confirm that I have reviewed and accept the updated UrbanSetu{' '}
              <span className="font-semibold text-gray-900 dark:text-white">Terms & Conditions</span> and{' '}
              <span className="font-semibold text-gray-900 dark:text-white">Privacy Policy</span> ({policyState.periodLabel}).
            </span>
          </label>

          {errorMsg && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-900/25 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => signout({ showToast: true, navigateTo: '/sign-in' })}
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border border-gray-200 dark:border-slate-700 transition-colors disabled:opacity-50"
            >
              <FaSignOutAlt /> Sign Out
            </button>

            <button
              type="submit"
              disabled={!hasReviewed || submitting}
              className="w-full sm:flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white text-sm font-bold shadow-lg shadow-blue-500/25 transition-all active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <UrbanSetuSpinner size="sm" isBright={true} />
                  Saving Acceptance...
                </>
              ) : (
                <>
                  <FaCheckCircle />
                  Accept & Continue to UrbanSetu
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PolicyConsentGate;
