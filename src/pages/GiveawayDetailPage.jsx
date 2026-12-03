import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Gift, ArrowLeft, Share2, Ban, CheckCircle2, Clock, ExternalLink, RotateCcw, CalendarClock, Trophy } from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/Navbar';
import ShareModal from '../components/ShareModal';
import StatusBadge from '../components/StatusBadge';
import { TableSkeleton, MobileCardSkeleton } from '../components/TableSkeleton';
import { toast, confirmDialog } from '../store/useNotificationStore';
import SEO from '../components/SEO';

export default function GiveawayDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [transferring, setTransferring] = useState(false);

  const { data, refetch } = useQuery({
    queryKey: ['giveaway', id],
    queryFn: async () => {
      const res = await api.get(`/giveaways/${id}`);
      return res.data;
    },
    refetchInterval: 3000,
  });

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col bg-dark-bg text-slate-100">
        <SEO
          title="Giveaway Details — Sprinkl"
          description="View and manage giveaway claims and payouts."
          canonical={`/dashboard/giveaway/${id}`}
          noIndex={true}
        />
        <Navbar />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full space-y-5 sm:space-y-6">
          <div className="h-4 bg-slate-800/60 rounded w-32 animate-pulse" />

          {/* Giveaway Header Card Skeleton */}
          <div className="bg-dark-card border border-dark-border rounded-2xl p-4 sm:p-6 lg:p-8 space-y-5 animate-pulse">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-5 bg-slate-800 rounded-full w-20" />
                <div className="h-4 bg-slate-800 rounded w-24" />
              </div>
              <div className="h-8 bg-slate-800 rounded w-3/4 max-w-md" />
              <div className="h-4 bg-slate-800/60 rounded w-1/2 max-w-sm" />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-dark-border">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-dark-bg p-3.5 rounded-xl border border-dark-border space-y-2">
                  <div className="h-3 bg-slate-800/60 rounded w-20" />
                  <div className="h-6 bg-slate-800 rounded w-28" />
                </div>
              ))}
            </div>
          </div>

          {/* Claims Table Skeleton */}
          <section className="bg-dark-card border border-dark-border rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="space-y-1">
                <div className="h-5 bg-slate-800 rounded w-36 animate-pulse" />
                <div className="h-3 bg-slate-800/60 rounded w-48 animate-pulse" />
              </div>
            </div>

            <div className="sm:hidden">
              <MobileCardSkeleton count={4} />
            </div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-dark-border text-[11px] uppercase tracking-wider text-dark-muted">
                    <th className="py-2.5 px-3">Claimant Name</th>
                    <th className="py-2.5 px-3">Destination</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Payout Reference</th>
                    <th className="py-2.5 px-3 text-right">Time</th>
                  </tr>
                </thead>
                <TableSkeleton rows={4} cols={5} colWidths={['w-28', 'w-48', 'w-16', 'w-32', 'w-16']} />
              </table>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const { giveaway, claims } = data;
  const publicUrl = `${window.location.origin}/g/${giveaway.slug}`;
  const isScheduled = Boolean(
    giveaway.status === 'active' && giveaway.startsAt && new Date(giveaway.startsAt) > new Date()
  );
  const isTiered = giveaway.payoutMode === 'tiered' && Array.isArray(giveaway.tiers) && giveaway.tiers.length > 0;

  const formatCurrency = (amount, currency) => {
    if (currency === 'USDT') return `${(amount / 1000000).toLocaleString()} USDT`;
    if (currency === 'AIRTIME') return `₦${(amount / 100).toLocaleString()} Airtime`;
    return `₦${(amount / 100).toLocaleString()}`;
  };

  const handleCancel = async () => {
    const confirmed = await confirmDialog({
      title: 'Cancel Giveaway?',
      message:
        'Are you sure you want to cancel this giveaway campaign? All remaining unclaimed slots will be closed, and you will be able to transfer the unspent funds back to your main wallet.',
      confirmText: 'Yes, Cancel Giveaway',
      cancelText: 'Keep Active',
      confirmVariant: 'danger',
    });
    if (!confirmed) return;

    try {
      setCancelling(true);
      const res = await api.post(`/giveaways/${id}/cancel`);
      toast.success(
        res.data.message || 'Giveaway cancelled. You can now transfer unspent funds to your main wallet.',
        'Giveaway Cancelled'
      );
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Cancellation failed', 'Cancel Error');
    } finally {
      setCancelling(false);
    }
  };

  const handleTransferToMainWallet = async () => {
    try {
      setTransferring(true);
      const res = await api.post(`/giveaways/${id}/transfer-to-main-wallet`);
      toast.success(res.data.message || 'Funds transferred back to your main wallet!', 'Funds Transferred');
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Transfer failed', 'Transfer Error');
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark-bg text-slate-900 dark:text-slate-100 transition-colors duration-150">
      <SEO
        title={data?.giveaway?.title ? `${data.giveaway.title} — Giveaway Management | Sprinkl` : 'Giveaway Management — Sprinkl'}
        description="Monitor giveaway claims, payout transactions, and participant verification in real time."
        canonical={`/dashboard/giveaway/${id}`}
        noIndex={true}
      />
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex-1 w-full space-y-5 sm:space-y-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-dark-muted hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>

        {/* Giveaway Header Card */}
        <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-4 sm:p-6 lg:p-8 space-y-5 shadow-sm">
          {/* Title + Actions */}
          <div className="flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <StatusBadge status={isScheduled ? 'scheduled' : giveaway.status} />
                {isTiered && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center gap-1">
                    <Trophy className="w-3 h-3" />
                    Prize Tiers
                  </span>
                )}
                {giveaway.currency === 'AIRTIME' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                    📱 VTU Airtime
                  </span>
                )}
                <span className="text-xs font-mono font-bold text-slate-500 dark:text-dark-muted">ID: {giveaway.slug}</span>
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white">{giveaway.title}</h1>
              {giveaway.description && <p className="text-xs text-slate-500 dark:text-dark-muted mt-1">{giveaway.description}</p>}
              {isScheduled && (
                <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                  <CalendarClock className="w-4 h-4 shrink-0" />
                  <span>
                    Scheduled to auto-open on{' '}
                    {new Date(giveaway.startsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsShareOpen(true)}
                className="flex-1 sm:flex-none px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-brand-500/20"
              >
                <Share2 className="w-4 h-4 stroke-[2.5]" />
                <span>Share Link / QR</span>
              </button>

              {giveaway.status === 'active' && (
                <button
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="flex-1 sm:flex-none px-3.5 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Ban className="w-4 h-4" />
                  <span>{cancelling ? 'Cancelling...' : 'Cancel Giveaway'}</span>
                </button>
              )}

              {giveaway.status === 'cancelled' && !giveaway.fundsReleased && (
                <button
                  onClick={handleTransferToMainWallet}
                  disabled={transferring}
                  className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                  title="Transfer remaining unspent funds back to your main available balance"
                >
                  <RotateCcw className={`w-4 h-4 ${transferring ? 'animate-spin' : ''}`} />
                  <span>{transferring ? 'Transferring...' : 'Transfer to Main Wallet'}</span>
                </button>
              )}

              {giveaway.status === 'cancelled' && giveaway.fundsReleased && (
                <div className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold rounded-xl flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Funds Transferred to Main Wallet</span>
                </div>
              )}
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-200 dark:border-dark-border">
            <div className="bg-slate-50 dark:bg-dark-bg p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-dark-border">
              <span className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-semibold">
                {isTiered ? 'Top Tier Prize' : 'Amount / Person'}
              </span>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(giveaway.amountPerRecipient, giveaway.currency)}
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-dark-bg p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-dark-border">
              <span className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-semibold">Slots Claimed</span>
              <p className="text-base sm:text-lg font-bold text-brand-600 dark:text-brand-400 mt-0.5">
                {giveaway.slotsClaimed} / {giveaway.totalSlots}
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-dark-bg p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-dark-border">
              <span className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-semibold">Total Budget</span>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {formatCurrency(giveaway.totalReservedAmount, giveaway.currency)}
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-dark-bg p-3 sm:p-3.5 rounded-xl border border-slate-200 dark:border-dark-border">
              <span className="text-[10px] text-slate-500 dark:text-dark-muted uppercase font-semibold">Distributed</span>
              <p className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatCurrency(
                  claims
                    ? claims
                        .filter((c) => c.status === 'paid')
                        .reduce((sum, c) => sum + (c.amount || giveaway.amountPerRecipient || 0), 0)
                    : giveaway.stats?.totalDistributed || 0,
                  giveaway.currency
                )}
              </p>
            </div>
          </div>

          {isTiered && (
            <div className="pt-4 border-t border-slate-200 dark:border-dark-border">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-dark-muted mb-2.5 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                Prize Tiers Breakdown
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {giveaway.tiers.map((tier, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{tier.label}</p>
                      <p className="text-[10px] text-slate-500 dark:text-dark-muted">
                        {tier.slots} {tier.slots === 1 ? 'winner' : 'winners'}
                      </p>
                    </div>
                    <span className="text-sm font-black font-mono text-brand-600 dark:text-brand-400">
                      {formatCurrency(tier.amount, giveaway.currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Real-time Claims Feed */}
        <section className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-2xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Live Claim Stream</h2>
              <p className="text-xs text-slate-500 dark:text-dark-muted">Real-time payouts initiated to claimants</p>
            </div>
            <span className="text-[10px] bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20 px-2 py-0.5 rounded font-bold animate-pulse shrink-0">
              LIVE
            </span>
          </div>

          {claims && claims.length > 0 ? (
            <>
              {/* Mobile Cards */}
              <div className="sm:hidden space-y-3">
                {claims.map((c) => (
                  <div key={c._id} className="bg-slate-50 dark:bg-dark-bg rounded-xl border border-slate-200 dark:border-dark-border p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">{c.claimantName}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-dark-muted break-all">
                      {c.currency === 'AIRTIME'
                        ? `📱 ${c.destination.network || 'VTU'} — ${c.destination.phoneNumber}`
                        : c.currency === 'NGN'
                        ? `${c.destination.bankName} — ${c.destination.accountNumber}`
                        : c.destination.walletAddress}
                    </p>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(c.amount || giveaway.amountPerRecipient, giveaway.currency)}
                        {c.tierLabel ? ` · ${c.tierLabel}` : ''}
                      </span>
                      <span className="text-slate-500 dark:text-dark-muted">
                        {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="text-[10px] text-brand-600 dark:text-brand-400 font-mono truncate">
                      Ref: {c.payoutReference || 'Pending...'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-dark-border text-[11px] uppercase tracking-wider text-slate-500 dark:text-dark-muted">
                      <th className="py-2.5 px-3">Claimant Name</th>
                      <th className="py-2.5 px-3">Prize</th>
                      <th className="py-2.5 px-3">Destination</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Payout Reference</th>
                      <th className="py-2.5 px-3 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-dark-border text-xs">
                    {claims.map((c) => (
                      <tr key={c._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-1.5">
                            <span>{c.claimantName}</span>
                            {c.slotRank && isTiered && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold">
                                #{c.slotRank}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(c.amount || giveaway.amountPerRecipient, giveaway.currency)}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-500 dark:text-dark-muted max-w-[200px] truncate">
                          {c.currency === 'AIRTIME'
                            ? `📱 ${c.destination.network || 'VTU'} - ${c.destination.phoneNumber}`
                            : c.currency === 'NGN'
                            ? `${c.destination.bankName} - ${c.destination.accountNumber}`
                            : c.destination.walletAddress}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-brand-600 dark:text-brand-400 font-semibold">
                          {c.payoutReference || 'Pending...'}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-500 dark:text-dark-muted">
                          {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="text-center py-10 text-xs text-slate-500 dark:text-dark-muted">
              No claims submitted yet. Share the link to start distributing funds!
            </div>
          )}
        </section>
      </main>

      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        publicUrl={publicUrl}
        title={giveaway.title}
        amountText={formatCurrency(giveaway.amountPerRecipient, giveaway.currency)}
        startsAt={giveaway.startsAt}
        payoutMode={giveaway.payoutMode}
        tiers={giveaway.tiers}
        currency={giveaway.currency}
      />
    </div>
  );
}
