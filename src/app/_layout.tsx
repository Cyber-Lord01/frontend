/**
 * Root Layout — Sets up the navigation stack for the entire app.
 *
 * Uses expo-router's Stack navigator to manage the screen flow:
 * Onboarding → SignUp/SignIn → Profile Setup → Home
 *
 * All screens are registered here as stack routes.
 * The initial route is the index (OnboardingScreen).
 */

import '../utils/safeNavigation';
import React, { useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
export { ErrorBoundary } from 'expo-router';
import { getAuthToken, peekAuthTokenSync } from '../api/trendApi';
import { initAnalytics, trackScreenView } from '../utils/analytics';
import { updateWebMetaForPath } from '../utils/webMeta';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  Inter_400Regular,
  Inter_500Medium,
} from '@expo-google-fonts/inter';
import { UserProvider } from '../store/UserContext';
import { BookingProvider } from '../store/BookingContext';
import { FavoritesProvider } from '../store/FavoritesContext';
import { MessagesProvider } from '../store/MessagesContext';
import { ClientRescheduleWatcher } from '../components/ClientRescheduleWatcher';
import { ClientNotificationBanner } from '../components/ClientNotificationBanner';
import { InAppShareModal } from '../components/InAppShareModal';
import { BookmarkBottomSheetModal } from '../components/BookmarkBottomSheetModal';
import { GlobalTopToast } from '../components/ui/GlobalTopToast';
import { ExitAppDialog } from '../components/ExitAppDialog';
import { WebInstallPrompt } from '../components/WebInstallPrompt';
import { TopRouteProgressBar, WebRouteTransitionTrigger } from '../components/ui/WebMotionLayer';
import { calculateNativeDock } from '../utils/useNativeDock';

/**
 * Ensures safe bottom insets strictly when an Android 3-button navigation dock (~48dp–56dp)
 * or iOS home bar is active. When gesture navigation is used (no dock), leaves it full (0).
 */
function GlobalSafeAreaInsetsAdapter({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const adjustedInsets = useMemo(() => {
    if (!insets) return insets;
    const { hasDock, dockHeight } = calculateNativeDock(insets.bottom);
    return {
      ...insets,
      bottom: hasDock ? dockHeight : 0,
    };
  }, [insets]);

  return (
    <SafeAreaInsetsContext.Provider value={adjustedInsets}>
      {children}
    </SafeAreaInsetsContext.Provider>
  );
}

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  if (!document.title || document.title === 'test2test') {
    document.title = 'TREND — Book Salons & Beauty Professionals';
  }
  const styleId = 'trend-web-autofill-reset';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=Inter:wght@400;500;600;700&display=swap');

      html, body, #root {
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: none;
      }
      * {
        -webkit-tap-highlight-color: transparent;
      }
      input:-webkit-autofill,
      input:-webkit-autofill:hover, 
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 1000px rgba(248, 249, 250, 0.98) inset !important;
        -webkit-text-fill-color: #141A33 !important;
        background-color: transparent !important;
        transition: background-color 5000s ease-in-out 0s !important;
      }
      input, textarea {
        background-color: transparent !important;
        outline: none !important;
        border: none !important;
        box-shadow: none !important;
      }
    `;
    document.head.appendChild(style);
  }
}

const CUSTOMER_PROTECTED_EXACT = new Set<string>([
  '/profile',
  '/profile-settings',
  '/profile-otp-verification',
  '/profile-verification-method',
  '/change-gmail',
  '/change-location',
  '/change-password',
  '/change-phone-number',
  '/change-profile-photo',
  '/change-username',
  '/add-gmail',
  '/gmail-security',
  '/two-step-verification',
  '/biometrics',
  '/reset-password',
  '/logout',
  '/delete-account',
  '/notification-settings',
  '/booked-appointment',
  '/pending-appointment',
  '/ongoing-appointment',
  '/ongoing',
  '/completed-appointments',
  '/completed-appointment-empty',
  '/cancelled-appointments',
  '/cancelled-appointment-empty',
  '/cancelled-booking',
  '/cancelled-booking-detail',
  '/review-appointment',
  '/review-experience',
  '/customer-review',
  '/booking-review',
  '/booking-success',
  '/successful-booking',
  '/payment',
  '/bank-transfer',
  '/add-card',
]);

function normalizeCustomerPath(raw: string): string {
  const stripped = (raw || '')
    .trim()
    .replace(/\/\([^/]+\)/g, '')
    .replace(/\/+/g, '/')
    .replace(/\/+$/, '');
  return (stripped || '/').toLowerCase();
}

function redirectCustomerToRoleSelection() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.location.replace('/role-selection');
    return;
  }
  try {
    router.replace('/role-selection' as any);
  } catch {}
}

function CustomerAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const norm = normalizeCustomerPath(pathname || '');
  const isLoggingOut =
    typeof window !== 'undefined' && Boolean((window as any).__trendIsLoggingOut);
  const needsAuth = !isLoggingOut && CUSTOMER_PROTECTED_EXACT.has(norm);
  const syncToken = needsAuth ? peekAuthTokenSync() : 'public';
  const [asyncAuthState, setAsyncAuthState] = useState<{
    path: string;
    allowed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!needsAuth) return;
    if (syncToken && typeof syncToken === 'string') return;
    let active = true;
    getAuthToken()
      .then((tok) => {
        if (!active) return;
        if (!tok) {
          setAsyncAuthState({ path: norm, allowed: false });
          redirectCustomerToRoleSelection();
        } else {
          setAsyncAuthState({ path: norm, allowed: true });
        }
      })
      .catch(() => {
        if (!active) return;
        setAsyncAuthState({ path: norm, allowed: true });
      });
    return () => {
      active = false;
    };
  }, [needsAuth, syncToken, norm]);

  if (!needsAuth) return <>{children}</>;
  if (syncToken && typeof syncToken === 'string') return <>{children}</>;
  if (asyncAuthState?.path === norm && asyncAuthState.allowed) {
    return <>{children}</>;
  }
  return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
}

export default function RootLayout() {
  const pathname = usePathname();
  useEffect(() => {
    initAnalytics();
  }, []);
  useEffect(() => {
    if (pathname) {
      trackScreenView(pathname);
      updateWebMetaForPath(pathname);
    }
  }, [pathname]);

  // Global Web Push sync scoped strictly to the active route's role so Client,
  // Business Owner, and Staff never overwrite/unsubscribe each other's browser endpoint.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const normPath = String(pathname || '').trim().toLowerCase();
    const syncPush = () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      if (normPath.startsWith('/partner/staff')) {
        import('../../provider/src/utils/providerAlerts')
          .then(({ registerWebPushSubscription }) => registerWebPushSubscription('staff'))
          .catch(() => {});
      } else if (normPath.startsWith('/partner')) {
        import('../../provider/src/utils/providerAlerts')
          .then(({ registerWebPushSubscription }) => registerWebPushSubscription('business'))
          .catch(() => {});
      } else {
        import('../utils/webPush')
          .then(({ registerCustomerWebPush }) => registerCustomerWebPush())
          .catch(() => {});
      }
    };
    syncPush();
    const onSwMessage = (event: MessageEvent) => {
      if (event?.data?.type === 'TREND_PUSH_SUBSCRIPTION_CHANGED') {
        syncPush();
      }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
    }
  }, [pathname]);

  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    'DMSans-Regular': DMSans_400Regular,
    'DMSans-Medium': DMSans_500Medium,
    'DMSans-SemiBold': DMSans_600SemiBold,
    'DMSans-Bold': DMSans_700Bold,
    'DMSans': DMSans_400Regular,
    'DM Sans': DMSans_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter: Inter_500Medium,
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <GlobalSafeAreaInsetsAdapter>
        <UserProvider>
          <BookingProvider>
            <FavoritesProvider>
              <MessagesProvider>
                {/* Dark status bar text on white background */}
                <StatusBar style="dark" />
                <TopRouteProgressBar />
                <WebRouteTransitionTrigger />

                <CustomerAuthGuard>
                <Stack
                  initialRouteName="index"
                  screenOptions={{
                    headerShown: false, // We use our own custom headers
                    animation: 'fade',
                    animationDuration: 180,
                    navigationBarColor: '#FFFFFF',
                    navigationBarTranslucent: false,
                    contentStyle: { backgroundColor: '#FFFFFF' },
                  }}
                >
                {/* ─── Onboarding (Initial Route) ─────────────────────────── */}
                <Stack.Screen name="index" />

                {/* ─── Auth Screens ───────────────────────────────────────── */}
                <Stack.Screen name="sign-up" />
                <Stack.Screen name="sign-in" />
                <Stack.Screen name="forgot-password" />
                <Stack.Screen name="email-verification" />
                <Stack.Screen name="phone-verification" />
                <Stack.Screen name="sign-up-success" />

                {/* ─── Booking Flow Screens ───────────────────────────────── */}
                <Stack.Screen name="appointment-type" />
                <Stack.Screen name="appointment-time" />
                <Stack.Screen name="appointment-specialist" />
                <Stack.Screen name="booking-review" />
                <Stack.Screen name="payment" />
                <Stack.Screen name="add-card" />
                <Stack.Screen name="bank-transfer" />
                <Stack.Screen name="style-selection" />
                <Stack.Screen name="add-one-product" />
                <Stack.Screen name="booking-success" />
                <Stack.Screen
                  name="appointment-day"
                  options={{
                    presentation: 'transparentModal',
                    animation: 'slide_from_bottom',
                  }}
                />

                {/* ─── Profile Setup Wizard ───────────────────────────────── */}
                <Stack.Screen name="user-location" />
                <Stack.Screen name="user-profile" />
                <Stack.Screen name="user-gender" />
                <Stack.Screen name="username" />
                <Stack.Screen name="change-location" />
                <Stack.Screen name="delete-account" />

                {/* ─── Main App ───────────────────────────────────────────── */}
                <Stack.Screen name="home" />
                <Stack.Screen name="video" options={{ presentation: 'fullScreenModal' }} />

                {/* ─── Salon Routes ──────────────────────────────────────────── */}
                <Stack.Screen name="salon/location" />
                <Stack.Screen name="salon/about" />
                <Stack.Screen name="salon/gallery" />
                <Stack.Screen name="salon/services" />
                <Stack.Screen name="salon/staffs" />
                <Stack.Screen name="salon/reviews" />
                <Stack.Screen name="salon/[id]" />
              </Stack>
              </CustomerAuthGuard>

              {/* ─── Global In-App Share Bottom Sheet Modal ─────────────── */}
              <InAppShareModal />

              {/* ─── Global Bookmark Bottom Sheet Modal ─────────────────── */}
              <BookmarkBottomSheetModal />

              {/* ─── Global Top Toast Notification ─────────────────────── */}
              <GlobalTopToast />

              {/* ─── Global Client Reschedule Request Watcher ──────────── */}
              <ClientRescheduleWatcher />

              {/* ─── Global Swipeable Client Notification Banner ────────── */}
              <ClientNotificationBanner />

              {/* ─── Global Native Back Exit Confirmation Dialog ───────── */}
              <ExitAppDialog />

              {/* ─── Global Mobile Web PWA Install Prompt ("Add TREND to your home screen") ─── */}
              <WebInstallPrompt />
              </MessagesProvider>
            </FavoritesProvider>
          </BookingProvider>
        </UserProvider>
      </GlobalSafeAreaInsetsAdapter>
    </SafeAreaProvider>
  );
}

