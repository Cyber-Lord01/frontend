import React, { useState, useEffect } from 'react';
import {
  Image,
  ImageProps,
  ImageSourcePropType,
} from 'react-native';

const DEFAULT_BRAND_FALLBACK: ImageSourcePropType = require('../../../assets/images/trend-beauty-logo.jpg');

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

  // Normalize source safely — never render an empty blank box
  let resolvedSource: ImageSourcePropType = fallbackSource ?? DEFAULT_BRAND_FALLBACK;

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
    } else if (typeof source === 'number') {
      resolvedSource = source;
    }
  }

  return (
    <Image
      {...rest}
      source={resolvedSource}
      onError={(e) => {
        if (!hasError) {
          setHasError(true);
        }
        if (onError) onError(e);
      }}
      style={style}
    />
  );
};

export default SafeImage;
