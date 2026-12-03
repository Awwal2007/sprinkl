import { create } from 'zustand';
import api from '../api/client';

const DISMISS_STORAGE_KEY = 'sprinkl_pwa_dismissed_until';
const DEVICE_ID_STORAGE_KEY = 'sprinkl_pwa_device_id';
const SESSION_LAUNCH_TRACKED_KEY = 'sprinkl_pwa_launch_tracked';
const SNOOZE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getOrCreateDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `pwa-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `pwa-ephemeral-${Date.now()}`;
  }
}

function getScreenResolution() {
  if (typeof window === 'undefined' || !window.screen) return '';
  return `${window.screen.width}x${window.screen.height}`;
}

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

async function reportInstallToBackend(installSource = 'native_prompt', event = 'install') {
  try {
    const deviceId = getOrCreateDeviceId();
    await api.post('/pwa/track-install', {
      deviceId,
      installSource,
      event,
      screenResolution: getScreenResolution(),
    });
  } catch {
    // Silent failure — never interrupt user experience for analytics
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

  trackInstallEvent: (installSource = 'standalone_launch', event = 'launch') => {
    reportInstallToBackend(installSource, event);
  },

  initPwa: () => {
    if (initialized || typeof window === 'undefined') return;
    initialized = true;

    const standalone = detectStandalone();
    set({
      isInstalled: standalone,
      isIOS: detectIOS(),
      isDismissed: isCurrentlySnoozed(),
    });

    // If opened as an installed standalone PWA, record a launch once per session
    if (standalone) {
      try {
        if (!sessionStorage.getItem(SESSION_LAUNCH_TRACKED_KEY)) {
          sessionStorage.setItem(SESSION_LAUNCH_TRACKED_KEY, '1');
          reportInstallToBackend('standalone_launch', 'launch');
        }
      } catch {
        reportInstallToBackend('standalone_launch', 'launch');
      }
    }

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
      reportInstallToBackend('native_prompt', 'install');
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
          reportInstallToBackend('standalone_launch', 'install');
        }
      });
    }

    // Register Service Worker (handle both pre-load and already-loaded documents)
    if (
      'serviceWorker' in navigator &&
      (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
    ) {
      const registerSw = () => {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then((registration) => {
            registration.update().catch(() => {});
          })
          .catch(() => {
            // Silent fail if SW registration is blocked by browser privacy mode
          });
      };

      if (document.readyState === 'complete') {
        registerSw();
      } else {
        window.addEventListener('load', registerSw, { once: true });
      }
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

  promptInstall: async (source = 'native_prompt') => {
    const { deferredPrompt, isIOS } = get();

    if (deferredPrompt) {
      try {
        set({ installing: true });
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          set({ deferredPrompt: null, isInstalled: true, installing: false });
          reportInstallToBackend(source, 'install');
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
