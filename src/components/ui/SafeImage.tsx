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
  const [hasError, setHasError] = useState(false);

  // Reset error state if source prop changes
  useEffect(() => {
    setHasError(false);
  }, [source]);

  // Normalize source safely
  let resolvedSource: ImageSourcePropType | null = fallbackSource ?? null;

  if (!hasError && source) {
    if (typeof source === 'string') {
      const trimmed = source.trim();
      if (trimmed.length > 0) {
        resolvedSource = { uri: trimmed };
      }
    } else if (typeof source === 'object' && source.uri) {
      if (typeof source.uri === 'string' && source.uri.trim().length > 0) {
        resolvedSource = source;
      }
    } else {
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
        setHasError(true);
        if (onError) onError(e);
      }}
      style={style}
    />
  );
};

export default SafeImage;
