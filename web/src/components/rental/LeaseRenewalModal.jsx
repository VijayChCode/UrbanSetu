import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import {
  FaTimes,
  FaSyncAlt,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaCheckCircle,
  FaTimesCircle,
  FaClock,
  FaArrowRight,
  FaShieldAlt,
  FaFileContract,
  FaInfoCircle,
  FaExclamationTriangle,
  FaHistory
} from 'react-icons/fa';
import UrbanSetuSpinner from '../UrbanSetuSpinner';
import { authenticatedFetch } from '../../utils/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const DEFAULT_MAX_SUBMISSIONS = 3;
const DEFAULT_MAX_CANCELLATIONS = 2;

const PLAN_OPTIONS = [
  { value: '1_year', label: '1 Year', months: 12 },
  { value: '3_year', label: '3 Years', months: 36 },
  { value: '5_year', label: '5 Years', months: 60 },
  { value: 'custom', label: 'Custom', months: null }
];

const formatDateInput = (dateValue) => {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (dateValue) => {
  if (!dateValue) return 'N/A';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const getPlanLabel = (planValue) => {
  const found = PLAN_OPTIONS.find((p) => p.value === planValue);
  return found ? found.label : planValue || 'Custom';
};

export default function LeaseRenewalModal({
  contract,
  currentUser,
  onClose,
  onSuccess,
  onOpenContract
}) {
  const [submitting, setSubmitting] = useState(false);
  const [responseNote, setResponseNote] = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // null | 'submit' | 'cancel' | 'accept' | 'reject'

  const defaultStartDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (contract?.endDate) {
      const nextDay = new Date(contract.endDate);
      nextDay.setHours(0, 0, 0, 0);
      nextDay.setDate(nextDay.getDate() + 1);
      return formatDateInput(nextDay > today ? nextDay : today);
    }
    return formatDateInput(today);
  }, [contract?.endDate]);

  const [formData, setFormData] = useState({
    proposedPlan: '1_year',
    proposedDuration: 12,
    proposedRentAmount: contract?.lockedRentAmount ?? contract?.rentAmount ?? 0,
    proposedMaintenanceCharges: contract?.maintenanceCharges ?? 0,
    proposedSecurityDeposit: contract?.securityDeposit ?? 0,
    proposedStartDate: defaultStartDate,
    message: ''
  });

  useEffect(() => {
    setFormData({
      proposedPlan: '1_year',
      proposedDuration: 12,
      proposedRentAmount: contract?.lockedRentAmount ?? contract?.rentAmount ?? 0,
      proposedMaintenanceCharges: contract?.maintenanceCharges ?? 0,
      proposedSecurityDeposit: contract?.securityDeposit ?? 0,
      proposedStartDate: defaultStartDate,
      message: ''
    });
    setResponseNote('');
    setConfirmAction(null);
  }, [contract?._id, defaultStartDate]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        if (confirmAction) {
          setConfirmAction(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [confirmAction, submitting, onClose]);

  const currentUserId = String(currentUser?._id || '');
  const tenantId = String(contract?.tenantId?._id || contract?.tenantId || '');
  const landlordId = String(contract?.landlordId?._id || contract?.landlordId || '');
  const isTenant = !!contract && currentUserId === tenantId;
  const isLandlord = !!contract && currentUserId === landlordId;
  const userRoleKey = isLandlord ? 'landlord' : 'tenant';
  const otherPartyName = isLandlord
    ? contract?.tenantId?.username || 'Tenant'
    : contract?.landlordId?.username || 'Landlord';

  // Compute attempt limits from server renewalStats with safe fallback
  const renewalStats = useMemo(() => {
    if (contract?.renewalStats && contract.renewalStats[userRoleKey]) {
      return contract.renewalStats;
    }
    const history = Array.isArray(contract?.renewalHistory) ? contract.renewalHistory : [];
    const counts = {
      tenant: { submissions: 0, cancellations: 0, rejections: 0 },
      landlord: { submissions: 0, cancellations: 0, rejections: 0 }
    };
    if (history.length > 0) {
      for (const entry of history) {
        const r = entry.actorRole === 'landlord' ? 'landlord' : 'tenant';
        if (entry.action === 'submitted') counts[r].submissions += 1;
        else if (entry.action === 'cancelled') counts[r].cancellations += 1;
        else if (entry.action === 'rejected') counts[r].rejections += 1;
      }
    } else if (contract?.renewalRequest?.status && contract.renewalRequest.status !== 'none') {
      const reqRole = contract.renewalRequest.requestedByRole === 'landlord' ? 'landlord' : 'tenant';
      counts[reqRole].submissions += 1;
      if (contract.renewalRequest.status === 'cancelled') counts[reqRole].cancellations += 1;
    }
    return {
      maxSubmissions: DEFAULT_MAX_SUBMISSIONS,
      maxCancellations: DEFAULT_MAX_CANCELLATIONS,
      tenant: {
        ...counts.tenant,
        submissionsRemaining: Math.max(0, DEFAULT_MAX_SUBMISSIONS - counts.tenant.submissions),
        cancellationsRemaining: Math.max(0, DEFAULT_MAX_CANCELLATIONS - counts.tenant.cancellations)
      },
      landlord: {
        ...counts.landlord,
        submissionsRemaining: Math.max(0, DEFAULT_MAX_SUBMISSIONS - counts.landlord.submissions),
        cancellationsRemaining: Math.max(0, DEFAULT_MAX_CANCELLATIONS - counts.landlord.cancellations)
      }
    };
  }, [contract?.renewalStats, contract?.renewalHistory, contract?.renewalRequest, userRoleKey]);

  const roleStats = renewalStats[userRoleKey] || {
    submissions: 0,
    cancellations: 0,
    submissionsRemaining: DEFAULT_MAX_SUBMISSIONS,
    cancellationsRemaining: DEFAULT_MAX_CANCELLATIONS
  };
  const maxSubmissions = renewalStats.maxSubmissions ?? DEFAULT_MAX_SUBMISSIONS;
  const maxCancellations = renewalStats.maxCancellations ?? DEFAULT_MAX_CANCELLATIONS;
  const submissionLimitReached = roleStats.submissionsRemaining <= 0;
  const cancellationLimitReached = roleStats.cancellationsRemaining <= 0;

  const renewalReq = contract?.renewalRequest || { status: 'none' };
  const isPending = renewalReq.status === 'pending';
  const requesterId = String(renewalReq.requestedBy?._id || renewalReq.requestedBy || '');
  const isRequester = isPending && requesterId === currentUserId;
  const isResponder = isPending && (isTenant || isLandlord) && !isRequester;

  const now = new Date();
  const daysRemaining = contract?.endDate
    ? Math.ceil((new Date(contract.endDate) - now) / (1000 * 60 * 60 * 24))
    : null;
  const isExpired = contract?.status === 'expired' || (daysRemaining !== null && daysRemaining <= 0);
  const renewalWindow = Math.max(contract?.renewalNoticeDays || 30, 90);
  const withinWindow = isExpired || (daysRemaining !== null && daysRemaining <= renewalWindow);

  const computedEndDate = useMemo(() => {
    if (!formData.proposedStartDate) return null;
    const d = new Date(formData.proposedStartDate);
    if (Number.isNaN(d.getTime())) return null;
    d.setMonth(d.getMonth() + Number(formData.proposedDuration || 12));
    return d;
  }, [formData.proposedStartDate, formData.proposedDuration]);

  const pendingEndDate = useMemo(() => {
    if (!renewalReq?.proposedStartDate) return null;
    const d = new Date(renewalReq.proposedStartDate);
    if (Number.isNaN(d.getTime())) return null;
    d.setMonth(d.getMonth() + Number(renewalReq.proposedDuration || 12));
    return d;
  }, [renewalReq?.proposedStartDate, renewalReq?.proposedDuration]);

  const currentRent = Number(contract?.lockedRentAmount ?? contract?.rentAmount ?? 0);
  const proposedRentNum = Number(formData.proposedRentAmount || 0);
  const rentDiff = proposedRentNum - currentRent;

  const currentDeposit = Number(contract?.securityDeposit ?? 0);
  const proposedDepositNum = Number(formData.proposedSecurityDeposit || 0);
  const depositCarriedForward = !!contract?.securityDepositPaid && proposedDepositNum <= currentDeposit;

  const newContractRef = contract?.renewedToContractId || renewalReq.newContractId;
  const renewalHistory = Array.isArray(contract?.renewalHistory) ? contract.renewalHistory : [];

  const handlePlanChange = (planValue) => {
    const option = PLAN_OPTIONS.find((p) => p.value === planValue);
    setFormData((prev) => ({
      ...prev,
      proposedPlan: planValue,
      proposedDuration: option?.months ?? prev.proposedDuration
    }));
  };

  // Validate form and open confirmation dialog instead of submitting immediately
  const handleRequestSubmitConfirmation = (e) => {
    e.preventDefault();
    if (!withinWindow) {
      toast.error(`Renewal can be requested within ${renewalWindow} days of lease expiry.`);
      return;
    }
    if (submissionLimitReached) {
      toast.error(`Renewal proposal limit reached (${maxSubmissions}/${maxSubmissions}).`);
      return;
    }

    const duration = Number(formData.proposedDuration);
    if (Number.isNaN(duration) || duration < 1 || duration > 60) {
      toast.error('Duration must be between 1 and 60 months.');
      return;
    }

    if (!formData.proposedStartDate) {
      toast.error('Please select a renewal start date.');
      return;
    }

    setConfirmAction('submit');
  };

  const executeSubmitProposal = async () => {
    if (!contract) return;
    try {
      setSubmitting(true);
      const duration = Number(formData.proposedDuration);
      const identifier = contract.contractId || contract._id;
      const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/contracts/${identifier}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposedPlan: formData.proposedPlan,
          proposedDuration: duration,
          proposedRentAmount: Number(formData.proposedRentAmount),
          proposedMaintenanceCharges: Number(formData.proposedMaintenanceCharges || 0),
          proposedSecurityDeposit: Number(formData.proposedSecurityDeposit || 0),
          proposedStartDate: formData.proposedStartDate,
          message: formData.message
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to submit renewal proposal');
      }

      setConfirmAction(null);
      toast.success('Lease renewal proposal sent!');
      if (onSuccess) onSuccess(data.contract, null);
    } catch (error) {
      console.error('Renewal request error:', error);
      toast.error(error.message || 'Failed to submit renewal proposal');
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const executeRespond = async (action) => {
    if (!contract) return;
    try {
      setSubmitting(true);
      const identifier = contract.contractId || contract._id;
      const res = await authenticatedFetch(`${API_BASE_URL}/api/rental/contracts/${identifier}/renew/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, responseNote })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Failed to ${action} renewal proposal`);
      }

      setConfirmAction(null);
      if (action === 'accept') {
        toast.success('Renewal accepted! New contract is ready for digital signatures.');
      } else if (action === 'reject') {
        toast.info('Renewal proposal declined.');
      } else {
        toast.info('Renewal proposal cancelled.');
      }

      if (onSuccess) onSuccess(data.contract, data.newContract || null);
    } catch (error) {
      console.error('Renewal response error:', error);
      toast.error(error.message || 'Failed to process renewal response');
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmConfig = useMemo(() => {
    if (!confirmAction || !contract) return null;

    if (confirmAction === 'submit') {
      const remainingAfter = Math.max(0, roleStats.submissionsRemaining - 1);
      return {
        title: 'Confirm Renewal Proposal',
        subtitle: `Send this lease renewal proposal to ${otherPartyName}?`,
        headerClass: 'bg-blue-600',
        icon: <FaSyncAlt />,
        confirmLabel: 'Confirm & Send Proposal',
        confirmClass: 'bg-blue-600 hover:bg-blue-700 text-white',
        cancelLabel: 'Go Back',
        onConfirm: executeSubmitProposal,
        rows: [
          { label: 'Property', value: contract.listingId?.name || 'Rental Property' },
          { label: 'Contract ID', value: contract.contractId, mono: true },
          { label: 'Plan & Duration', value: `${getPlanLabel(formData.proposedPlan)} (${formData.proposedDuration} months)` },
          { label: 'Renewal Term', value: `${formatDisplayDate(formData.proposedStartDate)} → ${formatDisplayDate(computedEndDate)}` },
          {
            label: 'Monthly Rent',
            value: `₹${proposedRentNum.toLocaleString('en-IN')}/mo${
              rentDiff === 0
                ? ' (No change)'
                : rentDiff > 0
                  ? ` (+₹${rentDiff.toLocaleString('en-IN')})`
                  : ` (-₹${Math.abs(rentDiff).toLocaleString('en-IN')})`
            }`
          },
          { label: 'Maintenance', value: `₹${Number(formData.proposedMaintenanceCharges || 0).toLocaleString('en-IN')}/mo` },
          {
            label: 'Security Deposit',
            value: `₹${proposedDepositNum.toLocaleString('en-IN')}${depositCarriedForward ? ' (Carried forward)' : ''}`
          },
          ...(formData.message.trim() ? [{ label: 'Message', value: formData.message.trim() }] : [])
        ],
        notice:
          remainingAfter === 0
            ? `This is your final renewal proposal (${maxSubmissions}/${maxSubmissions}) for this contract.`
            : `After sending, you will have ${remainingAfter} of ${maxSubmissions} proposal attempt${remainingAfter === 1 ? '' : 's'} remaining.`,
        noticeTone: remainingAfter === 0 ? 'amber' : 'blue'
      };
    }

    if (confirmAction === 'cancel') {
      const cancelsLeftAfter = Math.max(0, roleStats.cancellationsRemaining - 1);
      return {
        title: 'Confirm Request Cancellation',
        subtitle: `Cancel your pending renewal proposal sent to ${otherPartyName}?`,
        headerClass: 'bg-red-600',
        icon: <FaExclamationTriangle />,
        confirmLabel: 'Confirm Cancellation',
        confirmClass: 'bg-red-600 hover:bg-red-700 text-white',
        cancelLabel: 'Keep Request',
        onConfirm: () => executeRespond('cancel'),
        rows: [
          { label: 'Property', value: contract.listingId?.name || 'Rental Property' },
          { label: 'Contract ID', value: contract.contractId, mono: true },
          { label: 'Proposed Rent', value: `₹${Number(renewalReq.proposedRentAmount || 0).toLocaleString('en-IN')}/mo` },
          { label: 'Proposed Term', value: `${formatDisplayDate(renewalReq.proposedStartDate)} → ${formatDisplayDate(pendingEndDate)} (${renewalReq.proposedDuration} mo)` },
          ...(responseNote.trim() ? [{ label: 'Cancellation Note', value: responseNote.trim() }] : [])
        ],
        notice:
          cancelsLeftAfter === 0
            ? `This is your final allowed cancellation (${maxCancellations}/${maxCancellations}). You will not be able to cancel another renewal request on this contract.`
            : `${otherPartyName} will be notified immediately. You will have ${cancelsLeftAfter} of ${maxCancellations} cancellation${cancelsLeftAfter === 1 ? '' : 's'} remaining.`,
        noticeTone: 'amber'
      };
    }

    if (confirmAction === 'accept') {
      return {
        title: 'Confirm & Create Renewal Contract',
        subtitle: `Accept ${renewalReq.requestedBy?.username || otherPartyName}'s proposal and generate a new agreement?`,
        headerClass: 'bg-emerald-600',
        icon: <FaCheckCircle />,
        confirmLabel: 'Confirm & Accept',
        confirmClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        cancelLabel: 'Go Back',
        onConfirm: () => executeRespond('accept'),
        rows: [
          { label: 'Property', value: contract.listingId?.name || 'Rental Property' },
          { label: 'Current Contract', value: contract.contractId, mono: true },
          { label: 'New Rent', value: `₹${Number(renewalReq.proposedRentAmount || 0).toLocaleString('en-IN')}/mo` },
          { label: 'Maintenance', value: `₹${Number(renewalReq.proposedMaintenanceCharges || 0).toLocaleString('en-IN')}/mo` },
          { label: 'Security Deposit', value: `₹${Number(renewalReq.proposedSecurityDeposit || 0).toLocaleString('en-IN')}` },
          { label: 'New Term', value: `${formatDisplayDate(renewalReq.proposedStartDate)} → ${formatDisplayDate(pendingEndDate)} (${renewalReq.proposedDuration} mo)` },
          ...(responseNote.trim() ? [{ label: 'Response Note', value: responseNote.trim() }] : [])
        ],
        notice: 'A new renewal contract will be created in Pending Signature status. Both parties must digitally sign it to activate.',
        noticeTone: 'emerald'
      };
    }

    if (confirmAction === 'reject') {
      return {
        title: 'Confirm Decline Renewal',
        subtitle: `Decline ${renewalReq.requestedBy?.username || otherPartyName}'s renewal proposal?`,
        headerClass: 'bg-red-600',
        icon: <FaTimesCircle />,
        confirmLabel: 'Confirm Decline',
        confirmClass: 'bg-red-600 hover:bg-red-700 text-white',
        cancelLabel: 'Go Back',
        onConfirm: () => executeRespond('reject'),
        rows: [
          { label: 'Property', value: contract.listingId?.name || 'Rental Property' },
          { label: 'Contract ID', value: contract.contractId, mono: true },
          { label: 'Proposed Rent', value: `₹${Number(renewalReq.proposedRentAmount || 0).toLocaleString('en-IN')}/mo` },
          { label: 'Proposed Duration', value: `${renewalReq.proposedDuration} months` },
          ...(responseNote.trim() ? [{ label: 'Decline Note', value: responseNote.trim() }] : [])
        ],
        notice: `${otherPartyName} will be notified. They may submit a revised proposal if they have attempts remaining.`,
        noticeTone: 'amber'
      };
    }

    return null;
  }, [
    confirmAction,
    contract,
    formData,
    computedEndDate,
    pendingEndDate,
    proposedRentNum,
    proposedDepositNum,
    rentDiff,
    depositCarriedForward,
    responseNote,
    otherPartyName,
    roleStats,
    maxSubmissions,
    maxCancellations,
    renewalReq
  ]);

  if (!contract) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm"
        onClick={(e) => {
          if (e.target === e.currentTarget && !submitting && !confirmAction) onClose();
        }}
      >
        <div
          className="flex min-h-full items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting && !confirmAction) onClose();
          }}
        >
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-gray-200 dark:border-gray-700">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-white flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold flex items-center gap-2.5">
                  <FaSyncAlt /> Lease Renewal
                </h2>
                <p className="text-blue-100 text-sm mt-1">
                  {contract.listingId?.name || 'Rental Property'} &bull;{' '}
                  <span className="font-mono">{contract.contractId}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!submitting) onClose();
                }}
                disabled={submitting}
                className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition disabled:opacity-50"
                aria-label="Close modal"
              >
                <FaTimes className="text-xl" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Current Lease Snapshot */}
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 border border-gray-200 dark:border-gray-600">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 uppercase tracking-wider flex items-center gap-2">
                    <FaFileContract className="text-blue-600 dark:text-blue-400" /> Current Lease Summary
                  </h3>
                  {daysRemaining !== null && !newContractRef && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        isExpired
                          ? 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800'
                          : daysRemaining <= 30
                            ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800'
                            : 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800'
                      }`}
                    >
                      {isExpired
                        ? 'Expired'
                        : `${daysRemaining} day${daysRemaining === 1 ? '' : 's'} remaining`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Monthly Rent</p>
                    <p className="font-bold text-gray-800 dark:text-white">
                      ₹{currentRent.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Duration</p>
                    <p className="font-bold text-gray-800 dark:text-white">{contract.lockDuration} mo</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Expiry Date</p>
                    <p className="font-bold text-gray-800 dark:text-white">
                      {formatDisplayDate(contract.endDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {isLandlord ? 'Tenant' : 'Landlord'}
                    </p>
                    <p className="font-bold text-gray-800 dark:text-white truncate">{otherPartyName}</p>
                  </div>
                </div>
              </div>

              {/* Attempt Limits Bar */}
              {!newContractRef && (isTenant || isLandlord) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`px-3 py-1 rounded-full font-semibold border ${
                      submissionLimitReached
                        ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800'
                        : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800'
                    }`}
                  >
                    Proposals: {roleStats.submissions}/{maxSubmissions} used ({roleStats.submissionsRemaining} left)
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full font-semibold border ${
                      cancellationLimitReached
                        ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800'
                        : 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600'
                    }`}
                  >
                    Cancellations: {roleStats.cancellations}/{maxCancellations} used ({roleStats.cancellationsRemaining} left)
                  </span>
                </div>
              )}

              {/* State 1: Already Renewed */}
              {newContractRef && (
                <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-5 text-center space-y-3">
                  <FaCheckCircle className="text-4xl text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <h3 className="text-lg font-bold text-emerald-800 dark:text-emerald-200">
                    Renewal Contract Created
                  </h3>
                  <p className="text-sm text-emerald-700 dark:text-emerald-300">
                    This lease has been renewed into contract{' '}
                    <span className="font-mono font-semibold">
                      {newContractRef.contractId || newContractRef}
                    </span>
                    . Both parties should digitally sign the new agreement to activate it.
                  </p>
                  {onOpenContract && (
                    <button
                      type="button"
                      onClick={() => onOpenContract(newContractRef.contractId || newContractRef)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-semibold transition"
                    >
                      Open Renewal Contract <FaArrowRight />
                    </button>
                  )}
                </div>
              )}

              {/* State 2: Pending Renewal Request */}
              {!newContractRef && isPending && (
                <div className="space-y-4">
                  <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-start gap-3">
                    <FaClock className="text-amber-600 dark:text-amber-400 text-xl mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-bold text-amber-800 dark:text-amber-200">
                        {isRequester
                          ? `Waiting for ${otherPartyName} to respond`
                          : `${renewalReq.requestedBy?.username || otherPartyName} proposed a lease renewal`}
                      </p>
                      <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                        Submitted on {formatDisplayDate(renewalReq.requestedAt)}
                      </p>
                    </div>
                  </div>

                  {/* Comparison Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                        Current Terms
                      </p>
                      <div className="space-y-1.5 text-gray-700 dark:text-gray-300">
                        <p>Rent: <strong>₹{currentRent.toLocaleString('en-IN')}/mo</strong></p>
                        <p>Maintenance: <strong>₹{Number(contract.maintenanceCharges || 0).toLocaleString('en-IN')}/mo</strong></p>
                        <p>Deposit: <strong>₹{currentDeposit.toLocaleString('en-IN')}</strong></p>
                        <p>Duration: <strong>{contract.lockDuration} months</strong></p>
                        <p>Ends: <strong>{formatDisplayDate(contract.endDate)}</strong></p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-2">
                        Proposed Renewal Terms
                      </p>
                      <div className="space-y-1.5 text-gray-800 dark:text-gray-100">
                        <p>Rent: <strong>₹{Number(renewalReq.proposedRentAmount || 0).toLocaleString('en-IN')}/mo</strong></p>
                        <p>Maintenance: <strong>₹{Number(renewalReq.proposedMaintenanceCharges || 0).toLocaleString('en-IN')}/mo</strong></p>
                        <p>Deposit: <strong>₹{Number(renewalReq.proposedSecurityDeposit || 0).toLocaleString('en-IN')}</strong></p>
                        <p>Duration: <strong>{renewalReq.proposedDuration} months</strong></p>
                        <p>
                          Term: <strong>{formatDisplayDate(renewalReq.proposedStartDate)}</strong> →{' '}
                          <strong>{formatDisplayDate(pendingEndDate)}</strong>
                        </p>
                      </div>
                    </div>
                  </div>

                  {renewalReq.message && (
                    <div className="bg-gray-50 dark:bg-gray-700/40 rounded-lg p-3 border border-gray-200 dark:border-gray-600 text-sm">
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1">
                        Note from {renewalReq.requestedBy?.username || otherPartyName}
                      </p>
                      <p className="text-gray-800 dark:text-gray-200 whitespace-pre-wrap">{renewalReq.message}</p>
                    </div>
                  )}

                  {isRequester && cancellationLimitReached && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
                      <FaExclamationTriangle className="flex-shrink-0" />
                      <span>
                        Cancellation limit reached ({maxCancellations}/{maxCancellations} used). Please wait for{' '}
                        {otherPartyName} to accept or decline this proposal.
                      </span>
                    </div>
                  )}

                  {(!isRequester || !cancellationLimitReached) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                        {isResponder ? 'Response Note (optional)' : 'Cancellation Note (optional)'}
                      </label>
                      <textarea
                        value={responseNote}
                        onChange={(e) => setResponseNote(e.target.value)}
                        rows={2}
                        placeholder={
                          isResponder
                            ? 'Add any remarks before accepting or declining...'
                            : 'Optional reason for cancelling this proposal...'
                        }
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3 justify-end pt-2 border-t border-gray-200 dark:border-gray-700">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={submitting}
                      className="px-5 py-2.5 bg-gray-100 dark:bg-gray-700/70 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 font-semibold disabled:opacity-50"
                    >
                      Close
                    </button>
                    {isRequester ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAction('cancel')}
                        disabled={submitting || cancellationLimitReached}
                        className="px-5 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <FaTimesCircle /> Cancel Request
                      </button>
                    ) : isResponder ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmAction('reject')}
                          disabled={submitting}
                          className="px-5 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold flex items-center gap-2 disabled:opacity-50"
                        >
                          <FaTimesCircle /> Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction('accept')}
                          disabled={submitting}
                          className="px-5 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-semibold flex items-center gap-2 disabled:opacity-50 shadow-md"
                        >
                          <FaCheckCircle /> Accept & Create Contract
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              )}

              {/* State 3: Initiate Renewal Form */}
              {!newContractRef && !isPending && (
                <form onSubmit={handleRequestSubmitConfirmation} className="space-y-4">
                  {(renewalReq.status === 'rejected' || renewalReq.status === 'cancelled') && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 text-sm text-red-700 dark:text-red-300 flex items-start gap-2.5">
                      <FaInfoCircle className="mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-semibold">
                          Previous renewal request was {renewalReq.status}
                          {renewalReq.respondedAt ? ` on ${formatDisplayDate(renewalReq.respondedAt)}` : ''}.
                        </p>
                        {renewalReq.responseNote && (
                          <p className="mt-0.5 text-xs">Note: {renewalReq.responseNote}</p>
                        )}
                        {!submissionLimitReached && (
                          <p className="mt-1 text-xs opacity-90">
                            You have {roleStats.submissionsRemaining} proposal attempt{roleStats.submissionsRemaining === 1 ? '' : 's'} remaining.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {submissionLimitReached && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 text-sm text-red-700 dark:text-red-300 flex items-start gap-2.5">
                      <FaExclamationTriangle className="mt-0.5 flex-shrink-0 text-base" />
                      <div>
                        <p className="font-bold">
                          Renewal proposal limit reached ({maxSubmissions}/{maxSubmissions})
                        </p>
                        <p className="text-xs mt-1">
                          You have used all allowed renewal submissions for this contract. Please coordinate directly with {otherPartyName} via appointment chat or contact UrbanSetu support.
                        </p>
                      </div>
                    </div>
                  )}

                  {!withinWindow && !submissionLimitReached && (
                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-3 text-sm text-blue-700 dark:text-blue-300 flex items-start gap-2.5">
                      <FaInfoCircle className="mt-0.5 flex-shrink-0" />
                      <p>
                        Lease renewal opens within <strong>{renewalWindow} days</strong> of contract expiry.
                        Currently <strong>{daysRemaining}</strong> days remain on this lease.
                      </p>
                    </div>
                  )}

                  {/* Plan Selection */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                      Renewal Plan
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PLAN_OPTIONS.map((plan) => (
                        <button
                          type="button"
                          key={plan.value}
                          disabled={submissionLimitReached}
                          onClick={() => handlePlanChange(plan.value)}
                          className={`px-3 py-2.5 rounded-lg text-sm font-semibold border transition disabled:opacity-50 disabled:cursor-not-allowed ${
                            formData.proposedPlan === plan.value
                              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                              : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'
                          }`}
                        >
                          {plan.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Duration & Dates */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Duration (months)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        required
                        disabled={formData.proposedPlan !== 'custom' || submissionLimitReached}
                        value={formData.proposedDuration}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, proposedDuration: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white disabled:opacity-60 focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                        <FaCalendarAlt className="text-blue-500" /> Renewal Start Date
                      </label>
                      <input
                        type="date"
                        required
                        disabled={submissionLimitReached}
                        value={formData.proposedStartDate}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, proposedStartDate: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white disabled:opacity-60 focus:ring-2 focus:ring-blue-500"
                      />
                      {computedEndDate && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          New End Date: <strong>{formatDisplayDate(computedEndDate)}</strong>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Financials */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                        <FaMoneyBillWave className="text-green-500" /> Monthly Rent (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        disabled={submissionLimitReached}
                        value={formData.proposedRentAmount}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, proposedRentAmount: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white disabled:opacity-60 focus:ring-2 focus:ring-blue-500"
                      />
                      <p
                        className={`text-xs mt-1 font-medium ${
                          rentDiff === 0
                            ? 'text-gray-500 dark:text-gray-400'
                            : rentDiff > 0
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {rentDiff === 0
                          ? 'Same as current rent'
                          : rentDiff > 0
                            ? `+₹${rentDiff.toLocaleString('en-IN')}/mo increase`
                            : `-₹${Math.abs(rentDiff).toLocaleString('en-IN')}/mo decrease`}
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Maintenance (₹/mo)
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={submissionLimitReached}
                        value={formData.proposedMaintenanceCharges}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            proposedMaintenanceCharges: e.target.value
                          }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white disabled:opacity-60 focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Security Deposit (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        disabled={submissionLimitReached}
                        value={formData.proposedSecurityDeposit}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            proposedSecurityDeposit: e.target.value
                          }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white disabled:opacity-60 focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Deposit Carry-over Notice */}
                  <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg p-3 text-xs text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
                    <FaShieldAlt className="text-indigo-500 flex-shrink-0" />
                    <span>
                      {depositCarriedForward
                        ? 'The existing paid security deposit will automatically carry forward to the renewed contract.'
                        : 'Both parties will digitally sign the renewed agreement once this proposal is accepted.'}
                    </span>
                  </div>

                  {/* Message */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Message to {otherPartyName} (optional)
                    </label>
                    <textarea
                      rows={3}
                      disabled={submissionLimitReached}
                      value={formData.message}
                      onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                      placeholder="Share any renewal notes, updated terms, or preferred signing timeline..."
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white disabled:opacity-60 focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={submitting}
                      className="px-5 py-2.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-semibold disabled:opacity-50"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !withinWindow || submissionLimitReached}
                      className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold flex items-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <FaSyncAlt /> Send Renewal Proposal
                    </button>
                  </div>
                </form>
              )}

              {/* Compact Renewal Activity History */}
              {renewalHistory.length > 0 && (
                <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1.5 mb-2">
                    <FaHistory /> Renewal Activity ({renewalHistory.length})
                  </h4>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                    {[...renewalHistory].reverse().map((item, idx) => (
                      <div
                        key={item._id || idx}
                        className="flex items-center justify-between text-xs bg-gray-50 dark:bg-gray-700/40 px-3 py-1.5 rounded-lg border border-gray-200/70 dark:border-gray-600/60"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold uppercase text-[10px] ${
                              item.action === 'accepted'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : item.action === 'submitted'
                                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                                  : item.action === 'cancelled'
                                    ? 'bg-gray-200 text-gray-700 dark:bg-gray-600 dark:text-gray-200'
                                    : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                            }`}
                          >
                            {item.action}
                          </span>
                          <span className="text-gray-700 dark:text-gray-300 capitalize truncate">
                            by {item.actorRole}
                            {item.proposedRentAmount !== undefined && item.action === 'submitted'
                              ? ` · ₹${Number(item.proposedRentAmount).toLocaleString('en-IN')}/mo · ${item.proposedDuration}m`
                              : ''}
                          </span>
                        </div>
                        <span className="text-gray-500 dark:text-gray-400 flex-shrink-0 ml-2">
                          {formatDisplayDate(item.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Overlay Modal */}
      {confirmConfig && (
        <div
          className="fixed inset-0 z-[60] overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) setConfirmAction(null);
          }}
        >
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-200 dark:border-gray-700">
            <div className={`${confirmConfig.headerClass} px-5 py-4 text-white flex items-center justify-between gap-3`}>
              <div className="flex items-center gap-2.5">
                <span className="text-lg">{confirmConfig.icon}</span>
                <div>
                  <h3 className="font-bold text-lg leading-tight">{confirmConfig.title}</h3>
                  <p className="text-xs text-white/90 mt-0.5">{confirmConfig.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmAction(null)}
                className="text-white/80 hover:text-white p-1 rounded hover:bg-white/10 transition disabled:opacity-50"
                aria-label="Close confirmation"
              >
                <FaTimes />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-600 divide-y divide-gray-200 dark:divide-gray-600 text-sm">
                {confirmConfig.rows.map((row, i) => (
                  <div key={i} className="px-3.5 py-2 flex items-start justify-between gap-3">
                    <span className="text-gray-500 dark:text-gray-400 flex-shrink-0">{row.label}</span>
                    <span
                      className={`text-right font-semibold text-gray-800 dark:text-gray-100 break-words ${
                        row.mono ? 'font-mono text-xs' : ''
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              {confirmConfig.notice && (
                <div
                  className={`rounded-lg p-3 text-xs flex items-start gap-2 border ${
                    confirmConfig.noticeTone === 'amber'
                      ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-200 dark:border-amber-800'
                      : confirmConfig.noticeTone === 'emerald'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-200 dark:border-emerald-800'
                        : 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-900/20 dark:text-blue-200 dark:border-blue-800'
                  }`}
                >
                  <FaInfoCircle className="mt-0.5 flex-shrink-0" />
                  <span>{confirmConfig.notice}</span>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-semibold text-sm disabled:opacity-50"
                >
                  {confirmConfig.cancelLabel}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={confirmConfig.onConfirm}
                  className={`px-4 py-2 rounded-lg font-semibold text-sm flex items-center gap-2 shadow-sm disabled:opacity-50 ${confirmConfig.confirmClass}`}
                >
                  {submitting ? (
                    <>
                      <UrbanSetuSpinner size="xs" isBright /> Processing...
                    </>
                  ) : (
                    confirmConfig.confirmLabel
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
