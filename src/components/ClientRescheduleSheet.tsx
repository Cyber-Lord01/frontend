import React from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const FONT_FAMILY = Platform.select({
  ios: 'SF Pro',
  android: 'DM Sans',
  default: 'SF Pro, DM Sans, system-ui, sans-serif',
});

export interface PendingRescheduleData {
  date: string;
  start: string;
  pattern: 'date' | 'time' | 'both';
  expires_at: number;
}

export interface ClientRescheduleSheetProps {
  visible: boolean;
  businessName: string;
  serviceImage?: string | null;
  oldDate: string;
  oldTime: string;
  request: PendingRescheduleData | null;
  submitting?: boolean;
  onDecline: () => void;
  onAccept: () => void;
  onClose: () => void;
}

export function ClientRescheduleSheet({
  visible,
  businessName,
  serviceImage,
  oldDate,
  oldTime,
  request,
  submitting = false,
  onDecline,
  onAccept,
  onClose,
}: ClientRescheduleSheetProps) {
  if (!request) return null;

  const patternPhrase =
    request.pattern === 'both'
      ? 'appointment date and time'
      : request.pattern === 'time'
        ? 'appointment time'
        : 'appointment date';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Appointment Reschedule Request</Text>

          <Text style={styles.caption}>
            {businessName} is requesting a reschedule of{' '}
            <Text style={styles.captionBold}>{patternPhrase}</Text> in your service.
          </Text>

          <View style={styles.infoRow}>
            {serviceImage ? (
              <Image source={{ uri: serviceImage }} style={styles.thumb} resizeMode="cover" />
            ) : (
              <View style={[styles.thumb, styles.thumbFallback]} />
            )}

            <View style={styles.fieldsCol}>
              {request.pattern === 'both' ? (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Rescheduled Date</Text>
                    <Text style={styles.fieldValue}>{request.date}</Text>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Rescheduled Time</Text>
                    <Text style={styles.fieldValue}>{request.start}</Text>
                  </View>
                </>
              ) : request.pattern === 'time' ? (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Rescheduled Time</Text>
                    <Text style={styles.fieldValue}>{request.start}</Text>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Old Time</Text>
                    <Text style={styles.fieldValueMuted}>{oldTime}</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Rescheduled Date</Text>
                    <Text style={styles.fieldValue}>{request.date}</Text>
                  </View>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Old Date</Text>
                    <Text style={styles.fieldValueMuted}>{oldDate}</Text>
                  </View>
                </>
              )}
            </View>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.declineBtn}
              disabled={submitting}
              activeOpacity={0.8}
              onPress={onDecline}
            >
              <Text style={styles.declineBtnText}>Decline</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.acceptBtn}
              disabled={submitting}
              activeOpacity={0.85}
              onPress={onAccept}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.acceptBtnText}>Accept reschedule</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export interface ReschedulePopupToastProps {
  type: 'accepted_updating' | 'accepted_done' | 'declined' | null;
  businessName: string;
  pattern?: 'date' | 'time' | 'both';
}

export function ReschedulePopupToast({
  type,
  businessName,
  pattern = 'date',
}: ReschedulePopupToastProps) {
  if (!type) return null;
  const isDeclined = type === 'declined';
  const patternWord =
    pattern === 'both' ? 'date and time' : pattern === 'time' ? 'time' : 'date';
  const title = isDeclined ? 'Reschedule request declined' : 'Reschedule request accepted';
  const body = isDeclined
    ? `Decline on ${businessName} reschedule on your appointment ${patternWord}.`
    : type === 'accepted_updating'
      ? 'Your appointment information will now undergo a brief update.'
      : 'Appointment information successfully updated.';

  return (
    <View style={styles.popupCard}>
      <Image
        source={
          isDeclined
            ? require('../assets/icons/reschedule-declined.png')
            : require('../assets/icons/reschedule-accepted.png')
        }
        style={styles.popupIconCircle}
        resizeMode="contain"
      />
      <View style={styles.popupTextCol}>
        <Text style={styles.popupTitle}>{title}</Text>
        <Text style={styles.popupBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 8, 20, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 28,
    gap: 16,
  },
  title: {
    fontFamily: FONT_FAMILY,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: '#000000',
  },
  caption: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  captionBold: {
    fontWeight: '600',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
  },
  thumbFallback: {
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  fieldsCol: {
    flex: 1,
    gap: 8,
  },
  fieldGroup: {
    gap: 2,
  },
  fieldLabel: {
    fontFamily: FONT_FAMILY,
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  fieldValue: {
    fontFamily: FONT_FAMILY,
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  fieldValueMuted: {
    fontFamily: FONT_FAMILY,
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 22,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  declineBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtnText: {
    fontFamily: FONT_FAMILY,
    fontWeight: '600',
    fontSize: 15,
    color: '#E53935',
  },
  acceptBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0D1117',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: {
    fontFamily: FONT_FAMILY,
    fontWeight: '600',
    fontSize: 15,
    color: '#FFFFFF',
  },
  // ── Top Floating Popup Notification (exact Figma: 16px pad, 10px gap, #FFF, Decorative Outline) ──
  popupCard: {
    position: 'absolute',
    top: 56,
    left: 16,
    right: 16,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000814',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  popupIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popupIconGreen: {
    backgroundColor: '#16A34A',
  },
  popupIconRed: {
    backgroundColor: '#E53935',
  },
  popupIconText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  popupTextCol: {
    flex: 1,
    gap: 2,
  },
  popupTitle: {
    fontFamily: FONT_FAMILY,
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  popupBody: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});
