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
  FaInfoCircle
} from 'react-icons/fa';
import UrbanSetuSpinner from '../UrbanSetuSpinner';
import { authenticatedFetch } from '../../utils/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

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

export default function LeaseRenewalModal({
  contract,
  currentUser,
  onClose,
  onSuccess,
  onOpenContract
}) {
  const [submitting, setSubmitting] = useState(false);
  const [responseNote, setResponseNote] = useState('');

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
  }, [contract?._id, defaultStartDate]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  if (!contract) return null;

  const currentUserId = String(currentUser?._id || '');
  const tenantId = String(contract.tenantId?._id || contract.tenantId || '');
  const landlordId = String(contract.landlordId?._id || contract.landlordId || '');
  const isTenant = currentUserId === tenantId;
  const isLandlord = currentUserId === landlordId;
  const otherPartyName = isLandlord
    ? contract.tenantId?.username || 'Tenant'
    : contract.landlordId?.username || 'Landlord';

  const renewalReq = contract.renewalRequest || { status: 'none' };
  const isPending = renewalReq.status === 'pending';
  const requesterId = String(renewalReq.requestedBy?._id || renewalReq.requestedBy || '');
  const isRequester = isPending && requesterId === currentUserId;
  const isResponder = isPending && (isTenant || isLandlord) && !isRequester;

  const now = new Date();
  const daysRemaining = contract.endDate
    ? Math.ceil((new Date(contract.endDate) - now) / (1000 * 60 * 60 * 24))
    : null;
  const isExpired = contract.status === 'expired' || (daysRemaining !== null && daysRemaining <= 0);
  const renewalWindow = Math.max(contract.renewalNoticeDays || 30, 90);
  const withinWindow = isExpired || (daysRemaining !== null && daysRemaining <= renewalWindow);

  const computedEndDate = useMemo(() => {
    if (!formData.proposedStartDate) return null;
    const d = new Date(formData.proposedStartDate);
    if (Number.isNaN(d.getTime())) return null;
    d.setMonth(d.getMonth() + Number(formData.proposedDuration || 12));
    return d;
  }, [formData.proposedStartDate, formData.proposedDuration]);

  const currentRent = Number(contract.lockedRentAmount ?? contract.rentAmount ?? 0);
  const proposedRentNum = Number(formData.proposedRentAmount || 0);
  const rentDiff = proposedRentNum - currentRent;

  const currentDeposit = Number(contract.securityDeposit ?? 0);
  const proposedDepositNum = Number(formData.proposedSecurityDeposit || 0);
  const depositCarriedForward = !!contract.securityDepositPaid && proposedDepositNum <= currentDeposit;

  const newContractRef = contract.renewedToContractId || renewalReq.newContractId;

  const handlePlanChange = (planValue) => {
    const option = PLAN_OPTIONS.find((p) => p.value === planValue);
    setFormData((prev) => ({
      ...prev,
      proposedPlan: planValue,
      proposedDuration: option?.months ?? prev.proposedDuration
    }));
  };

  const handleSubmitProposal = async (e) => {
    e.preventDefault();
    if (!withinWindow) {
      toast.error(`Renewal can be requested within ${renewalWindow} days of lease expiry.`);
      return;
    }

    const duration = Number(formData.proposedDuration);
    if (Number.isNaN(duration) || duration < 1 || duration > 60) {
      toast.error('Duration must be between 1 and 60 months.');
      return;
    }

    try {
      setSubmitting(true);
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

      toast.success('Lease renewal proposal sent!');
      if (onSuccess) onSuccess(data.contract, null);
    } catch (error) {
      console.error('Renewal request error:', error);
      toast.error(error.message || 'Failed to submit renewal proposal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRespond = async (action) => {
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
    } finally {
      setSubmitting(false);
    }
  };

  const pendingEndDate = useMemo(() => {
    if (!renewalReq?.proposedStartDate) return null;
    const d = new Date(renewalReq.proposedStartDate);
    if (Number.isNaN(d.getTime())) return null;
    d.setMonth(d.getMonth() + Number(renewalReq.proposedDuration || 12));
    return d;
  }, [renewalReq?.proposedStartDate, renewalReq?.proposedDuration]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="flex min-h-full items-center justify-center p-4">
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
              onClick={onClose}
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

                <div className="flex flex-wrap gap-3 justify-end pt-2 border-t border-gray-200 dark:border-gray-700">
                  {isRequester ? (
                    <button
                      onClick={() => handleRespond('cancel')}
                      disabled={submitting}
                      className="px-5 py-2.5 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-semibold flex items-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? <UrbanSetuSpinner size="xs" /> : <FaTimesCircle />} Cancel Request
                    </button>
                  ) : isResponder ? (
                    <>
                      <button
                        onClick={() => handleRespond('reject')}
                        disabled={submitting}
                        className="px-5 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold flex items-center gap-2 disabled:opacity-50"
                      >
                        {submitting ? <UrbanSetuSpinner size="xs" isBright /> : <FaTimesCircle />} Decline
                      </button>
                      <button
                        onClick={() => handleRespond('accept')}
                        disabled={submitting}
                        className="px-5 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-semibold flex items-center gap-2 disabled:opacity-50 shadow-md"
                      >
                        {submitting ? <UrbanSetuSpinner size="xs" isBright /> : <FaCheckCircle />} Accept & Create Contract
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            )}

            {/* State 3: Initiate Renewal Form */}
            {!newContractRef && !isPending && (
              <form onSubmit={handleSubmitProposal} className="space-y-4">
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
                      <p className="mt-1 text-xs opacity-90">You can submit a revised proposal below.</p>
                    </div>
                  </div>
                )}

                {!withinWindow && (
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
                        onClick={() => handlePlanChange(plan.value)}
                        className={`px-3 py-2.5 rounded-lg text-sm font-semibold border transition ${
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
                      disabled={formData.proposedPlan !== 'custom'}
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
                      value={formData.proposedStartDate}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, proposedStartDate: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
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
                      value={formData.proposedRentAmount}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, proposedRentAmount: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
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
                      value={formData.proposedMaintenanceCharges}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          proposedMaintenanceCharges: e.target.value
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Security Deposit (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.proposedSecurityDeposit}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          proposedSecurityDeposit: e.target.value
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500"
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
                    value={formData.message}
                    onChange={(e) => setFormData((prev) => ({ ...prev, message: e.target.value }))}
                    placeholder="Share any renewal notes, updated terms, or preferred signing timeline..."
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={submitting}
                    className="px-5 py-2.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-semibold disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !withinWindow}
                    className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold flex items-center gap-2 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>
                        <UrbanSetuSpinner size="xs" isBright /> Sending...
                      </>
                    ) : (
                      <>
                        <FaSyncAlt /> Send Renewal Proposal
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
