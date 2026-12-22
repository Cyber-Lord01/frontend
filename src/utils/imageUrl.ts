/**
 * Centralized Image URL Normalization & Error Diagnostics Utility for TREND.
 *
 * Handles all backend/Cloudinary/local asset shapes consistently across
 * Customer, Business Owner, Staff, and Web/Native environments.
 */

const DEFAULT_API_ORIGIN = 'https://backend.trend-api.workers.dev';

export type ImageCategory =
  | 'avatar'
  | 'salon'
  | 'service'
  | 'portfolio'
  | 'chat'
  | 'receipt'
  | 'banner'
  | 'general';

export interface ImageErrorEvent {
  category: ImageCategory;
  source: string;
  screen?: string;
  error?: string;
  timestamp: number;
}

const MAX_DIAGNOSTIC_EVENTS = 100;
const diagnosticLog: ImageErrorEvent[] = [];

/**
 * Strips sensitive query parameters (tokens, signatures, keys) before logging.
 */
export function sanitizeUrlForLog(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const sensitive = ['token', 'auth', 'key', 'signature', 'sig', 'secret', 'password'];
    sensitive.forEach((k) => u.searchParams.delete(k));
    return u.toString();
  } catch {
    return String(rawUrl || '').slice(0, 160);
  }
}

export function reportImageError(event: Omit<ImageErrorEvent, 'timestamp'>): void {
  const entry: ImageErrorEvent = {
    category: event.category || 'general',
    source: sanitizeUrlForLog(event.source),
    screen: event.screen,
    error: event.error,
    timestamp: Date.now(),
  };
  diagnosticLog.push(entry);
  if (diagnosticLog.length > MAX_DIAGNOSTIC_EVENTS) {
    diagnosticLog.shift();
  }
  if (typeof window !== 'undefined') {
    (window as any).__trendImageDiagnostics = diagnosticLog;
  }
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(
      `[SmartImage:${entry.category}${entry.screen ? `:${entry.screen}` : ''}] Failed to load:`,
      entry.source,
      entry.error || ''
    );
  }
}

export function getImageDiagnostics(): ImageErrorEvent[] {
  return [...diagnosticLog];
}

export interface NormalizeImageOptions {
  /** Reject ephemeral browser blob: URLs (e.g. when hydrating from persistent storage). */
  rejectBlob?: boolean;
  /** Optional API origin for backend-relative paths like `/uploads/...`. */
  apiOrigin?: string;
}

const IMAGE_OBJECT_KEYS = [
  'uri',
  'url',
  'secure_url',
  'image',
  'imageUrl',
  'image_url',
  'avatar',
  'avatarUrl',
  'avatar_url',
  'photo',
  'photoUrl',
  'photo_url',
  'profileImage',
  'profile_image',
  'profilePicture',
  'profile_picture',
] as const;

const INVALID_LITERALS = new Set([
  'null',
  'undefined',
  'none',
  'n/a',
  'false',
  '[object object]',
]);

/**
 * Normalizes a raw image input (URL string, RN `{ uri }`, backend object, or array)
 * into a safe canonical URL string, or `null` if invalid/empty.
 */
export function normalizeImageUrl(
  input: unknown,
  options: NormalizeImageOptions = {}
): string | null {
  if (input === null || input === undefined) return null;

  if (Array.isArray(input)) {
    for (const item of input) {
      const normalized = normalizeImageUrl(item, options);
      if (normalized) return normalized;
    }
    return null;
  }

  if (typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    for (const key of IMAGE_OBJECT_KEYS) {
      if (key in obj && obj[key]) {
        const normalized = normalizeImageUrl(obj[key], options);
        if (normalized) return normalized;
      }
    }
    return null;
  }

  if (typeof input !== 'string') return null;

  let raw = input.trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!raw || INVALID_LITERALS.has(raw.toLowerCase())) return null;

  // Allow valid data:image/* URIs
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(raw)) {
    return raw;
  }

  // Handle ephemeral blob: / file: / content: URIs
  if (/^blob:/i.test(raw)) {
    return options.rejectBlob ? null : raw;
  }
  if (/^(file|content|ph|assets-library):\/\//i.test(raw)) {
    return raw;
  }

  // Upgrade protocol-relative URLs
  if (raw.startsWith('//')) {
    raw = `https:${raw}`;
  }

  // Upgrade insecure Cloudinary HTTP URLs to HTTPS
  if (/^http:\/\/res\.cloudinary\.com\//i.test(raw)) {
    raw = raw.replace(/^http:\/\//i, 'https://');
  }

  // Complete HTTP(S) URLs: validate & encode stray spaces without double-encoding
  if (/^https?:\/\//i.test(raw)) {
    const safeUrl = raw.replace(/\s+/g, '%20');
    try {
      const parsed = new URL(safeUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  // Backend-relative paths (only explicit `/uploads/...` or `/api/...`)
  if (/^\/(uploads|api)\//i.test(raw)) {
    const origin = (options.apiOrigin || DEFAULT_API_ORIGIN).replace(/\/+$/, '');
    return `${origin}${raw.replace(/\s+/g, '%20')}`;
  }

  // Same-origin bundled web assets (Expo Web Metro / static PNG/SVG/JPG icons)
  if (
    /^\/?(assets|_expo|static|images)\//i.test(raw) ||
    /^\.\/(assets|_expo|static|images)\//i.test(raw) ||
    (/^\/[^/]/.test(raw) && /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i.test(raw))
  ) {
    return raw.replace(/\s+/g, '%20');
  }

  return null;
}

/**
 * Extracts the best valid image URL from a backend entity (user, client, staff, salon, etc.).
 */
export function extractEntityImage(
  entity: Record<string, unknown> | null | undefined,
  options: NormalizeImageOptions = {}
): string | null {
  if (!entity || typeof entity !== 'object') return null;
  return normalizeImageUrl(entity, options);
}

/**
 * Appends a retry cache-bust parameter to an HTTP(S) URL without mutating data/blob/file URIs.
 */
export function withRetryParam(url: string, retryCount: number): string {
  if (retryCount <= 0 || !/^https?:\/\//i.test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}_r=${retryCount}`;
}
