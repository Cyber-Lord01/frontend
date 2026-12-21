import { useEffect, useState } from 'react';

interface SmartAvatarProps {
  src?: string | null;
  name?: string | null;
  alt?: string;
  className?: string;
  fallbackClassName?: string;
}

function normalizeAdminImageUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/^['"]+|['"]+$/g, '');
  if (!trimmed || ['null', 'undefined', 'none'].includes(trimmed.toLowerCase())) return null;
  if (/^blob:/i.test(trimmed)) return null;
  if (/^http:\/\/res\.cloudinary\.com\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) {
    return trimmed.replace(/\s+/g, '%20');
  }
  return null;
}

export function SmartAvatar({
  src,
  name,
  alt = '',
  className = 'w-full h-full object-cover',
  fallbackClassName = 'w-full h-full flex items-center justify-center bg-[#000814] text-white font-semibold text-xs',
}: SmartAvatarProps) {
  const normalized = normalizeAdminImageUrl(src);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setRetry(0);
    setFailed(false);
  }, [normalized]);

  const initials = (name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('') || 'U';

  if (!normalized || failed) {
    return <span className={fallbackClassName}>{initials}</span>;
  }

  const effectiveSrc =
    retry > 0 && /^https?:\/\//i.test(normalized)
      ? `${normalized}${normalized.includes('?') ? '&' : '?'}_r=${retry}`
      : normalized;

  return (
    <img
      src={effectiveSrc}
      alt={alt || name || 'Avatar'}
      className={className}
      loading="lazy"
      onError={() => {
        if (retry < 1 && /^https?:\/\//i.test(normalized)) {
          setRetry((r) => r + 1);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}
