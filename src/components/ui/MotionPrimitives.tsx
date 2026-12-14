import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

/**
 * SmoothFadeIn — Subtle 200ms fade + 6px lift entrance for content reveals
 * (e.g. skeleton -> real data cross-fade without hard jumps).
 */
export const SmoothFadeIn: React.FC<{
  children: React.ReactNode;
  duration?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, duration = 200, delay = 0, style }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY, duration, delay]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
};

/**
 * ShakeOnError — Crisp horizontal ±6px spring shake whenever `trigger` becomes truthy/changes.
 */
export const ShakeOnError: React.FC<{
  trigger: string | number | boolean | null | undefined;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ trigger, children, style }) => {
  const translateX = useRef(new Animated.Value(0)).current;
  const lastTrigger = useRef<typeof trigger>(null);

  useEffect(() => {
    if (!trigger || trigger === lastTrigger.current) {
      lastTrigger.current = trigger;
      return;
    }
    lastTrigger.current = trigger;
    translateX.setValue(0);
    Animated.sequence([
      Animated.timing(translateX, { toValue: -7, duration: 48, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 7, duration: 48, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: -5, duration: 44, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 5, duration: 44, useNativeDriver: true }),
      Animated.timing(translateX, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [trigger, translateX]);

  return (
    <Animated.View style={[style, { transform: [{ translateX }] }]}>
      {children}
    </Animated.View>
  );
};

/**
 * UploadProgressBar — Sleek animated upload progress bar & label for photo/media uploads.
 */
export const UploadProgressBar: React.FC<{
  visible: boolean;
  label?: string;
  style?: StyleProp<ViewStyle>;
}> = ({ visible, label = 'Uploading photo...', style }) => {
  const progress = useRef(new Animated.Value(0.12)).current;

  useEffect(() => {
    if (!visible) {
      progress.setValue(0.12);
      return;
    }
    const anim = Animated.timing(progress, {
      toValue: 0.9,
      duration: 2400,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [visible, progress]);

  if (!visible) return null;

  const widthInterpolated = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.uploadWrap, style]}>
      <View style={styles.uploadLabelRow}>
        <Text style={styles.uploadLabel}>{label}</Text>
      </View>
      <View style={styles.uploadTrack}>
        <Animated.View style={[styles.uploadFill, { width: widthInterpolated }]} />
      </View>
    </View>
  );
};

/**
 * SmoothListSkeleton — Lightweight pulsing shimmer list for Search, Salon Listing, and BOS lists
 * while live API data loads (disappears the instant real data arrives).
 */
export const SmoothListSkeleton: React.FC<{
  count?: number;
  variant?: 'card' | 'row';
  style?: StyleProp<ViewStyle>;
}> = ({ count = 4, variant = 'card', style }) => {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={[styles.skeletonList, style]}>
      {Array.from({ length: count }).map((_, idx) =>
        variant === 'card' ? (
          <Animated.View key={idx} style={[styles.skeletonCard, { opacity: pulse }]}>
            <View style={styles.skeletonImage} />
            <View style={styles.skeletonLineWide} />
            <View style={styles.skeletonLineShort} />
          </Animated.View>
        ) : (
          <Animated.View key={idx} style={[styles.skeletonRow, { opacity: pulse }]}>
            <View style={styles.skeletonThumb} />
            <View style={styles.skeletonRowText}>
              <View style={styles.skeletonLineWide} />
              <View style={styles.skeletonLineShort} />
            </View>
          </Animated.View>
        )
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  uploadWrap: {
    width: '100%',
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(247, 247, 250, 0.96)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    gap: 6,
  },
  uploadLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  uploadLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.85)',
  },
  uploadTrack: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0, 8, 20, 0.1)',
    overflow: 'hidden',
  },
  uploadFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },
  skeletonList: {
    width: '100%',
    gap: 16,
    paddingVertical: 8,
  },
  skeletonCard: {
    width: '100%',
    gap: 10,
  },
  skeletonImage: {
    width: '100%',
    height: 156,
    borderRadius: 16,
    backgroundColor: '#ECEEF3',
  },
  skeletonRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#F7F7FA',
  },
  skeletonThumb: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#ECEEF3',
  },
  skeletonRowText: {
    flex: 1,
    gap: 8,
  },
  skeletonLineWide: {
    width: '68%',
    height: 14,
    borderRadius: 7,
    backgroundColor: '#ECEEF3',
  },
  skeletonLineShort: {
    width: '42%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ECEEF3',
  },
});
