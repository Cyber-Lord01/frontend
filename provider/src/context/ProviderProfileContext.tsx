import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { trendApi, getAuthToken } from '../api/trendApi';
import { normalizeImageUrl } from '../../../src/utils/imageUrl';

export const PROFILE_STORAGE_KEY = '@trend_provider_profile_data';

export interface ProviderProfileState {
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerRole: string;
  ownerPhoto: string | null;
  unreadNotificationsCount: number;
  pushNotificationsEnabled: boolean;
  emailNotificationsEnabled: boolean;
  nameChangedAt: number | null; // Timestamp in milliseconds
  isNameLocked: boolean;
  nameChangeLockDaysRemaining: number;
  updateOwnerName: (newName: string) => Promise<{ success: boolean; error?: string }>;
  updateOwnerPhoto: (uri: string) => Promise<void>;
  updateOwnerPhone: (newPhone: string) => Promise<void>;
  updateOwnerEmail: (newEmail: string) => Promise<void>;
  updateNotificationSettings: (push: boolean, email: boolean) => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearProfile: () => Promise<void>;
}

const SIX_MONTHS_MS = 180 * 24 * 60 * 60 * 1000;

// Clean production defaults (hydrated from live /api/auth/me)
const defaultProfile = {
  ownerName: '',
  ownerEmail: '',
  ownerPhone: '',
  ownerRole: 'Business Owner',
  ownerPhoto: null as string | null,
  unreadNotificationsCount: 0,
  pushNotificationsEnabled: true,
  emailNotificationsEnabled: true,
  nameChangedAt: null as number | null,
};

const ProviderProfileContext = createContext<ProviderProfileState>({
  ...defaultProfile,
  isNameLocked: false,
  nameChangeLockDaysRemaining: 0,
  updateOwnerName: async () => ({ success: false }),
  updateOwnerPhoto: async () => {},
  updateOwnerPhone: async () => {},
  updateOwnerEmail: async () => {},
  updateNotificationSettings: async () => {},
  refreshProfile: async () => {},
  clearProfile: async () => {},
});

export const ProviderProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ownerName, setOwnerName] = useState<string>(defaultProfile.ownerName);
  const [ownerEmail, setOwnerEmail] = useState<string>(defaultProfile.ownerEmail);
  const [ownerPhone, setOwnerPhone] = useState<string>(defaultProfile.ownerPhone);
  const [ownerRole, setOwnerRole] = useState<string>(defaultProfile.ownerRole);
  const [ownerPhoto, setOwnerPhoto] = useState<string | null>(defaultProfile.ownerPhoto);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(defaultProfile.unreadNotificationsCount);
  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState<boolean>(defaultProfile.pushNotificationsEnabled);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState<boolean>(defaultProfile.emailNotificationsEnabled);
  const [nameChangedAt, setNameChangedAt] = useState<number | null>(defaultProfile.nameChangedAt);

  const pathname = usePathname();
  const lastHydratedTokenRef = useRef<string | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const token = await getAuthToken('business');
      if (!token) return;
      lastHydratedTokenRef.current = token;
      const [meRes, bizRes] = await Promise.all([
        trendApi.auth.me('business').catch(() => ({ ok: false, data: null } as any)),
        trendApi.business.getMe().catch(() => ({ ok: false, data: null } as any)),
      ]);
      const u = (meRes?.ok && meRes?.data) ? meRes.data : {};
      const bz = (bizRes?.ok && bizRes?.data) ? bizRes.data : {};
      const resolvedName = String(u.name || u.full_name || bz.owner_name || bz.name || '').trim();
      const resolvedEmail = String(u.email || bz.email || '').trim();
      const resolvedPhone = String(u.phone || bz.phone || '').trim();
      const rawPhoto =
        String(u.image || u.avatar || u.photo || bz.owner_image || bz.logo || '').trim() ||
        (Array.isArray(bz.photos) && bz.photos[0] ? String(bz.photos[0]) : '') ||
        (Array.isArray(bz.images) && bz.images[0] ? String(bz.images[0]) : '');
      const resolvedPhoto = normalizeImageUrl(rawPhoto, { rejectBlob: true });

      const updates: Record<string, any> = {};
      if (resolvedName) {
        setOwnerName(resolvedName);
        updates.ownerName = resolvedName;
      }
      if (resolvedEmail) {
        setOwnerEmail(resolvedEmail);
        updates.ownerEmail = resolvedEmail;
      }
      if (resolvedPhone) {
        setOwnerPhone(resolvedPhone);
        updates.ownerPhone = resolvedPhone;
      }
      if (resolvedPhoto) {
        setOwnerPhoto(resolvedPhoto);
        updates.ownerPhoto = resolvedPhoto;
      }
      if (u.settings && typeof u.settings === 'object') {
        if (typeof u.settings.push === 'boolean') {
          setPushNotificationsEnabled(u.settings.push);
          updates.pushNotificationsEnabled = u.settings.push;
        }
        if (typeof u.settings.email === 'boolean') {
          setEmailNotificationsEnabled(u.settings.email);
          updates.emailNotificationsEnabled = u.settings.email;
        }
      }
      if (Object.keys(updates).length > 0) {
        const existing = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
        const current = existing ? JSON.parse(existing) : {};
        await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ ...current, ...updates }));
      }
    } catch {
      // Non-fatal offline fallback
    }
  }, []);

  // Load persisted profile & hydrate live from backend /api/auth/me on mount
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.ownerName) setOwnerName(parsed.ownerName);
          if (parsed.ownerEmail) setOwnerEmail(parsed.ownerEmail);
          if (parsed.ownerPhone) setOwnerPhone(parsed.ownerPhone);
          if (parsed.ownerRole) setOwnerRole(parsed.ownerRole);
          if (parsed.ownerPhoto !== undefined) {
            setOwnerPhoto(normalizeImageUrl(parsed.ownerPhoto, { rejectBlob: true }));
          }
          if (typeof parsed.unreadNotificationsCount === 'number') setUnreadNotificationsCount(parsed.unreadNotificationsCount);
          if (typeof parsed.pushNotificationsEnabled === 'boolean') setPushNotificationsEnabled(parsed.pushNotificationsEnabled);
          if (typeof parsed.emailNotificationsEnabled === 'boolean') setEmailNotificationsEnabled(parsed.emailNotificationsEnabled);
          if (parsed.nameChangedAt) setNameChangedAt(parsed.nameChangedAt);
        }
      } catch {
        // Fallback to defaults
      }
      await refreshProfile();
    })();
  }, [refreshProfile]);

  // Re-hydrate automatically after login, signup, account switch, or whenever owner photo/name is still missing
  useEffect(() => {
    let active = true;
    getAuthToken('business')
      .then((token) => {
        if (!active) return;
        if (!token) {
          lastHydratedTokenRef.current = null;
          return;
        }
        const tokenChanged = token !== lastHydratedTokenRef.current;
        if (tokenChanged) {
          setOwnerName('');
          setOwnerPhoto(null);
        }
        if (tokenChanged || !ownerName || !ownerPhoto) {
          refreshProfile();
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname, ownerName, ownerPhoto, refreshProfile]);

  const persistState = useCallback(async (updated: Record<string, any>) => {
    try {
      const existing = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
      const current = existing ? JSON.parse(existing) : {};
      const merged = { ...current, ...updated };
      await AsyncStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(merged));
    } catch (err) {
      // Storage error ignored
    }
  }, []);

  // Compute 6-month lock state
  const { isNameLocked, nameChangeLockDaysRemaining } = useMemo(() => {
    if (!nameChangedAt) {
      return { isNameLocked: false, nameChangeLockDaysRemaining: 0 };
    }
    const elapsed = Date.now() - nameChangedAt;
    if (elapsed < SIX_MONTHS_MS) {
      const remainingMs = SIX_MONTHS_MS - elapsed;
      const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
      return { isNameLocked: true, nameChangeLockDaysRemaining: days };
    }
    return { isNameLocked: false, nameChangeLockDaysRemaining: 0 };
  }, [nameChangedAt]);

  const updateOwnerName = useCallback(
    async (newName: string): Promise<{ success: boolean; error?: string }> => {
      const trimmed = newName.trim();
      if (!trimmed) {
        return { success: false, error: 'Name cannot be empty' };
      }
      // Reserved usernames / existing check (Figma spec: "JohnDoe" or taken names show error)
      const takenUsernames = ['johndoe', 'admin', 'trend', 'kalba'];
      if (takenUsernames.includes(trimmed.toLowerCase()) && trimmed.toLowerCase() !== ownerName.toLowerCase()) {
        return { success: false, error: 'Username already in use' };
      }

      const now = Date.now();
      setOwnerName(trimmed);
      setNameChangedAt(now);
      await persistState({ ownerName: trimmed, nameChangedAt: now });
      try {
        const token = await getAuthToken('business');
        if (token) {
          await trendApi.profile.update({ name: trimmed }, 'business');
        }
      } catch {
        // Local persistence already updated
      }
      return { success: true };
    },
    [ownerName, persistState]
  );

  const updateOwnerPhoto = useCallback(
    async (uri: string) => {
      let finalUri = uri;
      try {
        const token = await getAuthToken('business');
        if (token && uri && !/^https?:\/\//i.test(uri)) {
          const up = await trendApi.uploads.uploadMedia(uri, `owner_${Date.now()}.jpg`, 'image/jpeg', 'business', 'avatar');
          if (up.ok && up.data?.url) {
            finalUri = up.data.url;
          }
        }
        if (token && finalUri) {
          await trendApi.profile.update({ image: finalUri }, 'business');
        }
      } catch {
        // Keep local URI fallback
      }
      setOwnerPhoto(finalUri);
      await persistState({ ownerPhoto: finalUri });
    },
    [persistState]
  );

  const updateOwnerPhone = useCallback(
    async (newPhone: string) => {
      const trimmed = newPhone.trim();
      setOwnerPhone(trimmed);
      await persistState({ ownerPhone: trimmed });
      try {
        const token = await getAuthToken('business');
        if (token && trimmed) {
          await trendApi.profile.update({ phone: trimmed }, 'business');
        }
      } catch {
        // Local persistence already updated
      }
    },
    [persistState]
  );

  const updateOwnerEmail = useCallback(
    async (newEmail: string) => {
      const trimmed = newEmail.trim();
      setOwnerEmail(trimmed);
      await persistState({ ownerEmail: trimmed });
      try {
        const token = await getAuthToken('business');
        if (token && trimmed) {
          await trendApi.profile.update({ email: trimmed }, 'business');
        }
      } catch {
        // Local persistence already updated
      }
    },
    [persistState]
  );

  const updateNotificationSettings = useCallback(
    async (push: boolean, email: boolean) => {
      setPushNotificationsEnabled(push);
      setEmailNotificationsEnabled(email);
      await persistState({
        pushNotificationsEnabled: push,
        emailNotificationsEnabled: email,
      });
      try {
        const token = await getAuthToken('business');
        if (token) {
          await trendApi.settings.updateNotifications({ sms: push, email, push } as any);
        }
      } catch {
        // Local persistence already updated
      }
    },
    [persistState]
  );

  const clearProfile = useCallback(async () => {
    await AsyncStorage.removeItem(PROFILE_STORAGE_KEY);
    setOwnerName(defaultProfile.ownerName);
    setOwnerEmail(defaultProfile.ownerEmail);
    setOwnerPhone(defaultProfile.ownerPhone);
    setOwnerRole(defaultProfile.ownerRole);
    setOwnerPhoto(defaultProfile.ownerPhoto);
    setUnreadNotificationsCount(defaultProfile.unreadNotificationsCount);
    setPushNotificationsEnabled(defaultProfile.pushNotificationsEnabled);
    setEmailNotificationsEnabled(defaultProfile.emailNotificationsEnabled);
    setNameChangedAt(null);
  }, []);

  return (
    <ProviderProfileContext.Provider
      value={{
        ownerName,
        ownerEmail,
        ownerPhone,
        ownerRole,
        ownerPhoto,
        unreadNotificationsCount,
        pushNotificationsEnabled,
        emailNotificationsEnabled,
        nameChangedAt,
        isNameLocked,
        nameChangeLockDaysRemaining,
        updateOwnerName,
        updateOwnerPhoto,
        updateOwnerPhone,
        updateOwnerEmail,
        updateNotificationSettings,
        refreshProfile,
        clearProfile,
      }}
    >
      {children}
    </ProviderProfileContext.Provider>
  );
};

export const useProviderProfile = () => useContext(ProviderProfileContext);
