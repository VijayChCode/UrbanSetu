import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaBan, FaChartLine, FaCheck, FaCoins, FaCrown, FaExclamationTriangle, FaEye, FaExternalLinkAlt,
  FaFire, FaLock, FaMousePointer, FaRocket, FaShieldAlt, FaStar, FaTimes, FaTicketAlt
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import { authenticatedFetch } from '../../utils/auth';
import UrbanSetuSpinner from '../UrbanSetuSpinner';
import PaymentModal from '../PaymentModal';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export default function PromotionCheckoutModal({
  isOpen,
  onClose,
  kind = 'listing_boost', // 'listing_boost' | 'agent_subscription'
  listing = null,
  portfolioListings = [],
  initialPlanId = null,
  onSuccess = null,
}) {
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalog, setCatalog] = useState(null);
  const [selectedPlanId, setSelectedPlanId] = useState(initialPlanId || (kind === 'agent_subscription' ? 'pro' : 'featured_15'));
  const [useBoostCredit, setUseBoostCredit] = useState(false);
  const [redeemCoins, setRedeemCoins] = useState(false);
  const [gateway, setGateway] = useState('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [showUpgradePlans, setShowUpgradePlans] = useState(false);
  const [justActivatedMsg, setJustActivatedMsg] = useState('');
  const [showUnifiedPaymentModal, setShowUnifiedPaymentModal] = useState(false);
  const [promoPaymentAppointment, setPromoPaymentAppointment] = useState(null);
  const [cancelStep, setCancelStep] = useState('none'); // 'none' | 'confirm' | 'otp'
  const [cancelTarget, setCancelTarget] = useState('portfolio_boost');
  const [cancelReason, setCancelReason] = useState('No longer needed right now');
  const [cancelOtp, setCancelOtp] = useState('');
  const [cancelMaskedEmail, setCancelMaskedEmail] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelSendingOtp, setCancelSendingOtp] = useState(false);
  const [cancelOtpCooldown, setCancelOtpCooldown] = useState(0);
  const [subscriptionReceiptPendingClose, setSubscriptionReceiptPendingClose] = useState(false);

  useEffect(() => {
    if (cancelOtpCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCancelOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cancelOtpCooldown]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedPlanId(initialPlanId || (kind === 'agent_subscription' ? 'pro' : 'featured_15'));
    setUseBoostCredit(false);
    setRedeemCoins(false);
    setShowUpgradePlans(false);
    setJustActivatedMsg('');
    setShowUnifiedPaymentModal(false);
    setPromoPaymentAppointment(null);
    setCancelStep('none');
    setCancelTarget(kind === 'agent_subscription' ? 'agent_subscription' : 'portfolio_boost');
    setCancelReason('No longer needed right now');
    setCancelOtp('');
    setCancelMaskedEmail('');
    setCancelSendingOtp(false);
    setCancelOtpCooldown(0);
    setSubscriptionReceiptPendingClose(false);

    let active = true;
    (async () => {
      setLoadingCatalog(true);
      try {
        const res = await authenticatedFetch(`${API_BASE_URL}/api/monetization/catalog`);
        const data = await res.json();
        if (active && res.ok && data.success) {
          setCatalog(data);
          if (kind === 'listing_boost' && data.userContext?.portfolioPromotion?.isActive && data.userContext?.portfolioPromotion?.planId) {
            setSelectedPlanId(data.userContext.portfolioPromotion.planId);
          } else if (kind === 'agent_subscription' && data.userContext?.agent?.tierId && data.userContext.agent.tierId !== 'free') {
            setSelectedPlanId(data.userContext.agent.tierId);
          }
          if (!data.gateways?.razorpayConfigured && data.gateways?.paypalConfigured) {
            setGateway('paypal');
          } else {
            setGateway('razorpay');
          }
        }
      } catch (err) {
        if (active) toast.error('Failed to load monetization catalog.');
      } finally {
        if (active) setLoadingCatalog(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isOpen, kind, initialPlanId]);

  const plans = useMemo(() => {
    if (!catalog) return [];
    if (kind === 'agent_subscription') {
      return (catalog.agentTiers || []).filter((t) => t.id !== 'free');
    }
    return catalog.promotionPlans || [];
  }, [catalog, kind]);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0] || null,
    [plans, selectedPlanId]
  );

  const userContext = catalog?.userContext || {};
  const agentInfo = userContext.agent || null;
  const setuCoinsBalance = Number(userContext.setuCoinsBalance || 0);
  const portfolioPromotion = userContext.portfolioPromotion || null;
  const verifiedListingsCount = Number(userContext.verifiedListingsCount || 0);
  const activeSubscriptions = Array.isArray(userContext.activeSubscriptions) ? userContext.activeSubscriptions : [];
  const activeBoostOrders = Array.isArray(userContext.activeBoostOrders) ? userContext.activeBoostOrders : [];
  const isPortfolioActive =
    kind === 'listing_boost' &&
    Boolean(
      portfolioPromotion?.isActive &&
      (!portfolioPromotion?.expiresAt || new Date(portfolioPromotion.expiresAt) > new Date())
    );
  const isAgentActive =
    kind === 'agent_subscription' &&
    Boolean(
      agentInfo?.tierId &&
      agentInfo.tierId !== 'free' &&
      (!agentInfo?.expiresAt || new Date(agentInfo.expiresAt) > new Date())
    );

  // Build intelligent list of cancellable targets (Portfolio Boost, Agent Tier, specific orders if multiple orders exist, or All)
  const cancellableOptions = useMemo(() => {
    const opts = [];
    activeSubscriptions.forEach((sub) => {
      opts.push({
        target: sub.target,
        title: sub.title,
        badgeLabel: sub.badgeLabel,
        expiresAt: sub.expiresAt,
        description: sub.scopeSummary,
      });
    });

    if (activeBoostOrders.length > 1) {
      activeBoostOrders.forEach((ord) => {
        opts.push({
          target: `order:${ord.orderId}`,
          title: `${ord.planName} (Order #${ord.orderId.slice(-6)})`,
          badgeLabel: 'Single Boost Order',
          expiresAt: ord.expiresAt,
          description: `Cancel only this order (${ord.durationDays} days · ₹${Number(ord.finalAmountInr || 0).toLocaleString('en-IN')}); keeps remaining active plan`,
        });
      });
    }

    if (activeSubscriptions.length > 1) {
      opts.push({
        target: 'all',
        title: 'All Active Subscriptions',
        badgeLabel: `${activeSubscriptions.length} Active Plans`,
        expiresAt: null,
        description: 'Halt both Portfolio Property Boost and Agent Tier subscription together',
      });
    }
    return opts;
  }, [activeSubscriptions, activeBoostOrders]);

  const openCancelFlow = (defaultTarget) => {
    const preferred = cancellableOptions.find((o) => o.target === defaultTarget)?.target
      || cancellableOptions[0]?.target
      || defaultTarget;
    setCancelTarget(preferred);
    setCancelOtp('');
    setCancelMaskedEmail('');
    setCancelSendingOtp(false);
    setCancelOtpCooldown(0);
    setSubscriptionReceiptPendingClose(false);
    setCancelStep('confirm');
  };

  const handleSendCancelOtp = async () => {
    if (cancelSendingOtp || cancelLoading) return;
    if (cancelStep === 'otp' && cancelOtpCooldown > 0) {
      toast.info(`Please wait ${cancelOtpCooldown}s before requesting a new OTP.`);
      return;
    }
    setCancelSendingOtp(true);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/monetization/subscription/cancel/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          target: cancelTarget,
          reason: cancelReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to send verification OTP');
      }
      setCancelMaskedEmail(data.maskedEmail || 'your email');
      setCancelStep('otp');
      setCancelOtpCooldown(30);
      toast.success(data.message || 'Verification OTP sent to your email.');
    } catch (err) {
      toast.error(err?.message || 'Unable to send OTP');
    } finally {
      setCancelSendingOtp(false);
    }
  };

  const handleConfirmCancelSubscription = async (e) => {
    if (e) e.preventDefault();
    if (!cancelOtp || cancelOtp.trim().length < 6) {
      toast.error('Please enter the 6-digit OTP from your email.');
      return;
    }
    setCancelLoading(true);
    try {
      const res = await authenticatedFetch(`${API_BASE_URL}/api/monetization/subscription/cancel/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          otp: cancelOtp.trim(),
          target: cancelTarget,
          reason: cancelReason,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Cancellation verification failed');
      }
      toast.success(data.message || 'Subscription cancelled and halted.');
      window.dispatchEvent(new CustomEvent('promotionCancelled', { detail: { target: cancelTarget } }));
      if (typeof onSuccess === 'function') {
        await Promise.resolve(onSuccess({ cancelled: true, ...data })).catch(() => {});
      }
      const freshRes = await authenticatedFetch(`${API_BASE_URL}/api/monetization/catalog`);
      const freshData = await freshRes.json().catch(() => null);
      if (freshRes.ok && freshData?.success) {
        setCatalog(freshData);
      }
      setCancelStep('none');
      setCancelOtp('');
      if (!data.remainingActivePlan || kind === 'agent_subscription') {
        onClose();
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to confirm cancellation');
    } finally {
      setCancelLoading(false);
    }
  };

  const activeTierObj = useMemo(() => {
    if (!catalog || !agentInfo) return null;
    return (catalog.agentTiers || []).find((t) => t.id === agentInfo.tierId) || null;
  }, [catalog, agentInfo]);

  const smartExtendInfo = useMemo(() => {
    if (!selectedPlan) return null;
    if (kind === 'listing_boost' && isPortfolioActive) {
      const currentPlanObj = plans.find((p) => p.id === portfolioPromotion?.planId);
      const currentWeight = Number(portfolioPromotion?.boostWeight || currentPlanObj?.boostWeight || 200);
      const nextWeight = Number(selectedPlan.boostWeight || 200);
      const baseMs = portfolioPromotion?.expiresAt
        ? Math.max(Date.now(), new Date(portfolioPromotion.expiresAt).getTime())
        : Date.now();
      const projectedExpiry = new Date(baseMs + Number(selectedPlan.durationDays || 7) * 24 * 60 * 60 * 1000);

      let mode = 'extend_same';
      let headline = `Extends your ${portfolioPromotion.planName || currentPlanObj?.name || 'Active Plan'} by +${selectedPlan.durationDays} days`;
      if (currentWeight > nextWeight) {
        mode = 'extend_keep_higher';
        headline = `Smart Extend: adds +${selectedPlan.durationDays} days while retaining your higher ${portfolioPromotion.badgeLabel || 'Premier'} (Weight +${currentWeight}) tier`;
      } else if (nextWeight > currentWeight) {
        mode = 'upgrade';
        headline = `Upgrades to ${selectedPlan.badgeLabel} (Weight +${nextWeight}) & adds +${selectedPlan.durationDays} days onto your active period`;
      }

      return {
        mode,
        headline,
        projectedExpiry,
        resultingBadge: currentWeight > nextWeight ? portfolioPromotion.badgeLabel : selectedPlan.badgeLabel,
        resultingWeight: Math.max(currentWeight, nextWeight),
      };
    }

    if (kind === 'agent_subscription' && isAgentActive) {
      const baseMs = agentInfo?.expiresAt
        ? Math.max(Date.now(), new Date(agentInfo.expiresAt).getTime())
        : Date.now();
      const projectedExpiry = new Date(baseMs + Number(selectedPlan.durationDays || 30) * 24 * 60 * 60 * 1000);
      const isSameTier = agentInfo.tierId === selectedPlan.id;
      return {
        mode: isSameTier ? 'extend_same' : 'upgrade',
        headline: isSameTier
          ? `Extends your ${selectedPlan.name} by +${selectedPlan.durationDays} days`
          : `Switches to ${selectedPlan.name} for ${selectedPlan.durationDays} days`,
        projectedExpiry,
      };
    }
    return null;
  }, [kind, isPortfolioActive, isAgentActive, portfolioPromotion, agentInfo, selectedPlan, plans]);

  const availableCredits = Number(agentInfo?.boostCreditsRemaining || 0);
  const canUseCredit = kind === 'listing_boost' && availableCredits > 0;

  const pricingPreview = useMemo(() => {
    if (!selectedPlan) return { baseInr: 0, tierDiscountInr: 0, coinDiscountInr: 0, coinsUsed: 0, finalInr: 0, finalUsd: 0 };
    const baseInr = kind === 'agent_subscription' ? selectedPlan.monthlyPriceInr : selectedPlan.priceInr;
    const baseUsd = kind === 'agent_subscription' ? selectedPlan.monthlyPriceUsd : selectedPlan.priceUsd;

    if (canUseCredit && useBoostCredit) {
      return { baseInr, tierDiscountInr: baseInr, coinDiscountInr: 0, coinsUsed: 0, finalInr: 0, finalUsd: 0 };
    }

    const tierPct = kind === 'listing_boost' ? (activeTierObj?.boostDiscountPct || 0) : 0;
    const tierDiscountInr = Math.round((baseInr * tierPct) / 100);
    const afterTier = Math.max(0, baseInr - tierDiscountInr);

    const maxCoinDiscountInr = Math.floor(afterTier * 0.25);
    const maxRedeemableCoins = maxCoinDiscountInr * 10;
    const coinsUsed = redeemCoins ? Math.min(setuCoinsBalance, maxRedeemableCoins) : 0;
    const coinDiscountInr = Math.floor(coinsUsed / 10);
    const finalInr = Math.max(0, afterTier - coinDiscountInr);
    const ratio = baseInr > 0 ? finalInr / baseInr : 1;
    const finalUsd = Math.max(1, Number((baseUsd * ratio).toFixed(2)));

    return { baseInr, tierDiscountInr, tierPct, coinDiscountInr, coinsUsed, finalInr, finalUsd };
  }, [selectedPlan, kind, canUseCredit, useBoostCredit, activeTierObj, redeemCoins, setuCoinsBalance]);

  if (!isOpen) return null;

  const transitionToActivePortfolioView = async (activationData, bannerMsg) => {
    if (typeof onSuccess === 'function') {
      await Promise.resolve(onSuccess(activationData)).catch(() => {});
    }
    try {
      const freshRes = await authenticatedFetch(`${API_BASE_URL}/api/monetization/catalog`);
      const freshData = await freshRes.json().catch(() => null);
      if (freshRes.ok && freshData?.success) {
        setCatalog(freshData);
      }
    } catch (_) {}
    setShowUpgradePlans(false);
    setUseBoostCredit(false);
    setRedeemCoins(false);
    setJustActivatedMsg(bannerMsg || 'Portfolio promotion activated! Confirmation email & property summary sent.');
  };

  const handleCheckout = async () => {
    if (!selectedPlan) return;

    // Instant ₹0 activation using an Agent Boost Credit
    if (canUseCredit && useBoostCredit) {
      setSubmitting(true);
      try {
        const createRes = await authenticatedFetch(`${API_BASE_URL}/api/monetization/checkout/create-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind,
            planId: selectedPlan.id,
            listingId: listing?._id,
            gateway: 'credits',
            currency: 'INR',
            useBoostCredit: true,
            coinsToRedeem: 0,
          }),
        });
        const createData = await createRes.json();
        if (!createRes.ok || !createData.success) {
          throw new Error(createData.message || 'Unable to redeem boost credit');
        }
        toast.success(createData.message || 'Promotion activated with Boost Credit!');
        window.dispatchEvent(new CustomEvent('paymentStatusUpdated', {
          detail: {
            paymentId: createData?.payment?.paymentId || createData?.order?.orderId,
            paymentConfirmed: true,
          },
        }));
        if (kind === 'listing_boost') {
          await transitionToActivePortfolioView(
            createData,
            `${createData.order?.planName || 'Portfolio Promotion'} activated with 1 Boost Credit! Confirmation emailed.`
          );
        } else {
          if (typeof onSuccess === 'function') onSuccess(createData);
          onClose();
        }
      } catch (err) {
        toast.error(err?.message || 'Credit activation failed');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Paid checkout: hand off to the unified PaymentModal component so Payment ledger, Razorpay/PayPal,
    // SetuCoins cashback, MyPayments & PaymentDashboard work identically to all other UrbanSetu payments.
    const promoLockKey = `promo_${kind}_${selectedPlan.id}`;
    setPromoPaymentAppointment({
      _id: promoLockKey,
      region: gateway === 'paypal' ? 'international' : 'india',
      propertyName: selectedPlan.name,
      propertyDescription:
        kind === 'agent_subscription'
          ? 'UrbanSetu Agent Tier Subscription'
          : `Covers all verified properties in your portfolio (${selectedPlan.durationDays} days)`,
      paymentType: kind,
      date: new Date().toISOString(),
      listingId: listing ? { _id: listing._id, name: listing.name } : undefined,
    });
    setShowUnifiedPaymentModal(true);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-3xl max-w-3xl w-full shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-purple-600 p-6 text-white flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 bg-white/15 rounded-2xl backdrop-blur-sm">
              {kind === 'agent_subscription' ? <FaCrown className="text-2xl text-amber-300" /> : <FaRocket className="text-2xl" />}
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold">
                {kind === 'agent_subscription'
                  ? 'Upgrade UrbanSetu Agent Tier'
                  : isPortfolioActive && !showUpgradePlans
                    ? 'Active Portfolio Promotion'
                    : 'Promote & Spotlight All Your Properties'}
              </h2>
              <p className="text-indigo-100 text-xs sm:text-sm mt-1">
                {kind === 'agent_subscription'
                  ? 'Unlock monthly boost credits, directory priority placement & promotion discounts.'
                  : listing
                    ? `1 nominal plan boosts all ${portfolioPromotion?.coveredListingsCount || verifiedListingsCount || 1} verified properties in your portfolio (including "${listing.name}").`
                    : `Boosts all verified properties in your portfolio simultaneously at nominal pricing.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/20 transition-colors"
            aria-label="Close promotion checkout"
          >
            <FaTimes />
          </button>
        </div>

        {loadingCatalog ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <UrbanSetuSpinner size="md" />
            <p className="text-sm text-gray-500 dark:text-gray-400">Loading packages &amp; eligibility...</p>
          </div>
        ) : cancelStep !== 'none' ? (
          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            <div className="rounded-2xl border-2 border-red-200 dark:border-red-900/60 bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/30 dark:to-orange-950/20 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-3 rounded-xl bg-red-600 text-white shadow shrink-0">
                  <FaExclamationTriangle className="text-lg" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-red-900 dark:text-red-200">
                    {cancelStep === 'confirm'
                      ? 'Confirm Subscription Cancellation'
                      : 'Enter Email Verification OTP'}
                  </h3>
                  <p className="text-xs text-red-800 dark:text-red-300 mt-0.5 leading-relaxed">
                    {cancelStep === 'confirm'
                      ? 'Cancelling halts priority search ranking and sponsored badges immediately. Your analytics & payment receipts stay preserved in My Payments. We will send a 6-digit OTP + details to your email to verify.'
                      : `We sent a 6-digit security OTP and plan summary to ${cancelMaskedEmail}. Enter it below to finalize halting the selected subscription.`}
                  </p>
                </div>
              </div>
            </div>

            {cancelStep === 'confirm' ? (
              <div className="space-y-4">
                {cancellableOptions.length > 1 ? (
                  <div className="space-y-2.5">
                    <label className="text-xs font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                      Select Which Plan to Cancel ({cancellableOptions.length} Active)
                    </label>
                    <div className="space-y-2">
                      {cancellableOptions.map((opt) => {
                        const checked = cancelTarget === opt.target;
                        return (
                          <button
                            key={opt.target}
                            type="button"
                            onClick={() => setCancelTarget(opt.target)}
                            className={`w-full text-left p-3.5 rounded-xl border-2 transition-all flex items-start justify-between gap-3 ${
                              checked
                                ? 'border-red-600 bg-red-50/70 dark:bg-red-950/30 shadow-sm'
                                : 'border-gray-200 dark:border-gray-700 hover:border-red-300 dark:hover:border-red-800'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-extrabold text-gray-900 dark:text-white">{opt.title}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                  {opt.badgeLabel}
                                </span>
                              </div>
                              <p className="text-xs text-gray-600 dark:text-gray-400">{opt.description}</p>
                              {opt.expiresAt && (
                                <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                                  Currently valid until {new Date(opt.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </p>
                              )}
                            </div>
                            <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                              checked ? 'border-red-600 bg-red-600 text-white' : 'border-gray-300 dark:border-gray-600'
                            }`}>
                              {checked && <FaCheck className="text-[10px]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : cancellableOptions.length === 1 ? (
                  <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/50">
                    <p className="text-xs font-bold uppercase text-gray-500 dark:text-gray-400">Active Plan to Halt</p>
                    <p className="text-base font-extrabold text-gray-900 dark:text-white mt-0.5">{cancellableOptions[0].title}</p>
                    <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">{cancellableOptions[0].description}</p>
                  </div>
                ) : null}

                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-gray-300 mb-1.5">
                    Reason for Cancellation (optional)
                  </label>
                  <select
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white font-medium"
                  >
                    <option value="No longer needed right now">No longer needed right now</option>
                    <option value="Property sold or rented out">Property sold or rented out</option>
                    <option value="Switching to another promotion tier">Switching to another promotion tier</option>
                    <option value="Testing checkout flow">Testing checkout flow</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-end pt-2">
                  <button
                    type="button"
                    disabled={cancelSendingOtp || cancelLoading}
                    onClick={() => setCancelStep('none')}
                    className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-bold text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
                  >
                    Keep Active Plan
                  </button>
                  <button
                    type="button"
                    disabled={cancelSendingOtp || cancelLoading || cancellableOptions.length === 0}
                    onClick={handleSendCancelOtp}
                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm shadow flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {cancelSendingOtp ? (
                      <>
                        <UrbanSetuSpinner size="xs" isBright={true} />
                        <span>Sending OTP...</span>
                      </>
                    ) : (
                      <>
                        <FaBan className="text-xs" />
                        <span>Confirm &amp; Send OTP Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmCancelSubscription} className="space-y-4">
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                    6-Digit Verification OTP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={cancelOtp}
                    onChange={(e) => setCancelOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full px-4 py-3 rounded-xl border-2 border-gray-300 dark:border-gray-700 focus:border-red-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-center text-2xl font-black tracking-[0.5em]"
                    autoFocus
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {cancelOtpCooldown > 0 ? (
                    <span className="font-semibold text-gray-400 dark:text-gray-500">
                      Resend OTP in <span className="text-gray-600 dark:text-gray-300 font-bold">{cancelOtpCooldown}s</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={cancelSendingOtp || cancelLoading}
                      onClick={handleSendCancelOtp}
                      className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                    >
                      {cancelSendingOtp ? 'Sending OTP...' : 'Resend OTP Email'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={cancelSendingOtp || cancelLoading}
                    onClick={() => {
                      setCancelOtpCooldown(0);
                      setCancelStep('confirm');
                    }}
                    className="font-semibold text-gray-500 dark:text-gray-400 hover:underline"
                  >
                    &larr; Change Plan Selection
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 justify-end pt-2">
                  <button
                    type="button"
                    disabled={cancelSendingOtp || cancelLoading}
                    onClick={() => setCancelStep('none')}
                    className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-bold text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
                  >
                    Abort
                  </button>
                  <button
                    type="submit"
                    disabled={cancelSendingOtp || cancelLoading || cancelOtp.trim().length < 6}
                    className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm shadow flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {cancelLoading ? (
                      <>
                        <UrbanSetuSpinner size="xs" isBright={true} />
                        <span>Halting Subscription...</span>
                      </>
                    ) : (
                      <>
                        <FaBan className="text-xs" />
                        <span>Verify OTP &amp; Halt Subscription</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : isPortfolioActive && !showUpgradePlans ? (
          (() => {
            const safeListings = Array.isArray(portfolioListings) && portfolioListings.length > 0
              ? portfolioListings
              : (listing ? [listing] : []);
            const orderedListings = listing
              ? [listing, ...safeListings.filter((item) => item._id !== listing._id)]
              : [...safeListings].sort((a, b) => Number(b.promotion?.clicks || 0) - Number(a.promotion?.clicks || 0));

            const totalViews = safeListings.reduce((acc, item) => acc + Number(item.viewCount || 0), 0);
            const totalClicks = safeListings.reduce((acc, item) => acc + Number(item.promotion?.clicks || 0), 0);
            const totalImpressions = safeListings.reduce((acc, item) => acc + Number(item.promotion?.impressions || 0), 0);
            const totalLeads = safeListings.reduce((acc, item) => acc + Number(item.promotion?.leads || 0), 0);
            const ctrPct = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : '0.0';
            const maxMetric = Math.max(
              1,
              ...orderedListings.map((item) => Math.max(Number(item.viewCount || 0), Number(item.promotion?.clicks || 0)))
            );

            const startedMs = portfolioPromotion?.startedAt ? new Date(portfolioPromotion.startedAt).getTime() : Date.now();
            const expiresMs = portfolioPromotion?.expiresAt ? new Date(portfolioPromotion.expiresAt).getTime() : Date.now();
            const totalSpan = Math.max(1, expiresMs - startedMs);
            const remainingMs = Math.max(0, expiresMs - Date.now());
            const daysRemaining = Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
            const progressPct = Math.min(100, Math.max(5, Math.round((remainingMs / totalSpan) * 100)));

            return (
              <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                {justActivatedMsg && (
                  <div className="p-3.5 rounded-2xl bg-emerald-600 text-white text-xs sm:text-sm font-bold flex items-center justify-between gap-2 shadow-md">
                    <span className="flex items-center gap-2">
                      <FaCheck className="shrink-0" />
                      <span>{justActivatedMsg}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setJustActivatedMsg('')}
                      className="opacity-80 hover:opacity-100 text-xs underline shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                {/* Active Subscription Card */}
                <div className="rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow">
                        <FaShieldAlt className="text-xl" />
                      </div>
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-600 text-white mb-1">
                          {portfolioPromotion.badgeLabel || 'Active'} · Portfolio Boost
                        </span>
                        <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                          {portfolioPromotion.planName || 'Portfolio Promotion Active'}
                        </h3>
                      </div>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold">
                        Valid Until ({daysRemaining} {daysRemaining === 1 ? 'day' : 'days'} left)
                      </p>
                      <p className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                        {portfolioPromotion.expiresAt
                          ? new Date(portfolioPromotion.expiresAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Active'}
                      </p>
                    </div>
                  </div>

                  {/* Duration Progress */}
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-emerald-200/70 dark:bg-emerald-900/50 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Aggregate Analytics KPIs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-white/85 dark:bg-gray-900/60 border border-emerald-100 dark:border-emerald-900/40">
                      <p className="text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 flex items-center justify-center gap-1">
                        <FaEye className="text-blue-500" /> Views
                      </p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
                        {totalViews.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/85 dark:bg-gray-900/60 border border-emerald-100 dark:border-emerald-900/40">
                      <p className="text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 flex items-center justify-center gap-1">
                        <FaMousePointer className="text-amber-500" /> Clicks
                      </p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
                        {totalClicks.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/85 dark:bg-gray-900/60 border border-emerald-100 dark:border-emerald-900/40">
                      <p className="text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 flex items-center justify-center gap-1">
                        <FaChartLine className="text-indigo-500" /> Impr. / CTR
                      </p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
                        {totalImpressions.toLocaleString('en-IN')} <span className="text-xs font-bold text-emerald-600">({ctrPct}%)</span>
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/85 dark:bg-gray-900/60 border border-emerald-100 dark:border-emerald-900/40">
                      <p className="text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400">Properties / Leads</p>
                      <p className="text-xl font-black text-gray-900 dark:text-white mt-0.5">
                        {portfolioPromotion.coveredListingsCount || safeListings.length || 1} <span className="text-xs font-bold text-purple-600">({totalLeads} leads)</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Per-Property Views & Clicks Analytics */}
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-slate-50/70 dark:bg-gray-800/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                      <FaChartLine className="text-indigo-600 dark:text-indigo-400" />
                      Spotlight Properties Analytics ({orderedListings.length})
                    </h4>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Deduplicated views &amp; clicks (6h window)
                    </span>
                  </div>

                  {orderedListings.length === 0 ? (
                    <p className="text-xs text-gray-500 dark:text-gray-400 py-3 text-center">
                      No verified properties found in this portfolio yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                      {orderedListings.map((item) => {
                        const views = Number(item.viewCount || 0);
                        const clicks = Number(item.promotion?.clicks || 0);
                        const impressions = Number(item.promotion?.impressions || 0);
                        const leads = Number(item.promotion?.leads || 0);
                        const itemCtr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : '0.0';
                        const isSelectedCard = listing?._id === item._id;

                        return (
                          <div
                            key={item._id}
                            className={`p-3 rounded-xl border transition-colors ${
                              isSelectedCard
                                ? 'bg-indigo-50/90 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700'
                                : 'bg-white dark:bg-gray-900/70 border-gray-200 dark:border-gray-700'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={item.imageUrls?.[0] || 'https://via.placeholder.com/64?text=Home'}
                                  alt={item.name}
                                  className="w-12 h-12 rounded-lg object-cover shrink-0 bg-gray-200 dark:bg-gray-700"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">
                                      {item.name}
                                    </p>
                                    {isSelectedCard && (
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-extrabold uppercase">
                                        Selected
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                                    {item.city || 'Verified Property'} · {item.type === 'rent' ? 'For Rent' : 'For Sale'}
                                  </p>
                                </div>
                              </div>
                              <Link
                                to={`/user/listing/${item._id}`}
                                onClick={onClose}
                                className="text-indigo-600 dark:text-indigo-400 hover:underline text-xs font-bold inline-flex items-center gap-1 shrink-0"
                              >
                                View <FaExternalLinkAlt className="text-[10px]" />
                              </Link>
                            </div>

                            <div className="mt-2.5 grid grid-cols-4 gap-2 text-center text-[11px]">
                              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 py-1 px-1.5">
                                <span className="text-gray-500 dark:text-gray-400 block text-[10px]">Views</span>
                                <span className="font-extrabold text-blue-700 dark:text-blue-300">{views}</span>
                              </div>
                              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 py-1 px-1.5">
                                <span className="text-gray-500 dark:text-gray-400 block text-[10px]">Clicks</span>
                                <span className="font-extrabold text-amber-700 dark:text-amber-300">{clicks}</span>
                              </div>
                              <div className="rounded-lg bg-purple-50 dark:bg-purple-950/30 py-1 px-1.5">
                                <span className="text-gray-500 dark:text-gray-400 block text-[10px]">Impr.</span>
                                <span className="font-extrabold text-purple-700 dark:text-purple-300">{impressions} ({itemCtr}%)</span>
                              </div>
                              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 py-1 px-1.5">
                                <span className="text-gray-500 dark:text-gray-400 block text-[10px]">Leads</span>
                                <span className="font-extrabold text-emerald-700 dark:text-emerald-300">{leads}</span>
                              </div>
                            </div>

                            {/* Visual comparison bars (Views vs Clicks) */}
                            <div className="mt-2 space-y-1">
                              <div className="flex items-center gap-2 text-[10px] text-gray-500">
                                <span className="w-10">Views</span>
                                <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-blue-500"
                                    style={{ width: `${Math.min(100, Math.round((views / maxMetric) * 100))}%` }}
                                  />
                                </div>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-gray-500">
                                <span className="w-10">Clicks</span>
                                <div className="flex-1 h-1.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-amber-500"
                                    style={{ width: `${Math.min(100, Math.round((clicks / maxMetric) * 100))}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <p className="text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                  All verified properties in your portfolio stay boosted under this single subscription. Refresh clicks by the same visitor are automatically deduplicated so metrics stay accurate.
                </p>

                <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
                  <button
                    type="button"
                    onClick={() => openCancelFlow('portfolio_boost')}
                    className="px-4 py-2.5 rounded-xl border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold text-sm transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <FaBan className="text-xs" /> Cancel Subscription
                  </button>
                  <div className="flex flex-col sm:flex-row gap-3 justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (portfolioPromotion?.planId) {
                          setSelectedPlanId(portfolioPromotion.planId);
                        }
                        setShowUpgradePlans(true);
                      }}
                      className="px-4 py-2.5 rounded-xl border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 font-bold text-sm transition-colors"
                    >
                      Extend Days or Upgrade Tier
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
            {kind === 'agent_subscription' && isAgentActive && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs">
                <span className="text-emerald-900 dark:text-emerald-100 font-bold">
                  Active Agent Tier: {agentInfo?.badgeLabel} (valid until {agentInfo?.expiresAt ? new Date(agentInfo.expiresAt).toLocaleDateString('en-IN') : 'Active'})
                </span>
                <button
                  type="button"
                  onClick={() => openCancelFlow('agent_subscription')}
                  className="font-bold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1"
                >
                  <FaBan className="text-[10px]" /> Cancel Subscription
                </button>
              </div>
            )}
            {isPortfolioActive && showUpgradePlans && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-xs">
                <div className="space-y-0.5">
                  <p className="text-indigo-900 dark:text-indigo-100 font-bold">
                    {smartExtendInfo?.headline || `Extending or upgrading adds days onto your existing expiry (${new Date(portfolioPromotion.expiresAt).toLocaleDateString('en-IN')}).`}
                  </p>
                  {smartExtendInfo?.projectedExpiry && (
                    <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      New projected validity across all verified properties: {smartExtendInfo.projectedExpiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowUpgradePlans(false)}
                  className="font-bold text-indigo-600 dark:text-indigo-400 underline shrink-0"
                >
                  Back to Active Plan
                </button>
              </div>
            )}
            {/* Plan Cards */}
            <div className={`grid grid-cols-1 ${plans.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-4`}>
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                const isCurrentPlan =
                  (kind === 'listing_boost' && isPortfolioActive && portfolioPromotion?.planId === plan.id) ||
                  (kind === 'agent_subscription' && isAgentActive && agentInfo?.tierId === plan.id);
                const displayInr = kind === 'agent_subscription' ? plan.monthlyPriceInr : plan.priceInr;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`text-left p-4 rounded-2xl border-2 transition-all relative flex flex-col ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 shadow-lg'
                        : isCurrentPlan
                          ? 'border-emerald-500/80 bg-emerald-50/30 dark:bg-emerald-950/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-gray-600'
                    }`}
                  >
                    <div className="flex items-center justify-end gap-1.5 min-h-[18px] mb-1">
                      {isCurrentPlan && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-600 text-white shadow">
                          Current Plan
                        </span>
                      )}
                      {plan.popular && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow">
                          Most Popular
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        {plan.badgeLabel}
                      </span>
                      {isSelected && <FaCheck className="text-indigo-600 text-xs" />}
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900 dark:text-white">{plan.name}</h3>
                    <div className="mt-2 mb-3">
                      <span className="text-2xl font-black text-gray-900 dark:text-white">
                        ₹{displayInr.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {kind === 'agent_subscription' ? ' / 30 days' : ` / ${plan.durationDays} days`}
                      </span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300 mt-auto">
                      {(plan.features || []).map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <FaCheck className="text-emerald-500 mt-0.5 shrink-0 text-[10px]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {/* Agent Credits & SetuCoins Perks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {canUseCredit && (
                <label className="flex items-center justify-between p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <FaTicketAlt className="text-emerald-600 text-lg" />
                    <div>
                      <p className="text-xs font-extrabold text-gray-900 dark:text-white">
                        Use Agent Boost Credit ({availableCredits} left)
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300">Instant ₹0 activation</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={useBoostCredit}
                    onChange={(e) => setUseBoostCredit(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
              )}

              {setuCoinsBalance >= 10 && !(canUseCredit && useBoostCredit) && (
                <label className="flex items-center justify-between p-3.5 rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <FaCoins className="text-amber-500 text-lg" />
                    <div>
                      <p className="text-xs font-extrabold text-gray-900 dark:text-white">
                        Redeem SetuCoins ({setuCoinsBalance} avail.)
                      </p>
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">Up to 25% off (10 coins = ₹1)</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={redeemCoins}
                    onChange={(e) => setRedeemCoins(e.target.checked)}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
              )}
            </div>

            {/* Gateway & Summary */}
            <div className="bg-slate-50 dark:bg-gray-800/70 rounded-2xl p-4 border border-gray-200 dark:border-gray-700 space-y-3">
              {!(canUseCredit && useBoostCredit) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200 dark:border-gray-700">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Payment Method
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setGateway('razorpay')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        gateway === 'razorpay'
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      {catalog?.gateways?.razorpayConfigured ? 'Razorpay (INR)' : 'Instant Checkout (INR)'}
                    </button>
                    {catalog?.gateways?.paypalConfigured && (
                      <button
                        type="button"
                        onClick={() => setGateway('paypal')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          gateway === 'paypal'
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        PayPal (USD)
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-gray-600 dark:text-gray-300">
                  <span>{selectedPlan?.name}</span>
                  <span>₹{pricingPreview.baseInr.toLocaleString('en-IN')}</span>
                </div>
                {pricingPreview.tierDiscountInr > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                    <span>
                      {useBoostCredit ? 'Agent Boost Credit Applied' : `${activeTierObj?.badgeLabel} Discount (${pricingPreview.tierPct}%)`}
                    </span>
                    <span>-₹{pricingPreview.tierDiscountInr.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {pricingPreview.coinDiscountInr > 0 && (
                  <div className="flex justify-between text-amber-600 dark:text-amber-400 text-xs font-semibold">
                    <span>SetuCoins Redeemed ({pricingPreview.coinsUsed} coins)</span>
                    <span>-₹{pricingPreview.coinDiscountInr.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-gray-700 font-black text-base text-gray-900 dark:text-white">
                  <span>Total Payable</span>
                  <span>
                    {gateway === 'paypal' && pricingPreview.finalInr > 0
                      ? `$${pricingPreview.finalUsd} USD`
                      : `₹${pricingPreview.finalInr.toLocaleString('en-IN')}`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !selectedPlan}
                onClick={handleCheckout}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-extrabold text-sm shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <UrbanSetuSpinner size="xs" isBright={true} />
                    <span>Processing Checkout...</span>
                  </>
                ) : (
                  <>
                    <FaLock className="text-xs" />
                    <span>
                      {pricingPreview.finalInr === 0
                        ? (smartExtendInfo ? `Extend (+${selectedPlan?.durationDays}d) Instantly` : 'Activate Instantly')
                        : `Pay ${gateway === 'paypal' ? `$${pricingPreview.finalUsd}` : `₹${pricingPreview.finalInr.toLocaleString('en-IN')}`} & ${
                            smartExtendInfo
                              ? smartExtendInfo.mode === 'upgrade'
                                ? `Upgrade (+${selectedPlan?.durationDays}d)`
                                : `Extend (+${selectedPlan?.durationDays}d)`
                              : 'Activate'
                          }`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
      {showUnifiedPaymentModal && promoPaymentAppointment && selectedPlan && (
        <PaymentModal
          isOpen={showUnifiedPaymentModal}
          onClose={() => {
            const shouldCloseParent = subscriptionReceiptPendingClose;
            setShowUnifiedPaymentModal(false);
            setPromoPaymentAppointment(null);
            setSubscriptionReceiptPendingClose(false);
            if (shouldCloseParent && kind === 'agent_subscription') {
              onClose();
            }
          }}
          appointment={promoPaymentAppointment}
          isPromotionPayment={true}
          promotionDetails={{
            kind,
            planId: selectedPlan.id,
            planName: selectedPlan.name,
            durationDays: selectedPlan.durationDays,
            listingId: listing?._id || null,
            coinsToRedeem: pricingPreview.coinsUsed,
          }}
          onPaymentSuccess={async (payment) => {
            window.dispatchEvent(
              new CustomEvent('paymentStatusUpdated', {
                detail: {
                  paymentId: payment?.paymentId,
                  paymentConfirmed: true,
                },
              })
            );
            if (kind === 'listing_boost') {
              await transitionToActivePortfolioView(
                { payment },
                `${selectedPlan.name} payment confirmed (${payment?.paymentId || ''}) & activated across your portfolio!`
              );
            } else {
              // Keep PaymentModal open on the Payment Successful & Receipt screen until the user closes/clicks Done
              setSubscriptionReceiptPendingClose(true);
              if (typeof onSuccess === 'function') {
                await Promise.resolve(onSuccess({ payment })).catch(() => {});
              }
            }
          }}
        />
      )}
    </div>
  );
}
