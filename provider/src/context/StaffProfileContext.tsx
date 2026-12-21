import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { useStaffLoginStore } from './StaffLoginContext';
import { trendApi, getAuthToken } from '../api/trendApi';

/**
 * Dev-only Bio sample toggle and mock data matching Figma Frame.
 * Setting DEV_USE_STAFF_BIO_SAMPLE to true provides the Figma preview values;
 * setting to false provides the default backend stub (empty/null/false).
 */
export const DEV_USE_STAFF_BIO_SAMPLE = true;

export const DEV_SAMPLE_STAFF_BIO = {
  avatar: require('../../assets/images/staff/james_kalba_avatar.png'),
  workHours: '7:30am - 9:30pm',
  staffRole: 'Nail Artist & Barber',
  experience: '5 Years experience',
  workDays: 'Monday, Wednesday, Friday',
  breakTime: '7:30am - 9:30pm',
  isVerified: false,
};

export interface StaffBioData {
  avatar: any | string | null;
  workHours: string | null;
  staffRole: string | null;
  experience: string | null;
  workDays: string | null;
  breakTime: string | null;
  isVerified: boolean;
}

export interface StaffProfileContextType {
  fullName: string;
  loginCode: string;
  bio: StaffBioData;
  setBio: (bio: Partial<StaffBioData>) => void;
  clearStaffProfile: () => void;
}

const defaultEmptyBio: StaffBioData = {
  avatar: null,
  workHours: null,
  staffRole: null,
  experience: null,
  workDays: null,
  breakTime: null,
  isVerified: false,
};

const StaffProfileContext = createContext<StaffProfileContextType | undefined>(undefined);

export const StaffProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { fullName: sessionName, verifiedCode: sessionCode } = useStaffLoginStore();

  const [bio, setBioState] = useState<StaffBioData>(() => {
    if (DEV_USE_STAFF_BIO_SAMPLE) {
      return DEV_SAMPLE_STAFF_BIO;
    }
    return defaultEmptyBio;
  });
  const [remoteName, setRemoteName] = useState<string | null>(null);
  const [remoteCode, setRemoteCode] = useState<string | null>(null);

  // Hydrate live staff profile (schedule, breaks, role, avatar) from GET /api/staff/me
  useEffect(() => {
    let active = true;
    const to12h = (raw?: string | null): string | null => {
      if (!raw || typeof raw !== 'string') return null;
      const t = raw.trim();
      if (/(am|pm)$/i.test(t)) return t.toLowerCase().replace(/\s+/g, '');
      const m = t.match(/^(\d{1,2}):(\d{2})$/);
      if (!m) return t;
      const h = parseInt(m[1], 10);
      if (Number.isNaN(h) || h < 0 || h > 23) return t;
      const period = h >= 12 ? 'pm' : 'am';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${h12}:${m[2]}${period}`;
    };
    const dayFull: Record<string, string> = {
      mon: 'Monday',
      tue: 'Tuesday',
      wed: 'Wednesday',
      thu: 'Thursday',
      fri: 'Friday',
      sat: 'Saturday',
      sun: 'Sunday',
    };

    getAuthToken('staff')
      .then((token) => (token ? trendApi.staff.getMe() : null))
      .then((res) => {
        if (!active || !res?.ok || !res.data) return;
        const staffRow = res.data?.staff || res.data;
        if (!staffRow || typeof staffRow !== 'object') return;

        if (staffRow.name) setRemoteName(String(staffRow.name));
        if (staffRow.login_code) setRemoteCode(String(staffRow.login_code));

        const schedule = staffRow.schedule;
        const days: string[] = [];
        let hoursStr: string | null = null;
        if (schedule && typeof schedule === 'object') {
          Object.entries(schedule).forEach(([k, val]) => {
            const full = dayFull[k.toLowerCase()];
            if (full && Array.isArray(val) && val.length >= 2) {
              days.push(full);
              if (!hoursStr) {
                const s = to12h(String(val[0]));
                const e = to12h(String(val[1]));
                if (s && e) hoursStr = `${s} - ${e}`;
              }
            }
          });
        }

        let breakStr: string | null = null;
        if (Array.isArray(staffRow.breaks) && staffRow.breaks.length > 0 && Array.isArray(staffRow.breaks[0])) {
          const s = to12h(String(staffRow.breaks[0][0]));
          const e = to12h(String(staffRow.breaks[0][1]));
          if (s && e) breakStr = `${s} - ${e}`;
        }

        setBioState((prev) => ({
          ...prev,
          ...(staffRow.image ? { avatar: staffRow.image } : {}),
          ...(staffRow.title ? { staffRole: String(staffRow.title) } : {}),
          ...(hoursStr ? { workHours: hoursStr } : {}),
          ...(days.length > 0 ? { workDays: days.join(', ') } : {}),
          ...(breakStr ? { breakTime: breakStr } : {}),
          isVerified: Boolean(staffRow.onboarded ?? prev.isVerified),
        }));
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [sessionCode]);

  const setBio = useCallback((patch: Partial<StaffBioData>) => {
    setBioState((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearStaffProfile = useCallback(() => {
    setBioState(defaultEmptyBio);
  }, []);

  const fullName = remoteName?.trim() || sessionName?.trim() || 'Staff Member';
  const loginCode = remoteCode?.trim() || sessionCode?.trim() || '1234';

  const value = useMemo(
    () => ({
      fullName,
      loginCode,
      bio,
      setBio,
      clearStaffProfile,
    }),
    [fullName, loginCode, bio, setBio, clearStaffProfile]
  );

  return <StaffProfileContext.Provider value={value}>{children}</StaffProfileContext.Provider>;
};

export function useStaffProfile(): StaffProfileContextType {
  const context = useContext(StaffProfileContext);
  if (!context) {
    throw new Error('useStaffProfile must be used within a StaffProfileProvider');
  }
  return context;
}

export default StaffProfileContext;

