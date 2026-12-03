import React, { useEffect, useState } from 'react';
import { Bell, X, Sparkles } from 'lucide-react';
import { usePwaStore } from '../store/usePwaStore';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from '../store/useNotificationStore';
import { getPushStatus, subscribeToPush } from '../lib/pushNotifications';

const PUSH_DISMISS_KEY = 'sprinkl_push_prompt_dismissed_until';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isPromptSnoozed() {
  try {
    const until = Number(localStorage.getItem(PUSH_DISMISS_KEY) || '0');
    return until > Date.now();
  } catch {
    return false;
  }
}

export default function PushNotificationPrompt() {
  const { deferredPrompt, isInstalled, isIOS, isDismissed: pwaDismissed, showIosGuide } = usePwaStore();
  const token = useAuthStore((state) => state.accessToken);

  const [readyToShow, setReadyToShow] = useState(false);
  const [dismissed, setDismissed] = useState(() => isPromptSnoozed());
  const [enabling, setEnabling] = useState(false);
  const [pushStatus, setPushStatus] = useState({
    checked: false,
    supported: false,
    permission: 'default',
    subscribed: false,
    serverEnabled: false,
  });

  // Check push capability once on mount (and again if auth state changes)
  useEffect(() => {
    let active = true;
    getPushStatus().then((status) => {
      if (active) {
        setPushStatus({ checked: true, ...status });
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  // Smooth delay so the prompt doesn't flash mid-paint
  useEffect(() => {
    const timer = setTimeout(() => setReadyToShow(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  // Avoid overlapping with the PWA Install Prompt when both would show on bottom-left
  const pwaInstallBannerActive =
    !isInstalled && !pwaDismissed && !showIosGuide && (Boolean(deferredPrompt) || isIOS);

  const shouldShow =
    readyToShow &&
    pushStatus.checked &&
    pushStatus.supported &&
    pushStatus.serverEnabled &&
    pushStatus.permission === 'default' &&
    !pushStatus.subscribed &&
    !dismissed &&
    !pwaInstallBannerActive;

  const handleDismiss = () => {
    try {
      localStorage.setItem(PUSH_DISMISS_KEY, String(Date.now() + SNOOZE_MS));
    } catch {
      // ignore storage errors
    }
    setDismissed(true);
  };

  const handleAllow = async () => {
    setEnabling(true);
    try {
      await subscribeToPush();
      setPushStatus((prev) => ({ ...prev, permission: 'granted', subscribed: true }));
      toast.success('Notifications enabled! You will now receive instant Sprinkl alerts.', 'Notifications Active');
    } catch (err) {
      const msg = err?.message || 'Could not enable notifications.';
      toast.info(msg, 'Notifications');
      const next = await getPushStatus();
      setPushStatus({ checked: true, ...next });
      if (next.permission === 'denied') {
        handleDismiss();
      }
    } finally {
      setEnabling(false);
    }
  };

  if (!shouldShow) return null;

  return (
    <div
      role="dialog"
      aria-label="Enable Sprinkl Notifications"
      className="fixed bottom-4 left-3 right-16 sm:bottom-6 sm:left-6 sm:right-auto sm:w-[360px] z-[60] animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="bg-white/95 dark:bg-dark-card/95 backdrop-blur-xl border border-slate-200 dark:border-dark-border rounded-2xl p-4 shadow-2xl shadow-black/25 dark:shadow-black/50 relative">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss notification prompt"
          className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-6">
          <div className="w-11 h-11 rounded-xl bg-brand-500/15 border border-brand-500/30 text-brand-600 dark:text-brand-400 shrink-0 shadow-md shadow-brand-500/10 flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-0.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                Allow Notifications
              </h4>
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-brand-500/15 text-emerald-700 dark:text-brand-400 border border-brand-500/25 shrink-0">
                <Sparkles className="w-2.5 h-2.5" />
                Live
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-dark-muted leading-relaxed">
              Get instant alerts when giveaways complete, new features drop, or updates go live.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3.5">
          <button
            type="button"
            onClick={handleAllow}
            disabled={enabling}
            className="flex-1 py-2.5 px-3.5 bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-brand-500/20 disabled:opacity-60 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{enabling ? 'Enabling...' : 'Allow Notifications'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="py-2.5 px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
