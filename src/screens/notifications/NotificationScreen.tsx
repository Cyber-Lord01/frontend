import React, { useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { trendApi, getAuthToken, extractArray } from '../../api/trendApi';
import { registerCustomerWebPush, requestCustomerPushPermission } from '../../utils/webPush';
import {
  UnifiedNotificationList,
  UnifiedNotificationRow,
} from '../../components/notifications/UnifiedNotificationList';

const PUSH_PROMPT_SEEN_KEY = '@trend_customer_push_prompt_seen_v1';

export const NotificationScreen = () => {
  const safeRouter = useSafeRouter();
  const [items, setItems] = useState<UnifiedNotificationRow[]>([]);
  const [showPushPrompt, setShowPushPrompt] = useState(false);

  // Show the "Enable Push Notifications" prompt AT MOST ONCE, and sync push subscription if already granted
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted'
        ) {
          registerCustomerWebPush().catch(() => {});
        }
        const seen = await AsyncStorage.getItem(PUSH_PROMPT_SEEN_KEY);
        if (!active) return;
        if (seen === '1') {
          setShowPushPrompt(false);
          return;
        }
        if (
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          (window.Notification.permission === 'granted' ||
            window.Notification.permission === 'denied')
        ) {
          await AsyncStorage.setItem(PUSH_PROMPT_SEEN_KEY, '1');
          if (active) setShowPushPrompt(false);
          return;
        }
        setShowPushPrompt(true);
        await AsyncStorage.setItem(PUSH_PROMPT_SEEN_KEY, '1');
      } catch {
        if (active) setShowPushPrompt(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleEnablePush = useCallback(async () => {
    setShowPushPrompt(false);
    try {
      await AsyncStorage.setItem(PUSH_PROMPT_SEEN_KEY, '1');
      if (
        Platform.OS === 'web' &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'default'
      ) {
        await requestCustomerPushPermission();
      } else if (
        Platform.OS === 'web' &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        await registerCustomerWebPush();
      } else {
        safeRouter.push('/notification-settings' as any);
      }
    } catch {}
  }, [safeRouter]);

  const hydrateNotifications = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) {
        setItems([]);
        return;
      }
      const [notifRes, bookingsRes] = await Promise.all([
        trendApi.notifications.list().catch(() => null),
        trendApi.bookings.list().catch(() => null),
      ]);

      const notifItems =
        notifRes?.ok && notifRes?.data
          ? extractArray<any>(notifRes.data, ['notifications'])
          : [];

      let finalItems: UnifiedNotificationRow[] = notifItems.map((n: any, idx: number) => ({
        id: String(n.id || `notif_${idx}`),
        title: n.title || 'Booking Update',
        body: n.body || n.message || n.content || '',
        timestamp: n.created_at ? Date.parse(String(n.created_at)) || Date.now() : Date.now(),
        read: !(
          n.is_read === 0 ||
          n.is_read === false ||
          n.read === 0 ||
          n.read === false
        ),
        type: n.type,
      }));

      if (finalItems.length === 0 && bookingsRes?.ok && bookingsRes?.data) {
        const bookingRows = extractArray<any>(bookingsRes.data, ['bookings', 'appointments']);
        finalItems = bookingRows.slice(0, 20).map((b: any) => {
          const status = String(b.status || 'pending').toLowerCase();
          const svc = b.service_name || 'your appointment';
          const salon = b.business_name || 'the salon';
          const when = [b.date, b.start_time || b.start].filter(Boolean).join(' at ');
          let title = 'Booking Requested';
          let body = `Your booking for ${svc} at ${salon}${when ? ` (${when})` : ''} is pending confirmation.`;
          if (status === 'accepted' || status === 'confirmed' || status === 'upcoming') {
            title = 'Booking Confirmed';
            body = `Your booking for ${svc} at ${salon}${when ? ` on ${when}` : ''} has been confirmed!`;
          } else if (status === 'in_progress' || status === 'ongoing') {
            title = 'Appointment Started';
            body = `Your ${svc} appointment at ${salon} is now in progress.`;
          } else if (status === 'completed') {
            title = 'Appointment Completed';
            body = `Your ${svc} appointment at ${salon} is complete. Thank you for booking with TREND!`;
          } else if (status === 'cancelled' || status === 'declined') {
            title = 'Booking Cancelled';
            body = `Your booking for ${svc} at ${salon} was cancelled.`;
          }
          return {
            id: `booking_notif_${b.id}`,
            title,
            body,
            timestamp: Date.parse(String(b.updated_at || b.created_at || '')) || Date.now(),
            read: true,
            type: `booking_${status}`,
          };
        });
      }

      setItems(finalItems);
    } catch {
      setItems([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      hydrateNotifications();
    }, [hydrateNotifications])
  );

  const handleMarkAllRead = useCallback(() => {
    setItems((prev) => {
      prev.forEach((it) => {
        if (!it.read && !it.id.startsWith('booking_notif_')) {
          trendApi.notifications.markRead(it.id).catch(() => {});
        }
      });
      return prev.map((it) => ({ ...it, read: true }));
    });
  }, []);

  return (
    <UnifiedNotificationList
      items={items}
      onBack={() => safeRouter.back()}
      onPressItem={(item) => {
        setItems((prev) =>
          prev.map((it) => (it.id === item.id ? { ...it, read: true } : it))
        );
        if (!item.id.startsWith('booking_notif_')) {
          trendApi.notifications.markRead(item.id).catch(() => {});
        }
        if (item.type === 'message' || item.title.toLowerCase().includes('welcome to trend')) {
          safeRouter.push('/home/messages' as any);
          return;
        }
        safeRouter.push({
          pathname: '/notifications/[id]' as any,
          params: {
            id: item.id,
            title: item.title,
            content: item.body,
          },
        });
      }}
      onMarkAllRead={handleMarkAllRead}
      emptySubtitle="Booking confirmations and appointment updates will appear here."
      showPushPrompt={showPushPrompt}
      onEnablePush={handleEnablePush}
      footerSpacer={<NativeDockSpacer />}
    />
  );
};

export default NotificationScreen;
