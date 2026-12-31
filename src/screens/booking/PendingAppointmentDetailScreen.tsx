import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { SafeImage } from '../../components/ui/SafeImage';
import { bookingStore } from '../../utils/bookingStore';
import { InAppShareModal } from '../../components/InAppShareModal';
import { EmptyBookedItemScreen } from './EmptyBookedItemScreen';
import { useBookingContext } from '../../store/BookingContext';
import { getServiceByIdOrName } from '../../constants/serviceCatalog';
import { typography } from '../../constants/theme';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { useLiveCatalog } from '../../hooks/useLiveCatalog';
import { trendApi } from '../../api/trendApi';
import {
  ClientRescheduleSheet,
  ReschedulePopupToast,
  PendingRescheduleData,
} from '../../components/ClientRescheduleSheet';
import { RescheduleAppointmentModal } from '../../../provider/src/components/RescheduleAppointmentModal';

// ── Exact Figma Vector Icons ──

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

const ShareIcon = ({ size = 24, color = '#141B34' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3V15M12 3L8 7M12 3L16 7"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M4 11V19C4 20.1046 4.89543 21 6 21H18C19.1046 21 20 20.1046 20 19V11"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
    />
  </Svg>
);

const WalkingManIcon = ({ size = 24, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="5" r="2" stroke={color} strokeWidth={1.5} />
    <Path
      d="M10 9L12 14L15 11L18 14"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 14L10 20"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M15 11L16 8L13 7L10 9L7 11"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GoldClockIcon = ({ size = 24 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" stroke="rgba(248, 155, 24, 0.96)" strokeWidth={1.5} />
    <Path
      d="M12 7V12L15 15"
      stroke="rgba(248, 155, 24, 0.96)"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GreenApprovedCheckIcon = ({ size = 24 }: { size?: number }) => (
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

const ClockTimeSmallIcon = ({ size = 18, color = 'rgba(96, 96, 102, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
    <Circle cx="9" cy="9" r="7.5" stroke={color} strokeWidth={1.2} />
    <Path
      d="M9 5.5V9H12"
      stroke={color}
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GoldStarSmallIcon = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <Path
      d="M8 1.5L9.9 5.36L14.16 5.98L11.08 8.98L11.81 13.22L8 11.22L4.19 13.22L4.92 8.98L1.84 5.98L6.1 5.36L8 1.5Z"
      fill="rgba(248, 155, 24, 0.96)"
    />
  </Svg>
);

const LocationPinIcon = ({ size = 20, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) => (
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

const CalendarIcon = ({ size = 24, color = 'rgba(192, 192, 204, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="3" y="4" width="18" height="17" rx="3" stroke={color} strokeWidth={1.5} />
    <Path d="M3 9H21" stroke={color} strokeWidth={1.5} />
    <Path d="M8 2V5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    <Path d="M16 2V5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
  </Svg>
);

const ClockGreyIcon = ({ size = 24, color = 'rgba(192, 192, 204, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.5} />
    <Path d="M12 7V12L15 15" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
  </Svg>
);

const MessageMultipleIcon = ({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 17V6C3 4.89543 3.89543 4 5 4H17C18.1046 4 19 4.89543 19 6V14C19 15.1046 18.1046 16 17 16H6.5L3 19.5V17Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M8 18.5V20C8 20.5523 8.44772 21 9 21H18.5L21 22.5V10C21 9.44772 20.5523 9 20 9H19"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// ── Exact Laurel Wreath Icons for "Begin Appointment" (Figma: laurel-wreath-left-01 / right-01) ──
const LaurelWreathLeftIcon = ({ size = 24, color = '#FFFFFF' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Leaf 1 (Top) */}
    <Path
      d="M13.5 3C15 4.5 14.5 6.2 13 6.8C11.5 6.2 11 4.5 13.5 3Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 2 (Upper Left) */}
    <Path
      d="M10 5.5C11.5 6.8 11.2 8.5 9.8 9.2C8.5 8.5 8.2 6.8 10 5.5Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 3 (Middle Left) */}
    <Path
      d="M8 10C9.5 11.2 9.2 13 7.8 13.8C6.5 13 6.2 11.2 8 10Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 4 (Lower Left) */}
    <Path
      d="M8.5 15C10 16.2 9.8 18 8.4 18.8C7.1 18 6.8 16.2 8.5 15Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 5 (Bottom) */}
    <Path
      d="M12 18.5C13.5 19.8 13 21.5 11.5 22C10 21.5 9.8 19.8 12 18.5Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const LaurelWreathRightIcon = ({ size = 24, color = '#FFFFFF' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Leaf 1 (Top) */}
    <Path
      d="M10.5 3C9 4.5 9.5 6.2 11 6.8C12.5 6.2 13 4.5 10.5 3Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 2 (Upper Right) */}
    <Path
      d="M14 5.5C12.5 6.8 12.8 8.5 14.2 9.2C15.5 8.5 15.8 6.8 14 5.5Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 3 (Middle Right) */}
    <Path
      d="M16 10C14.5 11.2 14.8 13 16.2 13.8C17.5 13 17.8 11.2 16 10Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 4 (Lower Right) */}
    <Path
      d="M15.5 15C14 16.2 14.2 18 15.6 18.8C16.9 18 17.2 16.2 15.5 15Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Leaf 5 (Bottom) */}
    <Path
      d="M12 18.5C10.5 19.8 11 21.5 12.5 22C14 21.5 14.2 19.8 12 18.5Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const PendingAppointmentDetailScreen = () => {
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();
  const bottomInset = Platform.OS === 'android' ? Math.max(insets.bottom, 56) : Math.max(insets.bottom, 16);
  const params = useLocalSearchParams();
  const { appointments, activeAppointment, updateAppointmentStatus, cancelAppointment } = useBookingContext();

  const targetAppointment = React.useMemo(() => {
    if (params.id) {
      const found = appointments.find((a) => a.id === params.id);
      if (found) return found;
    }
    const foundPending = appointments.find((a) => a.status === 'pending' || a.status === 'approved');
    if (foundPending) return foundPending;
    if (activeAppointment && (activeAppointment.status === 'pending' || activeAppointment.status === 'approved')) {
      return activeAppointment;
    }
    return null;
  }, [appointments, params.id, activeAppointment]);

  const hasAppointment = Boolean(targetAppointment) || Boolean(params.name || params.serviceName || params.date);

  const bookedAppointmentsCount = React.useMemo(
    () => appointments.filter((a) => a.status === 'pending' || a.status === 'approved').length,
    [appointments]
  );

  // Derive appointment status directly from real backend/context state
  const appointmentState: 'pending' | 'approved' =
    targetAppointment?.status === 'approved' || (!targetAppointment && (params.status as string) === 'approved')
      ? 'approved'
      : 'pending';

  // Client-side Appointment Reschedule Request state (1:1 Figma node 7294-15175)
  const bookingIdForReschedule = String((params.id as string) || targetAppointment?.id || '');
  const [pendingReschedule, setPendingReschedule] = useState<PendingRescheduleData | null>(null);
  const [rescheduleSheetOpen, setRescheduleSheetOpen] = useState(false);
  const [rescheduleSecondsLeft, setRescheduleSecondsLeft] = useState(0);
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleToast, setRescheduleToast] = useState<'accepted_updating' | 'accepted_done' | 'declined' | null>(null);
  const [lastReschedulePattern, setLastReschedulePattern] = useState<'date' | 'time' | 'both'>('date');
  const lastOpenedRescheduleAtRef = React.useRef<number | null>(null);

  useEffect(() => {
    if (!bookingIdForReschedule) return;
    let mounted = true;
    const checkReschedule = async () => {
      try {
        const res = await trendApi.bookings.getById(bookingIdForReschedule);
        if (!mounted || !res?.ok || !res.data) return;
        const bk = res.data.booking || res.data;
        const raw = bk?.reschedule_request;
        const parsed: PendingRescheduleData | null =
          typeof raw === 'string' ? JSON.parse(raw) : raw || null;

        // Compute remaining seconds using server clock when available to avoid phone clock skew
        const serverNow = Number(bk?.server_now);
        const serverRemaining = Number(bk?.reschedule_remaining_seconds);
        let secs = 0;
        if (parsed) {
          if (Number.isFinite(serverRemaining) && bk?.reschedule_remaining_seconds !== undefined) {
            secs = Math.max(0, Math.floor(serverRemaining));
          } else if (Number.isFinite(serverNow) && serverNow > 0) {
            secs = Math.max(0, Math.floor((Number(parsed.expires_at) - serverNow) / 1000));
          } else {
            secs = Math.max(0, Math.floor((Number(parsed.expires_at) - Date.now()) / 1000));
          }
        }

        if (parsed && secs > 0) {
          const reqStamp = Number((parsed as any).requested_at || parsed.expires_at || 1);
          setPendingReschedule(parsed);
          setLastReschedulePattern(parsed.pattern || 'date');
          setRescheduleSecondsLeft(secs);
          if (lastOpenedRescheduleAtRef.current !== reqStamp) {
            lastOpenedRescheduleAtRef.current = reqStamp;
            setRescheduleSheetOpen(true);
          }
        } else {
          lastOpenedRescheduleAtRef.current = null;
          setPendingReschedule(null);
          setRescheduleSecondsLeft(0);
        }
      } catch {
        // non-fatal
      }
    };
    checkReschedule();
    const poll = setInterval(checkReschedule, 3000);
    return () => {
      mounted = false;
      clearInterval(poll);
    };
  }, [bookingIdForReschedule]);

  useEffect(() => {
    if (rescheduleSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setRescheduleSecondsLeft((s) => {
        if (s <= 1) {
          setPendingReschedule(null);
          setRescheduleSheetOpen(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [rescheduleSecondsLeft > 0]);

  const rescheduleTimerText = `${Math.floor(rescheduleSecondsLeft / 60)}:${String(
    rescheduleSecondsLeft % 60
  ).padStart(2, '0')}`;

  const handleRespondReschedule = async (accept: boolean) => {
    if (!bookingIdForReschedule || rescheduleSubmitting) return;
    setRescheduleSubmitting(true);
    try {
      const res = await trendApi.bookings.rescheduleRespond(bookingIdForReschedule, accept);
      if (!res.ok) {
        Alert.alert('Reschedule Update Failed', res.error || 'Please try again.');
        return;
      }
      setRescheduleSheetOpen(false);
      setPendingReschedule(null);
      setRescheduleSecondsLeft(0);
      if (accept) {
        setRescheduleToast('accepted_updating');
        setTimeout(() => setRescheduleToast('accepted_done'), 1400);
        setTimeout(() => setRescheduleToast(null), 5000);
      } else {
        setRescheduleToast('declined');
        setTimeout(() => setRescheduleToast(null), 4500);
      }
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isOptionSheetOpen, setIsOptionSheetOpen] = useState<boolean>(false);
  const [clientRescheduleOpen, setClientRescheduleOpen] = useState<boolean>(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [noticeSending, setNoticeSending] = useState<boolean>(false);
  const [noticeSent, setNoticeSent] = useState<boolean>(false);
  const [noticeFeedbackToast, setNoticeFeedbackToast] = useState<{
    kind: 'success' | 'error';
    title: string;
    message: string;
  } | null>(null);
  const { salons: liveSalons } = useLiveCatalog();

  useEffect(() => {
    if (!noticeFeedbackToast) return;
    const t = setTimeout(() => setNoticeFeedbackToast(null), 4500);
    return () => clearTimeout(t);
  }, [noticeFeedbackToast]);

  useEffect(() => {
    if (!noticeSent) return;
    const t = setTimeout(() => setNoticeSent(false), 15000);
    return () => clearTimeout(t);
  }, [noticeSent]);

  if (!hasAppointment) {
    return (
      <EmptyBookedItemScreen
        title="Appointments"
        onGoBack={() => safeRouter.replace('/home/bookings' as any)}
        onExploreLocations={() => safeRouter.replace('/home' as any)}
      />
    );
  }

  // Dynamic Parameters with fallback to live active appointment or Figma defaults
  const serviceName = (params.name as string) || (params.serviceName as string) || targetAppointment?.serviceName || bookingStore.getServiceName() || 'Service';
  const price = (params.price as string) || (targetAppointment ? `₦${targetAppointment.totalPrice.toLocaleString()}` : `₦${(bookingStore.getFinalTotal() || 0).toLocaleString()}`);
  const duration = (params.duration as string) || targetAppointment?.duration || bookingStore.getDuration() || '';
  const rating = (params.rating as string) || targetAppointment?.rating || bookingStore.getRating() || 'New';
  const appointmentType = (params.appointmentType as string) || targetAppointment?.appointmentType || bookingStore.getAppointmentType() || 'In-Person';
  const ticketNumber = (params.ticketNumber as string) || targetAppointment?.ticketNumber || '';
  const bookedDate = (params.date as string) || (params.bookedDay as string) || targetAppointment?.date || bookingStore.getAppointmentDate() || '';
  const bookedTime = (params.time as string) || (params.bookedTime as string) || targetAppointment?.time || bookingStore.getAppointmentTime() || '';
  const locationAddress = (params.address as string) || targetAppointment?.salonAddress || bookingStore.getSalonAddress() || '';
  const salonName = (params.salonName as string) || (params.salon as string) || targetAppointment?.salonName || bookingStore.getSalonName() || 'TREND Salon';
  const salonId = (params.salonId as string) || (targetAppointment as any)?.salonId || bookingStore.getSalonId() || '';
  const similarSalonsCount = liveSalons.filter((s) => s.id !== salonId).length;

  const handleBookAlternativeSalons = () => {
    setIsOptionSheetOpen(false);
    safeRouter.push('/home/explore' as any);
  };

  // Dynamic Service Image resolution
  const catalogService = getServiceByIdOrName((params.serviceId as string) || bookingStore.getServiceId(), serviceName);
  const serviceImageSource =
    params.image ||
    params.serviceImage ||
    targetAppointment?.serviceImage ||
    bookingStore.getServiceImage() ||
    catalogService?.image ||
    null;

  const handleGoBack = () => {
    if (params.from === 'list' && bookedAppointmentsCount > 1) {
      safeRouter.replace('/booked-appointments' as any);
    } else {
      safeRouter.replace('/home/bookings' as any);
    }
  };

  const handleContactSupport = () => {
    safeRouter.push('/contact-support' as any);
  };

  const handleMessage = () => {
    safeRouter.push({
      pathname: '/chat/[id]',
      params: {
        id: salonId,
        name: salonName,
      },
    } as any);
  };

  const handleBeginAppointment = async () => {
    if (targetAppointment) {
      await updateAppointmentStatus(targetAppointment.id, 'ongoing');
    }
    safeRouter.push({
      pathname: '/ongoing-appointment',
      params: {
        id: targetAppointment?.id,
        name: serviceName,
        price: price,
        duration: duration,
        rating: rating,
        appointmentType: appointmentType,
        ticketNumber: ticketNumber,
        date: bookedDate,
        time: bookedTime,
        address: locationAddress,
      },
    } as any);
  };

  const handleConfirmDiscard = async () => {
    setIsCancelModalOpen(false);
    if (targetAppointment) {
      await cancelAppointment(targetAppointment.id, 'User cancelled');
    }
    // Transition to Cancelled Booking Detail Screen
    safeRouter.replace({
      pathname: '/cancelled-booking',
      params: {
        id: targetAppointment?.id,
        name: serviceName,
        price: price,
        duration: duration,
        rating: rating,
        ticketNumber: ticketNumber,
        date: bookedDate,
        time: bookedTime,
        address: locationAddress,
      },
    } as any);
  };

  const handleReviewAppointment = () => {
    safeRouter.push({
      pathname: '/review-appointment',
      params: {
        id: targetAppointment?.id || (params.id as string),
        name: serviceName,
        price: price,
        duration: duration,
        rating: rating,
        appointmentType: appointmentType,
        ticketNumber: ticketNumber,
        date: bookedDate,
        time: bookedTime,
        address: locationAddress,
        paymentOption: params.paymentOption,
        paymentMethod: params.paymentMethod,
      },
    } as any);
  };

  const handleLocationPress = () => {
    safeRouter.push({
      pathname: '/salon/location',
      params: {
        salonId: salonId,
        name: salonName,
        address: locationAddress,
        price: price,
        rating: rating,
      },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Page Header (Figma: height 64px, padding 8px 16px, borderBottom 1px) ── */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={handleGoBack}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeftIcon size={24} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Appointment</Text>

        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => setIsShareModalOpen(true)}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ShareIcon size={24} />
        </TouchableOpacity>
      </View>

      {/* ── Scrollable Body Content ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 130 + bottomInset },
        ]}
      >
        {/* ── 1. Top Card: Booking Type Indicator (Figma: 358x82, radius 24px) ── */}
        <View style={styles.bookingTypeCard}>
          {/* Left: Walking Man Icon + Booking Type Name */}
          <View style={styles.bookingTypeLeftGroup}>
            <View style={styles.walkIconContainer}>
              <WalkingManIcon size={20} />
            </View>
            <View style={styles.bookingTypeDetails}>
              <Text style={styles.bookingTypeCaption}>Booking Type</Text>
              <Text style={styles.bookingTypeValue}>{appointmentType}</Text>
            </View>
          </View>

          {/* Right: Pending Status vs Approved Badge */}
          {appointmentState === 'pending' ? (
            <View style={styles.pendingStatusGroup}>
              <GoldClockIcon size={24} />
              <Text style={styles.pendingStatusText}>Pending</Text>
            </View>
          ) : (
            <View style={styles.approvedStatusGroup}>
              <GreenApprovedCheckIcon size={24} />
              <Text style={styles.approvedStatusText}>Approved</Text>
            </View>
          )}
        </View>

        {/* ── 2. Approval Notes Section (Figma: height 68px, gap 8px) ── */}
        <View style={styles.noteSection}>
          <Text style={styles.noteHeader}>Note</Text>
          <Text style={styles.noteBody}>
            {appointmentState === 'pending'
              ? 'Waiting for Service provider to accept your appointment'
              : 'Appointment accepted! Press BEGIN only when you arrive at the salon.'}
          </Text>
        </View>

        {/* ── 3. Booked Tag Main Container (Figma: 358x384, radius 24px) ── */}
        <View style={styles.bookedTagCard}>
          {/* Top Service Content Row: Image + Details */}
          <View style={styles.serviceHeaderContent}>
            {/* Service Thumbnail (88x88, radius 24px) */}
            <View style={styles.imageFrame}>
              <SafeImage
                source={serviceImageSource}
                style={styles.serviceImage}
                resizeMode="cover"
              />
            </View>

            {/* Service Text Information */}
            <View style={styles.serviceInfoColumn}>
              <Text style={styles.serviceNameText} numberOfLines={1}>
                {serviceName}
              </Text>
              <Text style={styles.servicePriceText}>{price}</Text>

              {/* Duration & Star Rating */}
              <View style={styles.serviceMetaRow}>
                <View style={styles.durationMeta}>
                  <ClockTimeSmallIcon size={16} />
                  <Text style={styles.metaLabelText}>{duration}</Text>
                </View>

                <View style={styles.ratingMeta}>
                  <GoldStarSmallIcon size={14} />
                  <Text style={styles.metaLabelText}>{rating}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Location Address Banner (Figma: 326x36, radius 8px, bg #f8f9fa) */}
          <TouchableOpacity
            style={styles.locationBanner}
            activeOpacity={0.7}
            onPress={handleLocationPress}
          >
            <LocationPinIcon size={18} />
            <Text style={styles.locationBannerText} numberOfLines={1}>
              {locationAddress}
            </Text>
          </TouchableOpacity>

          {/* Booked Day & Booked Time Double White Boxes (Figma: 326x72) */}
          <View style={styles.dateTimeBoxesRow}>
            {/* Left Box: Booked Day */}
            <View style={styles.dateTimeBox}>
              <CalendarIcon size={22} />
              <View style={styles.dateTimeBoxTextCol}>
                <Text style={styles.boxCaptionText}>Booked day</Text>
                <Text style={styles.boxValueText}>{bookedDate}</Text>
              </View>
            </View>

            {/* Divider Line */}
            <View style={styles.verticalDividerLine} />

            {/* Right Box: Booked Time */}
            <View style={styles.dateTimeBox}>
              <ClockGreyIcon size={22} />
              <View style={styles.dateTimeBoxTextCol}>
                <Text style={styles.boxCaptionText}>Booked Time</Text>
                <Text style={styles.boxValueText}>{bookedTime}</Text>
              </View>
            </View>
          </View>

          {/* Appointment Ticket & Review Link */}
          <View style={styles.ticketAndReviewRow}>
            <View style={styles.ticketColumn}>
              <Text style={styles.ticketCaptionText}>Appointment Ticket</Text>
              <Text style={styles.ticketValueText}>{ticketNumber}</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleReviewAppointment}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.reviewAppointmentLinkText}>Review Appointment</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Approved In-Person State ONLY: Clean full-width Send Notice pill below card (never shown for Home Service) */}
        {appointmentState === 'approved' && !String(appointmentType || '').toLowerCase().includes('home') && (
          <TouchableOpacity
            style={[
              styles.sendNoticeFullButton,
              noticeSent && styles.sendNoticeFullButtonSent,
              noticeSending && styles.sendNoticeFullButtonDisabled,
            ]}
            activeOpacity={0.8}
            disabled={noticeSending}
            onPress={async () => {
              if (noticeSending) return;
              if (!bookingIdForReschedule) {
                setNoticeFeedbackToast({
                  kind: 'error',
                  title: 'Could not send notice',
                  message: 'Missing appointment ID. Please go back and reopen this appointment.',
                });
                return;
              }
              setNoticeSending(true);
              try {
                const res = await trendApi.bookings.sendNotice(
                  bookingIdForReschedule,
                  'Hello am on my way'
                );
                if (!res.ok) {
                  setNoticeFeedbackToast({
                    kind: 'error',
                    title: 'Could not send notice',
                    message: res.error || 'Unable to notify your beautician right now. Please try again.',
                  });
                  return;
                }
                setNoticeSent(true);
                setNoticeFeedbackToast({
                  kind: 'success',
                  title: 'Notice sent',
                  message: 'Your beautician and staff have been notified that you are on your way.',
                });
              } catch {
                setNoticeFeedbackToast({
                  kind: 'error',
                  title: 'Could not send notice',
                  message: 'Network error while sending notice. Please try again.',
                });
              } finally {
                setNoticeSending(false);
              }
            }}
          >
            {noticeSending ? (
              <View style={styles.sendNoticeButtonRow}>
                <ActivityIndicator size="small" color="rgba(0, 8, 20, 0.96)" />
                <Text style={styles.sendNoticeFullButtonText}>Sending notice...</Text>
              </View>
            ) : noticeSent ? (
              <Text style={styles.sendNoticeFullButtonSentText}>Notice sent ✓</Text>
            ) : (
              <Text style={styles.sendNoticeFullButtonText}>Send notice (I'm on my way)</Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* ── Sticky Bottom Action Bar (1:1 Figma: 2 buttons, gap 16, height 48) ── */}
      <View style={[styles.bottomActionBar, { paddingBottom: bottomInset }]}>
        {appointmentState === 'pending' ? (
          <>
            {/* Left: Message provider Button */}
            <TouchableOpacity
              style={styles.contactProviderButton}
              activeOpacity={0.85}
              onPress={handleMessage}
            >
              <MessageMultipleIcon size={20} color="#FFFFFF" />
              <Text style={styles.contactProviderText} numberOfLines={1}>
                {pendingReschedule ? 'Message provider' : 'Message'}
              </Text>
            </TouchableOpacity>

            {/* Right: 3:00 Reschedule Countdown Pill (when request pending) OR Cancel Button */}
            {pendingReschedule && rescheduleSecondsLeft > 0 ? (
              <TouchableOpacity
                style={styles.cancelApprovedButton}
                activeOpacity={0.8}
                onPress={() => setRescheduleSheetOpen(true)}
              >
                <Text style={[styles.cancelApprovedText, { color: 'rgba(204, 41, 41, 0.9)' }]} numberOfLines={1}>
                  {rescheduleTimerText}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.cancelApprovedButton}
                activeOpacity={0.8}
                onPress={() => setIsOptionSheetOpen(true)}
              >
                <Text style={styles.cancelApprovedText} numberOfLines={1}>Cancel</Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          <>
            {/* Left: Begin Appointment Button (1:1 Figma: flex 1, single line) */}
            <TouchableOpacity
              style={styles.beginAppointmentButton}
              activeOpacity={0.85}
              onPress={handleBeginAppointment}
            >
              <LaurelWreathLeftIcon size={20} color="#FFFFFF" />
              <Text style={styles.beginAppointmentText} numberOfLines={1}>Begin Appointment</Text>
              <LaurelWreathRightIcon size={20} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Right: 3:00 Reschedule Countdown Pill OR Cancel Button */}
            {pendingReschedule && rescheduleSecondsLeft > 0 ? (
              <TouchableOpacity
                style={styles.cancelApprovedButton}
                activeOpacity={0.8}
                onPress={() => setRescheduleSheetOpen(true)}
              >
                <Text style={[styles.cancelApprovedText, { color: 'rgba(204, 41, 41, 0.9)' }]} numberOfLines={1}>
                  {rescheduleTimerText}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.cancelApprovedButton}
                activeOpacity={0.8}
                onPress={() => setIsOptionSheetOpen(true)}
              >
                <Text style={styles.cancelApprovedText} numberOfLines={1}>Cancel</Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      {noticeFeedbackToast && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setNoticeFeedbackToast(null)}
          style={[
            styles.noticeToastCard,
            noticeFeedbackToast.kind === 'error' && styles.noticeToastCardError,
          ]}
        >
          <Text
            style={[
              styles.noticeToastTitle,
              noticeFeedbackToast.kind === 'error' && styles.noticeToastTitleError,
            ]}
          >
            {noticeFeedbackToast.title}
          </Text>
          <Text style={styles.noticeToastMessage}>{noticeFeedbackToast.message}</Text>
        </TouchableOpacity>
      )}

      <ReschedulePopupToast
        type={rescheduleToast}
        businessName={targetAppointment?.salonName || String(params.salonName || 'Salon')}
        pattern={lastReschedulePattern}
      />

      <ClientRescheduleSheet
        visible={rescheduleSheetOpen}
        businessName={targetAppointment?.salonName || String(params.salonName || 'Salon')}
        serviceImage={targetAppointment?.serviceImage || null}
        oldDate={targetAppointment?.date || String(params.date || '')}
        oldTime={targetAppointment?.time || String(params.time || '')}
        request={pendingReschedule}
        submitting={rescheduleSubmitting}
        onDecline={() => handleRespondReschedule(false)}
        onAccept={() => handleRespondReschedule(true)}
        onClose={() => setRescheduleSheetOpen(false)}
      />

      <NativeDockSpacer />

      {/* ── Select Option Bottom Sheet (1:1 Figma converter tokens: Cancel appointment / Book alternative salons) ── */}
      <Modal
        visible={isOptionSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsOptionSheetOpen(false)}
      >
        <TouchableOpacity
          style={styles.optionSheetBackdrop}
          activeOpacity={1}
          onPress={() => setIsOptionSheetOpen(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.optionBottomSheet, { paddingBottom: Math.max(insets.bottom, 24) }]}
          >
            {/* Header: Centered "Select option" + Right circular Close X (48x48) */}
            <View style={styles.optionSheetHeader}>
              <View style={styles.optionSheetHeaderSpacer} />
              <Text style={styles.optionSheetTitle}>Select option</Text>
              <TouchableOpacity
                style={styles.optionSheetCloseBtn}
                activeOpacity={0.75}
                onPress={() => setIsOptionSheetOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close options"
              >
                <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M18 6L6 18M6 6L18 18"
                    stroke="#141B34"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>

            {/* Option Cards List (gap: 32px, paddingHorizontal: 16px) */}
            <View style={styles.optionCardsList}>
              {/* Option 1: Cancel appointment */}
              <TouchableOpacity
                style={styles.optionCard}
                activeOpacity={0.82}
                onPress={() => {
                  setIsOptionSheetOpen(false);
                  setTimeout(() => setIsCancelModalOpen(true), 180);
                }}
              >
                <View style={styles.optionCardTextCol}>
                  <Text style={styles.optionCardTitle}>Cancel appointment</Text>
                  <Text style={styles.optionCardSubtitle}>Free cancellation</Text>
                </View>
                <View style={styles.optionCardArrowBtn}>
                  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M5 12H19M19 12L13 6M19 12L13 18"
                      stroke="rgba(0, 8, 20, 0.96)"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
              </TouchableOpacity>

              {/* Option 2: Book alternative salons */}
              <TouchableOpacity
                style={styles.optionCard}
                activeOpacity={0.82}
                onPress={handleBookAlternativeSalons}
              >
                <View style={styles.optionCardTextCol}>
                  <Text style={styles.optionCardTitle}>Book alternative salons</Text>
                  <Text style={styles.optionCardSubtitle}>
                    {similarSalonsCount > 0
                      ? `${similarSalonsCount} Similar ${similarSalonsCount === 1 ? 'salon' : 'salons'} near you`
                      : 'Explore similar salons near you'}
                  </Text>
                </View>
                <View style={styles.optionCardArrowBtn}>
                  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M5 12H19M19 12L13 6M19 12L13 18"
                      stroke="rgba(0, 8, 20, 0.96)"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
              </TouchableOpacity>

              {/* Option 3: Reschedule appointment */}
              <TouchableOpacity
                style={styles.optionCard}
                activeOpacity={0.82}
                onPress={() => {
                  setIsOptionSheetOpen(false);
                  setClientRescheduleOpen(true);
                }}
              >
                <View style={styles.optionCardTextCol}>
                  <Text style={styles.optionCardTitle}>Reschedule appointment</Text>
                  <Text style={styles.optionCardSubtitle}>
                    Pick a new date or time for your appointment
                  </Text>
                </View>
                <View style={styles.optionCardArrowBtn}>
                  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M5 12H19M19 12L13 6M19 12L13 18"
                      stroke="rgba(0, 8, 20, 0.96)"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ── Client-Initiated Reschedule Modal ── */}
      <RescheduleAppointmentModal
        visible={clientRescheduleOpen}
        onClose={() => setClientRescheduleOpen(false)}
        onSendRequest={async ({ date, start }) => {
          if (bookingIdForReschedule && date && start) {
            const res = await trendApi.bookings.reschedule(bookingIdForReschedule, { date, start });
            if (!res.ok) {
              Alert.alert('Could Not Reschedule', res.error || 'That time slot is not available.');
              return;
            }
          }
          setClientRescheduleOpen(false);
          Alert.alert('Appointment Rescheduled', 'Your appointment has been updated and the salon has been notified.');
        }}
      />

      {/* ── Cancel Appointment Confirmation Pop-up (1:1 Figma converter tokens) ── */}
      <Modal
        visible={isCancelModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCancelModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.cancelModalContainer}>
            <View style={styles.cancelDescriptionBlock}>
              <Text style={styles.cancelModalTitle}>Cancel Appointment</Text>
              <Text style={styles.cancelModalSubtitle}>
                If cancel the appointment, you will lose all discounts.
              </Text>
            </View>

            <View style={styles.cancelModalActions}>
              <TouchableOpacity
                style={styles.modalDiscardButton}
                activeOpacity={0.85}
                onPress={handleConfirmDiscard}
              >
                <Text style={styles.modalDiscardText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalDismissButton}
                activeOpacity={0.75}
                onPress={() => setIsCancelModalOpen(false)}
              >
                <Text style={styles.modalDismissText}>Keep</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Share Modal ── */}
      <InAppShareModal
        visible={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        title={`${serviceName} Appointment`}
        url={`https://trend.org.ng/appointment/${ticketNumber}`}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web'
      ? { maxWidth: 460, width: '100%' as any, alignSelf: 'center' as const }
      : {}),
  },

  // ── Header ──
  headerRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
  },
  headerButton: {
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
  },

  // ── Scroll Content ──
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 20,
  },

  // ── 1. Booking Type Indicator Card ──
  bookingTypeCard: {
    width: '100%',
    height: 82,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bookingTypeLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  walkIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.04)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  bookingTypeDetails: {
    gap: 2,
  },
  bookingTypeCaption: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  bookingTypeValue: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  pendingStatusGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pendingStatusDetails: {
    gap: 2,
    alignItems: 'flex-start',
  },
  pendingStatusText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: 'rgba(248, 155, 24, 0.96)',
  },
  pendingTimerText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: 'rgba(248, 155, 24, 0.96)',
  },
  approvedStatusGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  approvedStatusText: {
    ...typography.button,
    color: 'rgba(12, 121, 12, 0.96)',
  },

  // ── 2. Approval Notes Section ──
  noteSection: {
    gap: 6,
    paddingHorizontal: 4,
  },
  noteHeader: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_700Bold',
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: 'rgba(248, 155, 24, 0.96)',
  },
  noteBody: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: '#000000',
  },

  // ── 3. Booked Tag Main Container ──
  bookedTagCard: {
    width: '100%',
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    padding: 16,
    gap: 20,
  },
  serviceHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  imageFrame: {
    width: 88,
    height: 88,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  serviceImage: {
    width: '100%',
    height: '100%',
  },
  serviceInfoColumn: {
    flex: 1,
    gap: 4,
  },
  serviceNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  servicePriceText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: Platform.OS === 'ios' ? 0.6 : 0.5,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  serviceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 2,
  },
  durationMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLabelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: 'rgba(96, 96, 102, 0.96)',
  },

  // ── Location Banner ──
  locationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  locationBannerText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    textDecorationLine: 'underline',
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // ── Date & Time Double Boxes ──
  dateTimeBoxesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateTimeBox: {
    flex: 1,
    height: 72,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
    shadowColor: 'rgba(0, 0, 0, 0.03)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 1,
  },
  verticalDividerLine: {
    width: 1,
    height: 36,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  dateTimeBoxTextCol: {
    flex: 1,
    gap: 2,
  },
  boxCaptionText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  boxValueText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: '#000000',
  },

  // ── Appointment Ticket & Review Row ──
  ticketAndReviewRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  ticketColumn: {
    gap: 2,
  },
  ticketCaptionText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  ticketValueText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: '#000000',
  },
  reviewAppointmentLinkText: {
    ...typography.button,
    fontSize: 15,
    lineHeight: 22,
    textDecorationLine: 'underline',
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // ── Sticky Bottom Action Bar (1:1 Figma: 2 buttons, gap 16) ──
  bottomActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(235, 235, 245, 0.96)',
    shadowColor: 'rgba(133, 139, 148, 0.12)',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 8,
  },

  // Pending State Bottom Buttons
  contactProviderButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: 'rgba(133, 139, 148, 0.08)',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 4,
  },
  contactProviderText: {
    ...typography.button,
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  cancelCountdownButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelCountdownText: {
    ...typography.button,
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(204, 41, 41, 0.9)',
  },

  // Approved State: Full-width Send Notice button below card
  sendNoticeFullButton: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sendNoticeFullButtonText: {
    ...typography.button,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  sendNoticeFullButtonSent: {
    backgroundColor: '#ECFDF3',
    borderColor: '#1F9E2E',
  },
  sendNoticeFullButtonDisabled: {
    opacity: 0.72,
  },
  sendNoticeButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  sendNoticeFullButtonSentText: {
    ...typography.button,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: '#147A22',
  },
  noticeToastCard: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    top: Platform.OS === 'ios' ? 60 : 20,
    left: 16,
    right: 16,
    maxWidth: 440,
    alignSelf: 'center',
    zIndex: 99999,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(31, 158, 46, 0.28)',
    paddingVertical: 14,
    paddingHorizontal: 18,
    gap: 4,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(0, 8, 20, 0.16)',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 1,
        shadowRadius: 20,
      },
      android: {
        elevation: 10,
      },
      web: {
        boxShadow: '0px 10px 24px rgba(0, 8, 20, 0.14)',
      } as any,
    }),
  },
  noticeToastCardError: {
    borderColor: 'rgba(204, 41, 41, 0.32)',
  },
  noticeToastTitle: {
    ...typography.button,
    fontSize: 15,
    lineHeight: 20,
    color: '#147A22',
  },
  noticeToastTitleError: {
    color: 'rgba(204, 41, 41, 0.92)',
  },
  noticeToastMessage: {
    ...typography.body,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(0, 8, 20, 0.72)',
  },

  // Approved State Bottom Buttons (1:1 Figma: flex 1 Begin Appointment + 112px Cancel/3:00, gap 16)
  beginAppointmentButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 8,
  },
  beginAppointmentText: {
    ...typography.button,
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
  },
  cancelApprovedButton: {
    minWidth: 112,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  cancelApprovedText: {
    ...typography.button,
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(204, 41, 41, 0.9)',
  },

  // ── Select Option Bottom Sheet (1:1 Figma converter tokens) ──
  optionSheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    justifyContent: 'flex-end',
  },
  optionBottomSheet: {
    width: '100%',
    minHeight: 370,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 24,
    paddingHorizontal: 16,
  },
  optionSheetHeader: {
    width: '100%',
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  optionSheetHeaderSpacer: {
    width: 48,
    height: 48,
  },
  optionSheetTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
    textAlign: 'center',
  },
  optionSheetCloseBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionCardsList: {
    width: '100%',
    gap: 28,
  },
  optionCard: {
    width: '100%',
    minHeight: 94,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  optionCardTextCol: {
    flex: 1,
    gap: 8,
  },
  optionCardTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
  },
  optionCardSubtitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  optionCardArrowBtn: {
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Cancel Appointment Pop-up (1:1 Figma converter tokens) ──
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  cancelModalContainer: {
    width: '100%',
    maxWidth: 328,
    minHeight: 176,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: 16,
    gap: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.15)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 30,
    elevation: 10,
  },
  cancelDescriptionBlock: {
    width: '100%',
    gap: 8,
    alignItems: 'center',
  },
  cancelModalTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
    textAlign: 'center',
  },
  cancelModalSubtitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
  },
  cancelModalActions: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
  },
  modalDiscardButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalDiscardText: {
    ...typography.button,
    fontSize: 16,
    color: 'rgba(204, 41, 41, 0.9)',
  },
  modalDismissButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalDismissText: {
    ...typography.button,
    fontSize: 16,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});

export default PendingAppointmentDetailScreen;
