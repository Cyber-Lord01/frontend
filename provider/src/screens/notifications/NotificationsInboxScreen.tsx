import React, { useMemo } from 'react';
import { useSafeRouter } from '../../utils/safeNavigation';
import { useNotifications } from '../../context/NotificationsContext';
import { NativeDockSpacer } from '../../components/NativeDockSpacer';
import { UnifiedNotificationList } from '../../../../src/components/notifications/UnifiedNotificationList';

export const NotificationsInboxScreen: React.FC = () => {
  const safeRouter = useSafeRouter();
  const { notifications, markAsRead } = useNotifications();

  const handleMarkAllRead = () => {
    notifications.forEach((n) => {
      if (!n.read) markAsRead(n.id);
    });
  };

  const unifiedItems = useMemo(
    () =>
      notifications.map((n) => ({
        id: n.id,
        title: n.title || 'Notification',
        body: n.body || '',
        timestamp: typeof n.timestamp === 'number' ? n.timestamp : Date.parse(String(n.timestamp || '')) || Date.now(),
        read: Boolean(n.read),
        type: (n as any).type,
      })),
    [notifications]
  );

  return (
    <UnifiedNotificationList
      items={unifiedItems}
      onBack={() => safeRouter.back()}
      onPressItem={(item) => {
        markAsRead(item.id);
        safeRouter.push({
          pathname: '/notification-detail/[id]' as any,
          params: { id: item.id },
        });
      }}
      onMarkAllRead={handleMarkAllRead}
      emptySubtitle="New booking requests, confirmations, and salon updates will appear here."
      footerSpacer={<NativeDockSpacer />}
    />
  );
};

export default NotificationsInboxScreen;
