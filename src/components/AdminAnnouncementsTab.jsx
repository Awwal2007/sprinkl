import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Mail,
  Send,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Users,
  RefreshCw,
  FlaskConical,
  Sun,
} from 'lucide-react';
import api from '../api/client';
import { toast, confirmDialog } from '../store/useNotificationStore';
import { getPushStatus, subscribeToPush } from '../lib/pushNotifications';

export default function AdminAnnouncementsTab() {
  const [channels, setChannels] = useState('both'); // 'both' | 'push' | 'email'
  const [badge, setBadge] = useState("What's New on Sprinkl");
  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [highlights, setHighlights] = useState(['']);
  const [ctaText, setCtaText] = useState('Try New Features');
  const [ctaUrl, setCtaUrl] = useState('/dashboard/create');
  const [sending, setSending] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  const [myPush, setMyPush] = useState({ supported: false, subscribed: false, serverEnabled: false });
  const [enablingMyPush, setEnablingMyPush] = useState(false);
  const [morningIndex, setMorningIndex] = useState(0);

  const MORNING_TEMPLATES = [
    {
      subject: '☀️ Good Morning from Sprinkl!',
      headline: '☀️ Good Morning! Ready to Make Someone Smile?',
      body: 'Start the day with good energy — launch a quick cash, airtime, or USDT drop for your community in seconds on Sprinkl!',
      ctaUrl: '/dashboard/create',
    },
    {
      subject: '🌅 Rise & Shine on Sprinkl!',
      headline: '🌅 Rise & Shine! Time to Sprinkl Some Joy',
      body: 'A little giveaway goes a long way. Schedule a drop for later today or reward your fastest supporters with Prize Tiers!',
      ctaUrl: '/dashboard/create',
    },
    {
      subject: '☕ Morning Boost from Sprinkl',
      headline: '☕ Good Morning! Your Audience Is Waiting',
      body: 'Boost engagement this morning with an instant NGN bank transfer, VTU airtime, or USDT drop — zero double-claims guaranteed.',
      ctaUrl: '/dashboard',
    },
    {
      subject: '✨ Fresh Day, Fresh Drops on Sprinkl',
      headline: '✨ New Day, New Drops on Sprinkl!',
      body: 'Check your host dashboard, top up your wallet, or schedule today’s giveaway with a live countdown timer.',
      ctaUrl: '/dashboard',
    },
  ];

  const handleLoadMorningPreset = () => {
    const tpl = MORNING_TEMPLATES[morningIndex % MORNING_TEMPLATES.length];
    setMorningIndex((prev) => (prev + 1) % MORNING_TEMPLATES.length);
    setChannels('push');
    setBadge('Good Morning');
    setSubject(tpl.subject);
    setHeadline(tpl.headline);
    setBody(tpl.body);
    setHighlights(['']);
    setCtaText('Open Sprinkl');
    setCtaUrl(tpl.ctaUrl);
    toast.info('Loaded Morning Push template (click again to cycle messages).', 'Morning Push Ready');
  };

  const { data: statsData, isFetching, refetch } = useQuery({
    queryKey: ['adminPushStats'],
    queryFn: async () => {
      const res = await api.get('/admin/push/stats');
      return res.data;
    },
  });

  useEffect(() => {
    getPushStatus().then(setMyPush);
  }, []);

  const handleEnableMyDevice = async () => {
    setEnablingMyPush(true);
    try {
      await subscribeToPush();
      const next = await getPushStatus();
      setMyPush(next);
      refetch();
      toast.success('Push notifications enabled on your admin device!', 'Subscribed');
    } catch (err) {
      toast.error(err.message || 'Could not enable push notifications', 'Push Error');
    } finally {
      setEnablingMyPush(false);
    }
  };

  const handleLoadLatestPreset = () => {
    setBadge('Major Platform Update');
    setSubject('🚀 New on Sprinkl: Scheduled Drops, Prize Tiers & Instant Push Alerts!');
    setHeadline('4 Powerful New Features Are Now Live on Sprinkl');
    setBody(
      'We just shipped a major upgrade to help you run even more exciting, fair, and viral giveaways on Sprinkl.\n\nSchedule drops ahead of time to build hype on social media, reward your fastest claimers with multi-tier prizes, and turn on instant push notifications right from your browser or installed Sprinkl app.'
    );
    setHighlights([
      'Giveaway Scheduling — Set a future launch time with a live countdown lock screen that auto-opens right on schedule.',
      'Prize Tiers — Reward faster claimers more (e.g. 1st → ₦5,000, 2nd–5th → ₦2,000, 6th–10th → ₦500).',
      'Smart Standby Waitlist — Latecomers can join standby and automatically receive slots if a transfer fails.',
      'Winner Feedback & Push Alerts — Verified winners can share testimonials, and you can receive instant PWA push alerts.',
    ]);
    setCtaText('Launch a Giveaway Now');
    setCtaUrl('/dashboard/create');
    toast.info('Loaded latest release template — edit freely before sending.', 'Template Loaded');
  };

  const handleSend = async (testOnly = false) => {
    if (!subject.trim() || !headline.trim() || !body.trim()) {
      toast.error('Please fill in Subject, Headline, and Message Body first.', 'Missing Fields');
      return;
    }

    if (!testOnly) {
      const targetSummary =
        channels === 'both'
          ? `${statsData?.emailRecipients || 0} email user(s) and ${statsData?.subscribers?.total || 0} push/PWA device(s)`
          : channels === 'email'
          ? `${statsData?.emailRecipients || 0} email user(s)`
          : `${statsData?.subscribers?.total || 0} push/PWA device(s)`;

      const ok = await confirmDialog({
        title: 'Broadcast Feature Announcement?',
        message: `This will immediately send "${headline}" to ${targetSummary}. We recommend sending a test to yourself first.`,
        confirmText: 'Yes, Broadcast Now',
        cancelText: 'Cancel',
      });
      if (!ok) return;
    }

    setSending(true);
    setLastResult(null);
    try {
      const cleanHighlights = highlights.map((h) => h.trim()).filter(Boolean);
      const res = await api.post('/admin/announcements/send', {
        channels,
        testOnly,
        subject: subject.trim(),
        headline: headline.trim(),
        badge: badge.trim(),
        body: body.trim(),
        highlights: cleanHighlights,
        ctaText: ctaText.trim() || 'Explore Sprinkl',
        ctaUrl: ctaUrl.trim() || '/dashboard',
      });
      setLastResult(res.data);
      toast.success(res.data.message || 'Announcement dispatched!', testOnly ? 'Test Sent' : 'Broadcast Complete');
      refetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send announcement', 'Broadcast Error');
    } finally {
      setSending(false);
    }
  };

  const pushEnabled = statsData?.pushEnabled;
  const subs = statsData?.subscribers || { total: 0, users: 0, admins: 0, guests: 0 };

  return (
    <section className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-gray-950 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-brand-500" />
            <span>Push Notifications &amp; Feature Emails</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-dark-muted mt-0.5">
            Announce new Sprinkl features via branded emails and instant Web Push / installed PWA app notifications.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {myPush.supported && myPush.serverEnabled && !myPush.subscribed && (
            <button
              type="button"
              disabled={enablingMyPush}
              onClick={handleEnableMyDevice}
              className="px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{enablingMyPush ? 'Enabling...' : 'Enable on This Device'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border text-xs font-bold text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Reach & Status KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Push / PWA Engine
            </span>
            <Smartphone className="w-4 h-4 text-brand-500" />
          </div>
          <p className={`text-lg font-black ${pushEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}`}>
            {pushEnabled ? 'Active (VAPID)' : 'Needs VAPID Keys'}
          </p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Push Subscribers
            </span>
            <Bell className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-gray-950 dark:text-white">{subs.total}</p>
          <p className="text-[10px] text-gray-500 dark:text-dark-muted mt-0.5">
            {subs.users} users · {subs.admins} admins · {subs.guests} guests
          </p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              Email Audience
            </span>
            <Mail className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-gray-950 dark:text-white">
            {statsData?.emailRecipients ?? 0}
          </p>
          <p className="text-[10px] text-gray-500 dark:text-dark-muted mt-0.5">Registered host accounts</p>
        </div>

        <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-dark-muted">
              This Device
            </span>
            <Users className="w-4 h-4 text-amber-500" />
          </div>
          <p className={`text-lg font-black ${myPush.subscribed ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500 dark:text-slate-400'}`}>
            {myPush.subscribed ? 'Subscribed' : 'Not Subscribed'}
          </p>
        </div>
      </div>

      {!pushEnabled && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">VAPID Keys Required for Web Push / PWA Notifications</p>
            <p className="text-[11px] leading-relaxed">
              Add <code className="font-mono font-bold">VAPID_PUBLIC_KEY</code> and <code className="font-mono font-bold">VAPID_PRIVATE_KEY</code> to your server <code className="font-mono">.env</code> and restart PM2 to activate browser &amp; PWA push delivery. Email announcements work immediately via Resend.
            </p>
          </div>
        </div>
      )}

      {/* Composer Card */}
      <div className="bg-white dark:bg-dark-card border border-gray-200 dark:border-dark-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-100 dark:border-dark-border/60">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-500" />
            <h3 className="text-sm font-black text-gray-950 dark:text-white">Compose Announcement</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadMorningPreset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-bold transition-colors cursor-pointer"
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Morning Push Template</span>
            </button>
            <button
              type="button"
              onClick={handleLoadLatestPreset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500/10 hover:bg-brand-500/20 border border-brand-500/30 text-brand-700 dark:text-brand-400 text-xs font-bold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Latest Features Template</span>
            </button>
          </div>
        </div>

        {/* Channel Picker */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-2">Delivery Channel</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { id: 'both', label: 'Email + Push / PWA', desc: 'Maximum reach across inbox & app' },
              { id: 'email', label: 'Branded Email Only', desc: 'Sends via Resend light theme' },
              { id: 'push', label: 'Push / PWA Only', desc: 'Instant native device notification' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChannels(c.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  channels === c.id
                    ? 'bg-brand-500/10 border-brand-500 ring-1 ring-brand-500'
                    : 'bg-gray-50 dark:bg-dark-bg border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-slate-600'
                }`}
              >
                <p className="text-xs font-extrabold text-gray-950 dark:text-white">{c.label}</p>
                <p className="text-[10px] text-gray-500 dark:text-dark-muted mt-0.5">{c.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Subject & Badge */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">
              Email Subject Line
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. 🚀 New on Sprinkl: Scheduled Drops & Prize Tiers!"
              className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-sm text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">
              Badge Pill
            </label>
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="What's New on Sprinkl"
              className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-sm text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* Headline */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">
            Headline (Also used as Push Notification Title)
          </label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. 4 Powerful New Features Are Now Live"
            className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-sm text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
          />
        </div>

        {/* Body */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">
            Message Body
          </label>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Describe the new features and why users will love them..."
            className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-sm text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
          />
        </div>

        {/* Feature Highlights Bullets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-gray-700 dark:text-slate-300">
              Email Highlight Bullets (Optional)
            </label>
            {highlights.length < 8 && (
              <button
                type="button"
                onClick={() => setHighlights((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Bullet
              </button>
            )}
          </div>
          {highlights.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) =>
                  setHighlights((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                placeholder={`Highlight #${idx + 1} (e.g. Giveaway Scheduling — Auto-open drops on schedule)`}
                className="flex-1 bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2 text-xs text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
              />
              {highlights.length > 1 && (
                <button
                  type="button"
                  onClick={() => setHighlights((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* CTA Button Config */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">
              Action Button Label
            </label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              placeholder="Explore New Features"
              className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-xs text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-slate-300 mb-1">
              Destination Link (Path or Full URL)
            </label>
            <input
              type="text"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="/dashboard/create"
              className="w-full bg-gray-50 dark:bg-dark-bg border border-gray-200 dark:border-dark-border rounded-xl px-3.5 py-2.5 text-xs font-mono text-gray-950 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* Result Summary Banner */}
        {lastResult && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-extrabold">
              <CheckCircle2 className="w-4 h-4" />
              <span>{lastResult.message}</span>
            </div>
            <p className="text-[11px]">
              Push/PWA: <strong>{lastResult.push?.sent || 0}</strong> delivered ({lastResult.push?.failed || 0} failed) •
              Email: <strong>{lastResult.email?.sent || 0}</strong>/{lastResult.email?.totalTargets || 0} delivered
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            type="button"
            disabled={sending}
            onClick={() => handleSend(true)}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-gray-200 dark:border-dark-border text-gray-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <FlaskConical className="w-4 h-4 text-brand-500" />
            <span>{sending ? 'Sending...' : 'Send Test to Me First'}</span>
          </button>

          <button
            type="button"
            disabled={sending}
            onClick={() => handleSend(false)}
            className="w-full sm:flex-1 py-3 px-6 rounded-xl bg-brand-500 hover:bg-brand-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-brand-500/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Broadcasting...' : 'Broadcast Announcement to All Users'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
