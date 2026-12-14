import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { usePathname } from 'expo-router';
import Svg, { Path, Rect } from 'react-native-svg';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'trend_pwa_dismiss_v2';
const INSTALLED_STORAGE_KEY = 'trend_pwa_installed';
const DISMISS_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours between reminders
const MAX_DISMISSALS_PER_DAY = 4; // Up to 4 appearances per day until installed
const SHOW_DELAY_MS = 4000;

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

interface DismissRecord {
  day: string;
  count: number;
  lastDismissedAt: number;
}

function readDismissRecord(): DismissRecord | null {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.day === 'string' &&
      typeof parsed.count === 'number' &&
      typeof parsed.lastDismissedAt === 'number'
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

// Capture beforeinstallprompt early at module load so we never miss it before React mounts
let cachedInstallPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedInstallPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((fn) => fn());
  });

  window.addEventListener('appinstalled', () => {
    cachedInstallPrompt = null;
    try {
      window.localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
    } catch {
      // ignore storage failures in private browsing
    }
    promptListeners.forEach((fn) => fn());
  });
}

// Routes where active typing/signup/OTP/checkout happens — never interrupt these
const SUPPRESSED_ROUTE_FRAGMENTS = [
  'sign-up',
  'sign-in',
  'login',
  'forgot-password',
  'verification',
  'otp',
  'user-location',
  'user-profile',
  'user-gender',
  'username',
  'business-owner-profile',
  'business-name',
  'business-location',
  'business-photos',
  'business-services-',
  'add-service',
  'edit-service',
  'edit-business-profile',
  'payout-form',
  'staff-add',
  'staff-login',
  'post-work',
  'wizard',
  'chat',
  'add-card',
  'bank-transfer',
  'pay-trend',
  'phone-number-change',
  'change-',
  'delete-account',
  'password',
  'gmail',
  'congratulations',
];

// Routes with a bottom navigation tab bar — lift prompt above the nav bar
const TAB_BAR_ROUTE_PREFIXES = [
  '/home',
  '/category',
  '/explore',
  '/bookings',
  '/messages',
  '/profile',
  '/partner/dashboard',
  '/partner/appointments',
  '/partner/services',
  '/partner/staffs',
  '/partner/messages',
  '/partner/profile',
  '/partner/staff-home',
  '/partner/staff-appointments',
  '/partner/staff-messages',
  '/partner/staff-profile',
];

// Exact landing/welcome routes with bottom primary CTAs ("Get started" / "Sign Up")
const SUPPRESSED_EXACT_ROUTES = new Set(['/', '/onboarding', '/role-selection', '/partner']);

function isSuppressedRoute(pathname: string): boolean {
  const normalized = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (SUPPRESSED_EXACT_ROUTES.has(normalized)) return true;
  return SUPPRESSED_ROUTE_FRAGMENTS.some((frag) => normalized.includes(frag));
}

function hasBottomTabBar(pathname: string): boolean {
  const lower = (pathname || '/').toLowerCase();
  return TAB_BAR_ROUTE_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(prefix + '/')
  );
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return true;
  const mq = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = Boolean((window.navigator as any)?.standalone);
  return mq || iosStandalone;
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

function isDismissedOrInstalled(): boolean {
  if (typeof window === 'undefined') return true;
  if (isStandalonePwa()) return true;
  try {
    if (window.localStorage.getItem(INSTALLED_STORAGE_KEY) === '1') return true;
    const rec = readDismissRecord();
    if (rec && rec.day === getTodayKey()) {
      if (rec.count >= MAX_DISMISSALS_PER_DAY) return true;
      if (Date.now() - rec.lastDismissedAt < DISMISS_COOLDOWN_MS) return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

function CloseIcon({ size = 18, color = 'rgba(96, 96, 102, 0.9)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 6L6 18M6 6l12 12"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function IosShareIcon({ size = 16, color = '#000814' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3v12M8 7l4-4 4 4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TrendMonogramBadge() {
  return (
    <View style={styles.logoOuterRing}>
      <View style={styles.logoInnerCircle}>
        <Svg width={28} height={28} viewBox="0 0 32 32" fill="none">
          <Rect x="7" y="7" width="18" height="3.6" rx="1.2" fill="#FFFFFF" />
          <Rect x="13.8" y="9.5" width="4.4" height="15.5" rx="1.4" fill="#FFFFFF" />
        </Svg>
      </View>
    </View>
  );
}

export const WebInstallPrompt: React.FC = () => {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [, setPromptTick] = useState(0);
  const slideAnim = useRef(new Animated.Value(120)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  // Register lightweight service worker once on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onPromptChange = () => {
      setPromptTick((t) => t + 1);
      if (isDismissedOrInstalled()) {
        setVisible(false);
      }
    };
    promptListeners.add(onPromptChange);
    return () => {
      promptListeners.delete(onPromptChange);
    };
  }, []);

  // Smart timing: wait 4s on eligible mobile web routes; hide cleanly on form/OTP routes
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    if (!isMobileViewport() || isDismissedOrInstalled() || isSuppressedRoute(pathname || '/')) {
      setVisible(false);
      setShowSteps(false);
      return;
    }

    const timer = setTimeout(() => {
      if (!isDismissedOrInstalled() && !isSuppressedRoute(pathname || '/')) {
        setVisible(true);
      }
    }, SHOW_DELAY_MS);

    return () => clearTimeout(timer);
  }, [pathname]);

  // Smooth slide-up animation when becoming visible
  useEffect(() => {
    if (!visible) {
      slideAnim.setValue(120);
      opacityAnim.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 65,
        useNativeDriver: false,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: false,
      }),
    ]).start();
  }, [visible, slideAnim, opacityAnim]);

  const handleDismiss = useCallback(() => {
    try {
      const today = getTodayKey();
      const prev = readDismissRecord();
      const nextCount = prev && prev.day === today ? prev.count + 1 : 1;
      const nextRecord: DismissRecord = {
        day: today,
        count: nextCount,
        lastDismissedAt: Date.now(),
      };
      window.localStorage.setItem(DISMISS_STORAGE_KEY, JSON.stringify(nextRecord));
    } catch {
      // ignore
    }
    setVisible(false);
    setShowSteps(false);
  }, []);

  const handleInstallPress = useCallback(async () => {
    if (installing) return;

    // 1. Android Chrome / Edge / Samsung Internet native 1-tap install prompt
    if (cachedInstallPrompt) {
      setInstalling(true);
      try {
        await cachedInstallPrompt.prompt();
        const choice = await cachedInstallPrompt.userChoice;
        cachedInstallPrompt = null;
        if (choice?.outcome === 'accepted') {
          try {
            window.localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
          } catch {
            // ignore
          }
          setVisible(false);
        } else {
          handleDismiss();
        }
      } catch {
        setShowSteps(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    // 2. iOS Safari or browser without native prompt yet: expand clean 2-step guide inside card
    setShowSteps(true);
  }, [installing, handleDismiss]);

  if (Platform.OS !== 'web' || !visible) {
    return null;
  }

  const ios = isIosDevice();
  const bottomOffset = hasBottomTabBar(pathname || '/') ? 86 : 16;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.fixedHost,
        { bottom: bottomOffset },
        { position: 'fixed' } as any,
      ]}
    >
      <Animated.View
        style={[
          styles.card,
          {
            opacity: opacityAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Top Row: TREND Logo · Title & Support Text · Close X */}
        <View style={styles.topRow}>
          <View style={styles.logoOuterRing}>
            <Image
              source={require('../../assets/images/trend-beauty-logo.jpg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>

          <View style={styles.copyCol}>
            <Text style={styles.title}>Add TREND to your home screen</Text>
            <Text style={styles.subtitle}>
              Save your Logins &amp; continue from where you stopped.
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleDismiss}
            activeOpacity={0.7}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Dismiss install prompt"
          >
            <CloseIcon size={18} />
          </TouchableOpacity>
        </View>

        {/* Expanded 2-Step Visual Guide (iOS Safari / manual fallback) */}
        {showSteps ? (
          <View style={styles.stepsBox}>
            {ios ? (
              <>
                <View style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepNum}>1</Text>
                  </View>
                  <View style={styles.stepTextRow}>
                    <Text style={styles.stepText}>Tap the </Text>
                    <IosShareIcon size={15} color="#000814" />
                    <Text style={styles.stepTextBold}> Share</Text>
                    <Text style={styles.stepText}> icon at the bottom of Safari</Text>
                  </View>
                </View>
                <View style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepNum}>2</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Scroll down and tap <Text style={styles.stepTextBold}>Add to Home Screen</Text>
                  </Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepNum}>1</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Tap the browser menu (<Text style={styles.stepTextBold}>⋮</Text>) in the top-right corner
                  </Text>
                </View>
                <View style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepNum}>2</Text>
                  </View>
                  <Text style={styles.stepText}>
                    Tap <Text style={styles.stepTextBold}>Add to Home screen</Text> or{' '}
                    <Text style={styles.stepTextBold}>Install app</Text>
                  </Text>
                </View>
              </>
            )}

            <Pressable
              onPress={handleDismiss}
              style={({ pressed }) => [
                styles.ctaButton,
                { marginTop: 12 },
                pressed && styles.ctaButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Got it"
            >
              <Text style={styles.ctaText}>Got it</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={handleInstallPress}
            disabled={installing}
            style={({ pressed }) => [
              styles.ctaButton,
              pressed && styles.ctaButtonPressed,
              installing && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Add TREND to home screen"
          >
            <Text style={styles.ctaText}>
              {installing ? 'Installing TREND...' : 'Add to home screen'}
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
};

export default WebInstallPrompt;

const styles = StyleSheet.create({
  fixedHost: {
    left: 0,
    right: 0,
    zIndex: 9999,
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingTop: 18,
    paddingBottom: 16,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(0, 8, 20, 0.08)',
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  logoOuterRing: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FAF9F6',
    borderWidth: 1,
    borderColor: 'rgba(0, 8, 20, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginTop: 2,
  },
  logoImage: {
    width: 48,
    height: 48,
  },
  logoInnerCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyCol: {
    flex: 1,
    gap: 3,
    paddingRight: 4,
  },
  title: {
    fontFamily: 'DMSans_600SemiBold',
    fontWeight: '600',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.1,
    color: '#000814',
  },
  subtitle: {
    fontFamily: 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    marginRight: -4,
  },
  ctaButton: {
    width: '100%',
    height: 46,
    borderRadius: 23,
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  ctaText: {
    fontFamily: 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0.15,
    color: '#FFFFFF',
  },
  stepsBox: {
    backgroundColor: 'rgba(247, 247, 249, 0.96)',
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontFamily: 'Inter_500Medium',
    fontWeight: '600',
    fontSize: 12,
    color: '#FFFFFF',
  },
  stepTextRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  stepText: {
    fontFamily: 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(0, 8, 20, 0.88)',
    flexShrink: 1,
  },
  stepTextBold: {
    fontFamily: 'DMSans_600SemiBold',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 19,
    color: '#000814',
  },
});
