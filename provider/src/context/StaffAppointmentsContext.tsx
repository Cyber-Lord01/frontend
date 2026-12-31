import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { StaffAppointment, StaffAppointmentStatus } from '../types/staffAppointments';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/providerStorage';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';
import { useStaffLoginStore } from './StaffLoginContext';
import { useSilentSync } from '../../../src/hooks/useSilentSync';

const DEFAULT_SERVICE_IMAGE: any = null;

function parseScheduledStartMs(dateStr?: string, timeStr?: string): number {
  if (dateStr && timeStr) {
    const combined = Date.parse(`${dateStr} ${timeStr}`);
    if (Number.isFinite(combined)) return combined;
    const isoMatch = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const timeMatch = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
    if (isoMatch && timeMatch) {
      let hr = parseInt(timeMatch[1], 10);
      const min = parseInt(timeMatch[2], 10);
      const mer = timeMatch[3]?.toLowerCase();
      if (mer === 'pm' && hr < 12) hr += 12;
      if (mer === 'am' && hr === 12) hr = 0;
      const dt = new Date(
        parseInt(isoMatch[1], 10),
        parseInt(isoMatch[2], 10) - 1,
        parseInt(isoMatch[3], 10),
        hr,
        min,
        0
      );
      if (Number.isFinite(dt.getTime())) return dt.getTime();
    }
  }
  const fallbackDate = dateStr ? Date.parse(dateStr) : NaN;
  return Number.isFinite(fallbackDate) ? fallbackDate : Date.now();
}

function parseTimestampMs(raw?: string | number | null): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function mapBackendStatus(raw: string): StaffAppointmentStatus {
  const s = String(raw || '').toLowerCase();
  if (s === 'in_progress' || s === 'ongoing') return 'in-progress';
  if (s === 'completed') return 'completed';
  if (s === 'cancelled' || s === 'declined') return 'cancelled';
  return 'waiting';
}

function mapBackendStaffBooking(row: any): StaffAppointment {
  const status = mapBackendStatus(row.status);
  const mins = Number(row.duration || 60);
  const durationLabel =
    mins >= 60
      ? mins % 60 === 0
        ? `${mins / 60}hr`
        : `${Math.floor(mins / 60)}hr ${mins % 60}min`
      : `${mins}min`;
  const serviceImg =
    typeof row.service_image === 'string' && row.service_image.length > 0
      ? { uri: row.service_image }
      : DEFAULT_SERVICE_IMAGE;

  const visits = Math.max(1, Number(row.client_visits || 1));
  const rawGender = String(row.client_gender || '').trim();
  const formattedGender = rawGender
    ? rawGender.charAt(0).toUpperCase() + rawGender.slice(1)
    : 'Not set';
  const clientPhoto =
    typeof row.client_image === 'string' && row.client_image.trim().length > 0
      ? { uri: row.client_image.trim() }
      : undefined;
  const staffPhoto =
    typeof row.staff_image === 'string' && row.staff_image.trim().length > 0
      ? { uri: row.staff_image.trim() }
      : undefined;
  const cleanNote = String(row.client_note ?? row.notes ?? '')
    .replace(/\s*\[cancelled_by:[^\]]*\]/gi, '')
    .replace(/\s*\[cancelled:[^\]]*\]/gi, '')
    .trim();

  const rawDate = row.date || 'Today';
  const rawTime = row.start_time || row.start || '9:00am';
  const parsedStartedAt = parseTimestampMs(row.started_at || row.updated_at || row.created_at);
  const parsedCompletedAt = parseTimestampMs(row.completed_at || row.updated_at);
  const parsedCancelledAt = parseTimestampMs(row.cancelled_at || row.updated_at);

  return {
    id: String(row.id),
    clientId: String(row.client_id || ''),
    clientAvatarUrl:
      typeof row.client_image === 'string' && row.client_image.trim().length > 0
        ? row.client_image.trim()
        : '',
    client: {
      name: row.client_name || 'Client',
      photo: clientPhoto,
      isNew: visits <= 1,
      gender: formattedGender as any,
      badge: `${visits} ${visits === 1 ? 'Booking' : 'Bookings'}`,
      membershipAgeText: visits > 1 ? 'Returning' : 'New Client',
    },
    service: {
      category: row.service_name || row.category || 'Service',
      serviceName: row.service_name || 'Service',
      image: serviceImg,
      price: Number(row.price || 0),
      duration: durationLabel,
      rating: Number(row.rating || row.service_rating || 0),
    },
    specialist: {
      name: row.staff_name || 'Specialist',
      role: row.staff_title || 'Specialist',
      photo: staffPhoto,
      rating: Number(row.staff_rating || row.rating || 0),
    },
    date: rawDate,
    time: rawTime,
    type: row.appointment_type === 'home_service' ? 'Home Service' : 'In-Person',
    note: cleanNote,
    status,
    startTime: parseScheduledStartMs(row.date, row.start_time || row.start),
    startedAt: status === 'in-progress' ? parsedStartedAt : undefined,
    completionTime: status === 'completed' ? parsedCompletedAt : undefined,
    cancellationTime: status === 'cancelled' ? parsedCancelledAt : undefined,
  };
}

export interface StaffAppointmentsContextType {
  appointments: StaffAppointment[];
  isRefreshing: boolean;
  refreshAppointments: () => Promise<void>;
  getAppointmentById: (id: string) => StaffAppointment | undefined;
  startAppointment: (id: string) => Promise<void>;
  completeAppointment: (id: string, durationText?: string) => void;
  waitingCount: number;
  inProgressCount: number;
  completedCount: number;
  cancelledCount: number;
}

const StaffAppointmentsContext = createContext<StaffAppointmentsContextType | undefined>(undefined);

export const StaffAppointmentsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { verifiedCode } = useStaffLoginStore();
  const [appointments, setAppointments] = useState<StaffAppointment[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const hydrateFromBackendOrLocal = useCallback(async (silent = false) => {
    if (!silent) setIsRefreshing(true);
    try {
      const token = await getAuthToken('staff');
      if (token) {
        const res = await trendApi.bookings.list(undefined, 'staff');
        if (res.ok && res.data) {
          const rows = extractArray<any>(res.data, ['bookings', 'appointments']);
          const mapped = rows.map(mapBackendStaffBooking);
          setAppointments(mapped);
          await saveToStorage(STORAGE_KEYS.STAFF_APPOINTMENTS, mapped);
          return;
        }
      }
      const saved = await loadFromStorage<StaffAppointment[] | null>(STORAGE_KEYS.STAFF_APPOINTMENTS, null);
      setAppointments(saved && saved.length > 0 ? saved : []);
    } catch {
      const saved = await loadFromStorage<StaffAppointment[] | null>(STORAGE_KEYS.STAFF_APPOINTMENTS, null);
      if (saved) setAppointments(saved);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Hydrate on mount and whenever a staff member logs in
  useEffect(() => {
    hydrateFromBackendOrLocal();
  }, [hydrateFromBackendOrLocal, verifiedCode]);

  // Silent background sync every 25s + on tab return (zero skeleton loader)
  useSilentSync(
    useCallback(() => hydrateFromBackendOrLocal(true), [hydrateFromBackendOrLocal]),
    25_000
  );

  const refreshAppointments = useCallback(async () => {
    await hydrateFromBackendOrLocal();
  }, [hydrateFromBackendOrLocal]);

  const getAppointmentById = useCallback(
    (id: string) => {
      return appointments.find((a) => a.id === id);
    },
    [appointments]
  );

  const startAppointment = useCallback(async (id: string) => {
    setAppointments((prev) =>
      prev.map((apt) =>
        apt.id === id
          ? { ...apt, status: 'in-progress' as const, startedAt: Date.now() }
          : apt
      )
    );
    try {
      const token = await getAuthToken('staff');
      if (token) {
        await trendApi.bookings.start(id, 'staff');
      }
    } catch {
      // Non-fatal offline fallback
    }
  }, []);

  const completeAppointment = useCallback((id: string, durationText?: string) => {
    setAppointments((prev) =>
      prev.map((apt) =>
        apt.id === id
          ? {
              ...apt,
              status: 'completed' as const,
              completionTime: Date.now(),
              actualDurationText: durationText || apt.actualDurationText || '00:00:00',
            }
          : apt
      )
    );
    getAuthToken('staff')
      .then((token) => (token ? trendApi.bookings.complete(id, 'staff') : null))
      .catch(() => {});
  }, []);

  const waitingCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'waiting').length;
  }, [appointments]);

  const inProgressCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'in-progress').length;
  }, [appointments]);

  const completedCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'completed').length;
  }, [appointments]);

  const cancelledCount = useMemo(() => {
    return appointments.filter((a) => a.status === 'cancelled').length;
  }, [appointments]);

  const value = useMemo(
    () => ({
      appointments,
      isRefreshing,
      refreshAppointments,
      getAppointmentById,
      startAppointment,
      completeAppointment,
      waitingCount,
      inProgressCount,
      completedCount,
      cancelledCount,
    }),
    [
      appointments,
      isRefreshing,
      refreshAppointments,
      getAppointmentById,
      startAppointment,
      completeAppointment,
      waitingCount,
      inProgressCount,
      completedCount,
      cancelledCount,
    ]
  );

  return (
    <StaffAppointmentsContext.Provider value={value}>
      {children}
    </StaffAppointmentsContext.Provider>
  );
};

export function useStaffAppointments(): StaffAppointmentsContextType {
  const ctx = useContext(StaffAppointmentsContext);
  if (!ctx) {
    throw new Error('useStaffAppointments must be used within a StaffAppointmentsProvider');
  }
  return ctx;
}

export default StaffAppointmentsContext;
