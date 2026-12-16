import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { DEV_SAMPLE_STAFF, MOCK_SAMPLE_STAFF } from '../constants/staff.config';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/providerStorage';
import { addStaffMember as addStoreStaffMember } from '../store/staffStore';
import { trendApi, getAuthToken, extractArray } from '../api/trendApi';

function syncMemberToStore(member: StaffMember) {
  try {
    const rawPhoto = member.photoUri ?? member.avatarUri;
    const avatar = rawPhoto
      ? (typeof rawPhoto === 'string' ? { uri: rawPhoto } : rawPhoto)
      : null;

    addStoreStaffMember({
      id: member.id,
      name: member.name,
      role: member.role || (member.roles && member.roles[0]) || 'Barber',
      status: 'Available',
      statusCode: 'available',
      hours: member.workHours ? `${member.workHours.start} - ${member.workHours.end}` : '8am - 10pm',
      avatar,
      gender: 'Male',
      experience: `${member.experienceYears || 1} Years experience`,
      client: {
        name: 'Client',
        badge: 'Regular',
        avatar,
        gender: 'Male',
        badgeStatus: 'active',
        membership: 'Standard',
      },
      service: {
        title: 'Professional Service',
        rating: '5.0',
        duration: '1hr',
        price: '₦10,000',
        image: avatar,
      },
      appointmentInfo: {
        date: 'Today',
        time: '12:00 PM',
        type: 'Walk-in',
      },
      addOn: {
        title: 'Package Add-on',
        price: '₦2,500',
        duration: '15 mins',
        rating: '5.0',
        image: avatar,
      },
      note: {
        text: 'Staff specialist',
        count: '1',
      },
      package: {
        price: '₦12,500',
        images: [avatar],
        items: ['Service'],
      },
      summary: {
        appointmentCost: '₦10,000',
        paymentType: 'Card',
        total: '₦12,500',
      },
    });
  } catch (err) {
    console.warn('[StaffContext] Failed to sync member to store:', err);
  }
}

/**
 * StaffMember UI View-Model
 *
 * TODO (Backend): shape to confirm with backend schema
 */
export interface PortfolioPhoto {
  id: string;
  uri: any;
  isNew?: boolean;
}

const DAY_KEY_TO_FULL: Record<string, string> = {
  mon: 'Monday',
  monday: 'Monday',
  tue: 'Tuesday',
  tuesday: 'Tuesday',
  wed: 'Wednesday',
  wednesday: 'Wednesday',
  thu: 'Thursday',
  thursday: 'Thursday',
  fri: 'Friday',
  friday: 'Friday',
  sat: 'Saturday',
  saturday: 'Saturday',
  sun: 'Sunday',
  sunday: 'Sunday',
};

const FULL_TO_DAY_KEY: Record<string, string> = {
  Monday: 'mon',
  Tuesday: 'tue',
  Wednesday: 'wed',
  Thursday: 'thu',
  Friday: 'fri',
  Saturday: 'sat',
  Sunday: 'sun',
};

function formatBackendTimeTo12h(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/(am|pm)$/i.test(trimmed)) return trimmed.toLowerCase().replace(/\s+/g, '');
  const m = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return trimmed;
  let h = parseInt(m[1], 10);
  const mins = m[2];
  if (Number.isNaN(h) || h < 0 || h > 23) return trimmed;
  const period = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mins}${period}`;
}

function format12hToBackend24h(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const mins = m[2] ? parseInt(m[2], 10) : 0;
  const period = m[3].toLowerCase();
  if (period === 'pm' && h < 12) h += 12;
  if (period === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function extractTimePair(entry: any): { start: string; end: string } | null {
  if (!entry) return null;
  if (Array.isArray(entry) && entry.length >= 2) {
    const start = formatBackendTimeTo12h(String(entry[0]));
    const end = formatBackendTimeTo12h(String(entry[1]));
    return start && end ? { start, end } : null;
  }
  if (typeof entry === 'object' && entry.start && entry.end) {
    const start = formatBackendTimeTo12h(String(entry.start));
    const end = formatBackendTimeTo12h(String(entry.end));
    return start && end ? { start, end } : null;
  }
  return null;
}

function parseRemoteScheduleAndBreaks(schedule: any, breaks: any): {
  workHours: { start: string; end: string } | null;
  workDays: string[];
  breakHours: { start: string; end: string } | null;
} {
  let workHours: { start: string; end: string } | null = null;
  const workDays: string[] = [];

  if (schedule && typeof schedule === 'object') {
    const direct = extractTimePair(schedule);
    if (direct) {
      workHours = direct;
    } else {
      const todayKey = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
      let firstPair: { start: string; end: string } | null = null;
      let todayPair: { start: string; end: string } | null = null;

      Object.entries(schedule).forEach(([k, val]) => {
        const lower = k.toLowerCase();
        const fullDay = DAY_KEY_TO_FULL[lower];
        const pair = extractTimePair(val);
        if (fullDay && pair) {
          if (!workDays.includes(fullDay)) workDays.push(fullDay);
          if (!firstPair) firstPair = pair;
          if (lower === todayKey || fullDay === DAY_KEY_TO_FULL[todayKey]) {
            todayPair = pair;
          }
        }
      });
      workHours = todayPair || firstPair;
    }
  }

  let breakHours: { start: string; end: string } | null = null;
  if (Array.isArray(breaks) && breaks.length > 0) {
    breakHours = extractTimePair(breaks[0]);
  } else if (breaks && typeof breaks === 'object') {
    breakHours = extractTimePair(breaks);
  }

  return { workHours, workDays, breakHours };
}

export interface StaffMember {
  id: string;
  name: string;
  photoUri?: string | null;
  /** Backwards compatibility alias for wizard components */
  avatarUri?: string | null;
  roles?: string[];
  /** Backwards compatibility alias for single role views */
  role?: string;
  experienceYears?: number;
  /** Backwards compatibility alias for wizard components */
  yearsExperience?: number;
  workHours?: { start: string; end: string } | null;
  breakHours?: { start: string; end: string } | null;
  workDays?: string[];
  rating?: number | null;
  reviewCount?: number;
  loginCode?: string | null;
  isVerified?: boolean;
  isAtWork?: boolean;
  portfolio?: PortfolioPhoto[];
}

export interface StaffContextType {
  staff: StaffMember[];
  ownerIsProvider: boolean;
  addStaff: (member: Omit<StaffMember, 'id'> | StaffMember) => Promise<StaffMember>;
  updateStaff: (id: string, updates: Partial<StaffMember>) => void;
  removeStaff: (id: string) => void;
  removePortfolioPhotos: (staffId: string, photoIds: string[]) => void;
  setOwnerIsProvider: (value: boolean) => void;
  refreshStaff: () => Promise<void>;
}

const StaffContext = createContext<StaffContextType | undefined>(undefined);

export const StaffProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Starts empty by default, seeded if DEV_SAMPLE_STAFF is true
  const [staff, setStaff] = useState<StaffMember[]>(() => {
    return DEV_SAMPLE_STAFF ? MOCK_SAMPLE_STAFF : [];
  });

  // Business-level flag: the owner chose "I don't have staff"
  const [ownerIsProvider, setOwnerIsProvider] = useState<boolean>(false);

  const mapRemoteRowToStaff = useCallback((row: any): StaffMember => {
    const { workHours, workDays, breakHours } = parseRemoteScheduleAndBreaks(row.schedule, row.breaks);
    const parsedRating =
      typeof row.rating === 'number'
        ? row.rating
        : row.rating != null && row.rating !== '' && !Number.isNaN(Number(row.rating))
        ? Number(row.rating)
        : null;
    const reviewCount = Number(row.review_count || 0);

    return {
      id: String(row.id || `staff_${Date.now()}`),
      name: row.name || 'Staff Member',
      role: row.title || row.role || 'Specialist',
      roles: [row.title || row.role || 'Specialist'],
      photoUri: row.image || null,
      avatarUri: row.image || null,
      experienceYears: Number(row.experience_years || 1),
      yearsExperience: Number(row.experience_years || 1),
      workHours,
      breakHours,
      workDays,
      rating: reviewCount > 0 && parsedRating !== null ? parsedRating : parsedRating && parsedRating > 0 ? parsedRating : null,
      reviewCount,
      loginCode: row.login_code || row.code || null,
      isVerified: Boolean(row.verified ?? row.is_verified ?? row.onboarded ?? true),
    };
  }, []);

  const refreshStaff = useCallback(async () => {
    try {
      const token = await getAuthToken('business');
      if (!token) return;
      const res = await trendApi.business.listStaff();
      if (!res.ok || !res.data) return;
      const remoteRows = extractArray<any>(res.data, ['staff']);
      if (remoteRows.length === 0) {
        setStaff([]);
        return;
      }

      const mappedRemote = remoteRows.map(mapRemoteRowToStaff);
      setStaff((prev) => {
        const prevById = new Map(prev.map((m) => [m.id, m]));
        return mappedRemote.map((remote) => {
          const existing = prevById.get(remote.id);
          if (!existing) return remote;
          return {
            ...existing,
            ...remote,
            workHours: remote.workHours ?? existing.workHours ?? null,
            breakHours: remote.breakHours ?? existing.breakHours ?? null,
            workDays: remote.workDays && remote.workDays.length > 0 ? remote.workDays : (existing.workDays ?? []),
            isAtWork: existing.isAtWork ?? remote.isAtWork,
            portfolio: existing.portfolio ?? remote.portfolio,
          };
        });
      });
      mappedRemote.forEach((m) => syncMemberToStore(m));
    } catch {
      // Keep local list intact if offline
    }
  }, [mapRemoteRowToStaff]);

  // Hydrate staff list from storage and live backend on mount
  useEffect(() => {
    let isMounted = true;
    const hydrateStaff = async () => {
      const saved = await loadFromStorage<StaffMember[] | null>(STORAGE_KEYS.STAFF_LIST, null);
      const base = DEV_SAMPLE_STAFF ? MOCK_SAMPLE_STAFF : [];
      let localList: StaffMember[] = base;

      if (isMounted && saved) {
        const mockIds = new Set(MOCK_SAMPLE_STAFF.map((m) => m.id));
        const cleanedSaved = DEV_SAMPLE_STAFF
          ? saved
          : saved.filter((s) => !mockIds.has(s.id));
        const normalizedSaved = cleanedSaved.map((s) => ({
          ...s,
          loginCode: s.loginCode ?? null,
        }));
        const existingIds = new Set(normalizedSaved.map((s) => s.id));
        localList = [...normalizedSaved, ...base.filter((s) => !existingIds.has(s.id))];
        setStaff(localList);
        normalizedSaved.forEach((m) => syncMemberToStore(m));
      }

      if (isMounted) {
        await refreshStaff();
      }
    };
    hydrateStaff();
    return () => {
      isMounted = false;
    };
  }, [refreshStaff]);

  // Persist staff list on updates
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.STAFF_LIST, staff);
  }, [staff]);

  const addStaff = useCallback(async (member: Omit<StaffMember, 'id'> | StaffMember): Promise<StaffMember> => {
    const id = 'id' in member && member.id ? member.id : `staff_${Date.now()}`;
    const roles = member.roles || (member.role ? [member.role] : []);
    const role = member.role || (roles.length > 0 ? roles[0] : '');
    const experienceYears = member.experienceYears ?? member.yearsExperience ?? 0;
    const photoUri = member.photoUri ?? member.avatarUri ?? null;

    let finalMember: StaffMember = {
      ...member,
      id,
      photoUri,
      avatarUri: photoUri,
      roles,
      role,
      experienceYears,
      yearsExperience: experienceYears,
      workHours: member.workHours ?? null,
      breakHours: member.breakHours ?? null,
      workDays: member.workDays ?? [],
      loginCode: member.loginCode ?? null,
      isVerified: member.isVerified ?? false,
    };

    try {
      const token = await getAuthToken('business');
      if (token) {
        let uploadedPhotoUrl: string | undefined;
        if (photoUri && !photoUri.startsWith('http')) {
          const up = await trendApi.uploads
            .uploadMedia(photoUri, 'staff_avatar.jpg', 'image/jpeg', 'business', 'avatar')
            .catch(() => null);
          uploadedPhotoUrl = up?.data?.url || up?.data?.secure_url;
        }
        const res = await trendApi.business.addStaff({
          name: finalMember.name,
          phone: (finalMember as any).phone || '',
          title: finalMember.role || 'Specialist',
        });
        if (res.ok && res.data) {
          const remoteStaff = res.data.staff || res.data;
          const remoteId = remoteStaff?.id ? String(remoteStaff.id) : id;
          const remoteCode = remoteStaff?.login_code || remoteStaff?.code || finalMember.loginCode;
          finalMember = {
            ...finalMember,
            id: remoteId,
            photoUri: uploadedPhotoUrl || finalMember.photoUri,
            avatarUri: uploadedPhotoUrl || finalMember.avatarUri,
            loginCode: remoteCode ?? finalMember.loginCode,
          };
          if (uploadedPhotoUrl) {
            trendApi.business
              .updateStaff(remoteId, { image: uploadedPhotoUrl })
              .catch(() => {});
          }
          if (finalMember.workHours || finalMember.breakHours || (finalMember.workDays && finalMember.workDays.length > 0)) {
            const start24 = format12hToBackend24h(finalMember.workHours?.start) || '08:00';
            const end24 = format12hToBackend24h(finalMember.workHours?.end) || '20:00';
            const days = finalMember.workDays && finalMember.workDays.length > 0
              ? finalMember.workDays
              : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const schedulePayload: Record<string, [string, string]> = {};
            days.forEach((d) => {
              const key = FULL_TO_DAY_KEY[d] || d.slice(0, 3).toLowerCase();
              schedulePayload[key] = [start24, end24];
            });
            const bStart = format12hToBackend24h(finalMember.breakHours?.start);
            const bEnd = format12hToBackend24h(finalMember.breakHours?.end);
            trendApi.business
              .updateStaffSchedule(remoteId, {
                schedule: schedulePayload,
                breaks: bStart && bEnd ? [[bStart, bEnd]] : [],
              })
              .catch(() => {});
          }
        }
      }
    } catch {
      // Keep local member if offline
    }

    setStaff((prev) => [finalMember, ...prev.filter((item) => item.id !== finalMember.id && item.id !== id)]);
    syncMemberToStore(finalMember);
    return finalMember;
  }, []);

  const updateStaff = useCallback((id: string, updates: Partial<StaffMember>) => {
    let updatedSnapshot: StaffMember | null = null;
    setStaff((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        const photoUri = updates.photoUri !== undefined ? updates.photoUri : (updates.avatarUri ?? item.photoUri);
        const roles = updates.roles ?? (updates.role ? [updates.role] : item.roles);
        const role = updates.role ?? (roles && roles.length > 0 ? roles[0] : item.role);
        const experienceYears = updates.experienceYears ?? updates.yearsExperience ?? item.experienceYears;

        updatedSnapshot = {
          ...item,
          ...updates,
          photoUri,
          avatarUri: photoUri,
          roles,
          role,
          experienceYears,
          yearsExperience: experienceYears,
        };
        return updatedSnapshot;
      })
    );
    getAuthToken('business')
      .then((token) => {
        if (!token) return null;
        const payload: Record<string, any> = {};
        if (updates.name) payload.name = updates.name;
        if (updates.role || (updates.roles && updates.roles[0])) {
          payload.title = updates.role || updates.roles?.[0];
        }
        if ((updates as any).phone) payload.phone = (updates as any).phone;
        const ops: Promise<any>[] = [];
        if (Object.keys(payload).length > 0) {
          ops.push(trendApi.business.updateStaff(id, payload));
        }
        if (updates.workHours !== undefined || updates.workDays !== undefined || updates.breakHours !== undefined) {
          const wh = updates.workHours ?? updatedSnapshot?.workHours;
          const wd = updates.workDays ?? updatedSnapshot?.workDays;
          const bh = updates.breakHours !== undefined ? updates.breakHours : updatedSnapshot?.breakHours;
          const start24 = format12hToBackend24h(wh?.start) || '08:00';
          const end24 = format12hToBackend24h(wh?.end) || '20:00';
          const days = wd && wd.length > 0 ? wd : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
          const schedulePayload: Record<string, [string, string]> = {};
          days.forEach((d) => {
            const key = FULL_TO_DAY_KEY[d] || d.slice(0, 3).toLowerCase();
            schedulePayload[key] = [start24, end24];
          });
          const bStart = format12hToBackend24h(bh?.start);
          const bEnd = format12hToBackend24h(bh?.end);
          ops.push(
            trendApi.business.updateStaffSchedule(id, {
              schedule: schedulePayload,
              breaks: bStart && bEnd ? [[bStart, bEnd]] : [],
            })
          );
        }
        return ops.length > 0 ? Promise.all(ops) : null;
      })
      .catch(() => {});
  }, []);

  const removeStaff = useCallback((id: string) => {
    setStaff((prev) => prev.filter((item) => item.id !== id));
    getAuthToken('business')
      .then((token) => (token ? trendApi.business.deleteStaff(id) : null))
      .catch(() => {});
  }, []);

  const removePortfolioPhotos = useCallback((staffId: string, photoIds: string[]) => {
    setStaff((prev) =>
      prev.map((item) => {
        if (item.id !== staffId) return item;
        const currentPortfolio = item.portfolio || [];
        const updatedPortfolio = currentPortfolio.filter((p) => !photoIds.includes(p.id));
        return {
          ...item,
          portfolio: updatedPortfolio,
        };
      })
    );
  }, []);

  const value = useMemo<StaffContextType>(
    () => ({
      staff,
      ownerIsProvider,
      addStaff,
      updateStaff,
      removeStaff,
      removePortfolioPhotos,
      setOwnerIsProvider,
      refreshStaff,
    }),
    [staff, ownerIsProvider, addStaff, updateStaff, removeStaff, removePortfolioPhotos, refreshStaff]
  );

  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
};

/**
 * deleteStaffPhotos Stub
 * TODO (Backend): Connect to real backend photo deletion API
 */
export async function deleteStaffPhotos(
  _staffId: string,
  _photoIds: string[]
): Promise<void> {
  // Mock network delay (800-1200ms per spec)
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

/**
 * useStaffStore Hook
 * Provides direct access to the app-level staff store.
 */
export function useStaffStore(): StaffContextType {
  const context = useContext(StaffContext);
  if (!context) {
    throw new Error('useStaffStore must be used within a StaffProvider');
  }
  return context;
}

export const useStaffContext = useStaffStore;

/**
 * useStaffMember Hook
 * Reads a single member from the staff store by id.
 */
export function useStaffMember(id: string | undefined): StaffMember | undefined {
  const { staff } = useStaffStore();
  return useMemo(() => {
    if (!id) return undefined;
    return staff.find((m) => m.id === id);
  }, [staff, id]);
}

/**
 * useStaffLoading Stub
 * TODO (Backend): Connect to real backend staff fetching lifecycle
 */
export function useStaffLoading(): boolean {
  return false;
}

