import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  Clock,
  RefreshCw,
  Sparkles,
  MessageSquareHeart,
  ChevronLeft,
  ChevronRight,
  Gift,
} from 'lucide-react';
import api from '../api/client';
import StatusBadge from './StatusBadge';
import { toast, confirmDialog } from '../store/useNotificationStore';

export default function AdminFeedbackTab() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('pending');
  const [page, setPage] = useState(1);
  const [actingId, setActingId] = useState(null);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['adminFeedbacks', statusFilter, page],
    queryFn: async () => {
      const res = await api.get('/admin/feedback', {
        params: { status: statusFilter, page, limit: 12 },
      });
      return res.data;
    },
  });

  const feedbacks = data?.feedbacks || [];
  const stats = data?.stats || {
    pendingCount: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalCount: 0,
    averageRating: 0,
  };
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const formatAmount = (amount, currency) => {
    if (!amount) return null;
    if (currency === 'USDT') return `$${(amount / 1000000).toLocaleString()} USDT`;
    if (currency === 'AIRTIME') return `₦${(amount / 100).toLocaleString()} Airtime`;
    return `₦${(amount / 100).toLocaleString()} NGN`;
  };

  const handleUpdate = async (id, payload, successTitle) => {
    setActingId(id);
    try {
      const res = await api.patch(`/admin/feedback/${id}/status`, payload);
      toast.success(res.data?.message || 'Updated successfully', successTitle);
      queryClient.invalidateQueries({ queryKey: ['adminFeedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['adminFeedbackBadge'] });
      queryClient.invalidateQueries({ queryKey: ['publicTestimonials'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update feedback', 'Action Failed');
    } finally {
      setActingId(null);
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Feedback Permanently?',
      message: 'This will permanently remove this feedback entry from the database.',
      confirmText: 'Yes, Delete',
      confirmVariant: 'danger',
    });
    if (!ok) return;

    setActingId(id);
    try {
      await api.delete(`/admin/feedback/${id}`);
      toast.success('Feedback deleted permanently', 'Deleted');
      queryClient.invalidateQueries({ queryKey: ['adminFeedbacks'] });
      queryClient.invalidateQueries({ queryKey: ['adminFeedbackBadge'] });
      queryClient.invalidateQueries({ queryKey: ['publicTestimonials'] });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete feedback', 'Delete Error');
    } finally {
      setActingId(null);
    }
  };

  return (
    <section className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-gray-950 dark:text-white flex items-center gap-2">
            <MessageSquareHeart className="w-5 h-5 text-brand-500" />
            <span>Winner Feedback &amp; Testimonials</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-dark-muted mt-0.5">
            Review claimant feedback before publishing approved testimonials to the main Sprinkl website.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border text-xs font-bold text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Pending Review
            </span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{stats.pendingCount}</p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Live on Website
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.approvedCount}</p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Rejected
            </span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{stats.rejectedCount}</p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Avg Rating
            </span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          </div>
          <p className="text-2xl font-black text-gray-950 dark:text-white">
            {stats.averageRating ? `${stats.averageRating} / 5` : '—'}
          </p>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'pending', label: `Pending (${stats.pendingCount})` },
          { id: 'approved', label: `Approved / Live (${stats.approvedCount})` },
          { id: 'rejected', label: `Rejected (${stats.rejectedCount})` },
          { id: 'all', label: `All (${stats.totalCount})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setStatusFilter(f.id);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all border ${
              statusFilter === f.id
                ? 'bg-brand-500 text-slate-950 border-brand-500 shadow-sm'
                : 'bg-white dark:bg-dark-card text-gray-600 dark:text-slate-400 border-gray-200 dark:border-dark-border hover:text-gray-950 dark:hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Feedback Moderation Queue */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border animate-pulse"
            />
          ))}
        </div>
      ) : feedbacks.length === 0 ? (
        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-10 text-center space-y-2">
          <MessageSquareHeart className="w-8 h-8 text-gray-400 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-gray-800 dark:text-slate-200">
            No {statusFilter === 'all' ? '' : statusFilter} feedback entries yet
          </p>
          <p className="text-xs text-gray-500 dark:text-dark-muted">
            When claimants submit reviews after receiving their prize, they will appear here for moderation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {feedbacks.map((fb) => {
            const busy = actingId === fb._id;
            const amtLabel = formatAmount(fb.amountReceived, fb.currency);

            return (
              <div
                key={fb._id}
                className={`bg-white dark:bg-dark-card border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm ${
                  fb.featured
                    ? 'border-amber-400/60 ring-1 ring-amber-400/30'
                    : 'border-gray-200 dark:border-dark-border'
                }`}
              >
                <div className="space-y-3">
                  {/* Top row: Stars + Status */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= fb.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-slate-700'
                          }`}
                        />
                      ))}
                      {fb.featured && (
                        <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] font-extrabold">
                          <Sparkles className="w-3 h-3" />
                          Featured
                        </span>
                      )}
                    </div>
                    <StatusBadge status={fb.status} />
                  </div>

                  {/* Quote */}
                  <p className="text-sm text-gray-800 dark:text-slate-200 leading-relaxed font-medium">
                    &ldquo;{fb.message}&rdquo;
                  </p>

                  {/* Author + Claim Meta */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-dark-border/60 text-xs">
                    <div>
                      <p className="font-bold text-gray-950 dark:text-white">
                        {fb.authorName}
                        {fb.authorHandle && (
                          <span className="text-gray-500 dark:text-dark-muted font-normal ml-1.5">
                            {fb.authorHandle}
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-dark-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {fb.giveawayTitle && (
                          <span className="inline-flex items-center gap-1">
                            <Gift className="w-3 h-3 text-brand-500" />
                            {fb.giveawayTitle}
                          </span>
                        )}
                        <span>• {new Date(fb.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                      </p>
                    </div>
                    {amtLabel && (
                      <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        {amtLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Moderation Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 dark:border-dark-border/60">
                  {fb.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUpdate(fb._id, { status: 'approved' }, 'Published to Website')}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Accept &amp; Publish</span>
                    </button>
                  )}

                  {fb.status === 'approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleUpdate(
                          fb._id,
                          { featured: !fb.featured },
                          fb.featured ? 'Removed from Featured' : 'Pinned as Featured'
                        )
                      }
                      className={`flex-1 py-2 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors border disabled:opacity-50 cursor-pointer ${
                        fb.featured
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                          : 'bg-gray-50 dark:bg-dark-bg border-gray-200 dark:border-dark-border text-gray-700 dark:text-slate-300 hover:border-amber-500'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${fb.featured ? 'fill-amber-400 text-amber-400' : ''}`} />
                      <span>{fb.featured ? 'Unfeature' : 'Feature'}</span>
                    </button>
                  )}

                  {fb.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleUpdate(fb._id, { status: 'rejected' }, 'Feedback Rejected')}
                      className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(fb._id)}
                    className="p-2 rounded-xl bg-gray-100 dark:bg-slate-800 hover:bg-rose-500/15 text-gray-500 hover:text-rose-500 transition-colors disabled:opacity-50 cursor-pointer"
                    title="Delete permanently"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-gray-500 dark:text-dark-muted">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-2 rounded-lg bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-2 rounded-lg bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
