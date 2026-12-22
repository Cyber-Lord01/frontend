import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

export interface DefaultAvatarPlaceholderProps {
  style?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  silhouetteColor?: string;
}

/**
 * Unified Facebook-style default profile silhouette placeholder.
 * Scales seamlessly inside circles, rounded squares, salon thumbnails,
 * and Customer / Business Owner / Staff avatars when no photo is uploaded.
 */
export const DefaultAvatarPlaceholder: React.FC<DefaultAvatarPlaceholderProps> = ({
  style,
  backgroundColor = '#E4E6EB',
  silhouetteColor = '#A4ACB8',
}) => {
  return (
    <View
      style={[
        styles.container,
        { backgroundColor },
        style,
      ]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMax meet"
        style={StyleSheet.absoluteFill}
      >
        <Circle cx="50" cy="36" r="18" fill={silhouetteColor} />
        <Path
          d="M14 100 C14 75 30 61 50 61 C70 61 86 75 86 100 Z"
          fill={silhouetteColor}
        />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
});

export default DefaultAvatarPlaceholder;
