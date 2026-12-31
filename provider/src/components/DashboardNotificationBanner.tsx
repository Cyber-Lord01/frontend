import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { usePathname } from 'expo-router';
import { peekAuthTokenSync, trendApi, type ProviderAuthRole } from '../api/trendApi';

const FONT_FAMILY = Platform.select({
  ios: 'SF Pro',
  android: 'DM Sans',
  default: 'SF Pro, DM Sans, system-ui, sans-serif',
});

interface BannerNotif {
  id: string;
  type: string;
  title: string;
  body: string;
  role: ProviderAuthRole;
}

const MATCH_TYPES = new Set([
  'reschedule_accepted',
  'reschedule_declined',
  'client_notice',
  'booking_created',
  'booking_pending',
  'booking_started',
  'booking_completed',
  'booking_cancelled',
  'message',
  'admin_message',
]);
const SHOWN_IDS_STORAGE_KEY = '@trend_shown_partner_banner_ids_v1';
const MAX_NOTIFICATION_AGE_MS = 15 * 60 * 1000; // 15 minutes

const PUBLIC_PARTNER_PREFIXES = [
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
  '/partner/staff-login-code',
  '/partner/staff/login-code',
  '/partner/staff-login-form',
  '/partner/staff-login-success',
  '/partner/forgot-password',
];

const memoryShownIds = new Set<string>();

function loadShownIds(): Set<string> {
  if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(SHOWN_IDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string') memoryShownIds.add(id);
          }
        }
      }
    } catch {
      // non-fatal
    }
  }
  return memoryShownIds;
}

function recordShownId(id: string) {
  memoryShownIds.add(id);
  if (typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined') {
    try {
      const recent = Array.from(memoryShownIds).slice(-100);
      window.sessionStorage.setItem(SHOWN_IDS_STORAGE_KEY, JSON.stringify(recent));
    } catch {
      // non-fatal
    }
  }
}

function isRecentNotification(item: any): boolean {
  const rawTs = item?.created_at ?? item?.createdAt;
  if (!rawTs) return true;
  const parsedMs =
    typeof rawTs === 'number'
      ? rawTs > 1e12
        ? rawTs
        : rawTs * 1000
      : Date.parse(String(rawTs).includes('T') ? String(rawTs) : `${String(rawTs)}Z`);
  if (!Number.isFinite(parsedMs)) return true;
  return Date.now() - parsedMs <= MAX_NOTIFICATION_AGE_MS;
}

export function DashboardNotificationBanner() {
  const pathname = usePathname() || '';
  const [banner, setBanner] = useState<BannerNotif | null>(null);
  const activeBannerIdRef = useRef<string | null>(null);
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    activeBannerIdRef.current = banner?.id || null;
    if (banner) {
      pan.setValue({ x: 0, y: 0 });
      opacity.setValue(1);
    }
  }, [banner?.id, pan, opacity]);

  const dismissBanner = (toX = 0, toY = -120) => {
    Animated.parallel([
      Animated.timing(pan, {
        toValue: { x: toX, y: toY },
        duration: 180,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => {
      setBanner(null);
      pan.setValue({ x: 0, y: 0 });
      opacity.setValue(1);
    });
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
        onPanResponderMove: (_, g) => {
          pan.setValue({ x: g.dx, y: Math.min(20, g.dy) });
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy < -24 || g.vy < -0.5) {
            dismissBanner(g.dx, -140);
          } else if (g.dx > 55 || g.vx > 0.6) {
            dismissBanner(360, 0);
          } else if (g.dx < -55 || g.vx < -0.6) {
            dismissBanner(-360, 0);
          } else {
            Animated.spring(pan, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: Platform.OS !== 'web',
            }).start();
          }
        },
      }),
    [pan]
  );

  useEffect(() => {
    const norm = pathname.trim().toLowerCase().replace(/\/+$/, '');
    if (
      !norm.startsWith('/partner') ||
      norm === '/partner' ||
      PUBLIC_PARTNER_PREFIXES.some((p) => norm === p || norm.startsWith(`${p}/`))
    ) {
      return;
    }

    const isStaffRoute = norm.startsWith('/partner/staff');
    const role: ProviderAuthRole = isStaffRoute ? 'staff' : 'business';
    const token = peekAuthTokenSync(role);
    if (token === null) return;

    let active = true;
    const shownIds = loadShownIds();

    const poll = async () => {
      try {
        const res = await trendApi.notifications.list(role);
        if (!active || !res?.ok) return;
        const items: any[] = Array.isArray(res?.data?.notifications)
          ? res.data.notifications
          : Array.isArray(res?.data)
            ? res.data
            : [];

        const fresh = items.find((it) => {
          if (!it?.id) return false;
          const id = String(it.id);
          if (shownIds.has(id)) return false;
          if (!MATCH_TYPES.has(String(it.type || ''))) return false;
          if (Number(it.is_read) === 1 || it.is_read === true) return false;
          return isRecentNotification(it);
        });

        if (fresh) {
          const id = String(fresh.id);
          recordShownId(id);
          trendApi.notifications.markRead(id, role).catch(() => {});
          setBanner({
            id,
            type: fresh.type,
            title: String(fresh.title || 'TREND Update'),
            body: String(fresh.body || ''),
            role,
          });
        }
      } catch {
        // non-fatal
      }
    };

    poll();
    const interval = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [pathname]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 6500);
    return () => clearTimeout(t);
  }, [banner?.id]);

  if (!banner) return null;

  const isAccepted = banner.type === 'reschedule_accepted' || banner.type === 'booking_started';
  const isDeclined = banner.type === 'reschedule_declined';

  const iconSource = isAccepted
    ? require('../../assets/icons/reschedule-accepted.png')
    : isDeclined
      ? require('../../assets/icons/reschedule-declined.png')
      : require('../../assets/icons/reschedule-sent.png');

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.card,
        {
          opacity,
          transform: [{ translateX: pan.x }, { translateY: pan.y }],
        },
      ]}
    >
      <TouchableOpacity
        style={styles.cardInner}
        activeOpacity={0.9}
        onPress={() => dismissBanner(0, -120)}
      >
        <View style={styles.iconHolder}>
          <Image
            source={iconSource}
            style={styles.iconImg}
            resizeMode="contain"
          />
        </View>
        <View style={styles.textCol}>
          <Text style={styles.title} numberOfLines={1}>
            {banner.title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {banner.body}
          </Text>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    top: Platform.OS === 'ios' ? 52 : Platform.OS === 'web' ? 12 : 36,
    left: 16,
    right: 16,
    maxWidth: 380,
    alignSelf: 'center',
    zIndex: 99999,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(226, 228, 238, 0.96)',
    borderRadius: 16,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(0, 8, 20, 0.12)',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 1,
        shadowRadius: 18,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 8px 22px rgba(0, 8, 20, 0.12)',
      } as any,
    }),
  },
  cardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconHolder: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(244, 245, 248, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconImg: {
    width: 24,
    height: 24,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FONT_FAMILY,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  body: {
    fontFamily: FONT_FAMILY,
    fontWeight: '400',
    fontSize: 12.5,
    lineHeight: 17,
    letterSpacing: 0.1,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});
