import { Platform } from 'react-native';
import { API_BASE_URL, getAuthToken } from '../api/trendApi';

export type AlertPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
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
    let reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    }
    return (await navigator.serviceWorker.ready) || reg;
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

export async function registerWebPushSubscriptionDetailed(
  role: 'business' | 'staff' = 'business'
): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { ok: false, reason: 'not_web' };
  }
  if (!('serviceWorker' in navigator)) {
    return { ok: false, reason: 'no_service_worker' };
  }
  if (!('PushManager' in window)) {
    return { ok: false, reason: 'no_push_manager' };
  }
  if (typeof window.Notification !== 'undefined' && window.Notification.permission !== 'granted') {
    return { ok: false, reason: `permission_${window.Notification.permission}` };
  }
  try {
    const token = await getAuthToken(role);
    if (!token) return { ok: false, reason: `no_${role}_auth_token` };
    const keyRes = await fetch(`${API_BASE_URL}/api/push/vapid-key`);
    if (!keyRes.ok) return { ok: false, reason: `vapid_http_${keyRes.status}` };
    const keyData = await keyRes.json();
    if (!keyData?.publicKey) return { ok: false, reason: 'vapid_not_configured' };

    const reg = await ensureServiceWorkerRegistration();
    if (!reg) return { ok: false, reason: 'sw_not_ready' };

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

    // If endpoint belonged to another account on this browser, rotate to a fresh endpoint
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

export async function registerWebPushSubscription(role: 'business' | 'staff' = 'business'): Promise<boolean> {
  const res = await registerWebPushSubscriptionDetailed(role);
  return res.ok;
}

export async function unregisterWebPushSubscription(role: 'business' | 'staff' = 'business'): Promise<boolean> {
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return false;
  }
  try {
    const token = await getAuthToken(role);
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

export function getAlertPermissionState(): AlertPermissionState {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return (window.Notification.permission as AlertPermissionState) || 'default';
}

export async function requestAlertPermission(role: 'business' | 'staff' = 'business'): Promise<AlertPermissionState> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await window.Notification.requestPermission();
    const state = (res as AlertPermissionState) || 'default';
    if (state === 'granted') {
      await registerWebPushSubscription(role);
    }
    return state;
  } catch {
    return 'default';
  }
}

/**
 * Plays a gentle, pleasant 2-tone notification chime via Web Audio API.
 * Fails silently if autoplay is blocked before user gesture.
 */
export function playNotificationChime(kind: 'booking' | 'message' = 'booking'): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = kind === 'booking' ? [587.33, 880] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.25);
    });
    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // ignore
      }
    }, 600);
  } catch {
    // Ignore Web Audio errors
  }
}

/**
 * Triggers both a gentle chime and (if permitted) a native browser notification.
 */
export function notifyProviderAlert(opts: {
  title: string;
  body: string;
  kind?: 'booking' | 'message';
}): void {
  playNotificationChime(opts.kind || 'booking');
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  try {
    if (window.Notification.permission === 'granted') {
      new window.Notification(opts.title, {
        body: opts.body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: `trend-${opts.kind || 'alert'}`,
      });
    }
  } catch {
    // Ignore browser notification errors
  }
}
