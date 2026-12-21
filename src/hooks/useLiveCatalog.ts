import { useState, useEffect, useCallback, useMemo } from 'react';
import { trendApi, extractArray } from '../api/trendApi';
import type { SalonItem } from '../screens/home/mockSalons';
import { useUserGeo, haversineKm, formatDistanceKm, GeoCoords } from './useUserGeo';
import { useSilentSync } from './useSilentSync';
import { formatDisplayLocation } from '../utils/locationFormatter';

export interface LiveBackendService {
  id: string;
  business_id: string;
  owner_id?: string;
  business_name?: string;
  business_description?: string;
  business_address?: string;
  business_city?: string;
  business_lat?: number | null;
  business_lng?: number | null;
  business_phone?: string;
  business_logo?: string;
  business_photos?: string[];
  business_amenities?: string[];
  business_gender?: string;
  business_hours?: Record<string, any>;
  business_is_open?: boolean;
  business_verified?: boolean;
  category?: string;
  name: string;
  description?: string;
  service_time_details?: string;
  maintenance?: string;
  audience?: string;
  style_types?: string;
  price: number;
  duration: number;
  kind?: string;
  images: string[];
  rating?: number | null;
  reviews_count?: number;
}

export interface LiveFeedCard {
  id: string;
  serviceId: string;
  businessId: string;
  salonName: string;
  image: string;
  images: string[];
  title: string;
  description: string;
  price: number;
  rating?: number;
  reviewsCount: number;
  audience: string;
  providerLocation: string;
  location: string;
  duration: string;
  category: string;
  kind: string;
  onPress: () => void;
}

let cachedServices: LiveBackendService[] = [];
let cachedBusinesses: any[] = [];
let cachedAt = 0;
const CACHE_TTL_MS = 5_000;

export function formatNaira(n: number): string {
  return `₦${Math.round(Number(n || 0)).toLocaleString()}`;
}

export function formatDuration(mins: number): string {
  const m = Number(mins || 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem === 0 ? `${h}hr` : `${h}hr ${rem}min`;
  }
  return `${m} min`;
}

function formatHour12(raw: string): string {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return s;
  let h = parseInt(m[1], 10);
  const mins = parseInt(m[2], 10);
  const suffix = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return mins > 0 ? `${h}:${String(mins).padStart(2, '0')}${suffix}` : `${h}${suffix}`;
}

function parseHoursSummary(hours: Record<string, any> | undefined): {
  workDays: string;
  workTime: string;
  openingTime: string;
  closingTime: string;
} {
  if (!hours || typeof hours !== 'object' || Object.keys(hours).length === 0) {
    return {
      workDays: '',
      workTime: '',
      openingTime: '',
      closingTime: '',
    };
  }
  const days = Object.keys(hours).filter((k) => {
    const val = hours[k];
    if (!val) return false;
    if (Array.isArray(val)) return val.length >= 2 && Boolean(val[0]) && Boolean(val[1]);
    if (typeof val === 'object') return val.closed !== true && val.enabled !== false;
    return Boolean(val);
  });
  const first = days.length > 0 ? hours[days[0]] : null;
  const openRaw =
    (Array.isArray(first) && first[0]) ||
    (typeof first === 'object' && (first?.open || first?.start || first?.from)) ||
    (typeof hours.open === 'string' ? hours.open : '') ||
    '';
  const closeRaw =
    (Array.isArray(first) && first[1]) ||
    (typeof first === 'object' && (first?.close || first?.end || first?.to)) ||
    (typeof hours.close === 'string' ? hours.close : '') ||
    '';
  const open = openRaw ? formatHour12(String(openRaw)) : '';
  const close = closeRaw ? formatHour12(String(closeRaw)) : '';
  const cap = (d: string) => (d ? d.charAt(0).toUpperCase() + d.slice(1, 3).toLowerCase() : '');
  const workDays =
    days.length > 1
      ? `${cap(days[0])} - ${cap(days[days.length - 1])}`
      : days.length === 1
        ? cap(days[0])
        : '';
  const workTime = open && close ? `${open} - ${close}` : '';
  return { workDays, workTime, openingTime: open, closingTime: close };
}

function normalizeServiceRow(row: any): LiveBackendService {
  let images: string[] = [];
  if (Array.isArray(row.images)) {
    images = row.images.filter((u: any) => typeof u === 'string' && u.length > 0);
  } else if (typeof row.images === 'string') {
    try {
      const parsed = JSON.parse(row.images);
      if (Array.isArray(parsed)) images = parsed.filter((u: any) => typeof u === 'string' && u.length > 0);
    } catch {}
  }

  let businessPhotos: string[] = [];
  if (Array.isArray(row.business_photos)) {
    businessPhotos = row.business_photos.filter((u: any) => typeof u === 'string' && u.length > 0);
  } else if (typeof row.business_photos === 'string') {
    try {
      const parsed = JSON.parse(row.business_photos);
      if (Array.isArray(parsed)) businessPhotos = parsed.filter((u: any) => typeof u === 'string' && u.length > 0);
    } catch {}
  }

  let amenities: string[] = [];
  if (Array.isArray(row.business_amenities)) {
    amenities = row.business_amenities.filter((a: any) => typeof a === 'string' && a.trim().length > 0);
  } else if (typeof row.business_amenities === 'string') {
    amenities = row.business_amenities
      .split(',')
      .map((a: string) => a.trim())
      .filter(Boolean);
  }

  let hoursObj: Record<string, any> = {};
  if (row.business_hours && typeof row.business_hours === 'object') {
    hoursObj = row.business_hours;
  } else if (typeof row.business_hours === 'string') {
    try {
      hoursObj = JSON.parse(row.business_hours) || {};
    } catch {}
  }

  return {
    id: String(row.id || ''),
    business_id: String(row.business_id || row.id || ''),
    owner_id: row.owner_id ? String(row.owner_id) : undefined,
    business_name: row.business_name || 'TREND Salon',
    business_description: row.business_description || '',
    business_address: row.business_address || row.address || '',
    business_city: row.business_city || row.city || '',
    business_lat: row.business_lat != null ? Number(row.business_lat) : row.lat != null ? Number(row.lat) : null,
    business_lng: row.business_lng != null ? Number(row.business_lng) : row.lng != null ? Number(row.lng) : null,
    business_phone: row.business_phone || '',
    business_logo: row.business_logo || '',
    business_photos: businessPhotos,
    business_amenities: amenities,
    business_gender: row.business_gender || 'Unisex',
    business_hours: hoursObj,
    business_is_open:
      row.business_is_open === undefined
        ? true
        : row.business_is_open !== false && row.business_is_open !== 0,
    business_verified: Boolean(row.business_verified),
    category: row.category || 'Hair',
    name: row.name || 'Service',
    description: row.description || '',
    service_time_details: row.service_time_details || '',
    maintenance: row.maintenance || '',
    audience: row.audience || '',
    style_types: row.style_types || '',
    price: Number(row.price || 0),
    duration: Number(row.duration || 60),
    kind: row.kind || 'service',
    images,
    rating: row.rating !== undefined && row.rating !== null ? Number(row.rating) : null,
    reviews_count: Number(row.reviews_count || 0),
  };
}

export function mapServicesToFeedCards(services: LiveBackendService[]): LiveFeedCard[] {
  return services
    .filter((s) => String(s.kind || 'service').toLowerCase() !== 'package')
    .map((s) => {
      const rawLocation = [s.business_address, s.business_city].filter(Boolean).join(', ');
      const location = rawLocation ? formatDisplayLocation(rawLocation) : 'Nigeria';
      const primaryImage = s.images[0] || s.business_photos?.[0] || s.business_logo || '';
      return {
        id: s.id,
        serviceId: s.id,
        businessId: s.business_id,
        salonName: s.business_name || 'TREND Salon',
        image: primaryImage,
        images: s.images.length > 0 ? s.images : s.business_photos || [],
        title: s.name,
        description: s.description || '',
        price: s.price,
        rating: s.rating ?? undefined,
        reviewsCount: Number(s.reviews_count || 0),
        audience: s.audience || s.business_gender || 'Unisex',
        providerLocation: location,
        location,
        duration: formatDuration(s.duration),
        category: s.category || 'Hair',
        kind: s.kind || 'service',
        onPress: () => {},
      };
    });
}

export function mapServicesToSalons(
  services: LiveBackendService[],
  userCoords?: GeoCoords | null
): SalonItem[] {
  const byBiz = new Map<string, LiveBackendService[]>();
  for (const s of services) {
    const key = s.business_id || s.id;
    const list = byBiz.get(key) || [];
    list.push(s);
    byBiz.set(key, list);
  }

  const salons: SalonItem[] = [];
  byBiz.forEach((bizServices, bizId) => {
    const first = bizServices[0];
    const prices = bizServices.map((s) => s.price).filter((p) => p > 0);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : minPrice;
    // Strict 2-pipe separation: Salon listing cards show ONLY salon interior/exterior photos
    // (never service/haircut/nail images, which belong strictly to service cards & portfolio).
    const salonPhotos = Array.from(new Set((first.business_photos || []).filter(Boolean)));
    const images = salonPhotos.length > 0
      ? salonPhotos
      : [first.business_logo || ''].filter(Boolean);
    const categories = Array.from(
      new Set(bizServices.map((s) => s.category || 'Hair').filter(Boolean))
    );
    const rated = bizServices.map((s) => s.rating).filter((r): r is number => r !== null && r !== undefined);
    const avgRating = rated.length
      ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10
      : 0;
    const totalReviews = bizServices.reduce((sum, s) => sum + Number(s.reviews_count || 0), 0);
    const rawLocation = [first.business_address, first.business_city].filter(Boolean).join(', ');
    const location = rawLocation ? formatDisplayLocation(rawLocation) : 'Nigeria';
    const hoursInfo = parseHoursSummary(first.business_hours);
    const rawGender = (first.business_gender || 'unisex').toLowerCase();
    const normalizedGender: 'male' | 'female' | 'unisex' =
      rawGender.includes('male') && !rawGender.includes('female')
        ? 'male'
        : rawGender.includes('female') && !rawGender.includes('male')
          ? 'female'
          : 'unisex';

    const salonLat = first.business_lat ?? null;
    const salonLng = first.business_lng ?? null;
    const realKm =
      userCoords && salonLat != null && salonLng != null
        ? haversineKm(userCoords.lat, userCoords.lng, salonLat, salonLng)
        : null;

    salons.push({
      id: bizId,
      ownerId: first.owner_id,
      name: first.business_name || 'TREND Salon',
      rating: avgRating,
      reviews: totalReviews,
      distance: realKm !== null ? formatDistanceKm(realKm) : first.business_city || '',
      numericDistance: realKm !== null ? realKm : 999,
      isOpen: first.business_is_open !== false,
      location,
      time: hoursInfo.workTime,
      workDays: hoursInfo.workDays,
      workTime: hoursInfo.workTime,
      priceFrom: formatNaira(minPrice),
      priceTo: formatNaira(maxPrice),
      numericMinPrice: minPrice,
      numericMaxPrice: maxPrice,
      // Promo pill is strictly for real discounts/promos (never a service name)
      promoText: '',
      isVerified: Boolean(first.business_verified),
      amenities: first.business_amenities || [],
      gender: normalizedGender,
      openingTime: hoursInfo.openingTime,
      closingTime: hoursInfo.closingTime,
      images,
      categories,
      lat: salonLat,
      lng: salonLng,
    });
  });

  if (userCoords) {
    salons.sort((a, b) => a.numericDistance - b.numericDistance);
  }

  return salons;
}

export function invalidateLiveCatalogCache() {
  cachedServices = [];
  cachedBusinesses = [];
  cachedAt = 0;
}

export function useLiveCatalog(query?: { category?: string; business_id?: string; q?: string }) {
  const { coords: userCoords } = useUserGeo();
  const hasFilter = Boolean(query?.category || query?.business_id || query?.q);
  const [services, setServices] = useState<LiveBackendService[]>(() =>
    !hasFilter && cachedServices.length > 0 ? cachedServices : []
  );
  const [businesses, setBusinesses] = useState<any[]>(() =>
    !hasFilter && cachedBusinesses.length > 0 ? cachedBusinesses : []
  );
  const [isLoading, setIsLoading] = useState(true);

  const fetchCatalog = useCallback(async () => {
    if (!hasFilter && cachedServices.length > 0 && Date.now() - cachedAt < CACHE_TTL_MS) {
      setServices(cachedServices);
      setBusinesses(cachedBusinesses);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [svcRes, bizRes] = await Promise.all([
        trendApi.services.list(query),
        trendApi.businesses.list(query?.q ? { q: query.q } : undefined).catch(() => ({ ok: false, data: null } as any)),
      ]);
      if (svcRes.ok && svcRes.data) {
        const rows = extractArray<any>(svcRes.data, ['services']).map(normalizeServiceRow);
        if (!hasFilter) {
          cachedServices = rows;
          cachedAt = Date.now();
        }
        setServices(rows);
      }
      if (bizRes?.ok && bizRes?.data) {
        const bizRows = extractArray<any>(bizRes.data, ['businesses', 'salons']);
        if (!hasFilter) {
          cachedBusinesses = bizRows;
        }
        setBusinesses(bizRows);
      }
    } catch {
      // Keep graceful empty state
    } finally {
      setIsLoading(false);
    }
  }, [hasFilter, query?.category, query?.business_id, query?.q]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  // Silent background sync (Stale-While-Revalidate): refreshes services & salons every 30s
  // and immediately on tab return with ZERO skeleton flash.
  const silentSyncCatalog = useCallback(async () => {
    try {
      const [svcRes, bizRes] = await Promise.all([
        trendApi.services.list(query),
        trendApi.businesses.list(query?.q ? { q: query.q } : undefined).catch(() => ({ ok: false, data: null } as any)),
      ]);
      if (svcRes.ok && svcRes.data) {
        const rows = extractArray<any>(svcRes.data, ['services']).map(normalizeServiceRow);
        if (!hasFilter) {
          cachedServices = rows;
          cachedAt = Date.now();
        }
        setServices(rows);
      }
      if (bizRes?.ok && bizRes?.data) {
        const bizRows = extractArray<any>(bizRes.data, ['businesses', 'salons']);
        if (!hasFilter) {
          cachedBusinesses = bizRows;
        }
        setBusinesses(bizRows);
      }
    } catch {}
  }, [hasFilter, query?.category, query?.business_id, query?.q]);

  useSilentSync(silentSyncCatalog, 30_000);

  const feedCards = useMemo(() => mapServicesToFeedCards(services), [services]);
  const salons = useMemo(() => {
    const fromServices = mapServicesToSalons(services, userCoords);
    if (!businesses || businesses.length === 0) return fromServices;
    const existingIds = new Set(fromServices.map((s) => s.id));
    const extras: typeof fromServices = [];
    for (const b of businesses) {
      const id = String(b.id || '');
      if (!id || existingIds.has(id)) continue;
      const loc = [b.address, b.city].filter(Boolean).join(', ') || 'Nigeria';
      const photos: string[] = Array.isArray(b.photos)
        ? b.photos.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
        : [];
      if (photos.length === 0 && typeof b.logo === 'string' && b.logo.trim()) {
        photos.push(b.logo.trim());
      }
      const coords =
        b.lat != null && b.lng != null && Number.isFinite(Number(b.lat)) && Number.isFinite(Number(b.lng))
          ? { lat: Number(b.lat), lng: Number(b.lng) }
          : null;
      const distKm =
        coords && userCoords ? haversineKm(userCoords.lat, userCoords.lng, coords.lat, coords.lng) : null;
      extras.push({
        id,
        name: b.name || 'TREND Salon',
        location: loc,
        rating: Number(b.rating || 0),
        reviews: Number(b.reviews_count || 0),
        startingPrice: Number(b.min_price || 0),
        images: photos,
        isVerified: Boolean(b.verified_badge),
        isOpen: b.is_open !== false && b.is_open !== 0,
        hoursLabel: 'Open',
        gender: String(b.gender || 'unisex').toLowerCase() as any,
        amenities: Array.isArray(b.amenities) ? b.amenities : [],
        categories: b.category ? [String(b.category)] : [],
        services: [],
        promoLabel: null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        distanceKm: distKm,
        distanceLabel: distKm !== null ? `${distKm < 10 ? distKm.toFixed(1) : Math.round(distKm)} km` : undefined,
      } as any);
    }
    return [...fromServices, ...extras];
  }, [services, businesses, userCoords]);

  return {
    services,
    feedCards,
    salons,
    userCoords,
    isLoading,
    refresh: fetchCatalog,
  };
}
