import React, { useMemo } from 'react';
import { useSafeRouter } from '../../../utils/safeNavigation';
import { useStaffNotifications } from '../../../context/StaffNotificationsContext';
import { NativeDockSpacer } from '../../../components/NativeDockSpacer';
import { STAFF_ROUTES } from '../../../constants/staffRoutes';
import { UnifiedNotificationList } from '../../../../../src/components/notifications/UnifiedNotificationList';

export const StaffNotificationsInboxScreen: React.FC = () => {
  const safeRouter = useSafeRouter();
  const { notifications, markAsRead } = useStaffNotifications();

  const handleMarkAllRead = () => {
    notifications.forEach((n) => {
      if (!n.read) markAsRead(n.id);
    });
  };

  const unifiedItems = useMemo(
    () =>
      notifications.map((n) => ({
        id: n.id,
        title: (n as any).title || (n as any).senderName || 'Notification',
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
          pathname: STAFF_ROUTES.NOTIFICATION_DETAIL as any,
          params: { id: item.id },
        });
      }}
      onMarkAllRead={handleMarkAllRead}
      emptySubtitle="Assigned appointments, schedule reminders, and updates will appear here."
      footerSpacer={<NativeDockSpacer />}
    />
  );
};

export default StaffNotificationsInboxScreen;
