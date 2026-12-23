import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { AmenitiesBottomSheet } from '../../components/AmenitiesBottomSheet';
import { ImageUploadGrid } from '../../components/ImageUploadGrid';
import { PhotoSlotStatus } from '../../components/ImageUploadTile';
import { NativeDockSpacer } from '../../components/NativeDockSpacer';
import { UploadProgressBar } from '../../components/ui/MotionPrimitives';
import { OperatingDaysBottomSheet } from '../../components/OperatingDaysBottomSheet';
import { ProviderPhotoUploadSheet } from '../../components/ProviderPhotoUploadSheet';
import { StepProgressHeader } from '../../components/StepProgressHeader';
import {
  TimeSegmentInput,
  TimeSegmentInputHandle,
  TimeSegmentValue,
} from '../../components/TimeSegmentInput';
import { useProviderOnboarding } from '../../context/ProviderOnboardingContext';
import { businessStore } from '../../store/businessStore';
import { triggerLightHaptic } from '../../utils/haptics';
import { useSafeRouter } from '../../utils/safeNavigation';
import {
  trendApi,
  getAuthToken,
  getPendingProviderAuthDraft,
  clearPendingProviderAuthDraft,
} from '../../api/trendApi';

const ALL_WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function parseDaysStringToList(daysStr: string): string[] {
  if (!daysStr) return [];
  if (
    daysStr === 'Mondays & Sundays' ||
    daysStr === 'Everyday' ||
    daysStr.includes('Monday, Tuesday, Wednesday, Thursday, Friday, Saturday and Sunday') ||
    daysStr.includes('Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday')
  ) {
    return [...ALL_WEEKDAYS];
  }
  if (daysStr.includes(' - ')) {
    const [start, end] = daysStr.split(' - ').map((s) => s.trim());
    const startIndex = ALL_WEEKDAYS.indexOf(start);
    const endIndex = ALL_WEEKDAYS.indexOf(end);
    if (startIndex !== -1 && endIndex !== -1 && startIndex <= endIndex) {
      return ALL_WEEKDAYS.slice(startIndex, endIndex + 1);
    }
  }
  return daysStr
    .replace(' and ', ', ')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => ALL_WEEKDAYS.includes(s));
}

/**
 * Minimum salon photos required for onboarding.
 * Strictly compulsory (minimum 3, up to 6 slots) per founder guidelines.
 * Salons without photos cannot be discovered or booked by customers on Trend.
 */
export const MIN_SALON_PHOTOS = 3;

export interface OperatingPreset {
  id: string;
  label: string;
}

// Presets from Figma
export const OPERATING_DAYS_PRESETS: OperatingPreset[] = [
  { id: 'everyday', label: 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday and Sunday' },
  { id: 'mon_sat', label: 'Monday - Saturday' },
  { id: 'mon_fri', label: 'Monday - Friday' },
  { id: 'mon_wed', label: 'Monday - Wednesday' },
  { id: 'tue_fri', label: 'Tuesday - Friday' },
];


// ── 1:1 Vector Delete Badge Icon ──
function DeleteBadgeIcon({ size = 10 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12" fill="none">
      <Path
        d="M2 2l8 8M10 2L2 10"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

// ── 1:1 Vector arrow-down-01 Icon (24x24) ──
function ChevronDownIcon({ size = 24, color = 'rgba(0, 8, 20, 0.96)' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 9l6 6 6-6"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// ── Warning Alert Triangle Icon (18x18) ──
function AlertTriangleIcon({ size = 18, color = '#D97706' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2L1 21h22L12 2z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 9v4"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <Circle cx="12" cy="17" r="1.2" fill={color} />
    </Svg>
  );
}

// ── 1:1 Vector camera-01 Icon inside photo slots (24x24) ──
function CameraSlotIcon({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 7a2 2 0 012-2h2.5l1.5-2h8l1.5 2H20a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V7z"
        stroke="#141B34"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M12 17a4 4 0 100-8 4 4 0 000 8z"
        stroke="#141B34"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M18.75 9.25h.01"
        stroke="#141B34"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export const BusinessPhotosScreen: React.FC = () => {
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();
  const { salonDetails, setSalonDetails, ownerProfile, businessName, location } = useProviderOnboarding();

  // Photo slots state (up to 6 slots)
  const [photos, setPhotos] = useState<(string | null)[]>([
    salonDetails.photos[0] || null,
    salonDetails.photos[1] || null,
    salonDetails.photos[2] || null,
    salonDetails.photos[3] || null,
    salonDetails.photos[4] || null,
    salonDetails.photos[5] || null,
  ]);
  const photosRef = useRef<(string | null)[]>(photos);
  photosRef.current = photos;
  const [slotStatuses, setSlotStatuses] = useState<PhotoSlotStatus[]>([
    'idle',
    'idle',
    'idle',
    'idle',
    'idle',
    'idle',
  ]);
  const [flaggedNotice, setFlaggedNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const authEnsurePromiseRef = useRef<Promise<{ ok: boolean; error?: string; rawPhone: string }> | null>(null);
  const registeredPhoneFlowRef = useRef<boolean>(false);
  const registeredPhoneRef = useRef<string>('');
  const slotUploadPromisesRef = useRef<Record<number, Promise<void>>>({});

  // Form fields
  const [operatingDays, setOperatingDays] = useState(salonDetails.operatingDays || '');
  const [operatingDaysList, setOperatingDaysList] = useState<string[]>(() =>
    parseDaysStringToList(salonDetails.operatingDays || '')
  );
  const [openingTime, setOpeningTime] = useState<TimeSegmentValue | null>(
    salonDetails.openingTime || null
  );
  const [closingTime, setClosingTime] = useState<TimeSegmentValue | null>(
    salonDetails.closingTime || null
  );
  const [amenities, setAmenities] = useState(salonDetails.amenities || '');

  // Validation
  const [errors, setErrors] = useState<{
    photos?: string;
    operatingDays?: string;
    openingHours?: string;
    closingHours?: string;
  }>({});

  // Keyboard and ScrollView management
  const scrollViewRef = useRef<ScrollView>(null);
  const closingTimeInputRef = useRef<TimeSegmentInputHandle>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [hoursFocused, setHoursFocused] = useState(false);
  const isHoursFocusedRef = useRef(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formContainerY = useRef<number>(720);
  const hoursRelativeY = useRef<number>(179);

  const scrollToHours = useCallback(() => {
    const targetY = Math.max(0, formContainerY.current + hoursRelativeY.current - 20);
    scrollViewRef.current?.scrollTo({
      y: targetY,
      animated: true,
    });
  }, []);

  const handleFocusHours = useCallback(() => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    const alreadyFocused = isHoursFocusedRef.current;
    isHoursFocusedRef.current = true;
    setHoursFocused(true);
    // Scroll once gently after paddingBottom expands & keyboard settles
    if (!alreadyFocused) {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = setTimeout(scrollToHours, 120);
    }
  }, [scrollToHours]);

  const handleBlurHours = useCallback(() => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
    }
    // Small delay prevents padding collapse when switching between Opening & Closing Hours
    blurTimerRef.current = setTimeout(() => {
      isHoursFocusedRef.current = false;
      setHoursFocused(false);
    }, 250);
  }, []);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
      }
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const vv = window.visualViewport;
      const baseHeight = Math.max(window.innerHeight, vv?.height || 0);
      const handleViewportResize = () => {
        const currentVisibleHeight = vv ? vv.height : window.innerHeight;
        const delta = Math.max(0, Math.round(baseHeight - currentVisibleHeight));
        const kb = delta > 120 ? delta : 0;
        setKeyboardHeight(kb);
        if (kb > 0 && isHoursFocusedRef.current) {
          if (scrollTimerRef.current) {
            clearTimeout(scrollTimerRef.current);
          }
          scrollTimerRef.current = setTimeout(scrollToHours, 100);
        }
      };
      vv?.addEventListener('resize', handleViewportResize);
      window.addEventListener('resize', handleViewportResize);
      return () => {
        vv?.removeEventListener('resize', handleViewportResize);
        window.removeEventListener('resize', handleViewportResize);
      };
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      if (e?.endCoordinates?.height) {
        setKeyboardHeight(e.endCoordinates.height);
      }
      if (isHoursFocusedRef.current) {
        setTimeout(scrollToHours, 80);
        setTimeout(scrollToHours, 250);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
      isHoursFocusedRef.current = false;
      setHoursFocused(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollToHours]);

  // Sheets
  const [showPhotoUploadSheet, setShowPhotoUploadSheet] = useState(false);
  const [showOperatingDaysSheet, setShowOperatingDaysSheet] = useState(false);
  const [showAmenitiesSheet, setShowAmenitiesSheet] = useState(false);

  // ── Auth & Resilient Upload Helpers (Instant Per-Slot AI Gatekeeper Scan) ──
  const getRawPhone = useCallback(() => {
    const draft = getPendingProviderAuthDraft();
    return (
      registeredPhoneRef.current ||
      draft.phone ||
      (ownerProfile.phone
        ? `${ownerProfile.countryCode || '+234'}${ownerProfile.phone.replace(/^0/, '')}`
        : '')
    ).replace(/\s+/g, '');
  }, [ownerProfile.phone, ownerProfile.countryCode]);

  const ensureSignupAuthenticated = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    rawPhone: string;
  }> => {
    if (authEnsurePromiseRef.current) {
      return authEnsurePromiseRef.current;
    }

    const run = async (): Promise<{ ok: boolean; error?: string; rawPhone: string }> => {
      const draft = getPendingProviderAuthDraft();
      const rawPhone = getRawPhone();

      if (draft.password && rawPhone) {
        const regRes = await trendApi.auth.register({
          role: 'business',
          name: ownerProfile.fullName || businessName || 'Business Owner',
          phone: rawPhone,
          email: (ownerProfile as any).email || undefined,
          password: draft.password,
        });

        if (!regRes.ok) {
          const isDup =
            regRes.status === 409 ||
            String(regRes.error || '').toLowerCase().includes('already exists');
          return {
            ok: false,
            error: isDup
              ? 'Account already exists, please login'
              : regRes.error || 'Could not create business account. Please try again.',
            rawPhone,
          };
        }

        registeredPhoneFlowRef.current = true;
        registeredPhoneRef.current = rawPhone;
        clearPendingProviderAuthDraft();
        return { ok: true, rawPhone };
      }

      const existingToken = await getAuthToken('business');
      if (existingToken) {
        return { ok: true, rawPhone };
      }

      return { ok: false, rawPhone };
    };

    const promise = run().finally(() => {
      authEnsurePromiseRef.current = null;
    });
    authEnsurePromiseRef.current = promise;
    return promise;
  }, [getRawPhone, ownerProfile, businessName]);

  const uploadMediaWithRetry = useCallback(
    async (
      uri: string,
      filename: string,
      context: 'salon_photo' | 'avatar' = 'salon_photo'
    ) => {
      let up = await trendApi.uploads.uploadMedia(
        uri,
        filename,
        'image/jpeg',
        'business',
        context,
        { suppressNotice: true }
      );
      if (!up.ok && up.status === 0) {
        await new Promise((r) => setTimeout(r, 700));
        up = await trendApi.uploads.uploadMedia(
          uri,
          filename,
          'image/jpeg',
          'business',
          context,
          { suppressNotice: true }
        );
      }
      return up;
    },
    []
  );

  const uploadAndScanSlot = useCallback(
    (slotIdx: number, localUri: string) => {
      setSlotStatuses((prev) => {
        const next = [...prev];
        next[slotIdx] = 'scanning';
        return next;
      });

      const task = (async () => {
        try {
          const auth = await ensureSignupAuthenticated();
          if (!auth.ok) {
            if (auth.error) {
              setErrors((prev) => ({ ...prev, photos: auth.error }));
            }
            setSlotStatuses((prev) => {
              const next = [...prev];
              next[slotIdx] = 'idle';
              return next;
            });
            return;
          }

          const up = await uploadMediaWithRetry(localUri, `salon_${slotIdx + 1}.jpg`, 'salon_photo');
          // Ignore stale result if the user removed or replaced this slot while uploading
          if (photosRef.current[slotIdx] !== localUri) {
            return;
          }

          const remoteUrl = up.data?.url || up.data?.secure_url;
          if (up.ok && remoteUrl) {
            const isFlagged = Boolean(
              up.data?.flagged || up.data?.moderation_status === 'pending_review'
            );
            setPhotos((prev) => {
              if (prev[slotIdx] !== localUri) return prev;
              const next = [...prev];
              next[slotIdx] = remoteUrl;
              photosRef.current = next;
              setSalonDetails({ photos: next.filter(Boolean) as string[] });
              return next;
            });
            setSlotStatuses((prev) => {
              const next = [...prev];
              next[slotIdx] = isFlagged ? 'flagged' : 'approved';
              return next;
            });
            if (isFlagged) {
              triggerLightHaptic();
              setFlaggedNotice(
                up.data?.notice ||
                  'One image has been flagged because it looks AI-generated. Our moderation team will inspect it in less than a minute — you can continue uploading your other photos.'
              );
            }
          } else {
            if (up.error) {
              setErrors((prev) => ({ ...prev, photos: up.error }));
            }
            setSlotStatuses((prev) => {
              const next = [...prev];
              next[slotIdx] = 'idle';
              return next;
            });
          }
        } catch {
          setSlotStatuses((prev) => {
            const next = [...prev];
            next[slotIdx] = 'idle';
            return next;
          });
        } finally {
          delete slotUploadPromisesRef.current[slotIdx];
        }
      })();

      slotUploadPromisesRef.current[slotIdx] = task;
    },
    [ensureSignupAuthenticated, uploadMediaWithRetry, setSalonDetails]
  );

  // ── Photo Selection Handlers ──
  const handleSlotPress = (index: number) => {
    setActiveSlotIndex(index);
    setShowPhotoUploadSheet(true);
  };

  const applyPickedPhotos = (startSlot: number, selectedUris: string[]) => {
    const cleanUris = selectedUris.filter((u) => typeof u === 'string' && u.trim().length > 0);
    if (cleanUris.length === 0) return;

    const updated = [...photosRef.current];
    const targetSlots: number[] = [startSlot];
    for (let i = 0; i < updated.length; i++) {
      if (i !== startSlot && !updated[i]) {
        targetSlots.push(i);
      }
    }

    const assignedSlots: Array<{ slotIdx: number; uri: string }> = [];
    let skippedDuplicate = false;
    let slotCursor = 0;

    for (const uri of cleanUris) {
      if (slotCursor >= targetSlots.length) break;
      const slotIdx = targetSlots[slotCursor];
      const isDuplicate = updated.some((existing, idx) => idx !== slotIdx && existing === uri);
      if (isDuplicate) {
        skippedDuplicate = true;
        continue;
      }
      updated[slotIdx] = uri;
      assignedSlots.push({ slotIdx, uri });
      slotCursor++;
    }

    if (assignedSlots.length === 0) {
      if (skippedDuplicate) {
        triggerLightHaptic();
        setErrors((prev) => ({
          ...prev,
          photos: 'Please upload different photos of your salon (duplicate photos are not allowed).',
        }));
      }
      return;
    }

    photosRef.current = updated;
    setPhotos(updated);

    const nonNullPhotos = updated.filter(Boolean) as string[];
    setSalonDetails({ photos: nonNullPhotos });
    if (nonNullPhotos.length >= MIN_SALON_PHOTOS) {
      setErrors((prev) => ({ ...prev, photos: undefined }));
    }

    // Immediately upload & run AI authenticity check for each newly picked slot (non-blocking)
    assignedSlots.forEach(({ slotIdx, uri }) => {
      uploadAndScanSlot(slotIdx, uri);
    });
  };

  const applyPickedPhoto = (slotIdx: number, selectedUri: string) => {
    applyPickedPhotos(slotIdx, [selectedUri]);
  };

  const handleChoosePhotos = async () => {
    if (activeSlotIndex === null) return;
    const targetSlot = activeSlotIndex;
    const emptyOtherCount = photosRef.current.filter((p, idx) => idx !== targetSlot && !p).length;
    const maxSelectable = Math.min(6, Math.max(1, 1 + emptyOtherCount));
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: maxSelectable,
        allowsEditing: false,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const pickedUris = result.assets
          .slice(0, maxSelectable)
          .map((asset) => asset.uri)
          .filter(Boolean);
        applyPickedPhotos(targetSlot, pickedUris);
      }
    } catch (e) {
      // Handled safely
    } finally {
      setShowPhotoUploadSheet(false);
    }
  };

  const handleOpenCamera = async () => {
    if (activeSlotIndex === null) return;
    const targetSlot = activeSlotIndex;
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        applyPickedPhoto(targetSlot, result.assets[0].uri);
      }
    } catch (e) {
      // Handled safely
    } finally {
      setShowPhotoUploadSheet(false);
    }
  };

  const handleSelectFile = () => {
    setShowPhotoUploadSheet(false);
  };

  const handleRemovePhoto = (index: number) => {
    const updated = [...photosRef.current];
    updated[index] = null;
    photosRef.current = updated;
    setPhotos(updated);
    setSlotStatuses((prev) => {
      const next = [...prev];
      next[index] = 'idle';
      if (!next.includes('flagged')) {
        setFlaggedNotice(null);
      }
      return next;
    });
    const nonNullPhotos = updated.filter(Boolean) as string[];
    setSalonDetails({ photos: nonNullPhotos });
  };

  const formatTimeSegment = (t: TimeSegmentValue | null, fallback: string): string => {
    if (!t || t.hour === null) return fallback;
    const h = t.hour;
    const m = String(t.minute ?? 0).padStart(2, '0');
    const p = t.period ?? (fallback.includes('pm') ? 'pm' : 'am');
    return `${h}:${m} ${p}`;
  };

  // Validation state: form is complete when minimum photos (>= 3), operating days, opening time, closing time, and amenities are all set
  const filledPhotosCount = photos.filter(Boolean).length;
  const isPhotosValid = filledPhotosCount >= MIN_SALON_PHOTOS;
  const isFormValid =
    isPhotosValid &&
    Boolean(operatingDays && operatingDays.trim()) &&
    Boolean(openingTime && openingTime.hour !== null) &&
    Boolean(closingTime && closingTime.hour !== null) &&
    Boolean(amenities && amenities.trim());

  // ── Submit / Next Handler ──
  const handleNextPress = async () => {
    if (isSubmitting) return;

    const newErrors: typeof errors = {};
    const initialFilled = photosRef.current.filter(Boolean) as string[];

    if (initialFilled.length < MIN_SALON_PHOTOS) {
      newErrors.photos = `Please upload at least ${MIN_SALON_PHOTOS} photos of your salon (interior and exterior) to proceed`;
    }

    // Validation on Next: both times must be set (an hour entered)
    if (!openingTime || openingTime.hour === null) {
      newErrors.openingHours = 'Required';
    }

    if (!closingTime || closingTime.hour === null) {
      newErrors.closingHours = 'Required';
    }

    if (Object.keys(newErrors).length > 0) {
      triggerLightHaptic();
      setErrors(newErrors);
      // Auto-scroll back up smoothly if photos are missing so the warning & slots are prominent
      if (newErrors.photos) {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }
      return;
    }

    setIsSubmitting(true);
    let isGoogleAuthFlow = false;

    try {
      // Wait for any in-flight per-slot photo scans/uploads to finish cleanly
      const pendingUploads = Object.values(slotUploadPromisesRef.current);
      if (pendingUploads.length > 0) {
        await Promise.allSettled(pendingUploads);
      }

      const filledPhotos = photosRef.current.filter(Boolean) as string[];
      const finalDays =
        operatingDays || 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday and Sunday';
      const finalOpen = formatTimeSegment(openingTime, '0:00 am');
      const finalClose = formatTimeSegment(closingTime, '0:00 pm');
      const finalHours = `${finalOpen} - ${finalClose}`;

      setErrors({});
      setSalonDetails({
        photos: filledPhotos,
        operatingDays: finalDays,
        operatingHours: finalHours,
        openingTime,
        closingTime,
        amenities,
      });

      // Hydrate business store with onboarding data (matching the customer salon profile flow)
      businessStore.updateProfile({
        name: businessName || 'My Salon',
        address: location.address || 'Street 11, off okiki road abuja.',
        photos: filledPhotos,
        photosCount: filledPhotos.length > 0 ? filledPhotos.length : 24,
        operatingDays: finalDays,
        operatingHours: finalHours,
        gender: location.gender || 'Unisex',
      });

      // Register business owner account & salon profile with live Trend backend
      const hasDraftBeforeAuth = Boolean(getPendingProviderAuthDraft().password);
      const auth = await ensureSignupAuthenticated();
      if (!auth.ok && auth.error) {
        setErrors((prev) => ({ ...prev, photos: auth.error }));
        return;
      }

      isGoogleAuthFlow =
        auth.ok && !registeredPhoneFlowRef.current && !hasDraftBeforeAuth;
      const rawPhone = auth.rawPhone;

      if (auth.ok) {
        if (ownerProfile.photoUri) {
          const avatarUp = await uploadMediaWithRetry(
            ownerProfile.photoUri,
            'owner_avatar.jpg',
            'avatar'
          ).catch(() => null);
          const avatarUrl = avatarUp?.data?.url || avatarUp?.data?.secure_url;
          await trendApi.profile
            .update(
              {
                name: ownerProfile.fullName || businessName || undefined,
                ...(avatarUrl ? { image: avatarUrl } : {}),
              },
              'business'
            )
            .catch(() => null);
        }

        const to24h = (t: TimeSegmentValue | null, fallback: string) => {
          if (!t || t.hour === null) return fallback;
          let h = t.hour;
          if (t.period === 'pm' && h < 12) h += 12;
          if (t.period === 'am' && h === 12) h = 0;
          return `${String(h).padStart(2, '0')}:${String(t.minute ?? 0).padStart(2, '0')}`;
        };
        const open24 = to24h(openingTime, '09:00');
        const close24 = to24h(closingTime, '18:00');
        const dayMap: Record<string, string> = {
          Monday: 'mon',
          Tuesday: 'tue',
          Wednesday: 'wed',
          Thursday: 'thu',
          Friday: 'fri',
          Saturday: 'sat',
          Sunday: 'sun',
        };
        const hours: Record<string, [string, string]> = {};
        const activeDays = operatingDaysList.length > 0 ? operatingDaysList : ALL_WEEKDAYS;
        activeDays.forEach((d) => {
          const key = dayMap[d];
          if (key) hours[key] = [open24, close24];
        });

        // Any photo already uploaded to Cloudinary skips re-uploading; retry any still-local photo
        const uploadedSalonPhotos: string[] = [];
        let lastUploadError: string | undefined;
        for (let i = 0; i < filledPhotos.length; i++) {
          const uri = filledPhotos[i];
          if (/^https?:\/\//i.test(uri)) {
            uploadedSalonPhotos.push(uri);
          } else {
            const up = await uploadMediaWithRetry(uri, `salon_${i + 1}.jpg`, 'salon_photo');
            const url = up.data?.url || up.data?.secure_url;
            if (up.ok && url) {
              uploadedSalonPhotos.push(url);
            } else if (up.error) {
              lastUploadError = up.error;
            }
          }
        }

        if (uploadedSalonPhotos.length < MIN_SALON_PHOTOS) {
          triggerLightHaptic();
          setErrors((prev) => ({
            ...prev,
            photos:
              lastUploadError ||
              `At least ${MIN_SALON_PHOTOS} salon photos must finish uploading before continuing (${uploadedSalonPhotos.length} uploaded). Please retry.`,
          }));
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
          return;
        }

        const bizPayload = {
          name: businessName || 'My Salon',
          category: 'Beauty & Grooming',
          description: amenities || '',
          address: location.address || '',
          city: location.state || location.country || '',
          phone: rawPhone || undefined,
          photos: uploadedSalonPhotos,
          amenities: amenities || '',
          gender: location.gender || 'Unisex',
          hours,
        };
        let bizRes = await trendApi.business.register(bizPayload);
        if (!bizRes.ok && bizRes.status === 0) {
          await new Promise((r) => setTimeout(r, 700));
          bizRes = await trendApi.business.register(bizPayload);
        }
        if (!bizRes.ok && bizRes.status !== 0) {
          setErrors((prev) => ({
            ...prev,
            photos: bizRes.error || 'Unable to save business profile. Please try again.',
          }));
          scrollViewRef.current?.scrollTo({ y: 0, animated: true });
          return;
        }
      }

      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.sessionStorage?.removeItem('trend_logged_out_business');
        }
      } catch {}

      // Reset stack into congratulatory screen so Back cannot re-enter the signup wizard
      safeRouter.resetRoot('/congratulations' as any);
    } catch {
      // Keep onboarding navigable if offline
      safeRouter.resetRoot('/congratulations' as any);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBackPress = () => {
    safeRouter.back();
  };

  return (
    <View style={styles.screenContainer}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.flexOne}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 8, 43),
              paddingBottom:
                keyboardHeight > 0 || hoursFocused
                  ? Math.max(keyboardHeight, hoursFocused ? 360 : 0) + 120
                  : Math.max(insets.bottom + 24, 40),
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
        >
          {/* ── Unified Step Progress Header (Step 4 of 4) ── */}
          <StepProgressHeader
            currentStep={4}
            totalSteps={4}
            onBack={handleBackPress}
            marginBottom={34}
          />

          {/* ── Title & Subtitle Section (top: 141px, width: 358px, gap: 16px) ── */}
          <View style={styles.titleSection}>
            <Text style={styles.screenTitle}>Upload photos of Salon</Text>
            <Text style={styles.screenSubtitle}>
              Upload at least 3 real photos of your salon’s interior or storefront (no memes or personal selfies). You’ll add your services and style photos next.
            </Text>
          </View>

          {/* ── Salon Photos Notice Banner ── */}
          <View
            style={[
              styles.warningBanner,
              errors.photos ? styles.warningBannerError : null,
            ]}
          >
            <View style={styles.warningHeader}>
              <View style={styles.warningTitleRow}>
                <AlertTriangleIcon
                  size={18}
                  color={errors.photos ? '#DC2626' : '#D97706'}
                />
                <Text
                  style={[
                    styles.warningTitle,
                    errors.photos ? styles.warningTitleError : null,
                  ]}
                  numberOfLines={1}
                >
                  Minimum 3 Salon Photos
                </Text>
              </View>
              <View
                style={[
                  styles.warningBadge,
                  filledPhotosCount >= MIN_SALON_PHOTOS
                    ? styles.warningBadgeSuccess
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.warningBadgeText,
                    filledPhotosCount >= MIN_SALON_PHOTOS
                      ? styles.warningBadgeTextSuccess
                      : null,
                  ]}
                >
                  {filledPhotosCount >= MIN_SALON_PHOTOS
                    ? `✓ ${filledPhotosCount} added`
                    : `${filledPhotosCount} / ${MIN_SALON_PHOTOS} required`}
                </Text>
              </View>
            </View>
            <Text
              style={[
                styles.warningBody,
                errors.photos ? styles.warningBodyError : null,
              ]}
            >
              Upload at least 3 real photos of your salon space to continue. After signup, add at least 1 service so customers can discover and book your salon on TREND.
            </Text>
          </View>

          {/* ── Photo Slots Grid (top: 301px, 358px x 224px, 103.33px cells, colGap: 24px, rowGap: 16.67px) ── */}
          <ImageUploadGrid
            images={photos}
            slotStatuses={slotStatuses}
            maxImages={6}
            columns={3}
            columnGap={24}
            rowGap={16.67}
            borderRadius={24}
            cameraSize={24}
            isError={Boolean(errors.photos)}
            showRemoveBadge={true}
            onSlotPress={(slotIdx) => {
              if (errors.photos) {
                setErrors((prev) => ({ ...prev, photos: undefined }));
              }
              handleSlotPress(slotIdx);
            }}
            onRemoveImage={(slotIdx) => handleRemovePhoto(slotIdx)}
            accessibilityLabelPrefix="Salon photo"
            style={{ marginBottom: errors.photos || flaggedNotice ? 14 : 41 }}
          />
          {flaggedNotice ? (
            <View style={styles.aiFlagBanner} accessibilityRole="alert">
              <View style={styles.warningHeader}>
                <View style={styles.warningTitleRow}>
                  <AlertTriangleIcon size={18} color="#B45309" />
                  <Text style={styles.aiFlagTitle}>Photo Flagged for Quick Review</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setFlaggedNotice(null)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Dismiss notice"
                >
                  <Text style={styles.aiFlagDismiss}>Dismiss</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.aiFlagBody}>{flaggedNotice}</Text>
            </View>
          ) : null}
          {errors.photos && (
            <Text style={[styles.errorText, { marginBottom: 32 }]}>
              {errors.photos}
            </Text>
          )}

          {/* ── Frame 1000006621: Form Inputs Container (top: 566px, width: 358px, gap: 40px) ── */}
          <View
            style={styles.formContainer}
            onLayout={(e) => {
              formContainerY.current = e.nativeEvent.layout.y;
            }}
          >
            {/* 1. Business Operating Days (height: 139px, gap: 24px) */}
            <View style={styles.fieldBlock}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldTitle}>Business Operating Days</Text>
                <Text style={styles.fieldSubtitle}>
                  What day of the week do you open and close your business
                </Text>
              </View>

              <TouchableOpacity
                activeOpacity={0.8}
                style={[
                  styles.dropdownInput,
                  errors.operatingDays ? styles.inputBorderError : null,
                ]}
                onPress={() => setShowOperatingDaysSheet(true)}
              >
                <Text
                  style={[
                    styles.inputText,
                    !operatingDays ? styles.placeholderText : null,
                  ]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {operatingDays || 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday and Sunday'}
                </Text>
                <ChevronDownIcon size={24} />
              </TouchableOpacity>
              {errors.operatingDays && (
                <Text style={styles.errorText}>{errors.operatingDays}</Text>
              )}
            </View>

            {/* 2. Business Operating Hours (height: 153.25px, gap: 24px) */}
            <View
              style={styles.fieldBlock}
              onLayout={(e) => {
                hoursRelativeY.current = e.nativeEvent.layout.y;
              }}
            >
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldTitle}>Business Operating Hours</Text>
                <Text style={styles.fieldSubtitle}>
                  What time do you open and close your business
                </Text>
              </View>

              {/* Work Hours: Two Columns (Opening Hours & Closing Hours) */}
              <View style={styles.hoursRow}>
                {/* Left Column: Opening Hours */}
                <View style={styles.hourColumn}>
                  <Text style={styles.hourLabel}>Opening Hours</Text>
                  <TimeSegmentInput
                    value={openingTime}
                    onChange={(val) => {
                      setOpeningTime(val);
                      if (errors.openingHours) {
                        setErrors((prev) => ({ ...prev, openingHours: undefined }));
                      }
                    }}
                    onFocus={handleFocusHours}
                    onBlur={handleBlurHours}
                    onComplete={() => closingTimeInputRef.current?.focus()}
                    returnKeyType="next"
                    placeholder="0:00 am"
                    label="Opening Hours"
                    error={errors.openingHours}
                    hourAccessibilityLabel="Opening hour"
                    minuteAccessibilityLabel="Opening minutes"
                    periodAccessibilityLabel="Opening am or pm"
                  />
                </View>

                {/* Right Column: Closing Hours */}
                <View style={styles.hourColumn}>
                  <Text style={styles.hourLabel}>Closing Hours</Text>
                  <TimeSegmentInput
                    ref={closingTimeInputRef}
                    value={closingTime}
                    onChange={(val) => {
                      setClosingTime(val);
                      if (errors.closingHours) {
                        setErrors((prev) => ({ ...prev, closingHours: undefined }));
                      }
                    }}
                    onFocus={handleFocusHours}
                    onBlur={handleBlurHours}
                    returnKeyType="done"
                    placeholder="0:00 pm"
                    label="Closing Hours"
                    error={errors.closingHours}
                    hourAccessibilityLabel="Closing hour"
                    minuteAccessibilityLabel="Closing minutes"
                    periodAccessibilityLabel="Closing am or pm"
                  />
                </View>
              </View>
            </View>

            {/* 3. Building Amenities (height: 88px, gap: 16px) */}
            <View style={styles.fieldBlockAmenities}>
              <Text style={styles.fieldTitle}>Building Amenities</Text>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.dropdownInput}
                onPress={() => setShowAmenitiesSheet(true)}
              >
                <Text
                  style={[
                    styles.inputText,
                    !amenities ? styles.placeholderText : null,
                  ]}
                  numberOfLines={1}
                >
                  {amenities || 'E.g. Air Condition'}
                </Text>
                <ChevronDownIcon size={24} />
              </TouchableOpacity>
            </View>
          </View>

          <UploadProgressBar
            visible={isSubmitting}
            label="Uploading salon photos & saving profile..."
            style={{ width: '100%', maxWidth: 358, marginBottom: 14 }}
          />

          {/* ── Next Button (358px x 48px, radius 24px) ── */}
          <TouchableOpacity
            activeOpacity={isFormValid && !isSubmitting ? 0.85 : 0.6}
            disabled={isSubmitting}
            style={[
              styles.nextButton,
              isFormValid ? styles.nextButtonActive : styles.nextButtonInactive,
            ]}
            onPress={handleNextPress}
            accessibilityLabel="Next"
          >
            {isSubmitting ? (
              <View style={styles.nextButtonLoadingRow}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={[styles.nextButtonText, styles.nextButtonTextActive]}>
                  Saving...
                </Text>
              </View>
            ) : (
              <Text
                style={[
                  styles.nextButtonText,
                  isFormValid ? styles.nextButtonTextActive : styles.nextButtonTextInactive,
                ]}
              >
                Next
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Photo Upload Bottom Sheet ── */}
      <ProviderPhotoUploadSheet
        visible={showPhotoUploadSheet}
        onOpenCamera={handleOpenCamera}
        onChoosePhotos={handleChoosePhotos}
        onSelectFile={handleSelectFile}
        onClose={() => setShowPhotoUploadSheet(false)}
      />

      {/* ── Business Operating Days Bottom Sheet (1:1 Figma) ── */}
      <OperatingDaysBottomSheet
        visible={showOperatingDaysSheet}
        selectedDays={operatingDaysList}
        onConfirm={(formattedDays, daysList) => {
          setOperatingDays(formattedDays);
          setOperatingDaysList(daysList);
          if (errors.operatingDays) {
            setErrors((prev) => ({ ...prev, operatingDays: undefined }));
          }
        }}
        onClose={() => setShowOperatingDaysSheet(false)}
      />


      {/* ── Amenities Bottom Sheet ── */}
      <AmenitiesBottomSheet
        visible={showAmenitiesSheet}
        selectedAmenities={
          amenities
            ? amenities
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
            : []
        }
        onConfirm={(selected, custom) => {
          const all = [...selected];
          if (custom && !all.includes(custom)) {
            all.push(custom);
          }
          const val = all.join(', ');
          setAmenities(val);
          setSalonDetails({ amenities: val });
        }}
        onClose={() => setShowAmenitiesSheet(false)}
      />

      {/* Android System Dock Barrier */}
      <NativeDockSpacer backgroundColor="#FFFFFF" />
    </View>
  );
};

export default BusinessPhotosScreen;

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    alignItems: 'center',
  },

  /* Title Section (sign up header: width: 358, height: 120, gap: 16, marginBottom: 20) */
  titleSection: {
    width: '100%',
    maxWidth: 358,
    gap: 16,
    marginBottom: 20,
  },
  screenTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0.1,
    color: '#141A33',
    includeFontPadding: false,
  },
  screenSubtitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },

  /* Warning Notice Banner */
  warningBanner: {
    width: '100%',
    maxWidth: 358,
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 20,
  },
  warningBannerError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  warningHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  warningTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 8,
  },
  warningTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold',
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
    includeFontPadding: false,
  },
  warningTitleError: {
    color: '#991B1B',
  },
  warningBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  warningBadgeSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  warningBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 12,
    fontWeight: '500',
    color: '#B45309',
    includeFontPadding: false,
  },
  warningBadgeTextSuccess: {
    color: '#047857',
  },
  warningBody: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#78350F',
    includeFontPadding: false,
  },
  warningBodyError: {
    color: '#7F1D1D',
  },
  aiFlagBanner: {
    width: '100%',
    maxWidth: 358,
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F59E0B',
    padding: 14,
    marginBottom: 28,
  },
  aiFlagTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold',
    fontSize: 14,
    fontWeight: '600',
    color: '#92400E',
    includeFontPadding: false,
  },
  aiFlagDismiss: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 12,
    fontWeight: '500',
    color: '#B45309',
    includeFontPadding: false,
  },
  aiFlagBody: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#78350F',
    includeFontPadding: false,
  },
  nextButtonLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },


  /* Photo Slots Grid (image frames: 358x224, 103.33px cells, colGap: 24, rowGap: 16.67, marginBottom: 41) */
  gridContainer: {
    width: '100%',
    maxWidth: 358,
    gap: 16.67,
    marginBottom: 41,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 24,
  },
  photoSlot: {
    width: 103.33,
    height: 103.33,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  slotImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  removePhotoBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0, 8, 20, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },

  /* Form Container (Frame 1000006621: width: 358, gap: 40, marginBottom: 40) */
  formContainer: {
    width: '100%',
    maxWidth: 358,
    gap: 40,
    marginBottom: 40,
  },

  /* Field Block: header + input (gap: 24px) */
  fieldBlock: {
    width: '100%',
    gap: 24,
  },
  fieldBlockAmenities: {
    width: '100%',
    gap: 16,
  },
  fieldHeader: {
    width: '100%',
    gap: 8,
  },
  fieldTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: '#000000',
    includeFontPadding: false,
  },
  fieldSubtitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    includeFontPadding: false,
  },

  /* Dropdown input (Login and Signup input field: 358x48, radius 24, padding 8x16, gap 10) */
  dropdownInput: {
    width: '100%',
    height: 48,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 10,
  },
  inputText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: '#000814',
    flex: 1,
    marginRight: 8,
    includeFontPadding: false,
  },
  placeholderText: {
    color: 'rgba(192, 192, 204, 0.96)',
  },
  inputBorderError: {
    borderColor: '#CC2929',
  },
  errorText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    color: '#CC2929',
    marginTop: 4,
    paddingHorizontal: 4,
  },

  /* Work Hours: Two Columns (width: 358, height: 76.25, gap: 24) */
  hoursRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 24,
  },
  hourColumn: {
    flex: 1,
    gap: 8,
  },
  hourLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: '#000000',
    includeFontPadding: false,
  },
  hourInput: {
    width: '100%',
    height: 48.25,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    textAlign: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#000814',
    includeFontPadding: false,
  },

  /* Action Button (358x48, radius 24, padding 16) */
  nextButton: {
    width: '100%',
    maxWidth: 358,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  nextButtonActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    shadowColor: 'rgba(133, 139, 148, 0.04)',
    shadowOffset: { width: 4, height: 10 },
    shadowOpacity: 0.04,
    shadowRadius: 24,
    elevation: 4,
  },
  nextButtonInactive: {
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
  },
  nextButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    includeFontPadding: false,
  },
  nextButtonTextActive: {
    color: '#FFFFFF',
  },
  nextButtonTextInactive: {
    color: 'rgba(192, 192, 204, 0.96)',
  },
});
