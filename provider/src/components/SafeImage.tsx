import React, { useEffect, useState } from 'react';
import { Image, ImageProps, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

export interface SafeImageProps extends Omit<ImageProps, 'source'> {
  source?: ImageProps['source'] | string | null;
  fallbackType?: 'avatar' | 'media';
}

function isUsableUri(uri?: string | null): boolean {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (!trimmed) return false;
  // Allow valid remote URLs, bundled web asset paths, data URIs, live web blob: previews
  // (expired blobs from past sessions still fall back gracefully via Image onError),
  // and native local file/content URIs.
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/_expo/') ||
    trimmed.startsWith('/static/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://')
  );
}

/**
 * Centralized resilient Image wrapper for the TREND Provider & Staff app.
 * Handles loading states, broken/expired remote URLs, and invalid/blob URIs
 * with a consistent avatar or media fallback without modifying valid Cloudinary assets.
 */
export const SafeImage: React.FC<SafeImageProps> = ({
  source,
  style,
  fallbackType,
  onError,
  onLoadEnd,
  ...rest
}) => {
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const rawUri =
    typeof source === 'string'
      ? source
      : source && typeof source === 'object' && !Array.isArray(source) && 'uri' in source
        ? (source.uri as string | undefined)
        : undefined;

  // Reset error state whenever the source URI changes
  useEffect(() => {
    setFailed(false);
    setLoading(Boolean(rawUri && /^https?:\/\//i.test(rawUri)));
  }, [rawUri]);

  let resolvedSource: ImageProps['source'] | null = null;
  if (typeof source === 'number') {
    resolvedSource = source;
  } else if (Array.isArray(source)) {
    resolvedSource = source.length > 0 ? source : null;
  } else if (typeof source === 'string') {
    resolvedSource = isUsableUri(source) ? { uri: source.trim() } : null;
  } else if (source && typeof source === 'object' && 'uri' in source) {
    resolvedSource = isUsableUri(source.uri) ? source : null;
  }

  const flatStyle = StyleSheet.flatten(style) || {};
  const inferredFallback: 'avatar' | 'media' =
    fallbackType ||
    (typeof flatStyle.borderRadius === 'number' &&
    typeof flatStyle.width === 'number' &&
    flatStyle.borderRadius >= flatStyle.width / 2 - 2
      ? 'avatar'
      : 'media');

  if (!resolvedSource || failed) {
    const iconSize =
      typeof flatStyle.width === 'number'
        ? Math.max(16, Math.min(36, Math.round(flatStyle.width * 0.45)))
        : 24;
    return (
      <View
        style={[
          styles.fallbackContainer,
          inferredFallback === 'media' && styles.mediaFallback,
          style as any,
        ]}
        accessibilityRole="image"
      >
        <Svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          {inferredFallback === 'avatar' ? (
            <>
              <Circle cx="12" cy="8.5" r="4" fill="#9CA3AF" />
              <Path d="M4 20.5C4 16.634 7.582 13.5 12 13.5C16.418 13.5 20 16.634 20 20.5" fill="#9CA3AF" />
            </>
          ) : (
            <Path
              d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zm4.5 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM6 17l3.5-4.5 2.5 3 3.5-4.5L18 17H6z"
              fill="#9CA3AF"
            />
          )}
        </Svg>
      </View>
    );
  }

  return (
    <Image
      {...rest}
      source={resolvedSource}
      style={[loading && styles.loadingBg, style]}
      onLoadEnd={() => {
        setLoading(false);
        onLoadEnd?.();
      }}
      onError={(e) => {
        setLoading(false);
        setFailed(true);
        onError?.(e);
      }}
    />
  );
};

const styles = StyleSheet.create({
  fallbackContainer: {
    backgroundColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mediaFallback: {
    backgroundColor: '#F3F4F6',
  },
  loadingBg: {
    backgroundColor: '#F3F4F6',
  },
});

export default SafeImage;
