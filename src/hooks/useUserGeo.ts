import { useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

export interface GeoCoords {
  lat: number;
  lng: number;
}

let cachedCoords: GeoCoords | null = null;
let geoRequested = false;
const geoListeners = new Set<(coords: GeoCoords | null) => void>();

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function formatDistanceKm(km: number | null | undefined): string {
  if (km == null || !Number.isFinite(km) || km < 0) return '';
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))}m`;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

export function openGoogleMapsDirections(
  lat?: number | null,
  lng?: number | null,
  address?: string
): void {
  const dest =
    lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat},${lng}`
      : encodeURIComponent(address || 'Abuja, Nigeria');
  const url = `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    Linking.openURL(url).catch(() => {});
  }
}

export function requestUserGeo(
  options?: { highAccuracy?: boolean }
): Promise<{ coords: GeoCoords | null; error?: string }> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      resolve({ coords: cachedCoords, error: 'Location is not supported in this browser.' });
      return;
    }

    const attempt = (enableHighAccuracy: boolean, timeout: number) => {
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const next: GeoCoords = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            };
            cachedCoords = next;
            geoListeners.forEach((fn) => fn(next));
            resolve({ coords: next });
          },
          (err) => {
            // If high accuracy timed out or failed (not permission denied), retry fast network fix
            if (enableHighAccuracy && err && err.code !== 1) {
              attempt(false, 8000);
              return;
            }
            const msg =
              err?.code === 1
                ? 'Location permission denied. Enable location in browser settings to see your position.'
                : 'Unable to determine your live location right now.';
            resolve({ coords: cachedCoords, error: msg });
          },
          { enableHighAccuracy, timeout, maximumAge: enableHighAccuracy ? 15000 : 120000 }
        );
      } catch {
        resolve({ coords: cachedCoords, error: 'Location unavailable in this browser.' });
      }
    };

    attempt(options?.highAccuracy ?? true, 9000);
  });
}

export function useUserGeo(): {
  coords: GeoCoords | null;
  locating: boolean;
  locationError: string | null;
  requestLocation: () => Promise<{ coords: GeoCoords | null; error?: string }>;
} {
  const [coords, setCoords] = useState<GeoCoords | null>(cachedCoords);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    const listener = (next: GeoCoords | null) => setCoords(next);
    geoListeners.add(listener);

    if (cachedCoords) {
      setCoords(cachedCoords);
    } else if (!geoRequested && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      geoRequested = true;
      requestUserGeo({ highAccuracy: false }).catch(() => {});
    }

    return () => {
      geoListeners.delete(listener);
    };
  }, []);

  const requestLocation = async () => {
    setLocating(true);
    setLocationError(null);
    const result = await requestUserGeo({ highAccuracy: true });
    setLocating(false);
    if (result.error && !result.coords) {
      setLocationError(result.error);
    }
    return result;
  };

  return { coords, locating, locationError, requestLocation };
}
