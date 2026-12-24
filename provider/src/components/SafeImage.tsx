import React, { useState } from 'react';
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
  // Reject ephemeral web blob: URIs or broken local file paths when rendered as remote media
  if (trimmed.startsWith('blob:')) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/_expo/') ||
    trimmed.startsWith('/static/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('data:image/')
  );
}

/**
 * Centralized resilient Image wrapper for the TREND Provider & Staff app.
 * Automatically handles missing, malformed, or failed remote URLs with a clean fallback.
 */
export const SafeImage: React.FC<SafeImageProps> = ({
  source,
  style,
  fallbackType = 'avatar',
  onError,
  ...rest
}) => {
  const [failed, setFailed] = useState(false);

  let resolvedSource: ImageProps['source'] | null = null;
  if (typeof source === 'number') {
    resolvedSource = source;
  } else if (typeof source === 'string') {
    resolvedSource = isUsableUri(source) ? { uri: source.trim() } : null;
  } else if (source && typeof source === 'object' && 'uri' in source) {
    resolvedSource = isUsableUri(source.uri) ? source : null;
  }

  if (!resolvedSource || failed) {
    return (
      <View
        style={[
          styles.fallbackContainer,
          fallbackType === 'media' && styles.mediaFallback,
          style as any,
        ]}
        accessibilityRole="image"
      >
        <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
          {fallbackType === 'avatar' ? (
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
      style={style}
      onError={(e) => {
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
});

export default SafeImage;
