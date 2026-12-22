import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useSafeRouter } from '../../utils/safeNavigation';
import { SafeImage } from '../../components/ui/SafeImage';
import { EmptyBookedItemScreen } from './EmptyBookedItemScreen';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { useBookingContext, Appointment } from '../../store/BookingContext';

const FONT_MEDIUM = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium';
const FONT_REGULAR = Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular';

const ArrowLeftIcon = ({ size = 24, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4.5 12H19.5"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M10 18C10 18 4.5 13.58 4.5 12C4.5 10.42 10 6 10 6"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GoldClockIcon = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" stroke="rgba(248, 155, 24, 0.96)" strokeWidth={1.8} />
    <Path
      d="M12 7V12L15 15"
      stroke="rgba(248, 155, 24, 0.96)"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GreenCheckIcon = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="10" fill="rgba(12, 121, 12, 0.96)" />
    <Path
      d="M8 12.5L10.5 15L16 9.5"
      stroke="#FFFFFF"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CalendarSmallIcon = ({ size = 15, color = 'rgba(96, 96, 102, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="17" rx="3" stroke={color} strokeWidth={1.5} />
    <Path d="M3 9H21" stroke={color} strokeWidth={1.5} />
    <Path d="M8 2V5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    <Path d="M16 2V5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
  </Svg>
);

const LocationPinSmallIcon = ({ size = 15, color = 'rgba(96, 96, 102, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
    <Path
      d="M10 2.5C6.96 2.5 4.5 4.96 4.5 8C4.5 12.25 10 17.5 10 17.5C10 17.5 15.5 12.25 15.5 8C15.5 4.96 13.04 2.5 10 2.5Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx="10" cy="8" r="2.5" stroke={color} strokeWidth={1.5} />
  </Svg>
);

export const BookedAppointmentsListScreen = () => {
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();
  const { appointments } = useBookingContext();

  const bookedAppointments = React.useMemo(
    () => appointments.filter((a) => a.status === 'pending' || a.status === 'approved'),
    [appointments]
  );

  const handleGoBack = () => {
    safeRouter.replace('/home/bookings' as any);
  };

  const handleSelectAppointment = (apt: Appointment) => {
    safeRouter.push({
      pathname: '/appointment',
      params: {
        id: apt.id,
        from: 'list',
      },
    } as any);
  };

  if (bookedAppointments.length === 0) {
    return (
      <EmptyBookedItemScreen
        title="Appointments"
        onGoBack={handleGoBack}
        onExploreLocations={() => safeRouter.replace('/home' as any)}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Page Header ── */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleGoBack}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeftIcon size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          Appointments ({bookedAppointments.length})
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 24 },
        ]}
      >
        {bookedAppointments.map((apt) => {
          const isApproved = apt.status === 'approved';
          const imageSource =
            apt.serviceImage || (apt.salonImage ? { uri: apt.salonImage } : null);
          const bookingTypeLabel = apt.appointmentType || 'In-Person';

          return (
            <TouchableOpacity
              key={apt.id}
              style={styles.card}
              activeOpacity={0.85}
              onPress={() => handleSelectAppointment(apt)}
            >
              {/* Top Row: Thumbnail + Info + Status Pill */}
              <View style={styles.cardTopRow}>
                <View style={styles.thumbFrame}>
                  <SafeImage
                    source={imageSource}
                    style={styles.thumbImage}
                    resizeMode="cover"
                  />
                </View>

                <View style={styles.cardMainInfo}>
                  <View style={styles.titleStatusRow}>
                    <Text style={styles.serviceTitle} numberOfLines={1}>
                      {apt.serviceName || apt.styleName || 'Service'}
                    </Text>
                    <View
                      style={[
                        styles.statusPill,
                        isApproved ? styles.approvedPill : styles.pendingPill,
                      ]}
                    >
                      {isApproved ? <GreenCheckIcon size={14} /> : <GoldClockIcon size={14} />}
                      <Text
                        style={[
                          styles.statusText,
                          isApproved ? styles.approvedText : styles.pendingText,
                        ]}
                      >
                        {isApproved ? 'Approved' : 'Pending'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.priceText}>
                    ₦{Number(apt.totalPrice || 0).toLocaleString()}
                  </Text>

                  <View style={styles.metaBadgeRow}>
                    <View style={styles.typeChip}>
                      <Text style={styles.typeChipText}>{bookingTypeLabel}</Text>
                    </View>
                    {apt.ticketNumber ? (
                      <Text style={styles.ticketText}>{apt.ticketNumber}</Text>
                    ) : null}
                  </View>
                </View>
              </View>

              {/* Divider */}
              <View style={styles.divider} />

              {/* Bottom Meta: Date/Time & Location */}
              <View style={styles.bottomMeta}>
                <View style={styles.metaRow}>
                  <CalendarSmallIcon size={15} />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {apt.date}
                    {apt.time ? ` • ${apt.time}` : ''}
                  </Text>
                </View>

                {(apt.salonAddress || apt.salonName) ? (
                  <View style={styles.metaRow}>
                    <LocationPinSmallIcon size={15} />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {apt.salonAddress || apt.salonName}
                    </Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        })}

        <NativeDockSpacer />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 8, 20, 0.06)',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: FONT_MEDIUM,
    fontSize: 18,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 8, 20, 0.08)',
    ...Platform.select({
      ios: {
        shadowColor: '#000814',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 2px 10px rgba(0, 8, 20, 0.05)',
      },
    }),
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  thumbFrame: {
    width: 72,
    height: 72,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  cardMainInfo: {
    flex: 1,
    gap: 4,
  },
  titleStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceTitle: {
    flex: 1,
    fontFamily: FONT_MEDIUM,
    fontSize: 16,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pendingPill: {
    backgroundColor: 'rgba(248, 155, 24, 0.12)',
  },
  approvedPill: {
    backgroundColor: 'rgba(12, 121, 12, 0.12)',
  },
  statusText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
  },
  pendingText: {
    color: 'rgba(209, 126, 8, 0.96)',
  },
  approvedText: {
    color: 'rgba(12, 121, 12, 0.96)',
  },
  priceText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 15,
    color: 'rgba(0, 8, 20, 0.85)',
  },
  metaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  typeChip: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  typeChipText: {
    fontFamily: FONT_REGULAR,
    fontSize: 12,
    color: 'rgba(0, 8, 20, 0.78)',
  },
  ticketText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 12,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0, 8, 20, 0.06)',
    marginVertical: 10,
  },
  bottomMeta: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
    fontFamily: FONT_REGULAR,
    fontSize: 13,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});
