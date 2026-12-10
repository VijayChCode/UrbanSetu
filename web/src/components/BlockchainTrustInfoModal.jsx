import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  FaShieldAlt,
  FaCheckCircle,
  FaHandshake,
  FaLock,
  FaFileContract,
  FaAward,
  FaExclamationTriangle,
  FaTimes,
  FaInfoCircle,
  FaKey,
  FaWallet,
  FaChartLine,
  FaExternalLinkAlt,
} from 'react-icons/fa';

export default function BlockchainTrustInfoModal({
  isOpen,
  onClose,
  blockchainData,
  onConnectWallet,
  walletConnecting = false,
}) {
  const { currentUser } = useSelector((state) => state.user);
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'rootadmin';
  const termsUrl = isAdmin ? '/admin/terms#blockchain-trust-layer' : '/user/terms#blockchain-trust-layer';
  const privacyUrl = isAdmin ? '/admin/privacy#blockchain-trust-privacy' : '/user/privacy#blockchain-trust-privacy';

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isLinked = Boolean(blockchainData?.walletAddress);
  const trustScore = blockchainData?.trustScore || 0;
  const networkLabel =
    blockchainData?.network === 'ethereum'
      ? 'Ethereum'
      : blockchainData?.network === 'polygon'
        ? 'Polygon'
        : 'Not Linked';

  const modalContent = (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm animate-[fadeIn_0.25s_ease-out]"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="bg-white dark:bg-gray-800 max-w-2xl w-full rounded-[2rem] shadow-2xl overflow-hidden relative z-10 animate-[scaleIn_0.35s_cubic-bezier(0.175,0.885,0.32,1.275)] flex flex-col max-h-[90vh] border border-indigo-100 dark:border-gray-700">
        {/* Header */}
        <div className="bg-gradient-to-br from-indigo-600 via-blue-600 to-purple-700 p-6 md:p-7 text-white relative shrink-0">
          <FaShieldAlt className="absolute -bottom-3 -right-3 text-8xl text-white/15 rotate-12 pointer-events-none" />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
            aria-label="Close modal"
          >
            <FaTimes size={14} />
          </button>

          <div className="flex items-center gap-3 mb-1.5 pr-8">
            <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/20">
              <FaShieldAlt className="text-xl text-indigo-100" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-200 block">
                UrbanSetu Security & Verification
              </span>
              <h2 className="text-xl md:text-2xl font-black leading-tight">
                Blockchain Trust Layer
              </h2>
            </div>
          </div>
          <p className="text-white/85 text-xs md:text-sm font-medium mt-2 max-w-xl">
            Cryptographic wallet identity, verifiable Rent-Lock agreement fingerprints, and smart escrow protection — with zero gas fees.
          </p>
        </div>

        {/* Body */}
        <div className="p-6 md:p-7 space-y-6 overflow-y-auto custom-scrollbar text-sm">
          {/* Live Status Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-indigo-50/80 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/60 rounded-2xl p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
                Wallet Status
              </p>
              <p className="font-bold text-gray-900 dark:text-white text-xs mt-0.5 flex items-center gap-1.5">
                {isLinked ? (
                  <>
                    <FaCheckCircle className="text-green-500 shrink-0" />
                    <span className="font-mono">
                      {blockchainData.walletAddress.slice(0, 6)}...{blockchainData.walletAddress.slice(-4)}
                    </span>
                  </>
                ) : (
                  <span className="text-amber-600 dark:text-amber-400">Not Connected</span>
                )}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
                Active Network
              </p>
              <p className="font-bold text-gray-900 dark:text-white text-xs mt-0.5">
                {networkLabel}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-400">
                Your Trust Score
              </p>
              <p className="font-black text-indigo-600 dark:text-indigo-300 text-sm mt-0.5">
                {trustScore}/100
              </p>
            </div>
          </div>

          {/* What Is It */}
          <section>
            <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-2.5 flex items-center gap-2">
              <FaInfoCircle className="text-indigo-500" /> What is the Blockchain Trust Layer?
            </h3>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed text-xs md:text-sm">
              UrbanSetu's Blockchain Trust Layer combines <strong>Web3 cryptographic wallet verification</strong> with our <strong>Rent-Lock & Escrow ecosystem</strong>. It lets tenants and landlords bind a unique MetaMask wallet address to their profile via a zero-fee digital signature, earn a dynamic <strong>0–100 Trust Score</strong>, and protect rental contracts and security deposits against tampering.
            </p>
          </section>

          {/* Trust Score Breakdown */}
          <section>
            <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <FaChartLine className="text-emerald-500" /> How Your Trust Score (0–100) Works
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 dark:bg-gray-700/60 p-3.5 rounded-xl border border-slate-200/70 dark:border-gray-600">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <FaWallet className="text-indigo-500" /> Wallet Linked
                  </span>
                  <span className="text-[11px] font-black text-indigo-600 dark:text-indigo-300">+10 pts</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-gray-400">
                  Link your MetaMask address and confirm ownership with a cryptographic signature.
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-gray-700/60 p-3.5 rounded-xl border border-slate-200/70 dark:border-gray-600">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <FaCheckCircle className="text-green-500" /> Rent Payment Streak
                  </span>
                  <span className="text-[11px] font-black text-green-600 dark:text-green-300">Up to +40 pts</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-gray-400">
                  Earn +2 pts for every consecutive month of on-time rent payments (max 20 months).
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-gray-700/60 p-3.5 rounded-xl border border-slate-200/70 dark:border-gray-600">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <FaKey className="text-blue-500" /> Verified Identity / Landlord
                  </span>
                  <span className="text-[11px] font-black text-blue-600 dark:text-blue-300">+20 pts</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-gray-400">
                  Awarded when landlord/property ownership verification is approved by UrbanSetu.
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-gray-700/60 p-3.5 rounded-xl border border-slate-200/70 dark:border-gray-600">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800 dark:text-white text-xs flex items-center gap-1.5">
                    <FaAward className="text-purple-500" /> SetuCoins Badges
                  </span>
                  <span className="text-[11px] font-black text-purple-600 dark:text-purple-300">Up to +30 pts</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-gray-400">
                  Earn +5 pts per unlocked loyalty badge (up to 6 badges counted toward Trust Score).
                </p>
              </div>
            </div>
            <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-2.5 flex items-start gap-1.5 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 rounded-lg border border-amber-200/70 dark:border-amber-800/50">
              <FaExclamationTriangle className="shrink-0 mt-0.5" />
              <span>
                <strong>Sentinel AI Security Decay:</strong> Policy violations flagged by Sentinel AI subtract persistent penalty points from your Trust Score.
              </span>
            </p>
          </section>

          {/* How to Use Step-by-Step */}
          <section>
            <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <FaHandshake className="text-blue-500" /> End-to-End Guide: How to Connect & Use It
            </h3>
            <ol className="space-y-2.5 text-xs md:text-sm text-slate-600 dark:text-gray-300">
              <li className="flex gap-3 bg-slate-50 dark:bg-gray-700/40 p-3 rounded-xl border border-slate-100 dark:border-gray-700">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">1</span>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">Install & Unlock MetaMask</p>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    Install the MetaMask browser extension and unlock your wallet. On Brave, make sure MetaMask is unlocked and selected instead of a pending onboarding tab.
                  </p>
                </div>
              </li>
              <li className="flex gap-3 bg-slate-50 dark:bg-gray-700/40 p-3 rounded-xl border border-slate-100 dark:border-gray-700">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">2</span>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">Approve Connection & Sign Ownership Message (Free)</p>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    Click <strong>Connect Wallet</strong>, approve account access, and sign the EIP-191 <code>personal_sign</code> verification prompt. No crypto, transaction, or gas fee is charged.
                  </p>
                </div>
              </li>
              <li className="flex gap-3 bg-slate-50 dark:bg-gray-700/40 p-3 rounded-xl border border-slate-100 dark:border-gray-700">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">3</span>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">Backend Verification & Score Sync</p>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    UrbanSetu cryptographically verifies your ECDSA signature on the server, guarantees 1-to-1 wallet uniqueness across accounts, detects Polygon/Ethereum network, and updates your Trust Score.
                  </p>
                </div>
              </li>
              <li className="flex gap-3 bg-slate-50 dark:bg-gray-700/40 p-3 rounded-xl border border-slate-100 dark:border-gray-700">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">4</span>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">Disconnect or Switch Anytime</p>
                  <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    Once linked, use the <strong>Disconnect</strong> button on your Profile card whenever you want to unlink or switch to another MetaMask wallet.
                  </p>
                </div>
              </li>
            </ol>
          </section>

          {/* Where It Works Across UrbanSetu */}
          <section>
            <h3 className="text-xs font-black text-slate-500 dark:text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <FaFileContract className="text-indigo-500" /> Where It Protects You on UrbanSetu
            </h3>
            <div className="space-y-2.5 text-xs text-slate-600 dark:text-gray-300">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/50">
                <FaShieldAlt className="text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                <p>
                  <strong>Priority Rental Screening:</strong> Properties can display recommended minimum Trust Scores when booking rentals, helping verified high-trust tenants stand out.
                </p>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50">
                <FaFileContract className="text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                <p>
                  <strong>Rent-Lock Agreement Proofs:</strong> When both parties digitally sign a Rent-Lock contract, UrbanSetu generates a deterministic <strong>SHA-256 cryptographic fingerprint</strong> of rent, deposit, clauses, and signature timestamps inspectable in your Rent Wallet.
                </p>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/50">
                <FaLock className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <p>
                  <strong>Smart Escrow Deposit Lock:</strong> Security deposits and monthly rent payouts follow UrbanSetu's protected escrow lifecycle (with a 3-day hold window before release and immutable proof records in Rent Wallet).
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-gray-400 mt-3 italic">
              Note: MetaMask wallet signatures and contract SHA-256 hashes use real cryptography; on-chain Polygon transaction hashes and escrow contract ledger references run in zero-gas simulated mode so users never pay blockchain fees.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="p-4 md:px-7 bg-slate-50 dark:bg-gray-900/60 border-t border-slate-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Link
              to={termsUrl}
              onClick={onClose}
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold inline-flex items-center gap-1"
            >
              Read full policy in Terms <FaExternalLinkAlt size={10} />
            </Link>
            <span className="text-gray-300 dark:text-gray-600">•</span>
            <Link
              to={privacyUrl}
              onClick={onClose}
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold inline-flex items-center gap-1"
            >
              Web3 Data Privacy
            </Link>
          </div>
          <div className="flex items-center justify-end gap-3">
            {!isLinked && onConnectWallet && (
              <button
                type="button"
                disabled={walletConnecting}
                onClick={() => {
                  onClose();
                  onConnectWallet();
                }}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition-all flex items-center gap-2 disabled:opacity-60"
              >
                <FaHandshake /> Connect Wallet Now
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-gray-700 dark:hover:bg-gray-600 text-white text-xs font-bold transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
