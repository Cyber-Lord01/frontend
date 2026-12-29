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

async function ensureServiceWorkerRegistration(): Promise<{ reg: ServiceWorkerRegistration | null; error?: string }> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return { reg: null, error: 'no_service_worker_api' };
  }
  try {
    let reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    }
    const ready = await navigator.serviceWorker.ready;
    return { reg: ready || reg };
  } catch (e: any) {
    return { reg: null, error: `sw_error:${String(e?.message || e).slice(0, 80)}` };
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

export async function registerCustomerWebPushDetailed(): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return { ok: false, reason: 'not_web' };
  if (!('serviceWorker' in navigator)) return { ok: false, reason: 'no_service_worker' };
  if (!('PushManager' in window)) return { ok: false, reason: 'no_push_manager' };
  if (typeof window.Notification !== 'undefined' && window.Notification.permission !== 'granted') {
    return { ok: false, reason: `permission_${window.Notification.permission}` };
  }
  try {
    const token = await getAuthToken();
    if (!token) return { ok: false, reason: 'no_auth_token' };
    const keyRes = await fetch(`${API_BASE_URL}/api/push/vapid-key`);
    if (!keyRes.ok) return { ok: false, reason: `vapid_http_${keyRes.status}` };
    const keyData = await keyRes.json();
    if (!keyData?.publicKey) return { ok: false, reason: 'vapid_not_configured' };

    const { reg, error: swErr } = await ensureServiceWorkerRegistration();
    if (!reg) return { ok: false, reason: swErr || 'sw_not_ready' };

    const expectedKey = urlBase64ToUint8Array(keyData.publicKey);
    let sub = await reg.pushManager.getSubscription();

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

    if (res.status === 403) {
      await sub.unsubscribe().catch(() => {});
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey as unknown as BufferSource,
      });
      res = await postSubscription(token, sub);
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      return { ok: false, reason: `subscribe_${res.status}:${errBody?.error || 'failed'}` };
    }
    return { ok: true };
  } catch (e: any) {
    return { ok: false, reason: `exception:${String(e?.message || e).slice(0, 100)}` };
  }
}

export async function registerCustomerWebPush(): Promise<boolean> {
  const res = await registerCustomerWebPushDetailed();
  return res.ok;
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
