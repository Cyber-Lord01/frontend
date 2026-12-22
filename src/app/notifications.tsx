import React from 'react';
import { Stack } from 'expo-router';
import { NotificationScreen } from '../screens/notifications/NotificationScreen';

export default function NotificationsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <NotificationScreen />
    </>
  );
}
