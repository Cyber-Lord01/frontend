import React, { useState, useEffect } from 'react';
import {
  Image,
  ImageProps,
  ImageSourcePropType,
  View,
} from 'react-native';

export interface SafeImageProps extends Omit<ImageProps, 'source'> {
  source: any;
  fallbackSource?: ImageSourcePropType;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  source,
  fallbackSource,
  style,
  onError,
  ...rest
}) => {
  const [retryCount, setRetryCount] = useState(0);
  const [hasError, setHasError] = useState(false);

  // Reset error & retry state if source prop changes
  useEffect(() => {
    setRetryCount(0);
    setHasError(false);
  }, [source]);

  // Normalize source safely and retry remote URLs up to 2 times on transient network errors
  let resolvedSource: ImageSourcePropType | null = fallbackSource ?? null;

  if (!hasError && source) {
    if (typeof source === 'string') {
      const trimmed = source.trim();
      if (trimmed.length > 0) {
        const uri = retryCount > 0 && /^https?:\/\//i.test(trimmed)
          ? `${trimmed}${trimmed.includes('?') ? '&' : '?'}r=${retryCount}`
          : trimmed;
        resolvedSource = { uri };
      }
    } else if (typeof source === 'object' && source.uri) {
      if (typeof source.uri === 'string' && source.uri.trim().length > 0) {
        const trimmed = source.uri.trim();
        const uri = retryCount > 0 && /^https?:\/\//i.test(trimmed)
          ? `${trimmed}${trimmed.includes('?') ? '&' : '?'}r=${retryCount}`
          : trimmed;
        resolvedSource = { ...source, uri };
      }
    } else if (typeof source === 'number') {
      resolvedSource = source;
    }
  }

  if (!resolvedSource) {
    return <View style={[{ backgroundColor: '#F2F3F7' }, style as any]} />;
  }

  return (
    <Image
      {...rest}
      source={resolvedSource}
      onError={(e) => {
        if (retryCount < 2) {
          setRetryCount((c) => c + 1);
        } else {
          setHasError(true);
        }
        if (onError) onError(e);
      }}
      style={style}
    />
  );
};

export default SafeImage;
