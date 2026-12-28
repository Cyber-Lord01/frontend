import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BusinessStatusSwitch } from '../../components/BusinessStatusSwitch';
import { CategoryFourDotLoader } from '../../components/CategoryFourDotLoader';
import { DashboardCard } from '../../components/DashboardCard';
import { LoadingOverlay } from '../../components/LoadingOverlay';
import { PayoutTermsNotice } from '../../components/payout/PayoutTermsNotice';
import { ProviderDashboardSkeleton } from '../../components/ProviderDashboardSkeleton';
import { ConnectAccountModal } from '../../components/tutorial/ConnectAccountModal';
import { useSilentSync } from '../../../../src/hooks/useSilentSync';
import { SpotlightOverlay } from '../../components/tutorial/SpotlightOverlay';
import { TrialNoticeModal } from '../../components/tutorial/TrialNoticeModal';
import { TutorialTarget } from '../../components/tutorial/TutorialTarget';
import { TutorialVideoModal } from '../../components/tutorial/TutorialVideoModal';
import { WelcomeCard } from '../../components/tutorial/WelcomeCard';
import { deriveStaffStatus, mapOngoingAppointmentsToStaffBusy } from '../../constants/staffStatus.config';
import { FORCE_FIRST_TIME_FLOW } from '../../constants/tutorial.config';
import { OWNER_TUTORIAL_VIDEOS, TUTORIAL_STEPS } from '../../constants/tutorialSteps';
import { useNativeBackExitGuard } from '../../utils/exitAppGuard';
import { useFirstTime } from '../../context/FirstTimeContext';
import { useProviderOnboarding } from '../../context/ProviderOnboardingContext';
import { useProviderProfile } from '../../context/ProviderProfileContext';
import { useUnreadMessagesCount } from '../../context/MessagesContext';
import { useStaffStore as useStaffContextStore } from '../../context/StaffContext';
import { useWorkPhotos } from '../../context/WorkPhotosContext';
import { useReviews } from '../../context/ReviewsContext';
import { useServices } from '../../hooks/useServices';
import {
  useAppointments,
  useOngoingAppointments,
  appointmentStore,
  hydrateProviderBookingsFromApi,
  resetProviderBookingsHydration,
} from '../../store/appointmentStore';
import { trendApi } from '../../api/trendApi';
import { DashboardNotificationBanner } from '../../components/DashboardNotificationBanner';
import {
  getAlertPermissionState,
  requestAlertPermission,
  playNotificationChime,
} from '../../utils/providerAlerts';
import { useBusinessStore } from '../../store/businessStore';
import { useStaffStore } from '../../store/staffStore';
import { useBottomInset } from '../../utils/bottomInset';
import { triggerLightHaptic } from '../../utils/haptics';
import { useSafeRouter } from '../../utils/safeNavigation';
import { formatDisplayLocation } from '../../utils/locationFormatter';

import { SafeImage } from '../../components/SafeImage';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── 1:1 Vector Icons ──────────────────────────────────────────────────────────

function Location01Icon({ size = 16, color = 'rgba(96, 96, 102, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 1.333c-2.761 0-5 2.239-5 5 0 3.889 5 8.334 5 8.334s5-4.445 5-8.334c0-2.761-2.239-5-5-5z"
        stroke={color}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="8" cy="6.333" r="1.8" stroke={color} strokeWidth="1.2" />
    </Svg>
  );
}

function CalendarDaysIcon({ size = 20, color = 'rgba(248, 155, 24, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x="2.5" y="3.33" width="15" height="14.17" rx="2.5" stroke={color} strokeWidth="1.5" />
      <Path d="M2.5 8.33h15" stroke={color} strokeWidth="1.5" />
      <Path d="M6.67 1.67v3.33M13.33 1.67v3.33" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <Circle cx="6" cy="11.5" r="0.75" fill={color} />
      <Circle cx="10" cy="11.5" r="0.75" fill={color} />
      <Circle cx="14" cy="11.5" r="0.75" fill={color} />
      <Circle cx="6" cy="14.5" r="0.75" fill={color} />
      <Circle cx="10" cy="14.5" r="0.75" fill={color} />
    </Svg>
  );
}

function LoaderIcon({ size = 20, color = 'rgba(12, 121, 12, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 2.5v2.5M10 15v2.5M15 10h2.5M2.5 10H5M13.53 6.46l1.77-1.76M4.69 15.31l1.77-1.77M13.53 13.54l1.77 1.77M4.69 4.7l1.77 1.76"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function UserMultipleIcon({ size = 20, color = 'rgba(115, 3, 124, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="147 1028 20 20" fill="none">
      <Path
        d="M157.833 1037.17C157.833 1035.33 156.341 1033.83 154.5 1033.83C152.659 1033.83 151.167 1035.33 151.167 1037.17C151.167 1039.01 152.659 1040.5 154.5 1040.5C156.341 1040.5 157.833 1039.01 157.833 1037.17Z"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M156.199 1034.3C156.177 1034.15 156.167 1033.99 156.167 1033.83C156.167 1031.99 157.659 1030.5 159.5 1030.5C161.341 1030.5 162.833 1031.99 162.833 1033.83C162.833 1035.67 161.341 1037.17 159.5 1037.17C158.879 1037.17 158.299 1037 157.801 1036.7"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M159.5 1045.5C159.5 1042.74 157.261 1040.5 154.5 1040.5C151.739 1040.5 149.5 1042.74 149.5 1045.5"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M164.5 1042.17C164.5 1039.41 162.261 1037.17 159.5 1037.17"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DashboardCircleIcon({ size = 20, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x="2.5" y="2.5" width="6.25" height="6.25" rx="1.5" stroke={color} strokeWidth="1.25" />
      <Rect x="11.25" y="2.5" width="6.25" height="6.25" rx="1.5" stroke={color} strokeWidth="1.25" />
      <Rect x="2.5" y="11.25" width="6.25" height="6.25" rx="1.5" stroke={color} strokeWidth="1.25" />
      <Rect x="11.25" y="11.25" width="6.25" height="6.25" rx="1.5" stroke={color} strokeWidth="1.25" />
    </Svg>
  );
}

function AddCircleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="147 856 20 20" fill="none">
      <Path
        d="M165.333 866C165.333 861.398 161.602 857.667 157 857.667C152.397 857.667 148.667 861.398 148.667 866C148.667 870.602 152.397 874.333 157 874.333C161.602 874.333 165.333 870.602 165.333 866Z"
        fill="#1A82FF"
        fillOpacity="0.9"
        stroke="#1A82FF"
        strokeOpacity="0.9"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M157 862.667V869.333M160.333 866H153.667" stroke="white" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function Album02Icon({ size = 20, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="338 852 20 20" fill="none">
      <Path
        d="M352.583 856.775V857.243M352.817 857.001H352.375M353 857.001C353 857.231 352.813 857.417 352.583 857.417C352.353 857.417 352.167 857.231 352.167 857.001C352.167 856.771 352.353 856.584 352.583 856.584C352.813 856.584 353 856.771 353 857.001Z"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M345.917 858.666C345.917 856.309 345.917 855.131 346.649 854.398C347.381 853.666 348.56 853.666 350.917 853.666C353.274 853.666 354.452 853.666 355.184 854.398C355.917 855.131 355.917 856.309 355.917 858.666V862C355.917 864.357 355.917 865.535 355.184 866.267C354.452 867 353.274 867 350.917 867C348.56 867 347.381 867 346.649 866.267C345.917 865.535 345.917 864.357 345.917 862V858.666Z"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M343.519 856.999C341.743 857.484 340.804 857.815 340.347 858.606C339.829 859.503 340.134 860.641 340.744 862.918L341.607 866.137C342.217 868.414 342.522 869.552 343.419 870.07C344.316 870.588 345.454 870.283 347.731 869.673C348.133 869.565 348.499 869.467 348.833 869.373"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M345.917 863.666L348.724 860.858C349.061 860.522 349.517 860.333 349.993 860.333C350.573 860.333 351.116 860.613 351.453 861.084L355.083 866.166"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TriangleIcon({ size = 10 }: { size?: number }) {
  return (
    <Svg width={10} height={9} viewBox="93.01 5.45 9.98 9.05" fill="none">
      <Path
        d="M94.7967 8.61237C95.9194 6.81161 96.4807 5.91123 97.2163 5.64C97.7225 5.45333 98.2775 5.45333 98.7837 5.64C99.5193 5.91123 100.081 6.81161 101.203 8.61237C102.467 10.6392 103.099 11.6527 102.987 12.4889C102.911 13.0625 102.626 13.5865 102.188 13.9581C101.55 14.5 100.366 14.5 98 14.5C95.6336 14.5 94.4504 14.5 93.8119 13.9581C93.374 13.5865 93.0889 13.0625 93.0125 12.4889C92.9013 11.6527 93.5331 10.6392 94.7967 8.61237Z"
        fill="#0C790C"
        fillOpacity={0.96}
      />
    </Svg>
  );
}

function Comment01Icon({ size = 20, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="147 1204 20 20" fill="none">
      <Path
        d="M153.667 1215.25H160.333M153.667 1211.08H157"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M152.082 1219.83C150.999 1219.73 150.187 1219.4 149.643 1218.86C148.667 1217.88 148.667 1216.31 148.667 1213.17V1212.75C148.667 1209.61 148.667 1208.04 149.643 1207.06C150.619 1206.08 152.19 1206.08 155.333 1206.08H158.667C161.809 1206.08 163.381 1206.08 164.357 1207.06C165.333 1208.04 165.333 1209.61 165.333 1212.75V1213.17C165.333 1216.31 165.333 1217.88 164.357 1218.86C163.381 1219.83 161.809 1219.83 158.667 1219.83C158.199 1219.84 157.827 1219.88 157.462 1219.96C156.463 1220.19 155.539 1220.7 154.625 1221.15C153.323 1221.78 152.672 1222.1 152.263 1221.8C151.481 1221.22 152.245 1219.42 152.417 1218.58"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function TaskEdit02Icon({ size = 20, color = '#141B34' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="338 1208 20 20" fill="none">
      <Path
        d="M353.833 1218V1214.67C353.833 1212.31 353.833 1211.13 353.101 1210.4C352.369 1209.67 351.19 1209.67 348.833 1209.67H345.5C343.143 1209.67 341.964 1209.67 341.232 1210.4C340.5 1211.13 340.5 1212.31 340.5 1214.67V1221.33C340.5 1223.69 340.5 1224.87 341.232 1225.6C341.964 1226.33 343.143 1226.33 345.5 1226.33H347.167"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M350.083 1209.67H344.25C344.25 1210.85 344.25 1211.43 344.616 1211.8C344.982 1212.17 345.571 1212.17 346.75 1212.17H347.583C348.762 1212.17 349.351 1212.17 349.717 1211.8C350.083 1211.43 350.083 1210.85 350.083 1209.67Z"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M343.833 1220.5H347.167M343.833 1217.17H350.5"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M351.114 1226.04L349.667 1226.33L349.956 1224.89C350.015 1224.59 350.159 1224.32 350.371 1224.11L353.759 1220.72C354.056 1220.43 354.536 1220.43 354.833 1220.72L355.278 1221.17C355.574 1221.46 355.574 1221.94 355.278 1222.24L351.89 1225.63C351.678 1225.84 351.408 1225.99 351.114 1226.04Z"
        stroke={color}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DashboardNavIcon({ size = 24, active = true }: { size?: number; active?: boolean }) {
  const color = active ? 'rgba(0, 8, 20, 0.96)' : 'rgba(96, 96, 102, 0.96)';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="7.5" height="7.5" rx="2" fill={active ? color : 'none'} stroke={color} strokeWidth="1.5" />
      <Rect x="13.5" y="3" width="7.5" height="7.5" rx="2" fill={active ? color : 'none'} stroke={color} strokeWidth="1.5" />
      <Rect x="3" y="13.5" width="7.5" height="7.5" rx="2" fill={active ? color : 'none'} stroke={color} strokeWidth="1.5" />
      <Rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" fill={active ? color : 'none'} stroke={color} strokeWidth="1.5" />
    </Svg>
  );
}

function ChattingNavIcon({ size = 24, active = false }: { size?: number; active?: boolean }) {
  const color = active ? 'rgba(0, 8, 20, 0.96)' : 'rgba(96, 96, 102, 0.96)';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 12C2 7.029 6.029 3 11 3h2c4.971 0 9 4.029 9 9 0 4.971-4.029 9-9 9H8l-4.5 1.5L5 18C3.12 16.32 2 14.28 2 12z"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M8 10h8M8 14h5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function ProfileNavIcon({ size = 24, active = false }: { size?: number; active?: boolean }) {
  const color = active ? 'rgba(0, 8, 20, 0.96)' : 'rgba(96, 96, 102, 0.96)';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.5" />
      <Circle cx="12" cy="9" r="3" stroke={color} strokeWidth="1.5" />
      <Path d="M6.5 18c1.5-2.5 3.5-3.5 5.5-3.5s4 1 5.5 3.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

// ── Screen Component ─────────────────────────────────────────────────────────

// Persistent module-level scroll offset to restore exact user position upon returning to Dashboard
let lastDashboardScrollOffset = 0;

export const ProviderDashboardScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const safeRouter = useSafeRouter();

  // Bottom Navigation Bar calculations via centralized useBottomInset:
  // With no native dock (insets.bottom === 0): completely flush with screen bottom (bottom: 0).
  // With native dock: sits comfortably above it with DOCK_GAP (24px).
  const { tabBottomOffset, tabScrollPadding, bottomFadeHeight } = useBottomInset();
  const { business, toggleIsOpen, updateProfile } = useBusinessStore();
  const { appointments } = useAppointments();
  const { ongoingAppointments } = useOngoingAppointments();
  const [alertPerm, setAlertPerm] = useState(() => getAlertPermissionState());
  const [isAlertsModalOpen, setIsAlertsModalOpen] = useState(false);
  const [quickActionBusy, setQuickActionBusy] = useState<'accept' | 'decline' | null>(null);

  const handleDismissAlertsModal = useCallback(() => {
    setIsAlertsModalOpen(false);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('trend_provider_alert_prompt_dismissed_at', String(Date.now()));
      }
    } catch {
      // ignore
    }
  }, []);

  const handleEnableAlerts = useCallback(async () => {
    setIsAlertsModalOpen(false);
    const next = await requestAlertPermission();
    setAlertPerm(next);
    if (next === 'granted') {
      playNotificationChime('booking');
    } else {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('trend_provider_alert_prompt_dismissed_at', String(Date.now()));
        }
      } catch {
        // ignore
      }
    }
  }, []);

  const handleQuickBookingAction = useCallback(
    async (bookingId: string, action: 'accept' | 'decline') => {
      if (quickActionBusy) return;
      setQuickActionBusy(action);
      try {
        const res =
          action === 'accept'
            ? await trendApi.bookings.accept(bookingId)
            : await trendApi.bookings.decline(bookingId);
        if (res.ok) {
          appointmentStore.removePendingLocal(bookingId);
          resetProviderBookingsHydration();
          await hydrateProviderBookingsFromApi(true);
          triggerLightHaptic();
        }
      } finally {
        setQuickActionBusy(null);
      }
    },
    [quickActionBusy]
  );

  const latestPendingBooking = appointments.length > 0 ? appointments[0] : null;
  const { staffList } = useStaffStore();

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editName, setEditName] = useState(business.name);
  const [editAddress, setEditAddress] = useState(business.address);

  const handleOpenEditModal = () => {
    setEditName(business.name);
    setEditAddress(business.address);
    setIsEditModalVisible(true);
  };

  const handleSaveBusinessDetails = () => {
    if (editName.trim()) {
      updateProfile({
        name: editName.trim(),
        address: editAddress.trim() || business.address,
      });
    }
    setIsEditModalVisible(false);
  };

  const { services, isLoading: isServicesLoading, reloadServices } = useServices();
  const { photos: workPhotos } = useWorkPhotos();
  const { staff: contextStaff, refreshStaff } = useStaffContextStore();
  const { reviews } = useReviews();

  const pendingAppointmentsCount = appointments.length;
  const ongoingAppointmentsCount = ongoingAppointments.length;
  const liveOngoingForStaff = useMemo(
    () => mapOngoingAppointmentsToStaffBusy(ongoingAppointments),
    [ongoingAppointments]
  );
  const totalStaffCount = contextStaff.length > 0 ? contextStaff.length : staffList.length;
  const onDutyStaffCount = useMemo(() => {
    if (!business.isOpen) return 0;
    if (contextStaff.length > 0) {
      return contextStaff.filter(
        (s) => deriveStaffStatus(s, liveOngoingForStaff, new Date(), business.isOpen).status !== 'closed'
      ).length;
    }
    return staffList.filter((s) => s.statusCode !== 'closed').length;
  }, [contextStaff, staffList, liveOngoingForStaff, business.isOpen]);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'messages' | 'profile'>('dashboard');
  const [isDashboardLoading, setIsDashboardLoading] = useState(true);
  const [showCategoryOverlay, setShowCategoryOverlay] = useState(false);
  const [showAddServiceOverlay, setShowAddServiceOverlay] = useState(false);
  const isNavigatingRef = useRef(false);

  const {
    phase,
    tutorialCompletedAt,
    hasDismissedPayoutPrompt,
    triggerConnectPrompt,
    currentStep,
    hasSeenFirstTime,
    hasCompletedTour,
    startFirstTimeFlow,
    handleGetStarted,
    handleNextStep,
    handlePrevStep,
    openVideo,
    closeVideo,
    finishTour,
    skipTour,
    handleCloseCompletion,
    isSpotlightTarget,
    registerScrollView,
    handleScroll,
    setScreenInsets,
    handleContentSizeChange,
    measureTarget,
    handleConnectAccount,
    handleMaybeLater,
    handleDismissTrialNotice,
  } = useFirstTime();

  const scrollViewRef = useRef<ScrollView>(null);
  const hasInitiatedSignupTourRef = useRef(false);

  useEffect(() => {
    setScreenInsets({ top: insets.top, bottom: insets.bottom });
  }, [insets.top, insets.bottom, setScreenInsets]);

  // Payouts First-Time Flow states
  const params = useLocalSearchParams<{ fromSignup?: string }>();
  const {
    ownerProfile,
    payoutMethod,
    setPayoutMethod,
    showDashboardOverlayAfterPayout,
    setShowDashboardOverlayAfterPayout,
    showDashboardOverlayAfterReport,
    setShowDashboardOverlayAfterReport,
    justSignedUp,
    setJustSignedUp,
    isGuestMode,
    setGuestMode,
  } = useProviderOnboarding();
  const [guestGateAction, setGuestGateAction] = useState<string | null>(null);

  // Show a clean confirmation-style notification pop-up once dashboard is ready (web only, never during tutorial or Guest preview)
  useEffect(() => {
    if (isGuestMode) return;
    if (Platform.OS !== 'web' || alertPerm !== 'default') return;
    if (phase !== 'idle' && phase !== 'done') return;
    if (isDashboardLoading) return;
    try {
      const lastDismissed = Number(
        typeof window !== 'undefined'
          ? window.localStorage.getItem('trend_provider_alert_prompt_dismissed_at')
          : 0
      );
      const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
      if (lastDismissed && Date.now() - lastDismissed < THREE_DAYS_MS) return;
    } catch {
      // ignore storage errors
    }
    const timer = setTimeout(() => {
      setIsAlertsModalOpen(true);
    }, 2200);
    return () => clearTimeout(timer);
  }, [alertPerm, phase, isDashboardLoading, isGuestMode]);
  const { ownerName: profileOwnerName } = useProviderProfile();
  const unreadMessagesCount = useUnreadMessagesCount();
  const [isPayoutTermsOpen, setIsPayoutTermsOpen] = useState(false);
  const [hasBackendPayout, setHasBackendPayout] = useState(false);

  const syncBusinessPayoutFromBackend = useCallback(async () => {
    try {
      const res = await trendApi.business.getMe();
      if (!res.ok || !res.data) return;
      const bz: any = res.data;
      const acctNum = String(
        bz.payout_account_number || bz.bank_account_number || bz.account_number || bz.payout?.account_number || ''
      ).trim();
      const bankName = String(
        bz.payout_bank_name || bz.bank_name || bz.payout?.bank_name || ''
      ).trim();
      const acctName = String(
        bz.payout_account_name || bz.bank_account_name || bz.account_name || bz.payout?.account_name || ''
      ).trim();
      if (acctNum && bankName) {
        setHasBackendPayout(true);
        if (!payoutMethod) {
          setPayoutMethod({
            bankName,
            bankId: bankName.toLowerCase().replace(/\s+/g, '-'),
            accountNumber: acctNum,
            accountName: acctName || bz.name || 'Account Holder',
            verified: true,
          });
        }
      }
    } catch {}
  }, [payoutMethod, setPayoutMethod]);

  // Hydrate saved payout wallet from backend on focus
  useFocusEffect(
    useCallback(() => {
      syncBusinessPayoutFromBackend();
    }, [syncBusinessPayoutFromBackend])
  );

  // Silent background sync every 25s + on tab return (zero skeleton loader)
  useSilentSync(
    useCallback(async () => {
      await Promise.all([
        syncBusinessPayoutFromBackend(),
        Promise.resolve(refreshStaff()),
        Promise.resolve(reloadServices()),
      ]);
    }, [syncBusinessPayoutFromBackend, refreshStaff, reloadServices]),
    25_000
  );

  const resolvedOwnerName =
    (ownerProfile?.fullName && ownerProfile.fullName.trim().length > 0)
      ? ownerProfile.fullName.trim()
      : (profileOwnerName && profileOwnerName.trim().length > 0)
      ? profileOwnerName.trim()
      : (business.name && business.name.trim().length > 0)
      ? business.name.trim()
      : '';

  useEffect(() => {
    if (showDashboardOverlayAfterPayout) {
      const timer = setTimeout(() => {
        setShowDashboardOverlayAfterPayout(false);
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [showDashboardOverlayAfterPayout, setShowDashboardOverlayAfterPayout]);

  useEffect(() => {
    if (showDashboardOverlayAfterReport) {
      const timer = setTimeout(() => {
        setShowDashboardOverlayAfterReport(false);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [showDashboardOverlayAfterReport, setShowDashboardOverlayAfterReport]);

  const hasOverlayReturn = showDashboardOverlayAfterPayout || showDashboardOverlayAfterReport;
  const isFromSignup = params.fromSignup === 'true' || justSignedUp;

  // Figma Annotation: "All screens returning back to the dashboard should go through a skeleton loader beforing seeing the dashboard"
  // Note: Return from Report Review Success or Payouts Success specifically requests normal 4-dot loader instead of skeleton.
  // Note: During active tutorial phases or signup arrival, skeleton loader is suppressed so content and targets stay mounted.
  useFocusEffect(
    useCallback(() => {
      isNavigatingRef.current = false;
      setShowCategoryOverlay(false);
      setShowAddServiceOverlay(false);
      refreshStaff();
      reloadServices();

      // If tutorial is currently in progress (welcome, tour, video, completion), do not show skeleton and do not re-trigger flow
      if (phase !== 'idle' && phase !== 'done') {
        setIsDashboardLoading(false);
        return;
      }

      if (hasOverlayReturn) {
        setIsDashboardLoading(false);
        return;
      }
      setIsDashboardLoading(true);
      const timer = setTimeout(() => {
        setIsDashboardLoading(false);
      }, 900);
      return () => {
        clearTimeout(timer);
        setIsDashboardLoading(true);
      };
    }, [hasOverlayReturn, phase, refreshStaff, reloadServices])
  );

  // Trigger tutorial welcome card and spotlight flow ONLY ONCE when arriving from sign-up (never in Guest mode)
  useEffect(() => {
    if (isGuestMode) return;
    if (isFromSignup && !hasInitiatedSignupTourRef.current && phase === 'idle') {
      hasInitiatedSignupTourRef.current = true;
      setJustSignedUp(false);
      setIsDashboardLoading(false);
      startFirstTimeFlow(true);
    }
  }, [isGuestMode, isFromSignup, phase, startFirstTimeFlow, setJustSignedUp]);

  // Android Native Back Button Guard for Root Dashboard:
  // - Closes overlays or modals if open.
  // - During active tutorial, FirstTimeContext manages step rollback / modal dismiss.
  // - Otherwise, prompts user with in-built Exit Confirmation Dialog; NEVER pops back to login/signup/auth!
  useNativeBackExitGuard({
    closeActiveModal: () => {
      if (phase === 'welcome' || phase === 'tour' || phase === 'completion' || phase === 'video') {
        return true;
      }
      if (isEditModalVisible) {
        setIsEditModalVisible(false);
        return true;
      }
      if (showCategoryOverlay) {
        setShowCategoryOverlay(false);
        return true;
      }
      if (showAddServiceOverlay) {
        setShowAddServiceOverlay(false);
        return true;
      }
      return false;
    },
  });

  // Scroll restoration: when dashboard loading resolves, immediately restore last scroll position
  useEffect(() => {
    if (!isDashboardLoading && lastDashboardScrollOffset > 0) {
      const t1 = setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: lastDashboardScrollOffset, animated: false });
      }, 50);
      const t2 = setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: lastDashboardScrollOffset, animated: false });
      }, 180);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [isDashboardLoading]);

  const safeNavigate = (route: string) => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    safeRouter.push(route as any);
    setTimeout(() => {
      isNavigatingRef.current = false;
    }, 700);
  };

  const handleCategoriesPress = () => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    setShowCategoryOverlay(true);
    setTimeout(() => {
      safeRouter.push('/category' as any);
      setTimeout(() => {
        setShowCategoryOverlay(false);
        isNavigatingRef.current = false;
      }, 350);
    }, 850);
  };

  const handleAddServicePress = () => {
    if (isNavigatingRef.current) return;
    if (!isGuestMode && !payoutMethod && !hasBackendPayout && services.length === 0) {
      triggerConnectPrompt();
      return;
    }
    isNavigatingRef.current = true;
    setShowAddServiceOverlay(true);
    setTimeout(() => {
      safeRouter.push('/services' as any);
      setTimeout(() => {
        setShowAddServiceOverlay(false);
        isNavigatingRef.current = false;
      }, 350);
    }, 850);
  };

  return (
    <View style={styles.screenContainer}>
      <StatusBar style="dark" />
      <DashboardNotificationBanner />

      {isDashboardLoading ? (
        <ProviderDashboardSkeleton />
      ) : (
        /* Main Scroll Content */
        <ScrollView
          ref={(node) => {
            (scrollViewRef as any).current = node;
            registerScrollView(node);
          }}
          scrollEnabled={true}
          scrollEventThrottle={16}
          onScroll={(e) => {
            const y = e.nativeEvent.contentOffset.y;
            if (y >= 0) {
              lastDashboardScrollOffset = y;
            }
            handleScroll(y);
          }}
          onContentSizeChange={(w, h) => {
            handleContentSizeChange(w, h);
            if (lastDashboardScrollOffset > 0) {
              scrollViewRef.current?.scrollTo({ y: lastDashboardScrollOffset, animated: false });
            }
          }}
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 16, 56),
              paddingBottom:
                tabScrollPadding + (phase === 'tour' ? 360 : 0),
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Business Name and Open/Closed Button (width: 358px, height: 52px) ── */}
          <View style={styles.businessHeader}>
            {/* Dashboard and Date / Address Info (Interactive - Tap to edit) */}
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.businessInfoColumn}
              disabled={phase === 'tour'}
              onPress={() => {
                if (isGuestMode) {
                  setGuestGateAction('edit your business profile');
                  return;
                }
                handleOpenEditModal();
              }}
            >
              {/* Luminous Lux (Full dynamic name) */}
              <Text style={styles.businessName} numberOfLines={1}>
                {isGuestMode ? 'Your Salon (Guest Preview)' : business.name}
              </Text>

              {/* Business Address Row */}
              <View style={styles.addressRow}>
                <Location01Icon size={16} color="rgba(96, 96, 102, 0.96)" />
                <Text style={styles.addressText} numberOfLines={1}>
                  {isGuestMode ? 'Explore mode — Nigeria' : formatDisplayLocation(business.address)}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Closed / Open Business Switch Toggle (width: 104px, height: 40px) */}
            <TutorialTarget id="business_status_switch" borderRadius={32}>
              <BusinessStatusSwitch
                isOpen={business.isOpen}
                onToggle={() => {
                  if (isGuestMode) {
                    setGuestGateAction('open or close your salon');
                    return;
                  }
                  toggleIsOpen();
                }}
                disabled={phase === 'tour'}
              />
            </TutorialTarget>
          </View>

          {/* ── Business Guest Mode Banner ── */}
          {isGuestMode && (
            <View style={styles.noServiceBannerCard}>
              <View style={styles.noServiceBannerHeader}>
                <View style={styles.noServiceDot} />
                <Text style={styles.noServiceBannerBadge}>Guest Preview</Text>
              </View>
              <Text style={styles.noServiceBannerTitle}>
                Explore Trend Business freely
              </Text>
              <Text style={styles.noServiceBannerMeta}>
                Create a business account when you&apos;re ready to publish services, add staff, and accept bookings.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 2 }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.noServiceBannerBtn}
                  onPress={() => {
                    setGuestMode(false);
                    safeRouter.push('/sign-up' as any);
                  }}
                >
                  <Text style={styles.noServiceBannerBtnText}>Create Account</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={[
                    styles.noServiceBannerBtn,
                    {
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: 'rgba(192, 192, 204, 0.96)',
                    },
                  ]}
                  onPress={() => {
                    setGuestMode(false);
                    safeRouter.push('/login' as any);
                  }}
                >
                  <Text style={[styles.noServiceBannerBtnText, { color: 'rgba(0, 8, 20, 0.96)' }]}>
                    Sign In
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── 0-Service Go-Live Banner (shown after tutorial until at least 1 service is added) ── */}
          {!isGuestMode && !isServicesLoading && services.length === 0 && phase === 'done' && (
            <View style={styles.noServiceBannerCard}>
              <View style={styles.noServiceBannerHeader}>
                <View style={styles.noServiceDot} />
                <Text style={styles.noServiceBannerBadge}>Salon Not Live Yet</Text>
              </View>
              <Text style={styles.noServiceBannerTitle}>
                Add your first service to start getting bookings
              </Text>
              <Text style={styles.noServiceBannerMeta}>
                Customers only see salons on Trend that have at least 1 active service listed.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.noServiceBannerBtn}
                onPress={handleAddServicePress}
              >
                <Text style={styles.noServiceBannerBtnText}>Add Service</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── Inline Pending Booking Quick-Action Card (when a new request arrives) ── */}
          {latestPendingBooking && phase !== 'tour' && (
            <View style={styles.pendingQuickCard}>
              <View style={styles.pendingQuickHeader}>
                <View style={styles.pendingPulseDot} />
                <Text style={styles.pendingQuickBadge}>
                  New Booking Request {appointments.length > 1 ? `(${appointments.length})` : ''}
                </Text>
              </View>
              <Text style={styles.pendingQuickTitle} numberOfLines={1}>
                {latestPendingBooking.title} · {latestPendingBooking.price}
              </Text>
              <Text style={styles.pendingQuickMeta} numberOfLines={1}>
                {latestPendingBooking.clientName}
                {latestPendingBooking.time ? ` · ${latestPendingBooking.time}` : ''}
              </Text>
              <View style={styles.pendingQuickButtons}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={quickActionBusy !== null}
                  style={styles.pendingAcceptBtn}
                  onPress={() => handleQuickBookingAction(latestPendingBooking.id, 'accept')}
                >
                  <Text style={styles.pendingAcceptBtnText}>
                    {quickActionBusy === 'accept' ? 'Accepting...' : 'Accept'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  disabled={quickActionBusy !== null}
                  style={styles.pendingDeclineBtn}
                  onPress={() => handleQuickBookingAction(latestPendingBooking.id, 'decline')}
                >
                  <Text style={styles.pendingDeclineBtnText}>
                    {quickActionBusy === 'decline' ? 'Declining...' : 'Decline'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Staff Dashboard Section (width: 358px) ── */}
          <View style={styles.sectionContainer}>
            {/* Section Heading: Appointment Dashboard */}
            <Text style={styles.sectionTitle}>Appointment Dashboard</Text>

            {/* Booking Dashboard 2x2 Grid (358px wide, 24px col gap, 40px row gap) */}
            <View style={styles.cardsGrid}>
              {/* ── Card 1: Appointments (167x120) with Notification Badge ── */}
              <DashboardCard
                targetId="appointments_card"
                cardHeight={120}
                title="Appointments"
                count={isSpotlightTarget('appointments_card') ? '0' : pendingAppointmentsCount}
                label="Pending"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/appointments_calendar.png')}
                    style={styles.calendarIconImage}
                    resizeMode="contain"
                  />
                }
                badge={
                  !isSpotlightTarget('appointments_card') && pendingAppointmentsCount > 0 ? (
                    <View style={styles.notificationBadge} pointerEvents="none">
                      <Text style={styles.notificationBadgeText}>
                        {pendingAppointmentsCount}
                      </Text>
                    </View>
                  ) : null
                }
                onPress={() => safeNavigate('/appointments')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 2: In Progress (167x120) ── */}
              <DashboardCard
                targetId="in_progress_card"
                cardHeight={120}
                title="In Progress"
                count={isSpotlightTarget('in_progress_card') ? '0' : ongoingAppointmentsCount}
                label="Ongoing"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/in_progress_spinner.png')}
                    style={{ width: 26, height: 26, transform: [{ rotate: '67.75deg' }] }}
                    resizeMode="contain"
                  />
                }
                onPress={() => safeNavigate('/ongoing-appointments')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 3: My Staffs (167x120) ── */}
              <DashboardCard
                targetId="staff_status_card"
                cardHeight={120}
                title="Staff Status"
                count={isSpotlightTarget('staff_status_card') ? '0' : onDutyStaffCount}
                label="On Duty"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/my_staffs_group.png')}
                    style={{ width: 32, height: 32 }}
                    resizeMode="contain"
                  />
                }
                onPress={() => safeNavigate('/staff-status')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 4: Categories (167x120) ── */}
              <DashboardCard
                targetId="appointment_history_card"
                cardHeight={120}
                title="Appointment History"
                label="More Options"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/categories_grid.png')}
                    style={{ width: 26, height: 26 }}
                    resizeMode="contain"
                  />
                }
                onPress={handleCategoriesPress}
                disabled={phase === 'tour'}
              />
            </View>
          </View>

          {/* ── Business Dashboard Section (width: 358px) ── */}
          <View style={styles.sectionContainer}>
            {/* Section Heading: Business Dashboard */}
            <Text style={styles.sectionTitle}>Business Dashboard</Text>

            {/* Business Dashboard 3x2 Grid (358px wide, 24px col gap, 40px row gap) */}
            <View style={styles.cardsGrid}>
              {/* ── Card 1: Manage Business Service (167x136) ── */}
              <DashboardCard
                targetId="add_service_card"
                cardHeight={136}
                title="Add Service"
                count={isSpotlightTarget('add_service_card') ? '0' : services.length}
                label="Added Services"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/manage_service_add.png')}
                    style={{ width: 35, height: 35 }}
                    resizeMode="contain"
                  />
                }
                onPress={handleAddServicePress}
                disabled={phase === 'tour'}
              />

              {/* ── Card 2: Post Service Photos (167x136) ── */}
              <DashboardCard
                targetId="post_work_card"
                cardHeight={136}
                title="Post Work"
                count={isSpotlightTarget('post_work_card') ? '0' : workPhotos.length}
                label="Posts"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/post_photos_camera.png')}
                    style={{ width: 31, height: 22 }}
                    resizeMode="contain"
                  />
                }
                onPress={() => safeNavigate('/post-work')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 3: Staff Management (167x136) ── */}
              <DashboardCard
                targetId="staff_management_card"
                cardHeight={136}
                title="Staff Management"
                count={isSpotlightTarget('staff_management_card') ? '0' : totalStaffCount}
                label="Hired Staff"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/staff_management_users.png')}
                    style={{ width: 32, height: 32 }}
                    resizeMode="contain"
                  />
                }
                onPress={() => safeNavigate('/staffs')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 4: Business Statistics (167x136) ── */}
              <DashboardCard
                targetId="business_statistics_card"
                cardHeight={136}
                title="Business Statistics"
                label="Today"
                icon={
                  <View style={styles.performanceStake}>
                    <TriangleIcon size={12} />
                    <Text style={styles.performancePercentText}>{business.performanceStake}</Text>
                  </View>
                }
                onPress={() => safeNavigate('/business-statistics')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 5: Client review (167x136) ── */}
              <DashboardCard
                targetId="clients_review_card"
                cardHeight={136}
                title="Client review"
                count={isSpotlightTarget('clients_review_card') ? '0' : reviews.length}
                label="Reviews"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/reviews_chat_bubbles.png')}
                    style={{ width: 32, height: 32 }}
                    resizeMode="contain"
                  />
                }
                onPress={() => safeNavigate('/clients-review')}
                disabled={phase === 'tour'}
              />

              {/* ── Card 6: Business Management (167x136) ── */}
              <DashboardCard
                targetId="edit_business_profile_card"
                cardHeight={136}
                title="Edit Business Profile"
                label="Edit Information"
                icon={
                  <SafeImage
                    source={require('../../../assets/images/dashboard/business_folder.png')}
                    style={{ width: 30, height: 30 }}
                    resizeMode="contain"
                  />
                }
                onPress={() => safeNavigate('/edit-business-profile')}
                disabled={phase === 'tour'}
              />
            </View>
          </View>
        </ScrollView>
      )}

      {/* ── Fixed Bottom Navigation Container (Locked at bottom, 100% stationary) ── */}
      <View
        pointerEvents={phase === 'tour' ? 'none' : 'box-none'}
        style={styles.bottomFixedContainer}
      >
        {/* Backdrop Fade & Solid White Shield to completely mask scrolling cards */}
        <View
          style={[
            styles.bottomBackdropShield,
            {
              height: bottomFadeHeight,
            },
          ]}
          pointerEvents="none"
        >
          {Platform.OS === 'ios' && (
            <BlurView
              intensity={25}
              tint="light"
              style={StyleSheet.absoluteFill}
            />
          )}
          <LinearGradient
            colors={['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.85)', '#FFFFFF']}
            locations={[0, 0.4, 1.0]}
            style={styles.backdropGradient}
          />
          <View style={styles.backdropSolidWhite} />
        </View>

        {/* ── App Navigation Bar (width: 300px, height: 80px, radius: 40px, locked) ── */}
        <View
          pointerEvents={phase === 'tour' ? 'none' : 'box-none'}
          style={[
            styles.bottomNavContainer,
            {
              bottom: tabBottomOffset,
            },
          ]}
        >
          <View style={styles.bottomNavBar}>
            {/* Tab 1: Dashboard (Active) */}
            <TouchableOpacity
              style={styles.navTabItem}
              activeOpacity={0.8}
              disabled={phase === 'tour'}
              onPress={() => {
                triggerLightHaptic();
                setActiveTab('dashboard');
              }}
            >
              <View style={styles.navTabContent}>
                <DashboardNavIcon size={24} active={activeTab === 'dashboard'} />
                <Text
                  style={[
                    styles.navTabText,
                    activeTab === 'dashboard'
                      ? styles.navTabTextActive
                      : styles.navTabTextInactive,
                  ]}
                >
                  Dashboard
                </Text>
              </View>

              {/* Active Indicator Bar: Rectangle 299 (width: 65px, height: 5px, radius: 8px) */}
              {activeTab === 'dashboard' && <View style={styles.activeTabIndicator} />}
            </TouchableOpacity>

            {/* Tab 2: Messages */}
            <TouchableOpacity
              style={styles.navTabItem}
              activeOpacity={0.8}
              disabled={phase === 'tour'}
              onPress={() => {
                triggerLightHaptic();
                safeRouter.replace('/messages' as any);
              }}
            >
              <View style={styles.navTabContent}>
                <View style={styles.tabIconWrapper}>
                  <ChattingNavIcon size={24} active={activeTab === 'messages'} />
                  {unreadMessagesCount > 0 && <View style={styles.tabUnreadDot} />}
                </View>
                <Text
                  style={[
                    styles.navTabText,
                    activeTab === 'messages'
                      ? styles.navTabTextActive
                      : styles.navTabTextInactive,
                  ]}
                >
                  Messages
                </Text>
              </View>

              {activeTab === 'messages' && <View style={styles.activeTabIndicator} />}
            </TouchableOpacity>

            {/* Tab 3: Profile */}
            <TouchableOpacity
              style={styles.navTabItem}
              activeOpacity={0.8}
              disabled={phase === 'tour'}
              onPress={() => {
                triggerLightHaptic();
                safeRouter.replace('/profile' as any);
              }}
            >
              <View style={styles.navTabContent}>
                <ProfileNavIcon size={24} active={activeTab === 'profile'} />
                <Text
                  style={[
                    styles.navTabText,
                    activeTab === 'profile'
                      ? styles.navTabTextActive
                      : styles.navTabTextInactive,
                  ]}
                >
                  Profile
                </Text>
              </View>

              {activeTab === 'profile' && <View style={styles.activeTabIndicator} />}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ── 4-Dot Loader Overlay (displayed over screen, not a new page) ── */}
      <CategoryFourDotLoader visible={showCategoryOverlay || showAddServiceOverlay} />

      {/* ── Edit Business Details Modal ── */}
      <Modal
        visible={isEditModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.editModalContainer}>
            <Text style={styles.editModalTitle}>Edit Business Details</Text>

            <View style={styles.editInputGroup}>
              <Text style={styles.editInputLabel}>Business Name</Text>
              <TextInput
                style={styles.editTextInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter business name"
                placeholderTextColor="rgba(96, 96, 102, 0.96)"
              />
            </View>

            <View style={styles.editInputGroup}>
              <Text style={styles.editInputLabel}>Business Address</Text>
              <TextInput
                style={styles.editTextInput}
                value={editAddress}
                onChangeText={setEditAddress}
                placeholder="Enter business address"
                placeholderTextColor="rgba(96, 96, 102, 0.96)"
              />
            </View>

            <View style={styles.editButtonsRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.editCancelButton}
                onPress={() => setIsEditModalVisible(false)}
              >
                <Text style={styles.editCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.editSaveButton}
                onPress={handleSaveBusinessDetails}
              >
                <Text style={styles.editSaveText}>Save Changes</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Tutorial First-Time Flow: Welcome Card (with background falling confetti) & Spotlight Overlay ── */}
      <WelcomeCard
        visible={phase === 'welcome'}
        onGetStarted={handleGetStarted}
        onSkip={skipTour}
      />

      {/* ── Completion Card Overlay & Confetti (Reuses WelcomeCard with transparent backdrop & close X) ── */}
      <WelcomeCard
        visible={phase === 'completion'}
        onClose={handleCloseCompletion}
        onGetStarted={
          !isServicesLoading && services.length === 0
            ? () => {
                handleCloseCompletion();
                handleAddServicePress();
              }
            : undefined
        }
        title={!isServicesLoading && services.length === 0 ? 'Onboarding Complete!' : 'Onboarding Tutorial'}
        subtitle={
          !isServicesLoading && services.length === 0
            ? 'One last step to go live: add at least 1 service so customers can find and book your salon.'
            : 'Onboarding tutorial successfully completed'
        }
        buttonText="Add Your First Service"
        showCloseButton={true}
        hideActionButton={isServicesLoading || services.length > 0}
        cardHeight={!isServicesLoading && services.length === 0 ? 415 : 345}
        transparentBackdrop={true}
      />

      {/* ── 11-Step Spotlight Tour & Tooltip Bubble ── */}
      <SpotlightOverlay onSkipTour={skipTour} />

      {/* ── 'How it works' Video Screen Modal (1:1 with Staff & Figma) ── */}
      <TutorialVideoModal
        visible={phase === 'video'}
        step={currentStep}
        onBack={closeVideo}
        onNext={handleNextStep}
        totalSteps={TUTORIAL_STEPS.length}
        videoSources={OWNER_TUTORIAL_VIDEOS}
      />

      {/* ── First-Time Flow Closing Cards: Connect Account & Trial Notice ── */}
      <ConnectAccountModal
        visible={phase === 'connectPrompt'}
        ownerName={resolvedOwnerName}
        onConnectAccount={() => {
          handleConnectAccount();
          if (payoutMethod) {
            safeRouter.push('/payout-method' as any);
          } else {
            setIsPayoutTermsOpen(true);
          }
        }}
        onMaybeLater={handleMaybeLater}
      />
      <TrialNoticeModal
        visible={phase === 'trialNotice'}
        onUnderstand={handleDismissTrialNotice}
      />

      {/* ── Payout Privacy & Terms Notice Bottom Sheet ── */}
      <PayoutTermsNotice
        visible={isPayoutTermsOpen}
        onAgree={() => {
          setIsPayoutTermsOpen(false);
          safeRouter.push('/payout-form' as any);
        }}
        onDecline={() => {
          setIsPayoutTermsOpen(false);
        }}
      />

      {/* ── Notification Alerts Opt-In Confirmation Modal (delete-confirmation style with Bell Icon) ── */}
      <Modal
        visible={isAlertsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={handleDismissAlertsModal}
      >
        <TouchableOpacity
          style={styles.alertModalBackdrop}
          activeOpacity={1}
          onPress={handleDismissAlertsModal}
        >
          <TouchableOpacity activeOpacity={1} style={styles.alertModalCard}>
            <View style={styles.alertModalIconCircle}>
              <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M18 8C18 6.4087 17.3679 4.88258 16.2426 3.75736C15.1174 2.63214 13.5913 2 12 2C10.4087 2 8.88258 2.63214 7.75736 3.75736C6.63214 4.88258 6 6.4087 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8Z"
                  stroke="#000814"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Path
                  d="M13.73 21C13.5542 21.3031 13.3019 21.5547 12.9982 21.7295C12.6946 21.9044 12.3504 21.9965 12 21.9965C11.6496 21.9965 11.3054 21.9044 11.0018 21.7295C10.6982 21.5547 10.4458 21.3031 10.27 21"
                  stroke="#000814"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <Circle cx="18" cy="6" r="3" fill="#CC2929" />
              </Svg>
            </View>

            <Text style={styles.alertModalTitle}>Enable Notifications</Text>
            <Text style={styles.alertModalMessage}>
              Get instant booking alerts and customer message notifications with sound while your dashboard is open.
            </Text>

            <View style={styles.alertModalButtons}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.alertModalPrimaryBtn}
                onPress={handleEnableAlerts}
              >
                <Text style={styles.alertModalPrimaryText}>Enable Alerts</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.alertModalSecondaryBtn}
                onPress={handleDismissAlertsModal}
              >
                <Text style={styles.alertModalSecondaryText}>Not Now</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ── Business Guest Auth Prompt Modal ── */}
      <Modal
        visible={guestGateAction !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setGuestGateAction(null)}
      >
        <TouchableOpacity
          style={styles.alertModalBackdrop}
          activeOpacity={1}
          onPress={() => setGuestGateAction(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.alertModalCard}>
            <Text style={styles.alertModalTitle}>Create a Business Account</Text>
            <Text style={styles.alertModalMessage}>
              Sign up or sign in to {guestGateAction || 'perform this action'} and manage your salon on Trend.
            </Text>

            <View style={styles.alertModalButtons}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.alertModalPrimaryBtn}
                onPress={() => {
                  setGuestGateAction(null);
                  setGuestMode(false);
                  safeRouter.push('/sign-up' as any);
                }}
              >
                <Text style={styles.alertModalPrimaryText}>Create business account</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.alertModalSecondaryBtn}
                onPress={() => {
                  setGuestGateAction(null);
                  setGuestMode(false);
                  safeRouter.push('/login' as any);
                }}
              >
                <Text style={styles.alertModalSecondaryText}>Sign in</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                style={{ paddingVertical: 8, alignItems: 'center' }}
                onPress={() => setGuestGateAction(null)}
              >
                <Text style={{ fontSize: 13, fontWeight: '500', color: '#6E717A' }}>
                  Continue exploring
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ── 4-Dot Dimmed Loading Overlay after Returning from Payouts or Report Success ── */}
      <LoadingOverlay
        visible={showDashboardOverlayAfterPayout || showDashboardOverlayAfterReport}
        dotsCount={4}
        paddingTop={429}
        dotSize={16}
        dotGap={20}
        overlayOpacity={0.1}
      />
    </View>
  );
};

export default ProviderDashboardScreen;

const styles = StyleSheet.create({
  /* ── Screen Container ── */
  screenContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },

  /* ── Header: Business Name & Open/Closed Toggle ── */
  businessHeader: {
    width: 358,
    height: 52,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 48,
  },
  alertModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 8, 20, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  alertModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 22,
    alignItems: 'center',
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 12,
  },
  alertModalIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(245, 246, 250, 0.98)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  alertModalTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold',
    fontWeight: '600',
    fontSize: 18,
    lineHeight: 24,
    color: 'rgba(0, 8, 20, 0.96)',
    textAlign: 'center',
    marginBottom: 8,
  },
  alertModalMessage: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
    marginBottom: 24,
  },
  alertModalButtons: {
    width: '100%',
    gap: 10,
  },
  alertModalPrimaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertModalPrimaryText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 15,
    color: '#FFFFFF',
  },
  alertModalSecondaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertModalSecondaryText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 15,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  noServiceBannerCard: {
    width: 358,
    backgroundColor: '#FFFBF2',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.28)',
    marginBottom: 20,
    gap: 6,
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  noServiceBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noServiceDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D97706',
  },
  noServiceBannerBadge: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    color: '#B45309',
  },
  noServiceBannerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 21,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  noServiceBannerMeta: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(72, 72, 78, 0.96)',
    marginBottom: 6,
  },
  noServiceBannerBtn: {
    alignSelf: 'flex-start',
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noServiceBannerBtnText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  pendingQuickCard: {
    width: 358,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 8, 20, 0.1)',
    marginBottom: 24,
    gap: 6,
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  pendingQuickHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pendingPulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#CC2929',
  },
  pendingQuickBadge: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    color: '#CC2929',
  },
  pendingQuickTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 22,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  pendingQuickMeta: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  pendingQuickButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  pendingAcceptBtn: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingAcceptBtnText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 14,
    color: '#FFFFFF',
  },
  pendingDeclineBtn: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDeclineBtnText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 14,
    color: 'rgba(0, 8, 20, 0.96)',
  },

  businessInfoColumn: {
    flex: 1,
    height: 52,
    justifyContent: 'center',
    gap: 4,
    marginRight: 12,
  },

  businessName: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0.1,
    color: '#000000',
    includeFontPadding: false,
  },

  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  addressText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },

  /* ── Section Container ── */
  sectionContainer: {
    width: 358,
    gap: 24,
    marginBottom: 40,
  },

  sectionTitle: {
    width: 358,
    height: 28,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
    includeFontPadding: false,
  },

  /* ── Cards Grid (2-column layout) ── */
  cardsGrid: {
    width: '100%',
    maxWidth: 358,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 24,
  },

  cardWrapper: {
    position: 'relative',
    width: 167,
    height: 120,
  },

  cardWrapper120: {
    position: 'relative',
    width: 167,
    height: 120,
  },

  cardWrapper136: {
    position: 'relative',
    width: 167,
    height: 136,
  },

  /* ── 120px Card (Appointment Dashboard) ── */
  card120: {
    position: 'relative',
    width: 167,
    height: 120,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    padding: 16,
    justifyContent: 'space-between',
  },

  /* ── 136px Card (Business Dashboard) ── */
  card136: {
    width: 167,
    height: 136,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    padding: 16,
    justifyContent: 'space-between',
  },

  cardHeaderRow: {
    width: 135,
    height: 24,
    justifyContent: 'center',
  },

  cardHeaderRowMultiLine: {
    width: 135,
    height: 48,
    justifyContent: 'flex-start',
  },

  cardTitleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },

  cardTitleTextMultiLine: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },

  cardFooterRow: {
    width: 135,
    minHeight: 28,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  calendarIconImage: {
    width: 24,
    height: 24,
  },
  spinnerIconImage: {
    position: 'absolute',
    width: 26,
    height: 26,
    left: 128.61,
    top: 78.4,
    transform: [{ rotate: '67.75deg' }],
    zIndex: 2,
  },

  statTagRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },

  statNumberText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },

  statLabelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },

  notificationBadge: {
    position: 'absolute',
    width: 26,
    height: 20,
    right: -2,
    top: -3,
    backgroundColor: 'rgba(204, 41, 41, 0.9)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  notificationBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
  },

  performanceStake: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 20,
  },

  performancePercentText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(12, 121, 12, 0.96)',
    includeFontPadding: false,
  },

  /* ── Ads Banner Frame 1000006443 ── */
  adsBanner: {
    width: 358,
    height: 116,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },

  adsText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
    textAlign: 'center',
    includeFontPadding: false,
  },

  /* ── Bottom Backdrop Blur & Gradient Blend Overlay (Rectangle 281) ── */
  /* ── Fixed Bottom Navigation Container & Backdrop Shield ── */
  bottomFixedContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99,
    ...Platform.select({
      android: {
        elevation: 10,
      },
    }),
  },

  bottomBackdropShield: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },

  backdropGradient: {
    height: 36,
    width: '100%',
  },

  backdropSolidWhite: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    width: '100%',
  },

  /* ── App Navigation Bar (Floating Island Locked at Bottom) ── */
  bottomNavContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },

  bottomNavBar: {
    width: 300,
    height: 80,
    backgroundColor: '#FFFFFF',
    borderRadius: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    ...Platform.select({
      ios: {
        shadowColor: 'rgba(133, 139, 148, 0.12)',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.12,
        shadowRadius: 24,
      },
      android: {
        elevation: 10,
      },
      web: {
        shadowColor: 'rgba(133, 139, 148, 0.12)',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.12,
        shadowRadius: 24,
      },
    }),
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
  },

  navTabItem: {
    width: 72,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },

  navTabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabIconWrapper: {
    position: 'relative',
  },
  tabUnreadDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#DF4628',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  navTabText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    textAlign: 'center',
    includeFontPadding: false,
  },

  navTabTextActive: {
    color: 'rgba(0, 8, 20, 0.96)',
  },

  navTabTextInactive: {
    color: 'rgba(96, 96, 102, 0.96)',
  },

  activeTabIndicator: {
    position: 'absolute',
    bottom: -10,
    width: 65,
    height: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },

  /* ── Edit Business Modal ── */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 8, 20, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  editModalContainer: {
    width: '100%',
    maxWidth: 358,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  editModalTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000814',
    textAlign: 'center',
  },
  editInputGroup: {
    gap: 6,
  },
  editInputLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  editTextInput: {
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 16,
    paddingHorizontal: 16,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 15,
    color: '#000814',
    backgroundColor: '#F8F9FA',
  },
  editButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  editCancelButton: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  editCancelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 15,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  editSaveButton: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editSaveText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 15,
    color: '#FFFFFF',
  },
});
