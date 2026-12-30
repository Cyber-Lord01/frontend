/**
 * Route: / (index)
 * Entry point — restores any persisted Customer, Business Owner, or Staff session
 * directly to their home screen, or renders the 1:1 Figma Video Onboarding Screen.
 */

import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeRouter } from '../utils/safeNavigation';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { API_BASE_URL } from '../api/trendApi';
import { registerCustomerWebPush } from '../utils/webPush';

const CUSTOMER_TOKEN_KEY = '@trend_customer_auth_token';
const BUSINESS_TOKEN_KEY = '@trend_provider_auth_token';
const STAFF_TOKEN_KEY = '@trend_staff_auth_token';
const LAST_ROLE_KEY = 'trend_last_active_role';

type SavedRole = 'client' | 'business' | 'staff';

async function readStorage(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const v = window.localStorage.getItem(key);
      if (v) return v;
    }
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function clearRoleToken(role: SavedRole): Promise<void> {
  const key =
    role === 'staff'
      ? STAFF_TOKEN_KEY
      : role === 'business'
        ? BUSINESS_TOKEN_KEY
        : CUSTOMER_TOKEN_KEY;
  try {
    await AsyncStorage.removeItem(key);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
      if (window.localStorage.getItem(LAST_ROLE_KEY) === role) {
        window.localStorage.removeItem(LAST_ROLE_KEY);
      }
    }
  } catch {}
}

export default function OnboardingRoute() {
  const safeRouter = useSafeRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [lastRoleRaw, clientTok, businessTok, staffTok] = await Promise.all([
          readStorage(LAST_ROLE_KEY),
          readStorage(CUSTOMER_TOKEN_KEY),
          readStorage(BUSINESS_TOKEN_KEY),
          readStorage(STAFF_TOKEN_KEY),
        ]);

        const candidates: Array<{ role: SavedRole; token: string; route: string; verifyPath: string }> = [];
        const addIf = (role: SavedRole, token: string | null) => {
          if (!token) return;
          if (candidates.some((c) => c.role === role)) return;
          const route =
            role === 'business'
              ? '/partner/dashboard'
              : role === 'staff'
                ? '/partner/staff'
                : '/home';
          const verifyPath = role === 'staff' ? '/api/staff/me' : '/api/auth/me';
          candidates.push({ role, token, route, verifyPath });
        };

        if (lastRoleRaw === 'client') addIf('client', clientTok);
        else if (lastRoleRaw === 'business') addIf('business', businessTok);
        else if (lastRoleRaw === 'staff') addIf('staff', staffTok);

        addIf('client', clientTok);
        addIf('business', businessTok);
        addIf('staff', staffTok);

        if (candidates.length > 0 && active) {
          const picked = candidates[0];
          // Auto-subscribe Web Push silently for all 3 roles if permission is already granted
          if (
            Platform.OS === 'web' &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            if (picked.role === 'client') {
              registerCustomerWebPush().catch(() => {});
            } else {
              import('../../provider/src/utils/providerAlerts')
                .then(({ registerWebPushSubscription }) => registerWebPushSubscription(picked.role as 'business' | 'staff'))
                .catch(() => {});
            }
          }

          // Navigate immediately to the role's home screen
          safeRouter.replace(picked.route as any);

          // Silently verify token in background; if 401, clear & redirect to /role-selection
          fetch(`${API_BASE_URL}${picked.verifyPath}`, {
            headers: { Authorization: `Bearer ${picked.token}` },
          })
            .then(async (res) => {
              if (res.status === 401) {
                await clearRoleToken(picked.role);
                safeRouter.replace('/role-selection' as any);
              }
            })
            .catch(() => {});
          return;
        }
      } catch {
        // Fall through to onboarding
      }
      if (active) setCheckingSession(false);
    })();

    return () => {
      active = false;
    };
  }, [safeRouter]);

  if (checkingSession) {
    return <View style={{ flex: 1, backgroundColor: '#FFFFFF' }} />;
  }

  return (
    <OnboardingScreen
      onSignUp={() => safeRouter.push('/sign-up')}
      onSignIn={() => safeRouter.push('/sign-in')}
      onDismiss={() => safeRouter.replace('/home')}
      onGetStarted={() => safeRouter.replace('/role-selection' as any)}
    />
  );
}
