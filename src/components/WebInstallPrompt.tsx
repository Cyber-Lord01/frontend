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
const installedListeners = new Set<() => void>();

function notifySystemIfGranted(title: string, body: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof Notification === 'undefined') {
    return;
  }
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/assets/images/icon.png',
    });
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(title, {
              body,
              icon: '/assets/images/icon.png',
            })
          )
          .catch(() => {});
      }
    } catch {
      // ignore
    }
  }
}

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
    installedListeners.forEach((fn) => fn());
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

type InstallPhase = 'idle' | 'prompting' | 'downloading' | 'installed';

export const WebInstallPrompt: React.FC = () => {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [installPhase, setInstallPhase] = useState<InstallPhase>('idle');
  const [installProgress, setInstallProgress] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [, setPromptTick] = useState(0);
  const slideAnim = useRef(new Animated.Value(120)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const phaseRef = useRef<InstallPhase>('idle');
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    phaseRef.current = installPhase;
  }, [installPhase]);

  const clearInstallTimers = useCallback(() => {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (autoHideTimerRef.current) {
      clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  const completeInstall = useCallback(() => {
    if (phaseRef.current === 'installed') return;
    clearInstallTimers();
    try {
      window.localStorage.setItem(INSTALLED_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setInstallProgress(100);
    setInstallPhase('installed');
    setVisible(true);
    notifySystemIfGranted(
      'TREND is ready on your device',
      'TREND has finished installing and is now on your home screen.'
    );
    autoHideTimerRef.current = setTimeout(() => {
      setVisible(false);
      setMinimized(false);
    }, 6000);
  }, [clearInstallTimers]);

  // Register lightweight service worker once on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onPromptChange = () => {
      setPromptTick((t) => t + 1);
      if (isDismissedOrInstalled() && phaseRef.current === 'idle') {
        setVisible(false);
      }
    };
    const onAppInstalled = () => {
      completeInstall();
    };
    promptListeners.add(onPromptChange);
    installedListeners.add(onAppInstalled);
    return () => {
      promptListeners.delete(onPromptChange);
      installedListeners.delete(onAppInstalled);
      clearInstallTimers();
    };
  }, [completeInstall, clearInstallTimers]);

  // Smart timing: wait 4s on eligible mobile web routes; hide cleanly on form/OTP routes
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    // Keep progress pill/card alive across navigation while actively installing or celebrating
    if (phaseRef.current === 'downloading' || phaseRef.current === 'installed') {
      return;
    }

    if (!isMobileViewport() || isDismissedOrInstalled() || isSuppressedRoute(pathname || '/')) {
      setVisible(false);
      setShowSteps(false);
      return;
    }

    const timer = setTimeout(() => {
      if (
        phaseRef.current === 'idle' &&
        !isDismissedOrInstalled() &&
        !isSuppressedRoute(pathname || '/')
      ) {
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
    // While downloading, minimize to compact pill instead of losing progress visibility
    if (phaseRef.current === 'downloading') {
      setMinimized(true);
      return;
    }
    clearInstallTimers();
    if (phaseRef.current === 'idle') {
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
    }
    setVisible(false);
    setShowSteps(false);
    setMinimized(false);
  }, [clearInstallTimers]);

  const startDownloadProgress = useCallback(() => {
    clearInstallTimers();
    setInstallPhase('downloading');
    setInstallProgress(12);
    setMinimized(false);

    progressTimerRef.current = setInterval(() => {
      setInstallProgress((prev) => {
        if (prev >= 95) return 95;
        const step = prev < 50 ? 9 : prev < 80 ? 5 : 2;
        return Math.min(95, prev + step);
      });
    }, 350);

    // Safety fallback for browsers that accept beforeinstallprompt without firing appinstalled
    fallbackTimerRef.current = setTimeout(() => {
      completeInstall();
    }, 10000);
  }, [clearInstallTimers, completeInstall]);

  const handleInstallPress = useCallback(async () => {
    if (installPhase !== 'idle') return;

    // 1. Android Chrome / Edge / Samsung Internet native 1-tap install prompt
    if (cachedInstallPrompt) {
      setInstallPhase('prompting');
      try {
        await cachedInstallPrompt.prompt();
        const choice = await cachedInstallPrompt.userChoice;
        cachedInstallPrompt = null;
        if (choice?.outcome === 'accepted') {
          startDownloadProgress();
        } else {
          setInstallPhase('idle');
          handleDismiss();
        }
      } catch {
        setInstallPhase('idle');
        setShowSteps(true);
      }
      return;
    }

    // 2. iOS Safari or browser without native prompt yet: expand clean 2-step guide inside card
    setShowSteps(true);
  }, [installPhase, handleDismiss, startDownloadProgress]);

  if (Platform.OS !== 'web' || !visible) {
    return null;
  }

  const ios = isIosDevice();
  const bottomOffset = hasBottomTabBar(pathname || '/') ? 86 : 16;

  // Compact floating pill when user minimizes during active install
  if (minimized && (installPhase === 'downloading' || installPhase === 'installed')) {
    return (
      <View
        pointerEvents="box-none"
        style={[
          styles.fixedHost,
          { bottom: bottomOffset },
          { position: 'fixed' } as any,
        ]}
      >
        <Pressable
          onPress={() => setMinimized(false)}
          style={styles.minimizedPill}
          accessibilityRole="button"
          accessibilityLabel="Expand TREND install progress"
        >
          <View
            style={[
              styles.pillDot,
              installPhase === 'installed' && styles.pillDotSuccess,
            ]}
          />
          <Text style={styles.minimizedPillText}>
            {installPhase === 'installed'
              ? 'TREND added to home screen (100%)'
              : `Installing TREND… ${installProgress}%`}
          </Text>
        </Pressable>
      </View>
    );
  }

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
            <Text style={styles.title}>
              {installPhase === 'installed'
                ? 'TREND installed!'
                : installPhase === 'downloading'
                ? 'Installing TREND...'
                : 'Add TREND to your home screen'}
            </Text>
            <Text style={styles.subtitle}>
              {installPhase === 'installed'
                ? 'TREND has been added to your home screen. You can open it anytime.'
                : installPhase === 'downloading'
                ? 'Downloading app package to your device. You can keep browsing.'
                : 'Save your Logins & continue from where you stopped.'}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleDismiss}
            activeOpacity={0.7}
            style={styles.closeBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={
              installPhase === 'downloading'
                ? 'Minimize install progress'
                : 'Dismiss install prompt'
            }
          >
            <CloseIcon size={18} />
          </TouchableOpacity>
        </View>

        {/* Progress / Installed State */}
        {installPhase === 'downloading' || installPhase === 'installed' ? (
          <View style={styles.progressSection}>
            <View style={styles.progressHeaderRow}>
              <Text style={styles.progressLabel}>
                {installPhase === 'installed'
                  ? 'Ready to launch from your home screen'
                  : 'Downloading & installing...'}
              </Text>
              <Text
                style={[
                  styles.progressPercent,
                  installPhase === 'installed' && styles.progressPercentDone,
                ]}
              >
                {installProgress}%
              </Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  installPhase === 'installed' && styles.progressFillDone,
                  { width: `${installProgress}%` as any },
                ]}
              />
            </View>

            {installPhase === 'downloading' ? (
              <Pressable
                onPress={() => setMinimized(true)}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.ctaButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Continue browsing while installing"
              >
                <Text style={styles.secondaryButtonText}>Keep browsing</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleDismiss}
                style={({ pressed }) => [
                  styles.ctaButton,
                  styles.ctaButtonSuccess,
                  pressed && styles.ctaButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Done"
              >
                <Text style={styles.ctaText}>Done</Text>
              </Pressable>
            )}
          </View>
        ) : showSteps ? (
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
            disabled={installPhase !== 'idle'}
            style={({ pressed }) => [
              styles.ctaButton,
              pressed && styles.ctaButtonPressed,
              installPhase !== 'idle' && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Add TREND to home screen"
          >
            <Text style={styles.ctaText}>
              {installPhase === 'prompting' ? 'Waiting for confirmation...' : 'Add to home screen'}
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
  minimizedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#000814',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 10,
  },
  pillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#38BDF8',
  },
  pillDotSuccess: {
    backgroundColor: '#22C55E',
  },
  minimizedPillText: {
    fontFamily: 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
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
  progressSection: {
    gap: 10,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressLabel: {
    flex: 1,
    fontFamily: 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(0, 8, 20, 0.78)',
  },
  progressPercent: {
    fontFamily: 'Inter_500Medium',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 18,
    color: '#000814',
  },
  progressPercentDone: {
    color: '#0C790C',
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 8, 20, 0.08)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#000814',
  },
  progressFillDone: {
    backgroundColor: '#0C790C',
  },
  secondaryButton: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(247, 247, 249, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(0, 8, 20, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  secondaryButtonText: {
    fontFamily: 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    color: '#000814',
  },
  ctaButton: {
    width: '100%',
    height: 46,
    borderRadius: 23,
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaButtonSuccess: {
    backgroundColor: '#0C790C',
    marginTop: 2,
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
