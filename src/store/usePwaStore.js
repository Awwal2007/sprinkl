import { create } from 'zustand';

const DISMISS_STORAGE_KEY = 'sprinkl_pwa_dismissed_until';
const SNOOZE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    document.referrer.includes('android-app://')
  );
}

function detectIOS() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isAppleMobile = /iphone|ipad|ipod/i.test(ua);
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadOS;
}

function isCurrentlySnoozed() {
  try {
    const until = Number(localStorage.getItem(DISMISS_STORAGE_KEY) || '0');
    return until > Date.now();
  } catch {
    return false;
  }
}

let initialized = false;

export const usePwaStore = create((set, get) => ({
  deferredPrompt: null,
  isInstalled: detectStandalone(),
  isIOS: detectIOS(),
  isDismissed: isCurrentlySnoozed(),
  showIosGuide: false,
  installing: false,

  setShowIosGuide: (val) => set({ showIosGuide: Boolean(val) }),

  initPwa: () => {
    if (initialized || typeof window === 'undefined') return;
    initialized = true;

    const standalone = detectStandalone();
    set({
      isInstalled: standalone,
      isIOS: detectIOS(),
      isDismissed: isCurrentlySnoozed(),
    });

    // Listen for browser installability event (Chrome, Edge, Android, Samsung Internet, etc.)
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      set({ deferredPrompt: e });
    });

    // Listen for successful installation
    window.addEventListener('appinstalled', () => {
      set({
        deferredPrompt: null,
        isInstalled: true,
        showIosGuide: false,
        installing: false,
      });
      try {
        localStorage.removeItem(DISMISS_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    });

    // React if display-mode changes to standalone
    const mql = window.matchMedia?.('(display-mode: standalone)');
    if (mql?.addEventListener) {
      mql.addEventListener('change', (e) => {
        if (e.matches) {
          set({ isInstalled: true, deferredPrompt: null, showIosGuide: false });
        }
      });
    }

    // Register Service Worker
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then((registration) => {
            registration.update().catch(() => {});
          })
          .catch(() => {
            // Silent fail if SW registration is blocked by browser privacy mode
          });
      });
    }
  },

  dismissPrompt: () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now() + SNOOZE_DURATION_MS));
    } catch {
      // ignore storage errors
    }
    set({ isDismissed: true, showIosGuide: false });
  },

  promptInstall: async () => {
    const { deferredPrompt, isIOS } = get();

    if (deferredPrompt) {
      try {
        set({ installing: true });
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          set({ deferredPrompt: null, isInstalled: true, installing: false });
          return { outcome: 'accepted' };
        }
        set({ deferredPrompt: null, installing: false });
        return { outcome: 'dismissed' };
      } catch {
        set({ installing: false });
        return { outcome: 'error' };
      }
    }

    if (isIOS) {
      set({ showIosGuide: true });
      return { outcome: 'ios-guide' };
    }

    return { outcome: 'unavailable' };
  },
}));
