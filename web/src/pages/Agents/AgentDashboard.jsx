import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaHome, FaChartLine, FaEnvelope, FaPlus, FaStar, FaInfoCircle,
  FaCrown, FaRocket, FaTicketAlt, FaCheckCircle, FaClock
} from 'react-icons/fa';
import AgentInfoModal from '../../components/AgentInfoModal';
import PromotionCheckoutModal from '../../components/monetization/PromotionCheckoutModal';
import { useSelector } from 'react-redux';
import { API_BASE_URL } from '../../config/api';
import { authenticatedFetch } from '../../utils/auth';
import { usePageTitle } from '../../hooks/usePageTitle';

const AgentDashboard = () => {
    usePageTitle('Agent Dashboard - UrbanSetu');
    const { currentUser } = useSelector((state) => state.user);
    const [agentProfile, setAgentProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [showInfoModal, setShowInfoModal] = useState(false);
    const [showTierCheckout, setShowTierCheckout] = useState(false);
    const [initialTierPlan, setInitialTierPlan] = useState('pro');
    const [orders, setOrders] = useState([]);

    const fetchDashboardData = async () => {
        try {
            const res = await authenticatedFetch(`${API_BASE_URL}/api/agent/status/me`);
            const data = await res.json();
            if (res.ok && data.isAgent) {
                const [profileRes, ordersRes] = await Promise.all([
                    authenticatedFetch(`${API_BASE_URL}/api/agent/profile/${data.agentId}`),
                    authenticatedFetch(`${API_BASE_URL}/api/monetization/my-orders`),
                ]);
                if (profileRes.ok) {
                    setAgentProfile(await profileRes.json());
                }
                if (ordersRes.ok) {
                    const ordData = await ordersRes.json();
                    setOrders(Array.isArray(ordData?.orders) ? ordData.orders : []);
                }
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, []);

    if (loading) return <div className="p-10 text-center">Loading Dashboard...</div>;

    if (!agentProfile) return (
        <div className="p-10 text-center">
            <h2 className="text-2xl font-bold mb-4">Access Denied</h2>
            <p>You do not have an active agent profile.</p>
            <Link to="/user/become-an-agent" className="text-blue-500 hover:underline">Apply Now</Link>
        </div>
    );

    if (agentProfile.status !== 'approved') return (
        <div className="p-10 text-center">
            <h2 className="text-2xl font-bold mb-4">Application Status: {agentProfile.status.toUpperCase()}</h2>
            <p>Your agent application is currently under review or has been rejected.</p>
        </div>
    );

    const sub = agentProfile.subscription || {};
    const tierId = sub.tier || 'free';
    const isSubActive = tierId !== 'free' && (!sub.expiresAt || new Date(sub.expiresAt) > new Date());

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-6">
            <div className="max-w-7xl mx-auto">
                <header className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Agent Dashboard</h1>
                            {isSubActive && (
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                                    tierId === 'elite'
                                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                                        : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white'
                                }`}>
                                    <FaCrown className="text-amber-200" /> {sub.badgeLabel || (tierId === 'elite' ? 'Elite Partner' : 'Pro Agent')}
                                </span>
                            )}
                            <button
                                onClick={() => setShowInfoModal(true)}
                                className="text-gray-400 hover:text-blue-600 transition-colors"
                                title="About Agents"
                            >
                                <FaInfoCircle className="text-xl" />
                            </button>
                        </div>
                        <p className="text-gray-600 dark:text-gray-400">Welcome back, {agentProfile.name}</p>
                    </div>
                    <div className="flex flex-wrap gap-3 w-full md:w-auto">
                        <button
                            type="button"
                            onClick={() => {
                                setInitialTierPlan(tierId === 'pro' ? 'elite' : 'pro');
                                setShowTierCheckout(true);
                            }}
                            className="bg-gradient-to-r from-amber-500 to-orange-600 hover:opacity-95 text-white px-4 py-2 rounded-lg font-bold transition-all inline-flex items-center justify-center gap-2 shadow-sm"
                        >
                            <FaCrown /> {isSubActive ? (tierId === 'elite' ? 'Extend Elite Plan' : 'Upgrade to Elite') : 'Upgrade to Pro / Elite'}
                        </button>
                        <Link to={`/agents/${agentProfile._id}`} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors text-center">
                            View Public Profile
                        </Link>
                    </div>
                </header>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-lg">
                                <FaChartLine className="text-xl" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Total Leads</p>
                                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{agentProfile.leadsReceived || 0}</h3>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded-lg">
                                <FaHome className="text-xl" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Active Listings</p>
                                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{agentProfile.propertiesListed || 0}</h3>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 rounded-lg">
                                <FaStar className="text-xl" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Rating</p>
                                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{(agentProfile.rating || 0).toFixed(1)}</h3>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-lg">
                                <FaTicketAlt className="text-xl" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Boost Credits</p>
                                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{sub.boostCreditsRemaining || 0}</h3>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Subscription Perks Banner */}
                <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 rounded-2xl p-6 text-white shadow-lg mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-100">
                            <FaCrown className="text-amber-300" /> Agent Monetization &amp; Tier Status
                        </div>
                        <h3 className="text-xl font-extrabold">
                            Current Plan: {isSubActive ? (sub.badgeLabel || tierId.toUpperCase()) : 'Starter Free'}
                            {isSubActive && sub.expiresAt && (
                                <span className="text-sm font-medium text-indigo-100 ml-2">
                                    (Active until {new Date(sub.expiresAt).toLocaleDateString('en-IN')})
                                </span>
                            )}
                        </h3>
                        <p className="text-sm text-indigo-100">
                            {isSubActive
                                ? `You enjoy ${tierId === 'elite' ? '40%' : '20%'} off all listing boosts, priority directory placement, and ${sub.boostCreditsRemaining || 0} remaining boost credit(s).`
                                : 'Upgrade to Pro Agent (₹149/mo) or Elite Partner (₹299/mo) for priority directory ranking, 20–40% portfolio boost discounts, and included monthly listing boosts.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <Link
                            to="/user/my-listings"
                            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                        >
                            <FaRocket /> Boost My Listings
                        </Link>
                        <button
                            type="button"
                            onClick={() => {
                                setInitialTierPlan(tierId === 'pro' ? 'elite' : 'pro');
                                setShowTierCheckout(true);
                            }}
                            className="px-4 py-2.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-sm font-extrabold inline-flex items-center gap-2 shadow"
                        >
                            <FaCrown /> Manage Tier
                        </button>
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                    <Link to="/user/create-listing" className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white p-6 rounded-xl shadow-md transition-all transform hover:-translate-y-1 group">
                        <FaPlus className="text-3xl mb-4 group-hover:scale-110 transition-transform" />
                        <h3 className="text-xl font-bold mb-1">Add New Property</h3>
                        <p className="text-blue-100 text-sm">List a new property to the market</p>
                    </Link>
                    <Link to="/user/my-appointments" className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white p-6 rounded-xl shadow-md transition-all transform hover:-translate-y-1 group">
                        <FaEnvelope className="text-3xl mb-4 group-hover:scale-110 transition-transform" />
                        <h3 className="text-xl font-bold mb-1">Client Inquiries &amp; Visits</h3>
                        <p className="text-green-100 text-sm">Manage appointments and buyer chats</p>
                    </Link>
                    <Link to="/user/my-listings" className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white p-6 rounded-xl shadow-md transition-all transform hover:-translate-y-1 group">
                        <FaRocket className="text-3xl mb-4 group-hover:scale-110 transition-transform" />
                        <h3 className="text-xl font-bold mb-1">Promote Listings</h3>
                        <p className="text-purple-100 text-sm">Spotlight properties &amp; inspect click CTR</p>
                    </Link>
                </div>

                {/* Promotion & Subscription Orders History */}
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                    <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center justify-between">
                        <h3 className="font-bold text-gray-900 dark:text-white">Promotions &amp; Subscription Ledger</h3>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{orders.length} order(s)</span>
                    </div>
                    {orders.length === 0 ? (
                        <div className="p-8 text-center text-gray-500 dark:text-gray-400 text-sm">
                            No promotions or agent subscription orders yet.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 dark:bg-gray-900/50 text-left text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
                                    <tr>
                                        <th className="px-6 py-3">Package / Property</th>
                                        <th className="px-6 py-3">Amount</th>
                                        <th className="px-6 py-3">Status</th>
                                        <th className="px-6 py-3">ROI Performance</th>
                                        <th className="px-6 py-3">Valid Until</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                                    {orders.map((ord) => {
                                        const promo = ord.listingId?.promotion;
                                        return (
                                            <tr key={ord._id}>
                                                <td className="px-6 py-3">
                                                    <p className="font-bold text-gray-900 dark:text-white">{ord.planName}</p>
                                                    {ord.listingId?.name && (
                                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-xs">{ord.listingId.name}</p>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3 font-semibold text-gray-800 dark:text-gray-200">
                                                    {ord.gateway === 'credits'
                                                        ? '1 Boost Credit'
                                                        : `${ord.currency === 'USD' ? '$' : '₹'}${Number(ord.finalAmount || 0).toLocaleString('en-IN')}`}
                                                </td>
                                                <td className="px-6 py-3">
                                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                                        ord.status === 'completed'
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                                            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                                                    }`}>
                                                        {ord.status === 'completed' ? <FaCheckCircle size={10} /> : <FaClock size={10} />} {ord.status}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-3 text-xs text-gray-600 dark:text-gray-300">
                                                    {promo ? `${promo.clicks || 0} clicks · ${promo.impressions || 0} impr.` : 'Directory Priority'}
                                                </td>
                                                <td className="px-6 py-3 text-xs text-gray-500 dark:text-gray-400">
                                                    {ord.expiresAt ? new Date(ord.expiresAt).toLocaleDateString('en-IN') : '—'}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Info & Subscription Checkout Modals */}
                <AgentInfoModal
                    isOpen={showInfoModal}
                    onClose={() => setShowInfoModal(false)}
                />
                <PromotionCheckoutModal
                    isOpen={showTierCheckout}
                    onClose={() => setShowTierCheckout(false)}
                    kind="agent_subscription"
                    initialPlanId={initialTierPlan}
                    onSuccess={() => {
                        fetchDashboardData();
                    }}
                />
            </div>
        </div>
    );
};

export default AgentDashboard;
