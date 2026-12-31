import AsyncStorage from '@react-native-async-storage/async-storage';

export type PendingAuthRole = 'client' | 'business';

export interface PendingPostAuthAction {
  role: PendingAuthRole;
  pathname: string;
  params?: Record<string, string>;
  label?: string;
  savedAt: number;
  expiresAt: number;
}

const STORAGE_KEY_PREFIX = '@trend_pending_post_auth_v1_';
const DEFAULT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours (survives OTP app-switching & browser reloads)

const memoryStore: Partial<Record<PendingAuthRole, PendingPostAuthAction | null>> = {};

function keyFor(role: PendingAuthRole): string {
  return `${STORAGE_KEY_PREFIX}${role}`;
}

export function setPendingPostAuth(
  role: PendingAuthRole,
  action: { pathname: string; params?: Record<string, string>; label?: string }
): PendingPostAuthAction {
  const now = Date.now();
  const record: PendingPostAuthAction = {
    role,
    pathname: action.pathname,
    params: action.params,
    label: action.label,
    savedAt: now,
    expiresAt: now + DEFAULT_TTL_MS,
  };
  memoryStore[role] = record;
  const serialized = JSON.stringify(record);
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(keyFor(role), serialized);
    }
    if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
      window.sessionStorage.setItem(keyFor(role), serialized);
    }
  } catch {
    // non-fatal
  }
  AsyncStorage.setItem(keyFor(role), serialized).catch(() => {});
  return record;
}

export function peekPendingPostAuth(role: PendingAuthRole): PendingPostAuthAction | null {
  const now = Date.now();
  const mem = memoryStore[role];
  if (mem) {
    if (mem.expiresAt > now) return mem;
    clearPendingPostAuth(role);
    return null;
  }
  if (typeof window !== 'undefined') {
    try {
      const raw =
        window.localStorage?.getItem(keyFor(role)) ||
        window.sessionStorage?.getItem(keyFor(role));
      if (raw) {
        const parsed = JSON.parse(raw) as PendingPostAuthAction;
        if (parsed && parsed.pathname && Number(parsed.expiresAt) > now) {
          memoryStore[role] = parsed;
          return parsed;
        }
        clearPendingPostAuth(role);
      }
    } catch {
      // non-fatal
    }
  }
  return null;
}

export async function getPendingPostAuth(
  role: PendingAuthRole
): Promise<PendingPostAuthAction | null> {
  const syncVal = peekPendingPostAuth(role);
  if (syncVal) return syncVal;
  try {
    const raw = await AsyncStorage.getItem(keyFor(role));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingPostAuthAction;
    if (parsed && parsed.pathname && Number(parsed.expiresAt) > Date.now()) {
      memoryStore[role] = parsed;
      return parsed;
    }
    await clearPendingPostAuth(role);
  } catch {
    // non-fatal
  }
  return null;
}

export async function clearPendingPostAuth(role: PendingAuthRole): Promise<void> {
  memoryStore[role] = null;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.removeItem(keyFor(role));
      window.sessionStorage?.removeItem(keyFor(role));
    }
  } catch {
    // non-fatal
  }
  await AsyncStorage.removeItem(keyFor(role)).catch(() => {});
}

export async function consumePendingPostAuth(
  role: PendingAuthRole
): Promise<PendingPostAuthAction | null> {
  const pending = await getPendingPostAuth(role);
  if (pending) {
    await clearPendingPostAuth(role);
  }
  return pending;
}
