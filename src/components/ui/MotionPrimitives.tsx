import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';

const WEB_SHIMMER_PROPS: any = Platform.OS === 'web' ? { className: 'trend-shimmer' } : {};

/**
 * SmoothFadeIn — Crisp 240ms fade + 12px lift entrance for content reveals
 * (e.g. skeleton -> real data cross-fade without hard jumps).
 */
export const SmoothFadeIn: React.FC<{
  children: React.ReactNode;
  duration?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, duration = 240, delay = 0, style }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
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
    const useNative = Platform.OS !== 'web';
    Animated.sequence([
      Animated.timing(translateX, { toValue: -7, duration: 48, useNativeDriver: useNative }),
      Animated.timing(translateX, { toValue: 7, duration: 48, useNativeDriver: useNative }),
      Animated.timing(translateX, { toValue: -5, duration: 44, useNativeDriver: useNative }),
      Animated.timing(translateX, { toValue: 5, duration: 44, useNativeDriver: useNative }),
      Animated.timing(translateX, { toValue: 0, duration: 40, useNativeDriver: useNative }),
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
 * SmoothListSkeleton — Real moving light-wave shimmer list (Instagram/Airbnb style)
 * for Search, Salon Listing, Salon About/Location, Chat, and BOS lists.
 */
export const SmoothListSkeleton: React.FC<{
  count?: number;
  variant?: 'card' | 'row';
  style?: StyleProp<ViewStyle>;
}> = ({ count = 4, variant = 'card', style }) => {
  const pulse = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const animatedOpacity = Platform.OS === 'web' ? 1 : pulse;

  return (
    <View style={[styles.skeletonList, style]}>
      {Array.from({ length: count }).map((_, idx) =>
        variant === 'card' ? (
          <Animated.View key={idx} style={[styles.skeletonCard, { opacity: animatedOpacity }]}>
            <View {...WEB_SHIMMER_PROPS} style={styles.skeletonImage} />
            <View {...WEB_SHIMMER_PROPS} style={styles.skeletonLineWide} />
            <View {...WEB_SHIMMER_PROPS} style={styles.skeletonLineShort} />
          </Animated.View>
        ) : (
          <Animated.View key={idx} style={[styles.skeletonRow, { opacity: animatedOpacity }]}>
            <View {...WEB_SHIMMER_PROPS} style={styles.skeletonThumb} />
            <View style={styles.skeletonRowText}>
              <View {...WEB_SHIMMER_PROPS} style={styles.skeletonLineWide} />
              <View {...WEB_SHIMMER_PROPS} style={styles.skeletonLineShort} />
            </View>
          </Animated.View>
        )
      )}
    </View>
  );
};

/**
 * SlidingSegmentedControl — Spring-animated sliding active pill tab switcher
 * matching the reference reel's fluid segmented controls.
 */
export const SlidingSegmentedControl: React.FC<{
  options: Array<{ value: string; label: string }>;
  selectedValue: string;
  onChange: (value: string) => void;
  style?: StyleProp<ViewStyle>;
}> = ({ options, selectedValue, onChange, style }) => {
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === selectedValue)
  );
  const slideX = useRef(new Animated.Value(0)).current;
  const padding = 4;
  const tabWidth = containerWidth > padding * 2 ? (containerWidth - padding * 2) / Math.max(1, options.length) : 0;

  useEffect(() => {
    if (tabWidth <= 0) return;
    Animated.spring(slideX, {
      toValue: activeIdx * tabWidth,
      useNativeDriver: Platform.OS !== 'web',
      stiffness: 320,
      damping: 28,
      mass: 0.85,
    }).start();
  }, [activeIdx, tabWidth, slideX]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - containerWidth) > 1) {
      setContainerWidth(w);
      const nextTabWidth = (w - padding * 2) / Math.max(1, options.length);
      slideX.setValue(activeIdx * nextTabWidth);
    }
  };

  return (
    <View style={[styles.segmentedTrack, style]} onLayout={handleLayout}>
      {tabWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentedThumb,
            {
              width: tabWidth,
              transform: [{ translateX: slideX }],
            },
          ]}
        />
      )}
      {options.map((opt) => {
        const isActive = opt.value === selectedValue;
        return (
          <TouchableOpacity
            key={opt.value}
            style={styles.segmentedTab}
            activeOpacity={0.8}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <Text style={[styles.segmentedTabText, isActive && styles.segmentedTabTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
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
  segmentedTrack: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(245, 246, 250, 0.98)',
    padding: 4,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
  },
  segmentedThumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  segmentedTab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segmentedTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(96, 96, 102, 0.96)',
  },
  segmentedTabTextActive: {
    color: 'rgba(0, 8, 20, 0.96)',
    fontWeight: '600',
  },
});
