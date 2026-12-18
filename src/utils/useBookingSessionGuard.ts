import { useEffect } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { bookingStore } from './bookingStore';
import { useSafeRouter } from './safeNavigation';

/**
 * Booking draft state lives in memory only. If the browser restores a booking
 * step after a reload / hours later, the draft is empty and the page would show
 * a blank "Service ₦0" shell. In that case, send the user back Home so they
 * start fresh instead of being stuck on a dead page.
 */
export function useBookingSessionGuard(): void {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams();

  const hasParams = !!(params.serviceId || params.serviceName || params.name);
  const hasDraft = !!(
    bookingStore.getServiceId() ||
    bookingStore.getServiceName() ||
    bookingStore.getSalonId()
  );

  useEffect(() => {
    if (!hasParams && !hasDraft) {
      safeRouter.replace('/home' as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
