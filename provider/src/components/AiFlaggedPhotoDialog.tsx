import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Image,
} from 'react-native';
import { triggerLightHaptic } from '../utils/haptics';

import { SafeImage } from './SafeImage';

const WARNING_ICON = require('../../assets/images/payout/warning_triangle.png');

const FONT_MEDIUM = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium';
const FONT_REGULAR = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular';
const FONT_BUTTON = Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium';

export const DEFAULT_AI_FLAGGED_DIALOG_BODY =
  'One image has been flagged because it looks AI-generated. Our moderation team will inspect it in less than a minute — you can continue uploading your other photos.';

type DialogListener = (message: string) => void;
const listeners = new Set<DialogListener>();

/**
 * Triggers the branded TREND AI-flagged photo popup globally from anywhere
 * (replaces browser window.alert / native Alert.alert).
 */
export function showGlobalAiFlaggedDialog(message?: string) {
  const body = message || DEFAULT_AI_FLAGGED_DIALOG_BODY;
  listeners.forEach((fn) => fn(body));
}

export interface AiFlaggedPhotoDialogProps {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  description?: string;
  buttonText?: string;
}

/**
 * 1:1 TREND Branded AI Photo Review Dialog (matches DeletePostDialog spec)
 * Dimensions: width 326px, radius 16px, centered 40x40 warning icon,
 * full-screen dimmed backdrop, dark pill action button.
 */
export const AiFlaggedPhotoDialog: React.FC<AiFlaggedPhotoDialogProps> = ({
  visible,
  onDismiss,
  title = 'Photo Flagged for Review',
  description = DEFAULT_AI_FLAGGED_DIALOG_BODY,
  buttonText = 'Got it, Continue',
}) => {
  const handleClose = () => {
    if (!visible) return;
    triggerLightHaptic();
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={styles.backdropOverlay}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={handleClose}
          accessibilityLabel="Dismiss dialog backdrop"
        />

        {/* ── Dialog Card (326px, radius 16 — 1:1 with DeletePostDialog) ── */}
        <View style={styles.dialogCard}>
          {/* Warning Icon (40x40, centered) */}
          <View style={styles.iconContainer}>
            <SafeImage
              source={WARNING_ICON}
              style={styles.warningIcon}
              resizeMode="contain"
            />
          </View>

          {/* Texts */}
          <View style={styles.textContainer}>
            <Text style={styles.titleText}>{title}</Text>
            <Text style={styles.bodyText}>{description}</Text>
          </View>

          {/* Single Primary Action Pill */}
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.85}
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel={buttonText}
          >
            <Text style={styles.primaryButtonText}>{buttonText}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

/**
 * Root-mounted host dialog so any background uploadMedia call that flags an
 * AI photo automatically shows TREND's branded dialog instead of window.alert.
 */
export const GlobalAiFlaggedPhotoDialog: React.FC = () => {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const handler: DialogListener = (msg) => setMessage(msg);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  return (
    <AiFlaggedPhotoDialog
      visible={Boolean(message)}
      description={message || DEFAULT_AI_FLAGGED_DIALOG_BODY}
      onDismiss={() => setMessage(null)}
    />
  );
};

export default AiFlaggedPhotoDialog;

const styles = StyleSheet.create({
  backdropOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  dialogCard: {
    width: 326,
    maxWidth: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
  },
  iconContainer: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  warningIcon: {
    width: 40,
    height: 40,
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: 24,
    gap: 8,
    paddingHorizontal: 4,
  },
  titleText: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000814',
    textAlign: 'center',
    includeFontPadding: false,
  },
  bodyText: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
    includeFontPadding: false,
  },
  primaryButton: {
    width: '100%',
    height: 44,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontFamily: FONT_BUTTON,
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: 0.15,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
});
