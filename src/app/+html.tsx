import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <title>TREND — Book Salons & Beauty Professionals</title>
        <meta
          name="description"
          content="Find salons near you, book appointments online instantly, and manage your beauty business with comfort."
        />
        {/* Open Graph / WhatsApp / Instagram / Facebook link preview */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="TREND" />
        <meta property="og:url" content="https://trend.org.ng/" />
        <meta property="og:title" content="TREND — Book Salons & Beauty Professionals" />
        <meta
          property="og:description"
          content="Discover top salons, barbers, and beauty specialists near you. Book appointments online in seconds on TREND."
        />
        <meta property="og:image" content="https://trend.org.ng/og-image.jpg" />
        <meta property="og:image:secure_url" content="https://trend.org.ng/og-image.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="TREND — Book Top Salons & Beauty Pros Near You" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="TREND — Book Salons & Beauty Professionals" />
        <meta
          name="twitter:description"
          content="Discover top salons, barbers, and beauty specialists near you. Book appointments online in seconds on TREND."
        />
        <meta name="twitter:image" content="https://trend.org.ng/og-image.jpg" />
        <meta name="twitter:image:alt" content="TREND — Book Top Salons & Beauty Pros Near You" />
        <meta name="theme-color" content="#000814" />
        <meta name="application-name" content="TREND" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="TREND" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                // 0. TREND web history depth tracker & clean post-logout rewind
                var REWIND_KEY = 'trend_logout_rewind_v1';
                var BOOT_IDX_KEY = 'trend_boot_idx_v1';
                var ROLE_SEL = '/role-selection';
                var origPushState = window.history.pushState.bind(window.history);
                var origReplaceState = window.history.replaceState.bind(window.history);
                var rewindTimer = null;

                function readStateIdx() {
                  try {
                    var s = window.history.state;
                    return s && typeof s.__trendIdx === 'number' ? s.__trendIdx : null;
                  } catch (e) {
                    return null;
                  }
                }

                function stampState(rawState, idx) {
                  var next = {};
                  if (rawState && typeof rawState === 'object') {
                    try {
                      for (var k in rawState) {
                        if (Object.prototype.hasOwnProperty.call(rawState, k)) {
                          next[k] = rawState[k];
                        }
                      }
                    } catch (e) {}
                  }
                  next.__trendIdx = idx;
                  return next;
                }

                function finishLogoutRewind(targetUrl) {
                  if (rewindTimer) {
                    clearTimeout(rewindTimer);
                    rewindTimer = null;
                  }
                  try {
                    window.sessionStorage.removeItem(REWIND_KEY);
                  } catch (e) {}
                  try {
                    if (document.documentElement) {
                      document.documentElement.style.opacity = '0';
                    }
                  } catch (e) {}
                  try {
                    origReplaceState({ __trendIdx: 0 }, '', ROLE_SEL);
                    origPushState({ __trendIdx: 1 }, '', targetUrl);
                    window.sessionStorage.setItem(BOOT_IDX_KEY, '1');
                  } catch (e) {}
                  setTimeout(function () {
                    window.location.replace(targetUrl);
                  }, 0);
                }

                function checkPendingRewind() {
                  try {
                    var raw = window.sessionStorage.getItem(REWIND_KEY);
                    if (!raw) return false;
                    var parsed = JSON.parse(raw);
                    if (
                      parsed &&
                      typeof parsed.target === 'string' &&
                      parsed.target &&
                      typeof parsed.ts === 'number' &&
                      Date.now() - parsed.ts < 15000
                    ) {
                      finishLogoutRewind(parsed.target);
                      return true;
                    }
                    window.sessionStorage.removeItem(REWIND_KEY);
                  } catch (e) {
                    try {
                      window.sessionStorage.removeItem(REWIND_KEY);
                    } catch (e2) {}
                  }
                  return false;
                }

                if (checkPendingRewind()) return;

                var curIdx = 0;
                try {
                  var savedBootIdx = window.sessionStorage.getItem(BOOT_IDX_KEY);
                  if (savedBootIdx !== null) {
                    window.sessionStorage.removeItem(BOOT_IDX_KEY);
                    var parsedIdx = parseInt(savedBootIdx, 10);
                    curIdx = isNaN(parsedIdx) ? 0 : Math.max(0, parsedIdx);
                  } else {
                    var existingIdx = readStateIdx();
                    curIdx = existingIdx === null ? 0 : existingIdx;
                  }
                } catch (e) {
                  curIdx = readStateIdx() || 0;
                }

                try {
                  origReplaceState(stampState(window.history.state, curIdx), '');
                } catch (e) {}

                window.history.pushState = function (state, unused, url) {
                  var base = readStateIdx();
                  curIdx = (base === null ? curIdx : base) + 1;
                  return origPushState(stampState(state, curIdx), unused, url);
                };

                window.history.replaceState = function (state, unused, url) {
                  var base = readStateIdx();
                  curIdx = base === null ? curIdx : base;
                  return origReplaceState(stampState(state, curIdx), unused, url);
                };

                window.addEventListener(
                  'popstate',
                  function (event) {
                    if (rewindTimer) {
                      clearTimeout(rewindTimer);
                      rewindTimer = null;
                    }
                    if (checkPendingRewind()) {
                      if (event && typeof event.stopImmediatePropagation === 'function') {
                        event.stopImmediatePropagation();
                      }
                      return;
                    }
                    var nextIdx = readStateIdx();
                    if (nextIdx !== null) {
                      curIdx = nextIdx;
                    }
                  },
                  true
                );

                window.addEventListener(
                  'pageshow',
                  function () {
                    if (checkPendingRewind()) return;
                  },
                  true
                );

                window.__trendLogoutRedirect = function (loginPath) {
                  var target = loginPath || '/sign-in';
                  window.__trendIsLoggingOut = true;
                  try {
                    if (document.documentElement) {
                      document.documentElement.style.opacity = '0';
                    }
                  } catch (e) {}
                  var current = readStateIdx();
                  var depth = current === null ? curIdx : current;
                  var maxBack = Math.max(0, (window.history.length || 1) - 1);
                  depth = Math.min(Math.max(depth, 0), maxBack);
                  if (depth <= 0) {
                    finishLogoutRewind(target);
                    return;
                  }
                  try {
                    window.sessionStorage.setItem(
                      REWIND_KEY,
                      JSON.stringify({ target: target, ts: Date.now() })
                    );
                  } catch (e) {
                    finishLogoutRewind(target);
                    return;
                  }
                  rewindTimer = setTimeout(function () {
                    if (!checkPendingRewind()) {
                      finishLogoutRewind(target);
                    }
                  }, 180);
                  try {
                    window.history.go(-depth);
                  } catch (e) {
                    finishLogoutRewind(target);
                  }
                };

                var RELOAD_KEY = 'trend_last_auto_reload_at';
                var STALE_MS = 15 * 60 * 1000; // 15 minutes away -> fresh reload
                var lastHiddenAt = 0;

                function safeReload() {
                  try {
                    var now = Date.now();
                    var prev = Number(window.sessionStorage.getItem(RELOAD_KEY) || '0');
                    if (now - prev < 30000) return; // prevent reload loops
                    window.sessionStorage.setItem(RELOAD_KEY, String(now));
                  } catch (e) {}
                  window.location.reload();
                }

                // 1. Browser bfcache restore (closing browser & reopening later) -> never show frozen DOM
                window.addEventListener('pageshow', function (event) {
                  if (event && event.persisted) safeReload();
                });

                // 2. Returning to a backgrounded tab after 15+ minutes -> wake up fresh
                document.addEventListener('visibilitychange', function () {
                  if (document.visibilityState === 'hidden') {
                    lastHiddenAt = Date.now();
                  } else if (document.visibilityState === 'visible' && lastHiddenAt > 0) {
                    if (Date.now() - lastHiddenAt > STALE_MS) safeReload();
                    lastHiddenAt = 0;
                  }
                });

                // 3. Stale JS chunk after a new deployment -> auto-recover once
                window.addEventListener('error', function (event) {
                  var msg = (event && event.message) || '';
                  if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(msg)) {
                    safeReload();
                  }
                });
                window.addEventListener('unhandledrejection', function (event) {
                  var reason = event && event.reason ? String(event.reason.message || event.reason) : '';
                  if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(reason)) {
                    safeReload();
                  }
                });

                // 4. Offline / weak-network top banner
                function updateOfflineBanner() {
                  var id = 'trend-offline-banner';
                  var el = document.getElementById(id);
                  if (navigator.onLine === false) {
                    if (!el && document.body) {
                      el = document.createElement('div');
                      el.id = id;
                      el.textContent = 'No internet connection — reconnecting...';
                      el.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);width:100%;max-width:440px;z-index:99999;background:#000814;color:#FFFFFF;text-align:center;font-family:DM Sans,Inter,sans-serif;font-size:13px;font-weight:500;padding:8px 16px;box-shadow:0 4px 12px rgba(0,0,0,0.18);';
                      document.body.appendChild(el);
                    }
                  } else if (el) {
                    el.remove();
                  }
                }
                window.addEventListener('offline', updateOfflineBanner);
                window.addEventListener('online', updateOfflineBanner);
                window.addEventListener('DOMContentLoaded', updateOfflineBanner);
              })();
            `,
          }}
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body {
                font-family: 'DM Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                scroll-behavior: smooth;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
                -webkit-tap-highlight-color: transparent;
                overscroll-behavior-y: contain;
                padding-bottom: env(safe-area-inset-bottom, 0px);
              }
              /* Map Expo native font names to loaded Google Fonts so browsers never fall back to serif */
              [style*="DMSans"], [style*="SF Pro"], [style*="DM Sans"] {
                font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
              }
              [style*="Inter"] {
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
              }
              /* Hide browser scrollbars for clean native mobile app feel */
              * {
                scrollbar-width: none;
                -ms-overflow-style: none;
              }
              *::-webkit-scrollbar {
                display: none;
              }
              /* Keep native mobile app proportions centered on desktop/tablet screens */
              @media (min-width: 540px) {
                body {
                  background-color: #F4F5F7;
                }
                #root {
                  max-width: 440px;
                  margin-left: auto;
                  margin-right: auto;
                  background-color: #FFFFFF;
                  box-shadow: 0 0 36px rgba(0, 8, 20, 0.08);
                  min-height: 100dvh;
                  position: relative;
                }
              }
              /* Tactile press-scale & smooth micro-transitions on interactive web controls */
              [role="button"], button, a {
                transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1),
                            opacity 160ms ease,
                            background-color 180ms ease,
                            border-color 180ms ease,
                            box-shadow 180ms ease;
              }
              [role="button"]:active, button:active {
                transform: scale(0.975);
              }
              input, textarea {
                transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
              }
              @keyframes trendFadeIn {
                from { opacity: 0; transform: translateY(4px); }
                to { opacity: 1; transform: translateY(0); }
              }
              @media (prefers-reduced-motion: reduce) {
                html, body { scroll-behavior: auto; }
                [role="button"], button, a, input, textarea { transition: none !important; }
                [role="button"]:active, button:active { transform: none !important; }
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
