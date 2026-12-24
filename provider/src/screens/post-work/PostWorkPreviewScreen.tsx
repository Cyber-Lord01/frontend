import React, { useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Path } from 'react-native-svg';

import { useSafeRouter, useSingleFlight } from '../../utils/safeNavigation';
import { useWorkPhotos } from '../../context/WorkPhotosContext';
import { useStaffWorkPhotos } from '../../context/StaffWorkPhotosContext';
import { STAFF_ROUTES } from '../../constants/staffRoutes';
import { LoadingOverlay } from '../../components/LoadingOverlay';
import {
  AiFlaggedPhotoDialog,
  DEFAULT_AI_FLAGGED_DIALOG_BODY,
} from '../../components/AiFlaggedPhotoDialog';
import { triggerLightHaptic } from '../../utils/haptics';

import { SafeImage } from '../../components/SafeImage';

const FONT_MEDIUM = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium';
const FONT_REGULAR = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular';
const FONT_BUTTON = Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium';

function CloseXIcon({ size = 20, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 6L6 18M6 6l12 12"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export interface PostWorkPreviewScreenProps {
  isStaff?: boolean;
}

/**
 * Polished Post Work Preview Screen
 * - Clean studio dark canvas with header bar (Close, Preview Photo title, Change Photo pill)
 * - Rounded image frame preserving natural aspect ratio without stretching
 * - Bottom Upload Photo button with live "Checking & Uploading..." indicator
 * - Branded TREND AiFlaggedPhotoDialog when an AI-generated photo is detected
 *   (non-blocking: photo enters moderation review, user returns cleanly to Post Work)
 */
export const PostWorkPreviewScreen: React.FC<PostWorkPreviewScreenProps> = ({
  isStaff = false,
}) => {
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();
  const { uri: paramUri } = useLocalSearchParams<{ uri?: string }>();
  const ownerPhotos = useWorkPhotos();
  const staffPhotos = useStaffWorkPhotos();
  const uri = ownerPhotos.pendingPreviewUri || paramUri || '';

  const [isUploading, setIsUploading] = useState(false);
  const [flaggedDialogMessage, setFlaggedDialogMessage] = useState<string | null>(null);

  const handleClose = useSingleFlight(() => {
    if (isUploading) return;
    triggerLightHaptic();
    ownerPhotos.setPendingPreviewUri(null);
    safeRouter.back();
  });

  const handleChangePhoto = async () => {
    if (isUploading) return;
    triggerLightHaptic();
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        ownerPhotos.setPendingPreviewUri(result.assets[0].uri);
      }
    } catch {
      // Handled safely
    }
  };

  const handleDismissFlaggedDialog = () => {
    setFlaggedDialogMessage(null);
    ownerPhotos.setPendingPreviewUri(null);
    if (isStaff) {
      safeRouter.replace(STAFF_ROUTES.POST_WORK as any);
    } else {
      safeRouter.replace('/post-work' as any);
    }
  };

  const handleUpload = useSingleFlight(async () => {
    if (isUploading || !uri) return;
    triggerLightHaptic();
    setIsUploading(true);

    try {
      const uploaded = isStaff
        ? await staffPhotos.uploadStaffWorkPhoto(uri)
        : await ownerPhotos.uploadWorkPhoto(uri);

      if (uploaded.isFlagged) {
        setIsUploading(false);
        setFlaggedDialogMessage(uploaded.flaggedNotice || DEFAULT_AI_FLAGGED_DIALOG_BODY);
        return;
      }

      ownerPhotos.setPendingPreviewUri(null);
      if (isStaff) {
        safeRouter.replace(STAFF_ROUTES.POST_WORK_SUCCESS as any);
      } else {
        safeRouter.replace('/post-work/success' as any);
      }
    } catch {
      setIsUploading(false);
    }
  });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* ── Top Studio Bar (Close · Preview Photo · Change) ── */}
      <SafeAreaView edges={['top']} style={styles.topSafeArea}>
        <View style={styles.topBar}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleClose}
            disabled={isUploading}
            style={styles.closeButton}
            accessibilityLabel="Close preview"
          >
            <CloseXIcon size={20} color="#141B34" />
          </TouchableOpacity>

          <Text style={styles.topTitle}>Preview Photo</Text>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleChangePhoto}
            disabled={isUploading}
            style={styles.changeButton}
            accessibilityLabel="Change photo"
          >
            <Text style={styles.changeButtonText}>Change</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {/* ── Centered Rounded Photo Frame ── */}
      <View style={styles.imageContainer}>
        {uri ? (
          <View style={styles.imageFrame}>
            <SafeImage
              source={{ uri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          </View>
        ) : (
          <Text style={styles.emptyText}>No photo selected</Text>
        )}
      </View>

      {/* ── Bottom Upload Action Bar ── */}
      <View
        style={[
          styles.bottomContainer,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
        ]}
      >
        <Text style={styles.helperCaption}>
          Clients will see approved work photos on your TREND portfolio.
        </Text>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleUpload}
          disabled={isUploading || !uri}
          style={[
            styles.uploadButton,
            (isUploading || !uri) && styles.uploadButtonDisabled,
          ]}
          accessibilityLabel="Upload photo"
        >
          {isUploading ? (
            <View style={styles.uploadingRow}>
              <ActivityIndicator size="small" color="#000814" />
              <Text style={styles.uploadButtonText}>Checking & Uploading...</Text>
            </View>
          ) : (
            <Text style={styles.uploadButtonText}>Upload Photo</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* ── 4-Dot Pulsing Overlay While Uploading ── */}
      <LoadingOverlay
        visible={isUploading}
        dotsCount={4}
        dotSize={16}
        dotGap={20}
        overlayOpacity={0.35}
        centered
      />

      {/* ── Branded TREND AI Flagged Photo Dialog (1:1 with DeletePostDialog) ── */}
      <AiFlaggedPhotoDialog
        visible={Boolean(flaggedDialogMessage)}
        description={flaggedDialogMessage || DEFAULT_AI_FLAGGED_DIALOG_BODY}
        onDismiss={handleDismissFlaggedDialog}
      />
    </View>
  );
};

export default PostWorkPreviewScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111318',
    position: 'relative',
  },
  topSafeArea: {
    width: '100%',
    zIndex: 10,
  },
  topBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  topTitle: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  changeButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeButtonText: {
    fontFamily: FONT_MEDIUM,
    fontWeight: '500',
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  imageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  imageFrame: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1A1D24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  emptyText: {
    fontFamily: FONT_REGULAR,
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  bottomContainer: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#111318',
  },
  helperCaption: {
    fontFamily: FONT_REGULAR,
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255, 255, 255, 0.65)',
    textAlign: 'center',
    includeFontPadding: false,
  },
  uploadButton: {
    width: '100%',
    maxWidth: 358,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadButtonDisabled: {
    opacity: 0.65,
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadButtonText: {
    fontFamily: FONT_BUTTON,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: '#000814',
    includeFontPadding: false,
  },
});
