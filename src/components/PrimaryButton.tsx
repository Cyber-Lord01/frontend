/**
 * PrimaryButton — Reusable full-width action button used across all auth screens.
 *
 * Features:
 * - Full width, black background (or custom color)
 * - Disabled/greyed-out state when form is invalid
 * - Uses typography.button for consistent text styling
 *
 * Usage:
 *   <PrimaryButton
 *     title="Sign Up"
 *     onPress={handleSubmit}
 *     disabled={!formValid}
 *   />
 */

import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  View,
} from 'react-native';
import { colors, typography, radius, spacing, shadows } from '../constants/theme';
import { useSingleFlight, LOCK_SAFETY_TIMEOUT_MS } from '../utils/safeNavigation';

interface PrimaryButtonProps {
  /** Button label text */
  title: string;
  /** Called when the button is pressed */
  onPress: () => void;
  /** Whether the button is disabled (greyed out) */
  disabled?: boolean;
  /** Shows an inline morphing spinner inside the button while an action is running */
  loading?: boolean;
  /** Optional style overrides for the button container */
  style?: ViewStyle;
  /** Guards onPress with a synchronous ref lock so rapid double-taps run once (default: true) */
  singleFlight?: boolean;
  /** Lock duration in ms for synchronous handlers (default: 600ms) */
  lockMs?: number;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  style,
  singleFlight = true,
  lockMs = LOCK_SAFETY_TIMEOUT_MS,
}) => {
  const guardedOnPress = useSingleFlight(onPress, lockMs);
  const safeOnPress = singleFlight ? guardedOnPress : onPress;
  const scale = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading;

  const handlePressIn = () => {
    if (isDisabled) return;
    Animated.spring(scale, {
      toValue: 0.97,
      useNativeDriver: true,
      speed: 35,
      bounciness: 4,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 28,
      bounciness: 6,
    }).start();
  };

  return (
    <Animated.View style={[styles.container, { transform: [{ scale }] }]}>
      {/* ─── Button ───────────────────────────────────────────────────── */}
      <TouchableOpacity
        style={[
          styles.button,
          disabled && !loading && styles.buttonDisabled,
          loading && styles.buttonLoading,
          style,
        ]}
        onPress={safeOnPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        activeOpacity={0.85}
      >
        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#FFFFFF" />
            <Text style={styles.buttonText}>{title}</Text>
          </View>
        ) : (
          <Text style={[styles.buttonText, disabled && styles.buttonTextDisabled]}>{title}</Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
  },
  button: {
    backgroundColor: '#0F1626', // Updated to match Navy
    borderRadius: 28, // More rounded as in screenshot
    height: 56, // Taller button
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24, // Reduced to fit layout better
  },
  buttonDisabled: {
    backgroundColor: '#F7F7F9',
    shadowOpacity: 0,
    elevation: 0,
  },
  buttonLoading: {
    opacity: 0.9,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonText: {
    ...typography.button,
    color: colors.appBackground,
  },
  buttonTextDisabled: {
    color: '#D0D5DD', // Light gray text for disabled state
  },
});
