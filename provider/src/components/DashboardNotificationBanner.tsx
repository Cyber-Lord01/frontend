import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { trendApi } from '../api/trendApi';

const FONT_FAMILY = Platform.select({
  ios: 'SF Pro',
  android: 'DM Sans',
  default: 'SF Pro, DM Sans, system-ui, sans-serif',
});

interface BannerNotif {
  id: string;
  type: 'reschedule_accepted' | 'reschedule_declined' | 'client_notice';
  title: string;
  body: string;
}

const MATCH_TYPES = new Set(['reschedule_accepted', 'reschedule_declined', 'client_notice']);

export function DashboardNotificationBanner() {
  const [banner, setBanner] = useState<BannerNotif | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await trendApi.notifications.list('business');
        const items: any[] = Array.isArray(res?.data?.notifications)
          ? res.data.notifications
          : Array.isArray(res?.data)
            ? res.data
            : [];
        if (!active) return;

        if (!initializedRef.current) {
          initializedRef.current = true;
          for (const it of items) {
            if (it?.id) seenIdsRef.current.add(String(it.id));
          }
          return;
        }

        const fresh = items.find(
          (it) =>
            it?.id &&
            !seenIdsRef.current.has(String(it.id)) &&
            MATCH_TYPES.has(String(it.type || ''))
        );
        if (fresh) {
          seenIdsRef.current.add(String(fresh.id));
          setBanner({
            id: String(fresh.id),
            type: fresh.type,
            title: String(fresh.title || 'TREND Update'),
            body: String(fresh.body || ''),
          });
        }
      } catch {
        // non-fatal
      }
    };

    poll();
    const interval = setInterval(poll, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 6000);
    return () => clearTimeout(t);
  }, [banner?.id]);

  if (!banner) return null;

  const isAccepted = banner.type === 'reschedule_accepted';
  const isDeclined = banner.type === 'reschedule_declined';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={() => setBanner(null)}
    >
      {isAccepted ? (
        <View style={[styles.iconCircle, styles.iconGreen]}>
          <Text style={styles.iconGlyph}>✓</Text>
        </View>
      ) : isDeclined ? (
        <View style={[styles.iconCircle, styles.iconRed]}>
          <Text style={styles.iconGlyph}>✕</Text>
        </View>
      ) : (
        <Image
          source={require('../../assets/icons/reschedule-sent.png')}
          style={styles.iconImg}
          resizeMode="contain"
        />
      )}
      <View style={styles.textCol}>
        <Text style={styles.title} numberOfLines={1}>
          {banner.title}
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          {banner.body}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 44,
    left: 16,
    right: 16,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000814',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.14,
        shadowRadius: 16,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGreen: {
    backgroundColor: '#16A34A',
  },
  iconRed: {
    backgroundColor: '#E53935',
  },
  iconGlyph: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  iconImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FONT_FAMILY,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  body: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});
