import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  Plus,
  Building2,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  Gift,
  Share2,
  Eye,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/Navbar';
import FundWalletModal from '../components/FundWalletModal';
import ShareModal from '../components/ShareModal';
import StatusBadge from '../components/StatusBadge';
import { TableSkeleton, MobileCardSkeleton, GiveawayCardSkeleton } from '../components/TableSkeleton';
import { toast, confirmDialog } from '../store/useNotificationStore';
import { useAuthStore } from '../store/useAuthStore';
import socket from '../lib/socket';
import SEO from '../components/SEO';

export default function DashboardPage() {
  const [isFundModalOpen, setIsFundModalOpen] = useState(false);
  const [shareData, setShareData] = useState(null);
  const [releasingCurrency, setReleasingCurrency] = useState(null);
  const [releaseNotice, setReleaseNotice] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();

  // Pagination states
  const [giveawayPage, setGiveawayPage] = useState(1);
  const giveawaysPerPage = 5;

  const [historyPage, setHistoryPage] = useState(1);
  const historyPerPage = 10;

  const queryClient = useQueryClient();

  const {
    data: walletData,
    isLoading: walletLoading,
    refetch: refetchWallet,
  } = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => {
      const res = await api.get('/wallet');
      return res.data;
    },
  });

  // Auto-verify payment on redirect from Flutterwave / payment gateways
  useEffect(() => {
    const txRef = searchParams.get('tx_ref');
    const transactionId = searchParams.get('transaction_id');
    const isFunded = searchParams.get('funded');

    if (transactionId || txRef || isFunded) {
      const verifyDeposit = async () => {
        try {
          if (transactionId || txRef) {
            const res = await api.post('/wallet/verify-flw-payment', {
              transactionId: transactionId || undefined,
              txRef: txRef || undefined,
            });
            toast.success(res.data.message || 'Deposit confirmed and wallet balance updated!', 'Wallet Funded');
          }
          // Always also run sync-pending to catch any DVA/crypto/delayed deposits automatically
          const syncRes = await api.post('/wallet/sync-pending').catch(() => null);
          if (!transactionId && !txRef && syncRes?.data?.creditedCount > 0) {
            toast.success(syncRes.data.message || 'Deposit confirmed and wallet balance updated!', 'Wallet Funded');
          }
          queryClient.invalidateQueries({ queryKey: ['wallet'] });
        } catch (err) {
          // Fallback to sync-pending + refresh
          await api.post('/wallet/sync-pending').catch(() => {});
          queryClient.invalidateQueries({ queryKey: ['wallet'] });
        } finally {
          setSearchParams({}, { replace: true });
        }
      };

      verifyDeposit();
    }
  }, [searchParams]);

  // Real-time Socket.IO balance auto-sync + silent background sync on mount & tab focus
  useEffect(() => {
    let lastSilentSync = 0;

    const runSilentSync = async () => {
      const now = Date.now();
      if (now - lastSilentSync < 15_000) return;
      lastSilentSync = now;
      try {
        const res = await api.post('/wallet/sync-pending');
        if (res.data?.creditedCount > 0) {
          toast.success(res.data.message || 'Deposit confirmed and wallet balance updated!', 'Wallet Funded');
          queryClient.invalidateQueries({ queryKey: ['wallet'] });
          queryClient.invalidateQueries({ queryKey: ['giveaways'] });
        }
      } catch {
        // Silent background sync
      }
    };

    const onWalletEvent = () => {
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runSilentSync();
      }
    };

    // Run once silently on dashboard load to pick up any completed deposits automatically
    runSilentSync();

    socket.on('wallet_updated', onWalletEvent);
    socket.on('crypto_deposit_completed', onWalletEvent);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      socket.off('wallet_updated', onWalletEvent);
      socket.off('crypto_deposit_completed', onWalletEvent);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [queryClient]);

  const handleManualSync = async () => {
    try {
      setIsSyncing(true);
      const res = await api.post('/wallet/sync-pending');
      await refetchWallet();
      await queryClient.invalidateQueries({ queryKey: ['giveaways'] });

      if (res.data?.creditedCount > 0) {
        toast.success(res.data.message || 'Deposits verified and credited!', 'Wallet Synced');
      } else {
        toast.success('Wallet balances synchronized with payment gateways.', 'Synced');
      }
    } catch (err) {
      await refetchWallet();
      toast.info('Wallet balance refreshed.', 'Refresh Complete');
    } finally {
      setIsSyncing(false);
    }
  };

  const {
    data: giveawaysData,
    isLoading: giveawaysLoading,
  } = useQuery({
    queryKey: ['giveaways'],
    queryFn: async () => {
      const res = await api.get('/giveaways');
      return res.data.giveaways;
    },
  });

  const formatCurrency = (amount, currency) => {
    if (currency === 'USDT') {
      return `${(amount / 1000000).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;
    }
    return `₦${(amount / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Check if there are cancelled giveaways with pending unspent funds
  const hasCancelledWithFunds = (curr) => {
    const rawReserved = walletData?.balances?.[curr]?.reserved || 0;
    if (rawReserved <= 0) return false;
    return giveawaysData?.some(
      (g) => (g.currency === curr || (curr === 'NGN' && g.currency === 'AIRTIME')) && g.status === 'cancelled' && !g.fundsReleased
    );
  };

  const handleReleaseReserved = async (currency) => {
    const rawAmt = walletData?.balances?.[currency]?.reserved || 0;
    if (rawAmt <= 0) return;

    const formattedAmt = formatCurrency(rawAmt, currency);
    const confirmed = await confirmDialog({
      title: `Transfer ${currency} to Main Wallet?`,
      message: `This will transfer all unspent ${currency} funds (${formattedAmt}) from your cancelled giveaway(s) back to your main available balance.`,
      confirmText: 'Yes, Transfer to Main Wallet',
      cancelText: 'Cancel',
      confirmVariant: 'brand',
    });
    if (!confirmed) return;

    try {
      setReleasingCurrency(currency);
      setReleaseNotice(null);
      const res = await api.post('/wallet/release-reserved', { currency });
      toast.success(res.data.message, 'Funds Transferred');
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['giveaways'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to transfer reserved funds', 'Transfer Failed');
    } finally {
      setReleasingCurrency(null);
    }
  };

  const handleTransferGiveawayFunds = async (giveawayId) => {
    try {
      const res = await api.post(`/giveaways/${giveawayId}/transfer-to-main-wallet`);
      toast.success(res.data.message || 'Funds transferred to main wallet!', 'Funds Transferred');
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['giveaways'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Transfer failed', 'Transfer Error');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark-bg text-slate-900 dark:text-slate-100 transition-colors duration-150">
      <SEO
        title="Host Dashboard — Sprinkl"
        description="Sprinkl Host Dashboard - Manage your giveaways, wallet balances, and payouts."
        canonical="/dashboard"
        noIndex={true}
      />
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-8">
        {/* Release Success Notice */}
        {releaseNotice && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center justify-between shadow-lg shadow-emerald-500/5 animate-in fade-in">
            <span>{releaseNotice}</span>
            <button
              onClick={() => setReleaseNotice(null)}
              className="px-2 py-0.5 rounded text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* Header Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Host Dashboard</h1>
            <p className="text-xs text-slate-500 dark:text-dark-muted">Overview of your dual-currency wallet and giveaway campaigns</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleManualSync}
              disabled={isSyncing}
              title="Refresh and sync wallet balances from blockchain & payment gateways"
              className="px-3.5 py-2.5 bg-white dark:bg-dark-card hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-brand-500 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Balances'}</span>
            </button>
            <button
              onClick={() => setIsFundModalOpen(true)}
              className="px-4 py-2.5 bg-white dark:bg-dark-card hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-dark-border text-slate-800 dark:text-slate-200 font-bold text-xs rounded-xl flex items-center gap-2 transition-colors shadow-sm"
            >
              <Wallet className="w-4 h-4 text-brand-500" />
              <span>Fund Wallet</span>
            </button>
            <Link
              to="/dashboard/create"
              className="px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-slate-950 font-extrabold text-xs rounded-xl shadow-lg shadow-brand-500/20 flex items-center gap-1.5 transition-all hover:scale-[1.02]"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create Giveaway</span>
            </Link>
          </div>
        </div>

        {/* Dual Currency Wallet Cards */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* NGN Card */}
          <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-6 relative overflow-hidden group shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  ₦
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Nigerian Naira (NGN)</h3>
                  <p className="text-[10px] text-slate-500 dark:text-dark-muted">Flutterwave Rail</p>
                </div>
              </div>
              <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-bold">
                ACTIVE
              </span>
            </div>

            <div className="space-y-1 mb-4">
              <span className="text-xs text-slate-500 dark:text-dark-muted font-medium">Available Balance</span>
              <p className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {formatCurrency(walletData?.balances?.NGN?.available || 0, 'NGN')}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-dark-border space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-slate-500 dark:text-dark-muted">Reserved in Giveaways: </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {formatCurrency(walletData?.balances?.NGN?.reserved || 0, 'NGN')}
                  </span>
                </div>
                {hasCancelledWithFunds('NGN') && (
                  <button
                    onClick={() => handleReleaseReserved('NGN')}
                    disabled={releasingCurrency === 'NGN'}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] transition-all flex items-center gap-1.5 disabled:opacity-50"
                    title="Transfer unspent funds from cancelled giveaways back to your main wallet"
                  >
                    <RotateCcw className={`w-3 h-3 ${releasingCurrency === 'NGN' ? 'animate-spin' : ''}`} />
                    <span>{releasingCurrency === 'NGN' ? 'Transferring...' : 'Transfer to Main Wallet'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-dark-muted pt-1">
                <span>DVA Account:</span>
                <span className="font-mono font-bold text-brand-600 dark:text-brand-400">
                  {walletData?.dva?.accountNumber || 'Assigned on Fund'}
                </span>
              </div>
            </div>
          </div>

          {/* USDT Card */}
          <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-6 relative overflow-hidden group shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold">
                  ₮
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tether USDT (Crypto)</h3>
                  <p className="text-[10px] text-slate-500 dark:text-dark-muted">TRC-20 & BEP-20 Chains</p>
                </div>
              </div>
              <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-bold">
                ACTIVE
              </span>
            </div>

            <div className="space-y-1 mb-4">
              <span className="text-xs text-slate-500 dark:text-dark-muted font-medium">Available Balance</span>
              <p className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {formatCurrency(walletData?.balances?.USDT?.available || 0, 'USDT')}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-dark-border space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-500 dark:text-dark-muted">Reserved in Giveaways: </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {formatCurrency(walletData?.balances?.USDT?.reserved || 0, 'USDT')}
                  </span>
                </div>
                {hasCancelledWithFunds('USDT') && (
                  <button
                    onClick={() => handleReleaseReserved('USDT')}
                    disabled={releasingCurrency === 'USDT'}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] transition-all flex items-center gap-1.5 disabled:opacity-50"
                    title="Transfer unspent funds from cancelled giveaways back to your main wallet"
                  >
                    <RotateCcw className={`w-3 h-3 ${releasingCurrency === 'USDT' ? 'animate-spin' : ''}`} />
                    <span>{releasingCurrency === 'USDT' ? 'Transferring...' : 'Transfer to Main Wallet'}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500 dark:text-dark-muted">Deposit Rail:</span>
                <span className="text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                  TRC-20 &amp; BEP-20
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Giveaways List Section */}
        <section className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-start sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Your Giveaways</h2>
              <p className="text-xs text-slate-500 dark:text-dark-muted">Manage active campaigns and inspect live payout feeds</p>
            </div>
            <Link
              to="/dashboard/create"
              className="text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl bg-brand-500/10 border border-brand-500/20 hover:bg-brand-500/20 transition-all"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Create New</span>
            </Link>
          </div>

          {giveawaysLoading ? (
            <GiveawayCardSkeleton count={3} />
          ) : giveawaysData && giveawaysData.length > 0 ? (
            <>
              {(() => {
                const totalGiveaways = giveawaysData.length;
                const totalGiveawayPages = Math.max(1, Math.ceil(totalGiveaways / giveawaysPerPage));
                const safeGiveawayPage = Math.min(Math.max(1, giveawayPage), totalGiveawayPages);
                const paginatedGiveaways = giveawaysData.slice(
                  (safeGiveawayPage - 1) * giveawaysPerPage,
                  safeGiveawayPage * giveawaysPerPage
                );

                return (
                  <div className="space-y-4">
                    <div className="grid gap-4">
                      {paginatedGiveaways.map((g) => {
                        const publicUrl = `${window.location.origin}/g/${g.slug}`;
                        const isScheduled = Boolean(
                          g.status === 'active' && g.startsAt && new Date(g.startsAt) > new Date()
                        );
                        const isTiered = g.payoutMode === 'tiered' && g.tiers?.length > 0;
                        return (
                          <div
                            key={g._id}
                            className="bg-slate-50 dark:bg-dark-bg p-4 rounded-xl border border-slate-200 dark:border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                          >
                            <div className="space-y-2 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <StatusBadge status={isScheduled ? 'scheduled' : g.status} />
                                {isTiered && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                    🏆 Prize Tiers
                                  </span>
                                )}
                                {g.currency === 'AIRTIME' && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                                    📱 VTU Airtime
                                  </span>
                                )}
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white break-words sm:truncate max-w-full">
                                  {g.title}
                                </h3>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-dark-muted">
                                <span className="whitespace-nowrap">
                                  {isTiered ? 'Pool:' : 'Amount:'}{' '}
                                  <strong className="text-slate-800 dark:text-slate-200">
                                    {isTiered
                                      ? `${formatCurrency(g.totalReservedAmount, g.currency)} (${g.tiers.length} tiers)`
                                      : `${formatCurrency(g.amountPerRecipient, g.currency)} / person`}
                                  </strong>
                                </span>
                                <span className="hidden sm:inline text-slate-400 dark:text-slate-600">•</span>
                                <span className="whitespace-nowrap">
                                  Slots:{' '}
                                  <strong className="text-brand-600 dark:text-brand-400">
                                    {g.slotsClaimed} / {g.totalSlots} claimed
                                  </strong>
                                </span>
                                {isScheduled && (
                                  <>
                                    <span className="hidden sm:inline text-slate-400 dark:text-slate-600">•</span>
                                    <span className="whitespace-nowrap text-indigo-600 dark:text-indigo-400 font-semibold">
                                      Drops {new Date(g.startsAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-dark-border/60 sm:shrink-0">
                              {g.status === 'cancelled' && !g.fundsReleased && (
                                <button
                                  onClick={() => handleTransferGiveawayFunds(g._id)}
                                  className="w-full sm:w-auto px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-colors"
                                  title="Transfer unspent funds back to main wallet"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span className="whitespace-nowrap">Transfer to Main Wallet</span>
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  setShareData({
                                    publicUrl,
                                    title: g.title,
                                    amountText: formatCurrency(g.amountPerRecipient, g.currency),
                                    startsAt: g.startsAt,
                                    payoutMode: g.payoutMode,
                                    tiers: g.tiers,
                                    currency: g.currency,
                                  })
                                }
                                className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 rounded-lg flex items-center justify-center gap-1 transition-colors"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>Share</span>
                              </button>
                              <Link
                                to={`/dashboard/giveaway/${g._id}`}
                                className="flex-1 sm:flex-initial px-3.5 py-1.5 bg-brand-500/10 hover:bg-brand-500/20 text-brand-600 dark:text-brand-400 border border-brand-500/20 text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Manage</span>
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Giveaways Pagination Bar */}
                    {totalGiveawayPages > 1 && (
                      <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-dark-muted border-t border-slate-200 dark:border-dark-border/60">
                        <p>
                          Showing{' '}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {(giveawayPage - 1) * giveawaysPerPage + 1}
                          </span>{' '}
                          to{' '}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {Math.min(giveawayPage * giveawaysPerPage, totalGiveaways)}
                          </span>{' '}
                          of <span className="font-semibold text-slate-800 dark:text-slate-200">{totalGiveaways}</span> giveaways
                        </p>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setGiveawayPage((p) => Math.max(1, p - 1))}
                            disabled={giveawayPage === 1}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                            aria-label="Previous giveaway page"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>

                          {Array.from({ length: totalGiveawayPages }, (_, i) => i + 1).map((num) => (
                            <button
                              key={num}
                              onClick={() => setGiveawayPage(num)}
                              className={`w-7 h-7 rounded-lg text-xs font-bold transition-all ${
                                giveawayPage === num
                                  ? 'bg-brand-500 text-slate-950 shadow-sm'
                                  : 'bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              {num}
                            </button>
                          ))}

                          <button
                            onClick={() => setGiveawayPage((p) => Math.min(totalGiveawayPages, p + 1))}
                            disabled={giveawayPage === totalGiveawayPages}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                            aria-label="Next giveaway page"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="text-center py-12 bg-slate-50 dark:bg-dark-bg/50 rounded-xl border border-dashed border-slate-300 dark:border-dark-border">
              <Gift className="w-10 h-10 text-slate-400 dark:text-dark-muted mx-auto mb-3" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">No giveaways created yet</h3>
              <p className="text-xs text-slate-500 dark:text-dark-muted mb-4 max-w-sm mx-auto">
                Fund your wallet and create your first dual-currency cash or crypto giveaway.
              </p>
              <Link
                to="/dashboard/create"
                className="px-4 py-2 bg-brand-500 text-slate-950 font-bold text-xs rounded-lg inline-flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Create Giveaway</span>
              </Link>
            </div>
          )}
        </section>

        {/* Ledger History Audit Table */}
        <section className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-4 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Immutable Ledger History</h2>
              <p className="text-xs text-slate-500 dark:text-dark-muted">Complete audit trail of all deposits, payouts, reservations, and cancellations</p>
            </div>
          </div>

          {walletLoading ? (
            <>
              <div className="sm:hidden">
                <MobileCardSkeleton count={5} />
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-dark-border text-[11px] uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                      <th className="py-3 px-3">Date & Time</th>
                      <th className="py-3 px-3">Type</th>
                      <th className="py-3 px-3">Beneficiary / Note</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Amount</th>
                      <th className="py-3 px-3 text-right">Balance After</th>
                    </tr>
                  </thead>
                  <TableSkeleton rows={5} cols={6} colWidths={['w-24', 'w-16', 'w-44', 'w-16', 'w-20', 'w-24']} />
                </table>
              </div>
            </>
          ) : walletData?.ledgerHistory && walletData.ledgerHistory.length > 0 ? (
            <>
              {(() => {
                const totalHistory = walletData.ledgerHistory.length;
                const totalHistoryPages = Math.max(1, Math.ceil(totalHistory / historyPerPage));
                const safeHistoryPage = Math.min(Math.max(1, historyPage), totalHistoryPages);
                const paginatedHistory = walletData.ledgerHistory.slice(
                  (safeHistoryPage - 1) * historyPerPage,
                  safeHistoryPage * historyPerPage
                );

                return (
                  <div className="space-y-4">
                    {/* Mobile Cards */}
                    <div className="sm:hidden space-y-3">
                      {paginatedHistory.map((item) => {
                        const isCredit = item.direction === 'credit';
                        const itemStatus = item.status || 'paid';
                        return (
                          <div key={item._id} className="bg-slate-50 dark:bg-dark-bg rounded-2xl border border-slate-200 dark:border-dark-border p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider ${
                                    item.type === 'payout'
                                      ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                                      : item.type === 'fund'
                                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                      : item.type === 'cancel'
                                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                      : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-dark-border'
                                  }`}
                                >
                                  {item.type === 'cancel' ? 'Cancelled / Refund' : item.type}
                                </span>

                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                                    itemStatus === 'paid' || itemStatus === 'success' || itemStatus === 'completed'
                                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                      : itemStatus === 'failed'
                                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                                      : itemStatus === 'cancelled'
                                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                      : 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20'
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      itemStatus === 'paid' || itemStatus === 'success'
                                        ? 'bg-emerald-500 dark:bg-emerald-400'
                                        : itemStatus === 'failed'
                                        ? 'bg-rose-500 dark:bg-rose-400'
                                        : 'bg-amber-500 dark:bg-amber-400'
                                    }`}
                                  />
                                  <span className="capitalize">{itemStatus}</span>
                                </span>
                              </div>

                              <span
                                className={`text-sm font-mono font-black ${
                                  isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {isCredit ? '+' : '-'}{formatCurrency(item.amount, item.currency)}
                              </span>
                            </div>

                            {/* Beneficiary details if present */}
                            {item.beneficiaryName ? (
                              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-dark-border/60 text-xs">
                                <span className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-bold block mb-0.5">
                                  Beneficiary:
                                </span>
                                <p className="font-extrabold text-slate-900 dark:text-white">{item.beneficiaryName}</p>
                                <p className="text-[11px] font-mono text-slate-500 dark:text-dark-muted">
                                  {item.beneficiaryBank ? `${item.beneficiaryBank} • ` : ''}
                                  {item.beneficiaryAccount || ''}
                                </p>
                              </div>
                            ) : item.note ? (
                              <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">{item.note}</p>
                            ) : null}

                            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-dark-muted pt-1 border-t border-slate-200 dark:border-dark-border/50">
                              <span>
                                {new Date(item.createdAt).toLocaleDateString()}{' '}
                                {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span>Balance After: {formatCurrency(item.balanceAfter, item.currency)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-dark-border text-[11px] uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                            <th className="py-3 px-3">Date & Time</th>
                            <th className="py-3 px-3">Type</th>
                            <th className="py-3 px-3">Beneficiary / Note</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3">Amount</th>
                            <th className="py-3 px-3 text-right">Balance After</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-dark-border text-xs">
                          {paginatedHistory.map((item) => {
                            const isCredit = item.direction === 'credit';
                            const itemStatus = item.status || 'paid';
                            return (
                              <tr key={item._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                                <td className="py-3.5 px-3 text-slate-500 dark:text-dark-muted whitespace-nowrap">
                                  <p className="text-slate-800 dark:text-slate-300 font-medium">
                                    {new Date(item.createdAt).toLocaleDateString()}
                                  </p>
                                  <p className="text-[10px]">
                                    {new Date(item.createdAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </p>
                                </td>

                                {/* Type */}
                                <td className="py-3.5 px-3">
                                  <span
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider ${
                                      item.type === 'payout'
                                        ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                                        : item.type === 'fund'
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                        : item.type === 'cancel'
                                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                        : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-dark-border'
                                    }`}
                                  >
                                    {item.type === 'cancel' ? 'Cancelled / Refund' : item.type}
                                  </span>
                                </td>

                                {/* Beneficiary / Note */}
                                <td className="py-3.5 px-3">
                                  {item.beneficiaryName ? (
                                    <div className="space-y-0.5">
                                      <p className="font-extrabold text-slate-900 dark:text-white text-xs">{item.beneficiaryName}</p>
                                      <p className="text-[11px] font-mono text-slate-500 dark:text-dark-muted">
                                        {item.beneficiaryBank ? `${item.beneficiaryBank} • ` : ''}
                                        {item.beneficiaryAccount || ''}
                                      </p>
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                                      {item.note || (item.type === 'fund' ? 'Wallet Deposit' : 'Platform Action')}
                                    </p>
                                  )}
                                </td>

                                {/* Status */}
                                <td className="py-3.5 px-3">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 ${
                                      itemStatus === 'paid' || itemStatus === 'success' || itemStatus === 'completed'
                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                        : itemStatus === 'failed'
                                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                                        : itemStatus === 'cancelled'
                                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                                        : 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20'
                                    }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        itemStatus === 'paid' || itemStatus === 'success'
                                          ? 'bg-emerald-500 dark:bg-emerald-400'
                                          : itemStatus === 'failed'
                                          ? 'bg-rose-500 dark:bg-rose-400'
                                          : 'bg-amber-500 dark:bg-amber-400'
                                      }`}
                                    />
                                    <span className="capitalize">{itemStatus}</span>
                                  </span>
                                </td>

                                {/* Amount */}
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`font-mono font-bold text-xs ${
                                      isCredit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {isCredit ? '+' : '-'}{formatCurrency(item.amount, item.currency)}
                                  </span>
                                </td>

                                {/* Balance After */}
                                <td className="py-3.5 px-3 text-right font-mono text-slate-500 dark:text-dark-muted whitespace-nowrap">
                                  {formatCurrency(item.balanceAfter, item.currency)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* History Pagination Bar */}
                    {totalHistoryPages > 1 && (
                      <div className="pt-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-dark-muted border-t border-slate-200 dark:border-dark-border/60">
                        <p>
                          Showing{' '}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {(historyPage - 1) * historyPerPage + 1}
                          </span>{' '}
                          to{' '}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {Math.min(historyPage * historyPerPage, totalHistory)}
                          </span>{' '}
                          of <span className="font-semibold text-slate-800 dark:text-slate-200">{totalHistory}</span> ledger entries
                        </p>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                            disabled={historyPage === 1}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                            aria-label="Previous history page"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>

                          {Array.from({ length: totalHistoryPages }, (_, i) => i + 1).map((num) => (
                            <button
                              key={num}
                              onClick={() => setHistoryPage(num)}
                              className={`w-7 h-7 rounded-lg text-xs font-bold transition-all ${
                                historyPage === num
                                  ? 'bg-brand-500 text-slate-950 shadow-sm'
                                  : 'bg-slate-100 dark:bg-dark-bg border border-slate-200 dark:border-dark-border text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                              }`}
                            >
                              {num}
                            </button>
                          ))}

                          <button
                            onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                            disabled={historyPage === totalHistoryPages}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-dark-border bg-slate-100 dark:bg-dark-bg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                            aria-label="Next history page"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-dark-muted py-4 text-center">No ledger entries recorded yet.</p>
          )}
        </section>
      </main>

      {/* Modals */}
      <FundWalletModal
        isOpen={isFundModalOpen}
        onClose={() => setIsFundModalOpen(false)}
        dva={walletData?.dva}
        cryptoAddresses={walletData?.cryptoAddresses}
        kycThreshold={user?.kyc?.payoutReviewThreshold ?? 500000}
        kycRequestStatus={user?.kyc?.requestStatus ?? 'none'}
        onFunded={() => {
          refetchWallet();
        }}
      />

      {shareData && (
        <ShareModal
          isOpen={!!shareData}
          onClose={() => setShareData(null)}
          publicUrl={shareData.publicUrl}
          title={shareData.title}
          amountText={shareData.amountText}
          startsAt={shareData.startsAt}
          payoutMode={shareData.payoutMode}
          tiers={shareData.tiers}
          currency={shareData.currency}
        />
      )}
    </div>
  );
}
