import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, X, Share, PlusSquare, Sparkles, CheckCircle2 } from 'lucide-react';
import { usePwaStore } from '../store/usePwaStore';
import { toast } from '../store/useNotificationStore';

export default function PwaInstallPrompt() {
  const location = useLocation();
  const {
    deferredPrompt,
    isInstalled,
    isIOS,
    isDismissed,
    showIosGuide,
    installing,
    setShowIosGuide,
    dismissPrompt,
    promptInstall,
  } = usePwaStore();

  const [readyToShow, setReadyToShow] = useState(false);

  // Delay appearance slightly after initial load for a smooth, non-intrusive experience
  useEffect(() => {
    const timer = setTimeout(() => setReadyToShow(true), 2500);
    return () => clearTimeout(timer);
  }, []);

  const canPromptNatively = Boolean(deferredPrompt);
  const canShowIosPrompt = isIOS && !isInstalled;
  const isAdminRoute = location.pathname.startsWith('/admin');

  const shouldShowBanner =
    readyToShow &&
    !isInstalled &&
    !isDismissed &&
    !isAdminRoute &&
    !showIosGuide &&
    (canPromptNatively || canShowIosPrompt);

  const handleInstallClick = async () => {
    const result = await promptInstall();
    if (result?.outcome === 'accepted') {
      toast.success('Sprinkl has been installed to your device!', 'App Installed');
    }
  };

  return (
    <>
      {/* Floating Install Banner (bottom-left on desktop to stay clear of SupportChatWidget on bottom-right) */}
      {shouldShowBanner && (
        <div
          role="dialog"
          aria-label="Install Sprinkl App"
          className="fixed bottom-4 left-3 right-16 sm:bottom-6 sm:left-6 sm:right-auto sm:w-[360px] z-[60] animate-in fade-in slide-in-from-bottom-4 duration-300"
        >
          <div className="bg-white/95 dark:bg-dark-card/95 backdrop-blur-xl border border-slate-200 dark:border-dark-border rounded-2xl p-4 shadow-2xl shadow-black/25 dark:shadow-black/50 relative">
            <button
              type="button"
              onClick={dismissPrompt}
              aria-label="Dismiss install prompt"
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <div className="w-12 h-12 rounded-xl bg-dark-bg border border-brand-500/30 p-1.5 shrink-0 shadow-md shadow-brand-500/10 flex items-center justify-center">
                <img
                  src="/favicon-96x96.png"
                  alt="Sprinkl App Icon"
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    Install Sprinkl App
                  </h4>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-brand-500/15 text-emerald-700 dark:text-brand-400 border border-brand-500/25 shrink-0">
                    <Sparkles className="w-2.5 h-2.5" />
                    App
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-dark-muted leading-relaxed">
                  Add Sprinkl to your home screen for instant launch, faster payouts &amp; full-screen experience.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-3.5">
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="flex-1 py-2.5 px-3.5 bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-brand-500/20 disabled:opacity-60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>
                  {installing
                    ? 'Installing...'
                    : canPromptNatively
                    ? 'Download & Install'
                    : 'Install on iPhone'}
                </span>
              </button>

              <button
                type="button"
                onClick={dismissPrompt}
                className="py-2.5 px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Native-Style Installation Guide Modal */}
      {showIosGuide && (
        <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white dark:bg-dark-card border border-slate-200 dark:border-dark-border rounded-t-3xl sm:rounded-2xl max-w-sm w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              aria-label="Close installation guide"
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-dark-bg border border-brand-500/30 p-2 mb-3 shadow-lg shadow-brand-500/15">
                <img
                  src="/favicon-192x192.png"
                  alt="Sprinkl"
                  className="w-full h-full object-contain rounded-xl"
                />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Install Sprinkl on iOS
              </h3>
              <p className="text-xs text-slate-500 dark:text-dark-muted mt-1 mb-5">
                Add Sprinkl to your iPhone or iPad home screen in 2 quick steps:
              </p>
            </div>

            <div className="space-y-3 text-left">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border">
                <div className="w-7 h-7 rounded-lg bg-brand-500/15 text-emerald-600 dark:text-brand-400 font-black text-xs flex items-center justify-center shrink-0">
                  1
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Tap the{' '}
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                    <Share className="w-3 h-3 text-sky-500" />
                    Share
                  </span>{' '}
                  button in Safari&apos;s toolbar.
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-dark-bg border border-slate-200 dark:border-dark-border">
                <div className="w-7 h-7 rounded-lg bg-brand-500/15 text-emerald-600 dark:text-brand-400 font-black text-xs flex items-center justify-center shrink-0">
                  2
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Scroll down and tap{' '}
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                    <PlusSquare className="w-3 h-3 text-emerald-500" />
                    Add to Home Screen
                  </span>
                  , then tap <strong>Add</strong>.
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowIosGuide(false);
                  dismissPrompt();
                }}
                className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Got it</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
