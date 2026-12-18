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
