import React, { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { usePathname } from 'expo-router';
import { getAuthToken, trendApi } from '../api/trendApi';
import {
  ClientRescheduleSheet,
  PendingRescheduleData,
  ReschedulePopupToast,
} from './ClientRescheduleSheet';

interface ActiveBookingReschedule {
  bookingId: string;
  businessName: string;
  serviceImage: string | null;
  oldDate: string;
  oldTime: string;
  request: PendingRescheduleData;
  reqStamp: number;
}

const IGNORED_PREFIXES = ['/partner', '/sign-in', '/sign-up', '/role-selection', '/onboarding'];
const DETAIL_PATHS = new Set(['/appointment', '/pending-appointment']);

/**
 * Global Client Reschedule Watcher — mounted once in RootLayout.
 * Polls GET /api/bookings every 4s while a Client is signed in on any non-detail
 * client route so incoming Business Owner reschedule requests pop up immediately
 * even when the client is on Home, Bookings list, Messages, or Profile.
 */
export function ClientRescheduleWatcher() {
  const pathname = usePathname() || '/';
  const normPath = pathname.replace(/\/+$/, '').toLowerCase() || '/';

  const isSuppressed =
    normPath === '/' ||
    DETAIL_PATHS.has(normPath) ||
    IGNORED_PREFIXES.some((p) => normPath === p || normPath.startsWith(`${p}/`));

  const [activeReq, setActiveReq] = useState<ActiveBookingReschedule | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<'accepted_updating' | 'accepted_done' | 'declined' | null>(null);
  const [toastBiz, setToastBiz] = useState('Salon');
  const [toastPattern, setToastPattern] = useState<'date' | 'time' | 'both'>('date');
  const dismissedStampRef = useRef<string | null>(null);

  useEffect(() => {
    if (isSuppressed) {
      setSheetOpen(false);
      return;
    }

    let mounted = true;

    const pollBookings = async () => {
      try {
        const token = await getAuthToken();
        if (!token || !mounted) return;

        const res = await trendApi.bookings.list();
        if (!mounted || !res?.ok || !res.data) return;

        const rows: any[] = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data.bookings)
            ? res.data.bookings
            : Array.isArray(res.data.appointments)
              ? res.data.appointments
              : [];

        let found: ActiveBookingReschedule | null = null;
        for (const row of rows) {
          if (!row?.reschedule_request) continue;
          const status = String(row.status || '').toLowerCase();
          if (status === 'cancelled' || status === 'completed' || status === 'declined') continue;

          let parsed: PendingRescheduleData | null = null;
          try {
            parsed =
              typeof row.reschedule_request === 'string'
                ? JSON.parse(row.reschedule_request)
                : row.reschedule_request;
          } catch {
            parsed = null;
          }
          if (!parsed) continue;

          const serverRemaining = Number(row.reschedule_remaining_seconds);
          const serverNow = Number(row.server_now);
          const secs =
            row.reschedule_remaining_seconds !== undefined && Number.isFinite(serverRemaining)
              ? Math.max(0, Math.floor(serverRemaining))
              : Number.isFinite(serverNow) && serverNow > 0
                ? Math.max(0, Math.floor((Number(parsed.expires_at) - serverNow) / 1000))
                : Math.max(0, Math.floor((Number(parsed.expires_at) - Date.now()) / 1000));

          if (secs > 0) {
            const reqStamp = Number((parsed as any).requested_at || parsed.expires_at || 1);
            found = {
              bookingId: String(row.id),
              businessName: String(row.business_name || 'Salon'),
              serviceImage: row.service_image || null,
              oldDate: String(row.date || ''),
              oldTime: String(row.start_time || ''),
              request: parsed,
              reqStamp,
            };
            break;
          }
        }

        if (!mounted) return;
        if (found) {
          const stampKey = `${found.bookingId}:${found.reqStamp}`;
          setActiveReq(found);
          if (dismissedStampRef.current !== stampKey) {
            setSheetOpen(true);
          }
        } else {
          setActiveReq(null);
          setSheetOpen(false);
        }
      } catch {
        // non-fatal
      }
    };

    pollBookings();
    const interval = setInterval(pollBookings, 4000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [isSuppressed]);

  const handleRespond = async (accept: boolean) => {
    if (!activeReq || submitting) return;
    setSubmitting(true);
    try {
      const res = await trendApi.bookings.rescheduleRespond(activeReq.bookingId, accept);
      if (!res.ok) {
        Alert.alert('Reschedule Update Failed', res.error || 'Please try again.');
        return;
      }
      dismissedStampRef.current = `${activeReq.bookingId}:${activeReq.reqStamp}`;
      setSheetOpen(false);
      setToastBiz(activeReq.businessName);
      setToastPattern(activeReq.request.pattern || 'date');
      setActiveReq(null);

      if (accept) {
        setToast('accepted_updating');
        setTimeout(() => setToast('accepted_done'), 1800);
        setTimeout(() => setToast(null), 5000);
      } else {
        setToast('declined');
        setTimeout(() => setToast(null), 4500);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuppressed && !toast) return null;

  return (
    <>
      <ReschedulePopupToast
        type={toast}
        businessName={toastBiz}
        pattern={toastPattern}
      />
      {activeReq && (
        <ClientRescheduleSheet
          visible={sheetOpen}
          businessName={activeReq.businessName}
          serviceImage={activeReq.serviceImage}
          oldDate={activeReq.oldDate}
          oldTime={activeReq.oldTime}
          request={activeReq.request}
          submitting={submitting}
          onDecline={() => handleRespond(false)}
          onAccept={() => handleRespond(true)}
          onClose={() => {
            dismissedStampRef.current = `${activeReq.bookingId}:${activeReq.reqStamp}`;
            setSheetOpen(false);
          }}
        />
      )}
    </>
  );
}
