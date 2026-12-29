import { Platform } from 'react-native';
import { API_BASE_URL, getAuthToken } from '../api/trendApi';

export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = typeof atob === 'function' ? atob(base64) : '';
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function uint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

async function ensureServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!existing) {
      await navigator.serviceWorker.register('/sw.js');
    }
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

async function postSubscription(token: string, sub: PushSubscription): Promise<Response> {
  const json = sub.toJSON();
  return fetch(`${API_BASE_URL}/api/push/subscribe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys || {},
      platform: 'web',
    }),
  });
}

/**
 * Subscribes the Customer's browser via PushManager and saves the subscription
 * to POST /api/push/subscribe using the server's public VAPID key.
 * Automatically rotates stale VAPID subscriptions or endpoints owned by a previous account.
 */
export async function registerCustomerWebPush(): Promise<boolean> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }
  if (typeof window.Notification !== 'undefined' && window.Notification.permission !== 'granted') {
    return false;
  }
  try {
    const token = await getAuthToken();
    if (!token) return false;
    const keyRes = await fetch(`${API_BASE_URL}/api/push/vapid-key`);
    if (!keyRes.ok) return false;
    const keyData = await keyRes.json();
    if (!keyData?.publicKey) return false;

    const reg = await ensureServiceWorkerRegistration();
    if (!reg) return false;

    const expectedKey = urlBase64ToUint8Array(keyData.publicKey);
    let sub = await reg.pushManager.getSubscription();

    // Rotate if an existing subscription was created with a different VAPID key
    if (sub && sub.options?.applicationServerKey) {
      const currentKey = new Uint8Array(sub.options.applicationServerKey);
      if (!uint8ArraysEqual(currentKey, expectedKey)) {
        await sub.unsubscribe().catch(() => {});
        sub = null;
      }
    }

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey as unknown as BufferSource,
      });
    }

    let res = await postSubscription(token, sub);

    // If endpoint belonged to a previously signed-in account on this browser, rotate to a fresh endpoint
    if (res.status === 403) {
      await sub.unsubscribe().catch(() => {});
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey as unknown as BufferSource,
      });
      res = await postSubscription(token, sub);
    }

    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Unregisters the current browser push subscription from both the backend and PushManager.
 * Should be called on explicit logout so another user signing in on the same device gets a clean endpoint.
 */
export async function unregisterCustomerWebPush(): Promise<boolean> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }
  try {
    const token = await getAuthToken();
    const reg = await navigator.serviceWorker.getRegistration('/sw.js');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    const endpoint = sub?.endpoint || '';

    if (token) {
      await fetch(`${API_BASE_URL}/api/push/subscribe`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(endpoint ? { endpoint } : {}),
      }).catch(() => {});
    }
    if (sub) {
      await sub.unsubscribe().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

export async function requestCustomerPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await window.Notification.requestPermission();
    if (res === 'granted') {
      await registerCustomerWebPush();
    }
    return res;
  } catch {
    return 'default';
  }
}
