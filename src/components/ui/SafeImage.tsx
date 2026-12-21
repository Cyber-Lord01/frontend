import React from 'react';
import { SmartImage, SmartImageProps } from './SmartImage';

export type SafeImageProps = SmartImageProps;

/**
 * SafeImage now delegates to the centralized SmartImage architecture
 * (URL normalization, loading placeholder, transient retries, error diagnostics, and clean fallbacks).
 */
export const SafeImage: React.FC<SafeImageProps> = (props) => {
  return <SmartImage {...props} />;
};

export default SafeImage;
