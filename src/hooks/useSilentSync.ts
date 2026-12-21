import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Silent Stale-While-Revalidate background sync hook:
 * - Periodically runs `onSync` every `intervalMs` (default 25s) ONLY while the tab/app is active.
 * - Immediately runs `onSync` when the user returns to the tab/app (e.g., switching back from WhatsApp).
 * - Debounces rapid triggers (minGapMs = 3000ms) and NEVER triggers skeleton loaders.
 */
export function useSilentSync(
  onSync: () => void | Promise<void>,
  intervalMs: number = 25_000,
  enabled: boolean = true
) {
  const fnRef = useRef(onSync);
  fnRef.current = onSync;
  const lastRunRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const runSafe = () => {
      const now = Date.now();
      if (now - lastRunRef.current < 3_000) return;
      lastRunRef.current = now;
      try {
        const res = fnRef.current();
        if (res && typeof (res as any).catch === 'function') {
          (res as Promise<void>).catch(() => {});
        }
      } catch {
        // Silent background sync must never crash UI
      }
    };

    const isVisible = () => {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        return document.visibilityState === 'visible';
      }
      return AppState.currentState === 'active';
    };

    const timer = setInterval(() => {
      if (isVisible()) {
        runSafe();
      }
    }, intervalMs);

    let cleanupVisibility = () => {};
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          runSafe();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);
      cleanupVisibility = () => document.removeEventListener('visibilitychange', handleVisibility);
    } else {
      const sub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          runSafe();
        }
      });
      cleanupVisibility = () => sub.remove();
    }

    return () => {
      clearInterval(timer);
      cleanupVisibility();
    };
  }, [intervalMs, enabled]);
}
