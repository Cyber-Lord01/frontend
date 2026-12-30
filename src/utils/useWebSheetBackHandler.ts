import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/**
 * Ensures browser / Android hardware Back closes an open bottom sheet / modal
 * first instead of navigating to the previous route.
 *
 * When `visible` becomes true on Web, pushes a lightweight history sentinel
 * on the current URL. If the user presses Back, `popstate` is intercepted in
 * the capture phase (before Expo Router sees it) and `onClose()` is called.
 * If the sheet is closed via UI (backdrop, Apply, X), the sentinel entry is
 * popped cleanly so browser history never accumulates stray entries.
 */
export function useWebSheetBackHandler(visible: boolean, onClose: () => void, sheetKey: string = 'sheet') {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const pushedSentinelRef = useRef(false);
  const closedByPopstateRef = useRef(false);
  const sentinelIdRef = useRef<string>('');

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.history) return;

    if (!visible) {
      if (pushedSentinelRef.current && !closedByPopstateRef.current) {
        pushedSentinelRef.current = false;
        const curState = window.history.state;
        if (curState && curState.__trendSheetId === sentinelIdRef.current) {
          // Silently remove the sentinel entry without letting Expo Router react to it
          const swallowPop = (ev: PopStateEvent) => {
            window.removeEventListener('popstate', swallowPop, true);
            ev.stopImmediatePropagation();
          };
          window.addEventListener('popstate', swallowPop, true);
          window.history.back();
        }
      }
      closedByPopstateRef.current = false;
      return;
    }

    const id = `${sheetKey}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    sentinelIdRef.current = id;
    closedByPopstateRef.current = false;

    try {
      const prevState =
        window.history.state && typeof window.history.state === 'object'
          ? window.history.state
          : {};
      window.history.pushState(
        { ...prevState, __trendSheetId: id },
        '',
        window.location.href
      );
      pushedSentinelRef.current = true;
    } catch {
      pushedSentinelRef.current = false;
    }

    const handlePopState = (ev: PopStateEvent) => {
      if (!pushedSentinelRef.current) return;
      pushedSentinelRef.current = false;
      closedByPopstateRef.current = true;
      ev.stopImmediatePropagation();
      onCloseRef.current();
    };

    window.addEventListener('popstate', handlePopState, true);
    return () => {
      window.removeEventListener('popstate', handlePopState, true);
    };
  }, [visible, sheetKey]);
}
