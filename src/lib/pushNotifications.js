import api from '../api/client';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function clearPwaAppBadge() {
  if (typeof navigator !== 'undefined' && typeof navigator.clearAppBadge === 'function') {
    navigator.clearAppBadge().catch(() => {});
  }
}

async function getActiveServiceWorkerRegistration() {
  // Always ensure /sw.js is registered & updated (critical for installed mobile PWAs)
  let reg = await navigator.serviceWorker.getRegistration('/');
  if (!reg) {
    reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } else {
    reg.update().catch(() => {});
  }
  return navigator.serviceWorker.ready;
}

export async function getPushStatus() {
  if (!isPushSupported()) {
    return { supported: false, permission: 'unsupported', subscribed: false, serverEnabled: false };
  }

  let serverEnabled = false;
  try {
    const { data } = await api.get('/push/vapid-public-key');
    serverEnabled = Boolean(data?.enabled && data?.publicKey);
  } catch {
    serverEnabled = false;
  }

  let subscribed = false;
  try {
    const registration = await getActiveServiceWorkerRegistration();
    const sub = await registration.pushManager.getSubscription();
    subscribed = Boolean(sub);
  } catch {
    subscribed = false;
  }

  return {
    supported: true,
    permission: Notification.permission,
    subscribed,
    serverEnabled,
  };
}

export async function subscribeToPush() {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported on this browser/device.');
  }

  // CRITICAL FOR iOS & ANDROID PWAs:
  // Request notification permission IMMEDIATELY inside the user's click/tap gesture
  // BEFORE any async network call, otherwise iOS Safari drops the user gesture and fails.
  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked in your browser/app settings. Please allow notifications for Sprinkl and try again.'
        : 'Notification permission was dismissed.'
    );
  }

  const { data } = await api.get('/push/vapid-public-key');
  if (!data?.enabled || !data?.publicKey) {
    throw new Error('Push notifications are not configured on the server yet.');
  }

  const registration = await getActiveServiceWorkerRegistration();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.publicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json?.endpoint || !json?.keys?.p256dh || !json?.keys?.auth) {
    throw new Error('Browser returned an incomplete push subscription. Please reload the app and try again.');
  }

  await api.post('/push/subscribe', {
    endpoint: json.endpoint,
    keys: json.keys,
  });

  return subscription;
}

export async function unsubscribeFromPush() {
  if (!isPushSupported()) return;
  const registration = await getActiveServiceWorkerRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    await api.post('/push/unsubscribe', { endpoint }).catch(() => {});
  }
}

/**
 * If the user has already granted notification permission & subscribed,
 * re-sync the subscription with the backend (attaching their logged-in user/admin ID)
 * and clear any unread PWA app badge.
 */
export async function syncPushSubscriptionIfGranted() {
  clearPwaAppBadge();
  if (!isPushSupported() || Notification.permission !== 'granted') return;
  try {
    const registration = await getActiveServiceWorkerRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const json = subscription.toJSON();
      if (json?.endpoint && json?.keys?.p256dh && json?.keys?.auth) {
        await api.post('/push/subscribe', {
          endpoint: json.endpoint,
          keys: json.keys,
        });
      }
    }
  } catch {
    // Silent background sync
  }
}
