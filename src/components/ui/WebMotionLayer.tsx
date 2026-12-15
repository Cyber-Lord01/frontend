import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';

const STYLE_TAG_ID = 'trend-global-motion-css';

const TAB_ROUTES = new Set([
  '/home',
  '/home/index',
  '/home/category',
  '/home/explore',
  '/home/bookings',
  '/home/messages',
  '/partner/dashboard',
  '/partner/messages',
  '/partner/profile',
  '/partner/(staff)/staff-home',
  '/partner/(staff)/staff-messages',
  '/partner/(staff)/staff-profile',
]);

/**
 * Injects GPU-accelerated CSS animations once on web:
 * 1. Real horizontal moving light-wave shimmer (.trend-shimmer)
 * 2. Native-app screen slide-in (.trend-route-slide) & tab fade (.trend-route-tab)
 * 3. Smooth modal/sheet entrance (.trend-modal-up)
 * 4. Tactile GPU press-scale on interactive buttons/cards
 * 5. Smooth momentum scrolling
 */
function injectGlobalMotionCSS() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById(STYLE_TAG_ID)) return;

  const style = document.createElement('style');
  style.id = STYLE_TAG_ID;
  style.textContent = `
    @keyframes trendShimmerWave {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    @keyframes trendSlideInRight {
      0% {
        opacity: 0.01;
        transform: translate3d(24px, 0, 0);
      }
      100% {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    @keyframes trendTabFade {
      0% {
        opacity: 0.01;
        transform: translate3d(0, 8px, 0);
      }
      100% {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    @keyframes trendModalSlideUp {
      0% {
        opacity: 0.01;
        transform: translate3d(0, 28px, 0);
      }
      100% {
        opacity: 1;
        transform: translate3d(0, 0, 0);
      }
    }

    @keyframes trendTopBarSweep {
      0% { transform: scaleX(0); opacity: 1; }
      55% { transform: scaleX(0.76); opacity: 1; }
      85% { transform: scaleX(0.95); opacity: 1; }
      100% { transform: scaleX(1); opacity: 0; }
    }

    .trend-top-bar-fill {
      transform-origin: left center;
      animation: trendTopBarSweep 400ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
      will-change: transform, opacity;
    }

    /* Real Instagram/Airbnb diagonal moving light-wave shimmer */
    .trend-shimmer {
      background-image: linear-gradient(
        105deg,
        #ECEEF2 0%,
        #ECEEF2 38%,
        #F8F9FB 50%,
        #ECEEF2 62%,
        #ECEEF2 100%
      ) !important;
      background-size: 240% 100% !important;
      animation: trendShimmerWave 1.25s linear infinite !important;
      will-change: background-position;
    }

    /* GPU route transition animations */
    .trend-route-slide {
      animation: trendSlideInRight 230ms cubic-bezier(0.22, 1, 0.36, 1) both;
      will-change: transform, opacity;
    }

    .trend-route-tab {
      animation: trendTabFade 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
      will-change: transform, opacity;
    }

    /* Smooth modal/sheet entrance on web */
    [aria-modal="true"] > div {
      animation: trendModalSlideUp 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    /* Tactile GPU press feedback on clickable buttons/cards */
    [role="button"] {
      transition: transform 110ms cubic-bezier(0.22, 1, 0.36, 1), opacity 110ms ease;
      -webkit-tap-highlight-color: transparent;
    }
    [role="button"]:active {
      transform: scale(0.975);
    }

    /* Smooth native-like momentum scrolling */
    html, body, #root {
      scroll-behavior: smooth;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-y: none;
    }

    @media (prefers-reduced-motion: reduce) {
      .trend-route-slide,
      .trend-route-tab,
      [aria-modal="true"] > div {
        animation: none !important;
      }
      [role="button"]:active {
        transform: none !important;
      }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Slim top navigation progress bar (2.5px dark accent) that sweeps across the top edge
 * whenever the route changes, giving instant tactile feedback on every tap.
 */
export const TopRouteProgressBar: React.FC = () => {
  const pathname = usePathname();
  const [barKey, setBarKey] = useState(0);
  const [visible, setVisible] = useState(false);
  const isFirstMount = useRef(true);

  useEffect(() => {
    injectGlobalMotionCSS();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setBarKey((k) => k + 1);
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 420);
    return () => clearTimeout(timer);
  }, [pathname]);

  if (Platform.OS !== 'web' || !visible) return null;

  return (
    <View
      pointerEvents="none"
      style={styles.topBarTrack}
    >
      <View
        key={barKey}
        {...({ className: 'trend-top-bar-fill' } as any)}
        style={styles.topBarFill}
      />
    </View>
  );
};

/**
 * Applies the real GPU slide-in (forward pages) or smooth fade-lift (tab switches)
 * to the main route viewport on web whenever `pathname` changes.
 */
export const WebRouteTransitionTrigger: React.FC = () => {
  const pathname = usePathname();
  const prevPathRef = useRef<string | null>(null);

  useEffect(() => {
    injectGlobalMotionCSS();
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;

    const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
    const animClass = TAB_ROUTES.has(cleanPath) ? 'trend-route-tab' : 'trend-route-slide';

    // Target the active Expo Router screen container cleanly without remounting React trees
    const root = document.getElementById('root');
    if (!root) return;
    root.classList.remove('trend-route-slide', 'trend-route-tab');
    // Force reflow so the keyframe restarts cleanly on every route transition
    void root.offsetWidth;
    root.classList.add(animClass);

    const cleanup = setTimeout(() => {
      root.classList.remove('trend-route-slide', 'trend-route-tab');
    }, 260);
    return () => clearTimeout(cleanup);
  }, [pathname]);

  return null;
};

const styles = StyleSheet.create({
  topBarTrack: {
    position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    zIndex: 99999,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  topBarFill: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000814',
  },
});
