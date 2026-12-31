import React, { useState } from 'react';
import { DefaultAvatarPlaceholder } from '../../components/ui/DefaultAvatarPlaceholder';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Platform,
  Linking,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

import { useStaffAppointments } from '../../context/StaffAppointmentsContext';
import { STAFF_ROUTES } from '../../constants/staffRoutes';
import { formatNaira } from '../../utils/staffAppointmentFormatters';
import { triggerLightHaptic } from '../../utils/haptics';
import { NativeDockSpacer } from '../../components/NativeDockSpacer';
import { trendApi } from '../../api/trendApi';

import { SafeImage } from '../../components/SafeImage';

// ── 1:1 Vector Icons ──────────────────────────────────────────────────────────

function BellNotifyIcon({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8C18 6.4087 17.3679 4.88258 16.2426 3.75736C15.1174 2.63214 13.5913 2 12 2C10.4087 2 8.88258 2.63214 7.75736 3.75736C6.63214 4.88258 6 6.4087 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M13.73 21C13.5542 21.3031 13.3019 21.5547 12.9982 21.7295C12.6946 21.9044 12.3504 21.9965 12 21.9965C11.6496 21.9965 11.3054 21.9044 11.0018 21.7295C10.6982 21.5547 10.4458 21.3031 10.27 21"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DirectionArrowIcon({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 11L22 2L13 21L11 13L3 11Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ChatMessageIcon({ size = 20, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 11.5C21.0034 12.8199 20.6951 14.1219 20.1 15.3C19.3944 16.7118 18.3098 17.8992 16.9674 18.7293C15.6251 19.5594 14.0782 19.9994 12.5 20C11.1801 20.0035 9.87812 19.6951 8.7 19.1L3 21L4.9 15.3C4.30493 14.1219 3.99656 12.8199 4 11.5C4.00061 9.92179 4.44061 8.37488 5.27072 7.03258C6.10083 5.69028 7.28825 4.6056 8.7 3.90003C9.87812 3.30496 11.1801 2.99659 12.5 3.00003H13C15.0843 3.11502 17.053 3.99479 18.5291 5.47089C20.0052 6.94699 20.885 8.91568 21 11V11.5Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ArrowLeftIcon({ size = 24, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M12 19l-7-7 7-7"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SmallClockIcon({ size = 18, color = 'rgba(96, 96, 102, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
      <Circle cx="9" cy="9" r="7.2" stroke={color} strokeWidth="1.2" />
      <Path d="M9 4.8V9h3.6" stroke={color} strokeWidth="1.2" strokeLinecap="round" />
    </Svg>
  );
}

function StarIcon({ size = 16, color = 'rgba(248, 155, 24, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 2.2l1.75 3.68 4.03.59-2.92 2.84.69 4.01L8 11.43l-3.55 1.89.69-4.01-2.92-2.84 4.03-.59L8 2.2z"
        fill={color}
      />
    </Svg>
  );
}

function WarningTriangleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 2.5l7.5 13.5H2.5L10 2.5z"
        stroke="rgba(248, 155, 24, 0.96)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M10 7.5v4" stroke="rgba(248, 155, 24, 0.96)" strokeWidth="1.5" strokeLinecap="round" />
      <Circle cx="10" cy="14" r="0.75" fill="rgba(248, 155, 24, 0.96)" />
    </Svg>
  );
}

function ProgressDashedSpinnerIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Circle
        cx="8"
        cy="8"
        r="6.5"
        stroke="rgba(12, 121, 12, 0.96)"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
    </Svg>
  );
}

function GenderSymbolIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Circle cx="7.5" cy="12.5" r="4.5" stroke="#141B34" strokeWidth="1.25" />
      <Path d="M11 9l5-5M16 4h-4M16 4v4" stroke="#141B34" strokeWidth="1.25" strokeLinecap="round" />
    </Svg>
  );
}

function VerifiedCheckBadgeIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 2.5l2.25 1.5 2.7-.2.95 2.55 2.45 1.15-.4 2.7 1.45 2.3-1.45 2.3.4 2.7-2.45 1.15-.95 2.55-2.7-.2L10 22.5l-2.25-1.5-2.7.2-.95-2.55-2.45-1.15.4-2.7L.6 12.5l1.45-2.3-.4-2.7 2.45-1.15.95-2.55 2.7.2L10 2.5z"
        fill="rgba(26, 130, 255, 0.9)"
        scale="0.8"
      />
      <Path
        d="M7.5 10l2 2 3.5-4"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function UserIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Circle cx="10" cy="6" r="3.5" stroke="#141B34" strokeWidth="1.25" />
      <Path
        d="M4 16c0-3.3 2.7-6 6-6s6 2.7 6 6"
        stroke="#141B34"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function CalendarIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="17" rx="3" stroke="rgba(0, 8, 20, 0.96)" strokeWidth="1.5" />
      <Path d="M3 9h18M8 2v4M16 2v4" stroke="rgba(0, 8, 20, 0.96)" strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function ClockIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke="rgba(0, 8, 20, 0.96)" strokeWidth="1.5" />
      <Path d="M12 6.5v5.5h4.5" stroke="rgba(0, 8, 20, 0.96)" strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function HomeIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 10l9-7 9 7v10a2 2 0 01-2 2H5a2 2 0 01-2-2V10z"
        stroke="rgba(0, 8, 20, 0.96)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M9 22V12h6v10" stroke="rgba(0, 8, 20, 0.96)" strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

// ── Main Appointment Detail Screen ──────────────────────────────────────────

export function StaffAppointmentDetailScreen() {
  const insets = useSafeAreaInsets();
  const safeRouter = useSafeRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { getAppointmentById } = useStaffAppointments();

  const appointment = id ? getAppointmentById(id) : undefined;

  // Fallback if accessed without valid ID or empty store
  if (!appointment) {
    return (
      <View style={styles.container}>
        <StatusBar style="dark" />
        <View style={[styles.headerContainer, { paddingTop: insets.top }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => safeRouter.back()}
          >
            <ArrowLeftIcon size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Appointment Detail</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Appointment Not Found</Text>
          <TouchableOpacity
            style={styles.backHomeButton}
            onPress={() => safeRouter.back()}
          >
            <Text style={styles.backHomeButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isWaiting = appointment.status === 'waiting';
  const isInProgress = appointment.status === 'in-progress';
  const isHomeService = Boolean(
    (appointment as any).bookingType?.toLowerCase?.().includes('home') ||
      (appointment as any).serviceType?.toLowerCase?.().includes('home')
  );
  const [notifying, setNotifying] = useState(false);
  const [showArrivalToast, setShowArrivalToast] = useState(false);

  const handleNotifyClient = async () => {
    if (notifying) return;
    triggerLightHaptic();
    setNotifying(true);
    try {
      const res = await trendApi.bookings.sendNotice(
        appointment.id,
        'Your specialist is ready — please arrive at the salon to begin your appointment.',
        'staff'
      );
      if (res.ok) {
        setShowArrivalToast(true);
        setTimeout(() => setShowArrivalToast(false), 4500);
      } else {
        Alert.alert('Could Not Notify Client', res.error || 'Please try again.');
      }
    } catch {
      Alert.alert('Could Not Notify Client', 'Network error. Please try again.');
    } finally {
      setNotifying(false);
    }
  };

  const handleOpenDirection = () => {
    triggerLightHaptic();
    const addr = String((appointment as any).location || (appointment as any).address || '').trim();
    const url = addr
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}`
      : 'https://www.google.com/maps';
    Linking.openURL(url).catch(() => {});
  };

  const handleOpenMessage = () => {
    triggerLightHaptic();
    const clientId = String((appointment as any).clientId || '').trim();
    const clientAvatar =
      String((appointment as any).clientAvatarUrl || '').trim() ||
      (typeof (appointment.client?.photo as any)?.uri === 'string'
        ? (appointment.client.photo as any).uri
        : '');
    if (!clientId) {
      Alert.alert('Unable to Open Chat', 'Client account details are still loading. Please try again in a moment.');
      return;
    }
    safeRouter.push({
      pathname: STAFF_ROUTES.CHAT as any,
      params: {
        conversationId: clientId,
        participantId: clientId,
        participantName: appointment.client.name || 'Client',
        participantRole: 'Client',
        participantAvatar: clientAvatar,
      },
    } as any);
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* ── Arrival Notification Sent Toast (1:1 Figma L9024 popu notification) ── */}
      {showArrivalToast && (
        <View style={[styles.arrivalToast, { top: insets.top + 12 }]}>
          <View style={styles.arrivalToastIconHolder}>
            <Image
              source={require('../../../assets/icons/arrival-bell.png')}
              style={styles.arrivalToastIcon}
              resizeMode="contain"
            />
          </View>
          <View style={styles.arrivalToastTextCol}>
            <Text style={styles.arrivalToastTitle}>Arrival notification sent</Text>
            <Text style={styles.arrivalToastBody}>A reminder has been sent to the client</Text>
          </View>
        </View>
      )}

      {/* ── 1. Page Header (Category title e.g. "Haircut" / "Hair cut") ── */}
      <View style={[styles.headerContainer, { paddingTop: insets.top }]}>
        <View style={styles.headerContentRow}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={() => {
              triggerLightHaptic();
              safeRouter.back();
            }}
            accessibilityLabel="Back"
          >
            <ArrowLeftIcon size={24} />
          </TouchableOpacity>

          <Text style={styles.headerTitle} numberOfLines={1}>
            {appointment.service.serviceName || appointment.service.category}
          </Text>

          <View style={styles.headerSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 2. Top Banner (Waiting amber banner OR In-progress green banner with View button) ── */}
        {isWaiting && (
          <>
            <View style={styles.staffActionRow}>
              {isHomeService ? (
                <TouchableOpacity
                  style={styles.staffPrimaryActionBtn}
                  activeOpacity={0.85}
                  onPress={handleOpenDirection}
                >
                  <DirectionArrowIcon size={18} color="#FFFFFF" />
                  <Text style={styles.staffPrimaryActionText}>Direction</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.staffPrimaryActionBtn}
                  disabled={notifying}
                  activeOpacity={0.85}
                  onPress={handleNotifyClient}
                >
                  <BellNotifyIcon size={18} color="#FFFFFF" />
                  <Text style={styles.staffPrimaryActionText}>
                    {notifying ? 'Sending...' : 'Notify client'}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.staffSecondaryActionBtn}
                activeOpacity={0.8}
                onPress={handleOpenMessage}
              >
                <ChatMessageIcon size={18} color="rgba(0, 8, 20, 0.96)" />
                <Text style={styles.staffSecondaryActionText}>Message</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.waitingBanner}>
              <View style={styles.bannerIconCircle}>
                <WarningTriangleIcon size={20} />
              </View>
              <Text style={styles.waitingBannerText}>
                Waiting for clients arrival at your salon to begin the appointment
              </Text>
            </View>
          </>
        )}

        {isInProgress && (
          <View style={styles.inProgressBanner}>
            <View style={styles.bannerIconCircle}>
              <ProgressDashedSpinnerIcon size={16} />
            </View>
            <Text style={styles.inProgressBannerText}>Appointment in progress</Text>
            <TouchableOpacity
              style={styles.openPillButton}
              activeOpacity={0.85}
              onPress={() => {
                triggerLightHaptic();
                safeRouter.push({
                  pathname: STAFF_ROUTES.ONGOING_DETAIL as any,
                  params: { id: appointment.id },
                });
              }}
            >
              <Text style={styles.openPillText}>View</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── 3. Client Card (Gradient: 358x224px) ── */}
        <LinearGradient
          colors={['rgba(203, 230, 164, 0.92)', 'rgba(255, 255, 255, 0.96)']}
          locations={[-0.5, 0.82]}
          style={styles.clientCard}
        >
          {/* Top Row: Avatar, Name, New Client Pill */}
          <View style={styles.clientHeaderRow}>
            <View style={styles.clientAvatarBox}>
              {appointment.client.photo ? (
                <SafeImage
                  source={typeof appointment.client.photo === 'string' ? { uri: appointment.client.photo } : appointment.client.photo}
                  style={styles.clientAvatarImage}
                  resizeMode="cover"
                />
              ) : (
                <DefaultAvatarPlaceholder style={styles.clientAvatarImage} />
              )}
            </View>

            <View style={styles.clientNameCol}>
              <Text style={styles.clientNameText} numberOfLines={1}>
                {appointment.client.name}
              </Text>
              <View style={styles.clientBadgePill}>
                <Text style={styles.clientBadgeText}>
                  {appointment.client.isNew ? 'New Client' : 'Returning Client'}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom 3 Columns: Gender | Badge | Membership */}
          <View style={styles.clientStatsRow}>
            {/* Gender */}
            <View style={styles.statCol}>
              <View style={styles.statIconBox}>
                <GenderSymbolIcon size={20} />
              </View>
              <Text style={styles.statLabelText}>Gender</Text>
              <Text style={styles.statValueText}>{appointment.client.gender}</Text>
            </View>

            <View style={styles.verticalDivider} />

            {/* Badge */}
            <View style={styles.statCol}>
              <View style={styles.statIconBox}>
                <VerifiedCheckBadgeIcon size={20} />
              </View>
              <Text style={styles.statLabelText}>Badge</Text>
              <Text style={styles.statValueText}>{appointment.client.badge}</Text>
            </View>

            <View style={styles.verticalDivider} />

            {/* Membership */}
            <View style={styles.statCol}>
              <View style={styles.statIconBox}>
                <UserIcon size={20} />
              </View>
              <Text style={styles.statLabelText}>Membership</Text>
              <Text style={styles.statValueText}>{appointment.client.membershipAgeText}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* ── 4. Service Section (Card with Service info + Specialist row) ── */}
        <View style={styles.sectionWrapper}>
          <Text style={styles.sectionTitle}>Service</Text>

          <View style={styles.greyCard}>
            {/* Service Item Row */}
            <View style={styles.serviceItemRow}>
              <View style={styles.serviceImageBox}>
                {appointment.service.image ? (
                  <SafeImage
                    source={typeof appointment.service.image === 'string' ? { uri: appointment.service.image } : appointment.service.image}
                    style={styles.serviceImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.serviceImage, { backgroundColor: '#F2F3F7' }]} />
                )}
              </View>

              <View style={styles.serviceInfoCol}>
                <Text style={styles.serviceNameText} numberOfLines={1}>
                  {appointment.service.serviceName}
                </Text>
                <Text style={styles.servicePriceText}>
                  {formatNaira(appointment.service.price)}
                </Text>

                <View style={styles.serviceMetaRow}>
                  <View style={styles.durationRow}>
                    <SmallClockIcon size={16} />
                    <Text style={styles.metaLabelText}>{appointment.service.duration}</Text>
                  </View>
                  <View style={styles.ratingRow}>
                    <StarIcon size={16} />
                    <Text style={styles.metaLabelText}>{appointment.service.rating}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Subtle Divider */}
            <View style={styles.cardInternalDivider} />

            {/* Specialist Sub-section */}
            <View style={styles.specialistSection}>
              <Text style={styles.specialistHeaderLabel}>Specialist</Text>
              <View style={styles.specialistRow}>
                {appointment.specialist.photo ? (
                  <SafeImage
                    source={typeof appointment.specialist.photo === 'string' ? { uri: appointment.specialist.photo } : appointment.specialist.photo}
                    style={styles.specialistAvatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <DefaultAvatarPlaceholder style={styles.specialistAvatarImage} />
                )}

                <View style={styles.specialistInfoCol}>
                  <Text style={styles.specialistNameText} numberOfLines={1}>
                    {appointment.specialist.name}
                  </Text>
                  <Text style={styles.specialistRoleText} numberOfLines={1}>
                    {appointment.specialist.role}
                  </Text>
                  <View style={styles.specialistRatingRow}>
                    <StarIcon size={16} />
                    <Text style={styles.metaLabelText}>{appointment.specialist.rating}</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* ── 5. Appointment Information Section (Date, Time, Type) ── */}
        <View style={styles.sectionWrapper}>
          <Text style={styles.sectionTitle}>Appointment Information</Text>

          <View style={styles.greyCard}>
            {/* Date */}
            <View style={styles.infoRowBlock}>
              <Text style={styles.infoLabelText}>Appointment Date</Text>
              <View style={styles.infoValueRow}>
                <View style={styles.whiteIconCircle}>
                  <CalendarIcon size={22} />
                </View>
                <Text style={styles.infoValueText}>{appointment.date}</Text>
              </View>
            </View>

            {/* Time */}
            <View style={styles.infoRowBlock}>
              <Text style={styles.infoLabelText}>Appointment Time</Text>
              <View style={styles.infoValueRow}>
                <View style={styles.whiteIconCircle}>
                  <ClockIcon size={22} />
                </View>
                <Text style={styles.infoValueText}>{appointment.time}</Text>
              </View>
            </View>

            {/* Type */}
            <View style={styles.infoRowBlock}>
              <Text style={styles.infoLabelText}>Appointment Type</Text>
              <View style={styles.infoValueRow}>
                <View style={styles.whiteIconCircle}>
                  <HomeIcon size={22} />
                </View>
                <Text style={styles.infoValueText}>{appointment.type}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── 6. Note Section ── */}
        <View style={styles.sectionWrapper}>
          <Text style={styles.sectionTitle}>Note</Text>

          <View style={styles.noteCard}>
            <Text style={styles.noteText}>{appointment.note || 'leave a note for the staff'}</Text>
          </View>
        </View>
      </ScrollView>

      <NativeDockSpacer />
    </View>
  );
}

export default StaffAppointmentDetailScreen;

// ── 1:1 Figma Converted Styles ───────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ── Header (64px) ──
  headerContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    paddingBottom: 8,
  },
  headerContentRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
    textAlign: 'center',
    includeFontPadding: false,
  },
  headerSpacer: {
    width: 48,
  },

  // ── Scroll Content ──
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 24,
  },

  // ── Top Banners ──
  waitingBanner: {
    width: '100%',
    maxWidth: 358,
    alignSelf: 'center',
    minHeight: 56,
    backgroundColor: 'rgba(246, 240, 230, 0.96)',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  waitingBannerText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(248, 155, 24, 0.96)',
    includeFontPadding: false,
  },
  inProgressBanner: {
    width: '100%',
    maxWidth: 358,
    alignSelf: 'center',
    height: 52,
    backgroundColor: 'rgba(238, 248, 238, 0.8)',
    borderRadius: 16,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inProgressBannerText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(12, 121, 12, 0.96)',
    includeFontPadding: false,
  },
  bannerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  openPillButton: {
    width: 69,
    height: 36,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  openPillText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: '#FFFFFF',
    includeFontPadding: false,
  },

  // ── Client Card (Gradient: 358x224px) ──
  clientCard: {
    width: '100%',
    maxWidth: 358,
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: 0.5,
    borderColor: '#CBE6A4',
    padding: 16,
    gap: 20,
  },
  clientHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  clientAvatarBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
  },
  clientAvatarImage: {
    width: 64,
    height: 64,
  },
  clientNameCol: {
    flex: 1,
    gap: 6,
  },
  clientNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
  clientBadgePill: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(10, 95, 10, 0.1)',
  },
  clientBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(10, 95, 10, 0.9)',
    includeFontPadding: false,
  },
  clientStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  statLabelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },
  statValueText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
  verticalDivider: {
    width: 1,
    height: 48,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },

  // ── Sections & Grey Cards ──
  sectionWrapper: {
    width: '100%',
    maxWidth: 358,
    alignSelf: 'center',
    gap: 12,
  },
  sectionTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
    includeFontPadding: false,
  },
  greyCard: {
    width: '100%',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 24,
    padding: 16,
    gap: 16,
  },
  serviceItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  serviceImageBox: {
    width: 88,
    height: 88,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 4,
    shadowColor: 'rgba(133, 139, 148, 0.08)',
    shadowOffset: { width: 4, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceImage: {
    width: 80,
    height: 80,
    borderRadius: 12,
  },
  serviceInfoCol: {
    flex: 1,
    gap: 6,
  },
  serviceNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
  servicePriceText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },
  serviceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLabelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },
  cardInternalDivider: {
    height: 1,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },

  // ── Specialist ──
  specialistSection: {
    gap: 8,
  },
  specialistHeaderLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
  specialistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  specialistAvatarImage: {
    width: 80,
    height: 80,
    borderRadius: 24,
  },
  specialistInfoCol: {
    flex: 1,
    gap: 4,
  },
  specialistNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
  specialistRoleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },
  specialistRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  // ── Appointment Information Rows ──
  infoRowBlock: {
    gap: 8,
  },
  infoLabelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },
  infoValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  whiteIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoValueText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },

  // ── Note Section ──
  noteCard: {
    width: '100%',
    minHeight: 108,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 24,
    padding: 16,
    justifyContent: 'space-between',
  },
  noteText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },
  noteCounterText: {
    alignSelf: 'flex-end',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
    marginTop: 12,
  },

  // ── Fallback ──
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  backHomeButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#000814',
  },
  backHomeButtonText: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  // ── Staff Notify client / Direction + Message Action Row (1:1 Figma L6465: height 40, gap 26, Inter 500 16/24) ──
  staffActionRow: {
    width: '100%',
    maxWidth: 358,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    height: 40,
    marginBottom: 4,
  },
  staffPrimaryActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(133, 139, 148, 0.16)',
        shadowOffset: { width: 8, height: 16 },
        shadowOpacity: 1,
        shadowRadius: 24,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  staffPrimaryActionText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: '#FFFFFF',
  },
  staffSecondaryActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  staffSecondaryActionText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  // ── Arrival Notification Sent Toast (1:1 Figma L9024 popu notification: radius 24, minHeight 106, gap 24, 48x48 holder) ──
  arrivalToast: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 50,
    minHeight: 106,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 24,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(133, 139, 148, 0.16)',
        shadowOffset: { width: 8, height: 16 },
        shadowOpacity: 1,
        shadowRadius: 24,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  arrivalToastIconHolder: {
    width: 48,
    height: 48,
    borderRadius: 31,
    padding: 4,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  arrivalToastIcon: {
    width: 40,
    height: 40,
  },
  arrivalToastTextCol: {
    flex: 1,
    gap: 8,
  },
  arrivalToastTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DM Sans',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  arrivalToastBody: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DM Sans',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});
