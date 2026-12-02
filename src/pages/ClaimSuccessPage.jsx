import React, { useEffect, useState } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { CheckCircle2, Clock, Share2, Sparkles, ArrowLeft, ExternalLink, Gift, ArrowRight, Copy, Check, RotateCcw, AlertTriangle, AlertCircle, Star, MessageSquareHeart, Trophy, Send } from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';
import SEO from '../components/SEO';
import { SocialShareButtons } from '../components/SocialLinks';

export default function ClaimSuccessPage() {
  const { slug, claimId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [claim, setClaim] = useState(location.state?.claim || null);
  const [copiedRef, setCopiedRef] = useState(false);

  // Post-claim feedback / testimony state
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [authorName, setAuthorName] = useState('');
  const [authorHandle, setAuthorHandle] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState(null);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  // Check if feedback was already submitted for this claim
  useEffect(() => {
    if (!claimId) return;
    api
      .get(`/feedback/claim/${claimId}`)
      .then((res) => {
        if (res.data?.submitted) {
          setFeedbackSubmitted(true);
        }
      })
      .catch(() => {});
  }, [claimId]);

  // Pre-fill display name cleanly from claim when loaded
  useEffect(() => {
    if (!authorName && claim?.claimantName && !claim.claimantName.includes('Winner') && !claim.claimantName.includes('Claimant')) {
      const parts = claim.claimantName.trim().split(/\s+/);
      const formatted =
        parts.length >= 2
          ? `${parts[0][0]}${parts[0].slice(1).toLowerCase()} ${parts[1][0].toUpperCase()}.`
          : parts[0];
      setAuthorName(formatted);
    }
  }, [claim?.claimantName, authorName]);

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackError(null);

    if (!authorName.trim() || authorName.trim().length < 2) {
      setFeedbackError('Please enter your display name.');
      return;
    }
    if (!feedbackMsg.trim() || feedbackMsg.trim().length < 10) {
      setFeedbackError('Please write at least 10 characters about your experience.');
      return;
    }

    setSubmittingFeedback(true);
    try {
      await api.post('/feedback', {
        claimId,
        authorName: authorName.trim(),
        authorHandle: authorHandle.trim(),
        rating,
        message: feedbackMsg.trim(),
      });
      setFeedbackSubmitted(true);
    } catch (err) {
      setFeedbackError(err.response?.data?.error || 'Could not submit feedback. Please try again.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  useEffect(() => {
    // Fire celebratory confetti!
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    const pollStatus = async () => {
      try {
        const res = await api.get(`/g/${slug}/claim/${claimId}/status`);
        setClaim(res.data.claim);
      } catch (err) {
        console.error(err);
      }
    };

    pollStatus();
    const interval = setInterval(pollStatus, 2000);
    return () => clearInterval(interval);
  }, [slug, claimId]);

  const formatCurrency = (amount, currency) => {
    if (currency === 'USDT') return `${(amount / 1000000).toLocaleString()} USDT`;
    if (currency === 'AIRTIME') return `₦${(amount / 100).toLocaleString()} Airtime`;
    return `₦${(amount / 100).toLocaleString()}`;
  };

  const isFailed = claim?.status === 'failed';
  const isPaid = claim?.status === 'paid';

  // Automatically clear browser claim lock if the payout failed so the claimant can retry
  useEffect(() => {
    if (isFailed) {
      try {
        localStorage.removeItem(`sprinkl_claimed_${slug}`);
      } catch {}
    }
  }, [isFailed, slug]);

  const handleRetry = () => {
    try {
      localStorage.removeItem(`sprinkl_claimed_${slug}`);
    } catch {}
    navigate(`/g/${slug}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-bg text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <SEO
        title={isPaid ? 'Claim Paid Successfully — Sprinkl' : isFailed ? 'Payout Failed — Sprinkl' : 'Giveaway Claim Status — Sprinkl'}
        description="View the live status of your giveaway prize payout on Sprinkl."
        canonical={`/g/${slug}/claim/${claimId}/success`}
        noIndex={true}
      />
      <div className="max-w-md w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-6 animate-in fade-in zoom-in duration-300 relative overflow-hidden">
        {isFailed ? (
          <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-500 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xl shadow-rose-500/10">
            <span className="text-2xl font-bold">✕</span>
          </div>
        ) : (
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/10">
            <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
          </div>
        )}

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            {isFailed
              ? 'Payout Failed'
              : isPaid
              ? (claim?.currency === 'AIRTIME' ? 'Airtime Recharged!' : 'Claim Paid!')
              : (claim?.currency === 'AIRTIME' ? 'Recharge Dispatched!' : 'Claim Submitted!')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-dark-muted">
            {isFailed
              ? 'The payout transfer could not be completed.'
              : claim?.currency === 'AIRTIME'
              ? `Airtime credit has been dispatched to ${claim?.destination?.phoneNumber || 'your phone'} (${claim?.destination?.network || 'VTU'}).`
              : claim?.successMessage || 'Funds transfer initiated directly to your destination.'}
          </p>
        </div>

        {/* Failure Detail Notice & Retry Action */}
        {isFailed && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs text-left space-y-3 shadow-sm">
            <div className="flex items-center gap-2 font-bold text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Payout Notice</span>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
              The automated payout could not be completed. Your prize slot has been returned to the giveaway so you can try again with a valid wallet address or bank account!
            </p>

            {claim?.failureReason && (
              <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/30 border border-rose-500/15 font-mono text-[11px] leading-relaxed break-words text-rose-700 dark:text-rose-300">
                {claim.failureReason}
              </div>
            )}

            <button
              type="button"
              onClick={handleRetry}
              className="w-full py-3 px-4 bg-brand-500 hover:bg-brand-400 active:scale-[0.98] text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md touch-manipulation cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Try Claim Again</span>
            </button>
          </div>
        )}

        {/* Claim Info Box */}
        <div className="bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl border border-slate-200 dark:border-dark-border space-y-3">
          {claim?.tierLabel && (
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200 dark:border-dark-border">
              <span className="text-slate-500 dark:text-dark-muted font-medium">Prize Tier</span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-extrabold text-[11px]">
                <Trophy className="w-3 h-3" />
                {claim.tierLabel}{claim.slotRank ? ` (#${claim.slotRank})` : ''}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-dark-muted font-medium">Claim Amount</span>
            <span className="text-base font-extrabold font-mono text-emerald-600 dark:text-brand-400">
              {formatCurrency(claim?.amount || 0, claim?.currency || 'NGN')}
            </span>
          </div>

          {claim?.currency === 'AIRTIME' && claim?.destination?.phoneNumber && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200 dark:border-dark-border">
              <span className="text-slate-500 dark:text-dark-muted font-medium">Recharged Line</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 font-bold text-[11px]">
                {claim?.destination?.network || 'VTU'} • {claim?.destination?.phoneNumber}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200 dark:border-dark-border">
            <span className="text-slate-500 dark:text-dark-muted font-medium">Payout Status</span>
            <StatusBadge status={claim?.status || 'processing'} />
          </div>

          {claim?.payoutReference && (
            <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200 dark:border-dark-border">
              <span className="text-slate-500 dark:text-dark-muted font-medium shrink-0">Reference Code</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(claim.payoutReference);
                  setCopiedRef(true);
                  setTimeout(() => setCopiedRef(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 font-mono text-slate-800 dark:text-slate-200 font-bold text-[11px] transition-all max-w-[200px] truncate active:scale-95 touch-manipulation"
                title="Click to copy payout reference"
              >
                <span className="truncate">{claim.payoutReference}</span>
                {copiedRef ? (
                  <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Post-Claim Feedback / Testimony Card */}
        {!isFailed && (
          <div className="bg-slate-50 dark:bg-dark-bg p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-dark-border text-left space-y-3">
            {feedbackSubmitted ? (
              <div className="flex items-start gap-3 py-1">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Thank you for your feedback!
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-dark-muted leading-relaxed">
                    Your testimony has been received and will appear on the Sprinkl homepage once reviewed by our team.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                    <MessageSquareHeart className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                      How was your payout experience?
                    </h3>
                    <p className="text-[10px] text-slate-500 dark:text-dark-muted">
                      Leave a quick review to help others trust Sprinkl
                    </p>
                  </div>
                </div>

                {/* Star Rating */}
                <div className="flex items-center justify-between bg-white dark:bg-dark-card px-3 py-2 rounded-xl border border-slate-200 dark:border-dark-border">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverRating || rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          className="p-0.5 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              active ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    {['', 'Poor', 'Fair', 'Good', 'Great', 'Instant & Awesome!'][hoverRating || rating]}
                  </span>
                </div>

                {/* Name + Optional Handle */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Your name (e.g. Chidi O.)"
                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={authorHandle}
                    onChange={(e) => setAuthorHandle(e.target.value)}
                    placeholder="@handle or City (optional)"
                    className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
                  />
                </div>

                {/* Testimony Message */}
                <textarea
                  rows={2}
                  required
                  maxLength={500}
                  value={feedbackMsg}
                  onChange={(e) => setFeedbackMsg(e.target.value)}
                  placeholder="Tell us how fast you received your prize..."
                  className="w-full bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-brand-500 resize-none"
                />

                {feedbackError && (
                  <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400">{feedbackError}</p>
                )}

                <button
                  type="submit"
                  disabled={submittingFeedback}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-brand-500 dark:hover:bg-brand-400 text-white dark:text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submittingFeedback ? 'Submitting...' : 'Submit Feedback'}</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* Share with Friends via Socials */}
        {!isFailed && (
          <div className="bg-slate-50 dark:bg-dark-bg p-4 rounded-2xl border border-slate-200 dark:border-dark-border text-left">
            <SocialShareButtons
              url={`/g/${slug}`}
              title="I just received my instant giveaway prize on Sprinkl! 🎁"
              amountText={formatCurrency(claim?.amount || 0, claim?.currency || 'NGN')}
              buttonSize="sm"
            />
          </div>
        )}

        {/* Viral Growth Hook: Want to create yours? */}
        <div className="bg-gradient-to-br from-brand-500/10 via-slate-50 to-emerald-500/5 dark:from-brand-500/15 dark:via-dark-card dark:to-dark-bg border border-brand-500/20 dark:border-brand-500/30 rounded-2xl p-5 text-left space-y-3 relative overflow-hidden shadow-xl shadow-brand-500/5 group">
          <div className="flex items-center gap-3">
            <img
              src="/sprinkl-logo.png"
              alt="Sprinkl"
              className="w-10 h-10 rounded-xl object-contain shadow-md shadow-brand-500/20 shrink-0 group-hover:scale-105 transition-transform"
            />
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-brand-400 block">
                Loved this instant payout?
              </span>
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Want to create your own giveaway?
              </h2>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-dark-muted leading-relaxed">
            Reward your fans, followers, or community with instant cash drops in <strong className="text-slate-900 dark:text-slate-200">Naira (NGN)</strong> or <strong className="text-slate-900 dark:text-slate-200">Crypto (USDT)</strong>. 100% automated with zero double-claims.
          </p>

          <Link
            to="/signup"
            className="w-full py-3 px-4 bg-brand-500 hover:bg-brand-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-lg shadow-brand-500/20 hover:scale-[1.01] active:scale-[0.99]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create Your Giveaway Free</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </Link>
        </div>

        <div className="pt-1">
          <Link
            to="/"
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white flex items-center justify-center gap-2 transition-colors border border-slate-200 dark:border-dark-border"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Sprinkl Home</span>
          </Link>
        </div>

        <p className="text-[10px] text-slate-400 dark:text-dark-muted">
          Powered by <strong className="text-slate-600 dark:text-slate-300">Sprinkl Engine</strong>
        </p>
      </div>
    </div>
  );
}
