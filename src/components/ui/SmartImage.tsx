import React, { useState, useEffect, useMemo } from 'react';
import {
  Image,
  ImageProps,
  ImageSourcePropType,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import {
  ImageCategory,
  normalizeImageUrl,
  reportImageError,
  withRetryParam,
} from '../../utils/imageUrl';
import { DefaultAvatarPlaceholder } from './DefaultAvatarPlaceholder';

export interface SmartImageProps extends Omit<ImageProps, 'source'> {
  source: any;
  fallbackSource?: ImageSourcePropType;
  /** Optional initials (retained for backwards compatibility; unified silhouette is used by default). */
  fallbackInitials?: string;
  /** Optional custom fallback element when no valid image is available. */
  fallback?: React.ReactNode;
  /** Category for lightweight error diagnostics. */
  category?: ImageCategory;
  /** Optional screen/component name for error diagnostics. */
  screen?: string;
  /** Max transient retry attempts for remote HTTP(S) images (default 2). */
  maxRetries?: number;
  /** Reject ephemeral blob: URLs (useful when rendering persisted profile data). */
  rejectBlob?: boolean;
  /** Optional background color for the loading/empty placeholder. */
  placeholderColor?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  source,
  fallbackSource,
  fallback,
  category = 'general',
  screen,
  maxRetries = 2,
  rejectBlob = false,
  placeholderColor = '#E4E6EB',
  style,
  onError,
  onLoad,
  ...rest
}) => {
  const [retryCount, setRetryCount] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const normalizedUrl = useMemo(() => {
    if (typeof source === 'number') return null;
    return normalizeImageUrl(source, { rejectBlob });
  }, [source, rejectBlob]);

  const isLocalAsset = typeof source === 'number';
  const sourceKey = isLocalAsset ? `local:${source}` : (normalizedUrl || 'empty');

  useEffect(() => {
    setRetryCount(0);
    setHasError(false);
    setIsLoading(Boolean(normalizedUrl && /^https?:\/\//i.test(normalizedUrl)));
  }, [sourceKey, normalizedUrl]);

  const resolvedSource: ImageSourcePropType | null = useMemo(() => {
    if (!hasError) {
      if (isLocalAsset) return source as ImageSourcePropType;
      if (normalizedUrl) {
        return { uri: withRetryParam(normalizedUrl, retryCount) };
      }
    }
    return fallbackSource ?? null;
  }, [hasError, isLocalAsset, source, normalizedUrl, retryCount, fallbackSource]);

  if (!resolvedSource) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return (
      <DefaultAvatarPlaceholder
        style={style as StyleProp<ViewStyle>}
        backgroundColor={placeholderColor}
      />
    );
  }

  return (
    <View style={[styles.wrapper, style as StyleProp<ViewStyle>]}>
      {isLoading && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: placeholderColor }]}
        />
      )}
      <Image
        {...rest}
        source={resolvedSource}
        onLoad={(e) => {
          setIsLoading(false);
          if (onLoad) onLoad(e);
        }}
        onError={(e) => {
          const isRemote = Boolean(normalizedUrl && /^https?:\/\//i.test(normalizedUrl));
          if (isRemote && retryCount < maxRetries) {
            setRetryCount((c) => c + 1);
          } else {
            setIsLoading(false);
            setHasError(true);
            if (normalizedUrl) {
              reportImageError({
                category,
                screen,
                source: normalizedUrl,
                error: (e as any)?.nativeEvent?.error || 'Image load failed',
              });
            }
          }
          if (onError) onError(e);
        }}
        style={[StyleSheet.absoluteFill, styles.fullImage]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    position: 'relative',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  initialsFallback: {
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initialsText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default SmartImage;
