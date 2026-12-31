import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Stack, router, usePathname } from 'expo-router';
import { configureUnifiedPartnerRouting } from '../../../provider/src/utils/safeNavigation';
import { getAuthToken, peekAuthTokenSync } from '../../../provider/src/api/trendApi';
import { ProviderOnboardingProvider } from '../../../provider/src/context/ProviderOnboardingContext';
import { FirstTimeProvider } from '../../../provider/src/context/FirstTimeContext';
import { ServiceDraftProvider } from '../../../provider/src/context/ServiceDraftContext';
import { WorkPhotosProvider } from '../../../provider/src/context/WorkPhotosContext';
import { StaffProvider } from '../../../provider/src/context/StaffContext';
import { ReviewsProvider } from '../../../provider/src/context/ReviewsContext';
import { ProviderProfileProvider } from '../../../provider/src/context/ProviderProfileContext';
import { NotificationsProvider } from '../../../provider/src/context/NotificationsContext';
import { MessagesProvider } from '../../../provider/src/context/MessagesContext';
import { StaffLoginProvider } from '../../../provider/src/context/StaffLoginContext';
import { StaffAppointmentsProvider } from '../../../provider/src/context/StaffAppointmentsContext';
import { ExitAppDialog } from '../../../provider/src/components/ExitAppDialog';
import { GlobalAiFlaggedPhotoDialog } from '../../../provider/src/components/AiFlaggedPhotoDialog';
import { DashboardNotificationBanner } from '../../../provider/src/components/DashboardNotificationBanner';

// Configure all internal provider navigation calls to scope under `/partner`
// while preserving `/role-selection` as the back exit route to the unified landing flow.
configureUnifiedPartnerRouting('/partner', '/role-selection');

const PUBLIC_PARTNER_EXACT = new Set<string>([
  '/partner',
  '/partner/login-business-owner',
  '/partner/sign-up-business-owner',
  '/partner/business-name',
  '/partner/business-location',
  '/partner/business-owner-profile',
  '/partner/category',
  '/partner/amenities',
  '/partner/business-photos',
  '/partner/business-otp',
  '/partner/congratulations',
  '/partner/add-google-account',
  '/partner/terms-policy',
  '/partner/staff-login-code',
  '/partner/staff/login-code',
  '/partner/staff-login-form',
  '/partner/staff-login-success',
  '/partner/forgot-password',
  '/partner/verification-method',
  '/partner/email-verification',
  '/partner/phone-verification',
  '/partner/password-reset-success',
  // Frictionless Business Owner exploration & service draft routes (gated on serious actions like Publish / Add Staff / Payout)
  '/partner/dashboard',
  '/partner/services',
  '/partner/add-service',
  '/partner/add-ons',
  '/partner/packages',
  '/partner/business-services-wizard',
  '/partner/business-services-staff',
  '/partner/business-services-addons',
  '/partner/business-services-review',
  '/partner/review',
  '/partner/review-service',
  '/partner/appointments',
  '/partner/ongoing-appointments',
  '/partner/completed-appointments',
  '/partner/cancelled-appointments',
  '/partner/messages',
  '/partner/profile',
  '/partner/wallet',
  '/partner/notifications',
  '/partner/reviews',
  '/partner/clients-review',
  '/partner/statistics',
  '/partner/staff',
  '/partner/staffs',
]);

const STAFF_PROTECTED_EXACT = new Set<string>([
  '/partner/staff-home',
  '/partner/staff-profile',
  '/partner/staff-appointments',
  '/partner/staff-appointment-detail',
  '/partner/staff-cancelled',
  '/partner/staff-chat',
  '/partner/staff-completed',
  '/partner/staff-completion-success',
  '/partner/staff-history-detail',
  '/partner/staff-image-viewer',
  '/partner/staff-in-progress',
  '/partner/staff-logout',
  '/partner/staff-messages',
  '/partner/staff-new-chat',
  '/partner/staff-notification-detail',
  '/partner/staff-notification-push',
  '/partner/staff-notifications',
  '/partner/staff-ongoing',
  '/partner/staff-ongoing-detail',
  '/partner/staff-post-work',
  '/partner/staff-post-work/preview',
  '/partner/staff-post-work/success',
  '/partner/staff-reviews',
  '/partner/staff-statistics',
  '/partner/staff-terms-policy',
  '/partner/staff-tutorial-video',
  '/partner/staff-verifying-status',
]);

function normalizeGuardPath(raw: string): string {
  const stripped = (raw || '')
    .trim()
    .replace(/\/\([^/]+\)/g, '')
    .replace(/\/+/g, '/')
    .replace(/\/+$/, '');
  return (stripped || '/').toLowerCase();
}

function redirectToRoleSelection() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.location.replace('/role-selection');
    return;
  }
  try {
    router.replace('/role-selection' as any);
  } catch {}
}

function PartnerAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const norm = normalizeGuardPath(pathname || '');
  const isLoggingOut =
    typeof window !== 'undefined' && Boolean((window as any).__trendIsLoggingOut);
  const needsAuth =
    !isLoggingOut &&
    norm.startsWith('/partner') &&
    !PUBLIC_PARTNER_EXACT.has(norm);
  const requiredRole: 'staff' | 'business' = STAFF_PROTECTED_EXACT.has(norm)
    ? 'staff'
    : 'business';

  const syncToken = needsAuth ? peekAuthTokenSync(requiredRole) : 'public';
  const [asyncAuthState, setAsyncAuthState] = useState<{
    key: string;
    allowed: boolean;
  } | null>(null);
  const guardKey = `${norm}:${requiredRole}`;

  useEffect(() => {
    if (!needsAuth) return;
    if (syncToken === null) {
      redirectToRoleSelection();
      return;
    }
    if (syncToken !== undefined) return;
    let active = true;
    getAuthToken(requiredRole)
      .then((tok) => {
        if (!active) return;
        if (!tok) {
          setAsyncAuthState({ key: guardKey, allowed: false });
          redirectToRoleSelection();
        } else {
          setAsyncAuthState({ key: guardKey, allowed: true });
        }
      })
      .catch(() => {
        if (!active) return;
        setAsyncAuthState({ key: guardKey, allowed: false });
        redirectToRoleSelection();
      });
    return () => {
      active = false;
    };
  }, [needsAuth, syncToken, requiredRole, guardKey]);

  if (!needsAuth) return <>{children}</>;
  if (syncToken && typeof syncToken === 'string') return <>{children}</>;
  if (syncToken === undefined && asyncAuthState?.key === guardKey && asyncAuthState.allowed) {
    return <>{children}</>;
  }
  return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
}

export default function PartnerRootLayout() {
  return (
    <ProviderOnboardingProvider>
      <ProviderProfileProvider>
        <NotificationsProvider>
          <FirstTimeProvider>
            <ServiceDraftProvider>
              <WorkPhotosProvider>
                <StaffProvider>
                  <StaffLoginProvider>
                    <StaffAppointmentsProvider>
                      <MessagesProvider>
                        <ReviewsProvider>
                          <PartnerAuthGuard>
                            <Stack
                              screenOptions={{
                                headerShown: false,
                                contentStyle: { backgroundColor: '#FFFFFF' },
                                animation: Platform.OS === 'web' ? 'none' : Platform.OS === 'ios' ? 'default' : 'fade_from_bottom',
                                navigationBarColor: '#FFFFFF',
                                navigationBarTranslucent: false,
                              }}
                            />
                          </PartnerAuthGuard>
                          <ExitAppDialog />
                          <GlobalAiFlaggedPhotoDialog />
                          <DashboardNotificationBanner />
                        </ReviewsProvider>
                      </MessagesProvider>
                    </StaffAppointmentsProvider>
                  </StaffLoginProvider>
                </StaffProvider>
              </WorkPhotosProvider>
            </ServiceDraftProvider>
          </FirstTimeProvider>
        </NotificationsProvider>
      </ProviderProfileProvider>
    </ProviderOnboardingProvider>
  );
}
