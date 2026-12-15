import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { DEV_SAMPLE_WORK_PHOTOS } from '../constants/postWork.config';
import { loadFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/providerStorage';
import { trendApi, getAuthToken } from '../api/trendApi';
import { businessStore } from '../store/businessStore';

export interface WorkPhoto {
  id: string;
  uri: any; // string URI from picker / Cloudinary URL or require() asset source
  isNew?: boolean;
  isFlagged?: boolean;
  flaggedNotice?: string;
}

const INITIAL_DEV_PHOTOS: WorkPhoto[] = [];

export interface WorkPhotosContextType {
  photos: WorkPhoto[];
  pendingPreviewUri: string | null;
  setPendingPreviewUri: (uri: string | null) => void;
  refreshWorkPhotos: () => Promise<void>;
  uploadWorkPhoto: (uri: string) => Promise<WorkPhoto>;
  deleteWorkPhotos: (ids: string[]) => Promise<void>;
  clearNewStatus: (id: string) => void;
}

const WorkPhotosContext = createContext<WorkPhotosContextType | null>(null);

const isRemoteUrl = (uri: any): uri is string =>
  typeof uri === 'string' && /^https?:\/\//i.test(uri);

export const WorkPhotosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Store starts empty by default; preloads 4 sample photos only if DEV_SAMPLE_WORK_PHOTOS === true
  const [photos, setPhotos] = useState<WorkPhoto[]>(() => {
    return DEV_SAMPLE_WORK_PHOTOS ? INITIAL_DEV_PHOTOS : [];
  });
  const [pendingPreviewUri, setPendingPreviewUri] = useState<string | null>(null);
  const photosRef = useRef<WorkPhoto[]>(photos);
  photosRef.current = photos;

  const syncBusinessStore = useCallback((list: WorkPhoto[]) => {
    const urls = list.map((p) => p.uri).filter((u): u is string => typeof u === 'string' && u.length > 0);
    businessStore.updateProfile({
      photos: urls,
      photosCount: urls.length,
    });
  }, []);

  const refreshWorkPhotos = useCallback(async () => {
    try {
      const token = await getAuthToken('business');
      if (!token) return;
      const res = await trendApi.business.getMe('business');
      if (!res.ok || !res.data) return;

      const biz = res.data?.business || res.data;
      const rawPhotos: string[] = Array.isArray(biz?.photos)
        ? biz.photos.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
        : [];

      if (rawPhotos.length === 0) return;

      const remoteMapped: WorkPhoto[] = rawPhotos.map((url, idx) => ({
        id: `biz-photo-${idx}-${encodeURIComponent(url.slice(-24))}`,
        uri: url,
        isNew: false,
      }));

      setPhotos((prev) => {
        const flaggedByUrl = new Map<string, { isFlagged?: boolean; flaggedNotice?: string }>();
        prev.forEach((p) => {
          if (typeof p.uri === 'string' && p.isFlagged) {
            flaggedByUrl.set(p.uri, { isFlagged: true, flaggedNotice: p.flaggedNotice });
          }
        });
        const remoteWithFlags = remoteMapped.map((m) => {
          const fl = flaggedByUrl.get(m.uri);
          return fl ? { ...m, ...fl } : m;
        });
        const remoteUrlSet = new Set(rawPhotos);
        // Preserve any unsynced local-only photos (e.g. uploaded while offline)
        const unsyncedLocal = prev.filter(
          (p) => typeof p.uri === 'string' && !isRemoteUrl(p.uri) && !remoteUrlSet.has(p.uri)
        );
        const merged = [...unsyncedLocal, ...remoteWithFlags];
        syncBusinessStore(merged);
        return merged;
      });
    } catch {
      // Keep local photos intact if offline
    }
  }, [syncBusinessStore]);

  // Hydrate work photos from local storage and live backend on mount
  useEffect(() => {
    let isMounted = true;
    loadFromStorage<WorkPhoto[] | null>(STORAGE_KEYS.WORK_PHOTOS, null).then((saved) => {
      if (isMounted && saved && saved.length > 0) {
        const cleaned = DEV_SAMPLE_WORK_PHOTOS
          ? saved
          : saved.filter((p) => !String(p.id || '').startsWith('sample-'));
        setPhotos(cleaned);
      }
      if (isMounted) {
        refreshWorkPhotos();
      }
    });
    return () => {
      isMounted = false;
    };
  }, [refreshWorkPhotos]);

  // Persist work photos on updates
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.WORK_PHOTOS, photos);
  }, [photos]);

  // Upload work photo via Cloudinary /api/uploads + persist to PUT /api/business/me (photos)
  const uploadWorkPhoto = useCallback(
    async (uri: string): Promise<WorkPhoto> => {
      let finalUri = uri;
      let isFlagged = false;
      let flaggedNotice: string | undefined;

      try {
        const token = await getAuthToken('business');
        if (token) {
          let up = await trendApi.uploads.uploadMedia(
            uri,
            `work_${Date.now()}.jpg`,
            'image/jpeg',
            'business',
            'portfolio_photo',
            { suppressNotice: true }
          );
          if (!up.ok && up.status === 0) {
            await new Promise((r) => setTimeout(r, 700));
            up = await trendApi.uploads.uploadMedia(
              uri,
              `work_${Date.now()}.jpg`,
              'image/jpeg',
              'business',
              'portfolio_photo',
              { suppressNotice: true }
            );
          }
          const uploadedUrl = up.data?.url || up.data?.secure_url;
          if (up.ok && uploadedUrl) {
            finalUri = uploadedUrl;
            isFlagged = Boolean(
              up.data?.flagged || up.data?.moderation_status === 'pending_review'
            );
            flaggedNotice = isFlagged ? up.data?.notice : undefined;

            // Fetch latest remote photos to avoid overwriting photos uploaded from other sessions
            let existingRemote: string[] = photosRef.current
              .map((p) => p.uri)
              .filter(isRemoteUrl);
            const meRes = await trendApi.business.getMe('business').catch(() => null);
            const biz = meRes?.data?.business || meRes?.data;
            if (meRes?.ok && Array.isArray(biz?.photos)) {
              existingRemote = biz.photos.filter(isRemoteUrl);
            }

            const nextRemote = [
              uploadedUrl,
              ...existingRemote.filter((u) => u !== uploadedUrl),
            ];
            await trendApi.business.updateMe({ photos: nextRemote }).catch(() => null);
          }
        } else {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      } catch {
        // Keep local upload resilient if offline
      }

      const newPhoto: WorkPhoto = {
        id: `work-photo-${Date.now()}`,
        uri: finalUri,
        isNew: !isFlagged,
        isFlagged,
        flaggedNotice,
      };

      setPhotos((prev) => {
        const next = [newPhoto, ...prev.filter((p) => p.uri !== finalUri)];
        syncBusinessStore(next);
        return next;
      });
      return newPhoto;
    },
    [syncBusinessStore]
  );

  // Delete work photos locally and sync remaining list to PUT /api/business/me (photos)
  const deleteWorkPhotos = useCallback(
    async (ids: string[]): Promise<void> => {
      const idSet = new Set(ids);
      const remaining = photosRef.current.filter((p) => !idSet.has(p.id));

      try {
        const token = await getAuthToken('business');
        if (token) {
          const remainingRemote = remaining.map((p) => p.uri).filter(isRemoteUrl);
          await trendApi.business.updateMe({ photos: remainingRemote }).catch(() => null);
        } else {
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      } catch {
        // Keep local deletion resilient if offline
      }

      setPhotos(remaining);
      syncBusinessStore(remaining);
    },
    [syncBusinessStore]
  );

  // Clear new badge status
  const clearNewStatus = useCallback((id: string) => {
    setPhotos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isNew: false } : p))
    );
  }, []);

  const value = useMemo(
    () => ({
      photos,
      pendingPreviewUri,
      setPendingPreviewUri,
      refreshWorkPhotos,
      uploadWorkPhoto,
      deleteWorkPhotos,
      clearNewStatus,
    }),
    [
      photos,
      pendingPreviewUri,
      refreshWorkPhotos,
      uploadWorkPhoto,
      deleteWorkPhotos,
      clearNewStatus,
    ]
  );

  return (
    <WorkPhotosContext.Provider value={value}>
      {children}
    </WorkPhotosContext.Provider>
  );
};

export const useWorkPhotos = (): WorkPhotosContextType => {
  const context = useContext(WorkPhotosContext);
  if (!context) {
    throw new Error('useWorkPhotos must be used within a WorkPhotosProvider');
  }
  return context;
};
