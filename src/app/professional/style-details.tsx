import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ScrollView,
  Dimensions,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSafeBottomPadding } from '../../utils/safeArea';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { parsePrice } from '../../utils/parsePrice';
import { useFavoritesContext } from '../../store/FavoritesContext';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Clock,
  Star,
  Timer,
  Scissors,
  Users,
  Sparkles,
} from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { ShareIcon } from '../../components/ShareIcon';
import { SafeImage } from '../../components/ui/SafeImage';
import { bookingStore } from '../../utils/bookingStore';
import { typography } from '../../constants/theme';
import { previewStore } from '../../utils/previewStore';
import { shareStore } from '../../utils/shareStore';
import { toastStore } from '../../utils/toastStore';
import { AppointmentTypeModal, AppointmentBookingType } from '../../components/AppointmentTypeModal';
import { BookmarkBottomSheetModal } from '../../components/BookmarkBottomSheetModal';
import { SuggestedAddOnsModal, BackendAddonItem } from '../../components/SuggestedAddOnsModal';
import { AuthPromptModal } from '../../components/AuthPromptModal';
import { useUserContext } from '../../store/UserContext';
import { useSkeletonCadence } from '../../hooks/useSkeletonCadence';
import { TextSkeleton } from '../../components/ui/TextSkeleton';
import { trendApi, extractArray } from '../../api/trendApi';
import { formatDuration, formatNaira } from '../../hooks/useLiveCatalog';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface BackendReviewItem {
  id: string;
  rating: number;
  comment: string;
  client?: string;
  client_image?: string | null;
  created_at?: string;
}

interface BackendPackageItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  duration?: number;
  images?: string[];
}

interface BackendServiceDetail {
  id: string;
  business_id: string;
  business_name?: string;
  business_address?: string;
  business_city?: string;
  business_gender?: string;
  business_photos?: string[];
  business_verified?: boolean;
  name: string;
  category?: string;
  description?: string;
  service_time_details?: string;
  maintenance?: string;
  audience?: string;
  style_types?: string;
  service_type?: string;
  price: number;
  duration: number;
  images?: string[];
  rating?: number | null;
  reviews_count?: number;
  addons?: BackendAddonItem[];
  packages?: BackendPackageItem[];
  gallery?: string[];
}

export default function SelectedStyleScreen() {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { isSkeletonLoading } = useSkeletonCadence();
  const { isFavorite, toggleFavorite } = useFavoritesContext();
  const { profileData } = useUserContext();
  const [isAuthPromptOpen, setIsAuthPromptOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'about' | 'package'>('about');
  const [activePackageDot, setActivePackageDot] = useState(0);
  const [expandedPackageIds, setExpandedPackageIds] = useState<Record<string, boolean>>({});
  const packageCarouselRef = React.useRef<ScrollView>(null);
  const [packageWidth, setPackageWidth] = useState<number>(0);
  const [isAppointmentTypeModalOpen, setIsAppointmentTypeModalOpen] = useState(false);
  const [selectedAppointmentType, setSelectedAppointmentType] = useState<AppointmentBookingType | null>(null);
  const [isAddOnsModalVisible, setIsAddOnsModalVisible] = useState(false);
  const [isBookmarkModalOpen, setIsBookmarkModalOpen] = useState(false);
  const heartScale = React.useRef(new Animated.Value(1)).current;

  const [liveService, setLiveService] = useState<BackendServiceDetail | null>(null);
  const [liveReviews, setLiveReviews] = useState<BackendReviewItem[]>([]);
  const [liveReviewsCount, setLiveReviewsCount] = useState<number>(0);
  const [liveAvgRating, setLiveAvgRating] = useState<number | null>(null);
  const [isFetchingDetails, setIsFetchingDetails] = useState<boolean>(false);

  const paramId = (params.id as string) || (params.serviceId as string) || '';
  const paramName = (params.name as string) || (params.title as string) || (params.serviceName as string) || '';
  const serviceId = paramId || liveService?.id || '';

  useEffect(() => {
    let active = true;
    if (!paramId) return;
    setIsFetchingDetails(true);
    (async () => {
      try {
        const [svcRes, revRes] = await Promise.all([
          trendApi.services.getById(paramId),
          trendApi.services.getReviews(paramId),
        ]);
        if (!active) return;
        if (svcRes.ok && svcRes.data) {
          const svc = (svcRes.data.service || svcRes.data) as BackendServiceDetail;
          setLiveService(svc);
          if (typeof svc.reviews_count === 'number') setLiveReviewsCount(svc.reviews_count);
          if (svc.rating !== undefined && svc.rating !== null) setLiveAvgRating(Number(svc.rating));
        }
        if (revRes.ok && revRes.data) {
          const rows = extractArray<BackendReviewItem>(revRes.data, ['reviews']);
          setLiveReviews(rows);
          if (typeof revRes.data.count === 'number') {
            setLiveReviewsCount(revRes.data.count);
          } else {
            setLiveReviewsCount(rows.length);
          }
          if (revRes.data.average_rating !== undefined && revRes.data.average_rating !== null) {
            setLiveAvgRating(Number(revRes.data.average_rating));
          }
        }
      } catch {
        // Keep params preview gracefully
      } finally {
        if (active) setIsFetchingDetails(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [paramId]);

  const styleName = liveService?.name || paramName || 'Service';
  const numericPrice = liveService ? Number(liveService.price || 0) : parsePrice((params.price as string) || '', 0);
  const stylePrice = liveService
    ? formatNaira(liveService.price)
    : (params.price as string) || formatNaira(numericPrice);
  const rating = liveAvgRating !== null ? liveAvgRating.toFixed(1) : '';
  const duration = liveService
    ? formatDuration(liveService.duration)
    : (params.duration as string) || '';
  const category = (liveService?.category || (params.category as string) || '').trim();
  const salonName = liveService?.business_name || (params.salonName as string) || (params.salon as string) || 'TREND Salon';
  const salonId = liveService?.business_id || (params.salonId as string) || '';
  const salonLocation =
    [liveService?.business_address, liveService?.business_city].filter(Boolean).join(', ') ||
    (params.location as string) ||
    '';

  const paramImages = useMemo<string[]>(() => {
    const raw = params.images as string | undefined;
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((u) => typeof u === 'string' && u.length > 0);
      } catch {}
    }
    const single = params.image as string | undefined;
    return single ? [single] : [];
  }, [params.images, params.image]);

  // 100% REAL Business Owner uploaded service images ONLY (zero stock filler)
  const topSalonImages = useMemo<string[]>(() => {
    if (liveService?.images && liveService.images.length > 0) {
      return liveService.images;
    }
    if (paramImages.length > 0) {
      return paramImages;
    }
    if (liveService?.business_photos && liveService.business_photos.length > 0) {
      return liveService.business_photos;
    }
    return [];
  }, [liveService?.images, liveService?.business_photos, paramImages]);

  const liveAddons = useMemo<BackendAddonItem[]>(() => {
    return Array.isArray(liveService?.addons) ? liveService.addons : [];
  }, [liveService?.addons]);

  const livePackages = useMemo<BackendPackageItem[]>(() => {
    return Array.isArray(liveService?.packages) ? liveService.packages : [];
  }, [liveService?.packages]);

  // Gallery on Style Details strictly shows this service's own uploaded images (never salon gallery photos)
  const liveGallery = useMemo<string[]>(() => {
    if (Array.isArray(liveService?.images) && liveService.images.length > 0) {
      return liveService.images;
    }
    if (paramImages.length > 0) {
      return paramImages;
    }
    return [];
  }, [liveService?.images, paramImages]);

  const isSaved = isFavorite(serviceId);

  const handleToggleWishlist = async () => {
    const willSave = !isSaved;

    Animated.sequence([
      Animated.timing(heartScale, {
        toValue: 1.45,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.spring(heartScale, {
        toValue: 1.0,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    const extracted = topSalonImages.slice(0, 3);

    if (willSave) {
      await toggleFavorite({
        id: serviceId,
        name: styleName,
        price: numericPrice,
        rating: rating || 'New',
        location: salonLocation,
        category: category,
        imageUri: extracted[0],
        images: extracted,
      });
      setIsBookmarkModalOpen(true);
    } else {
      await toggleFavorite({
        id: serviceId,
        name: styleName,
        price: numericPrice,
        rating: rating || 'New',
        location: salonLocation,
        category: category,
        imageUri: topSalonImages[0],
        images: extracted,
      });
      toastStore.showToast({
        message: 'Removed from wishlist',
        type: 'wishlist',
      });
    }
  };

  // Reset modals when screen regains focus (e.g. going back)
  useFocusEffect(
    React.useCallback(() => {
      setSelectedAppointmentType(null);
      setIsAppointmentTypeModalOpen(false);
      setIsAddOnsModalVisible(false);
    }, [])
  );

  const handleOpenTopImagePreview = (index: number) => {
    previewStore.setPreviewImages(
      topSalonImages,
      styleName || salonName,
      undefined,
      index
    );
    safeRouter.push({
      pathname: '/professional/gallery-preview',
      params: {
        index: index.toString(),
        initialIndex: index.toString(),
        source: 'service-images',
        title: styleName || salonName,
        salonName: salonName,
        standalone: 'true',
        hideCard: 'true',
      },
    } as any);
  };

  const handleBookNow = () => {
    if (!profileData.isLoggedIn) {
      setIsAuthPromptOpen(true);
      return;
    }

    bookingStore.resetBookingSelections();
    bookingStore.setBasePrice(numericPrice);
    bookingStore.setHomeServiceFee(Number((liveService as any)?.home_service_price || 0));
    bookingStore.setInPersonFee(Number((liveService as any)?.in_person_price || 0));
    bookingStore.setServiceName(styleName);
    bookingStore.setServiceId(serviceId);
    if (topSalonImages[0]) {
      bookingStore.setServiceImage(topSalonImages[0]);
    }
    bookingStore.setSalonName(salonName);
    bookingStore.setSalonId(salonId);
    if (salonLocation) {
      bookingStore.setSalonAddress(salonLocation);
    }
    bookingStore.setDuration(duration || '');
    bookingStore.setRating(rating || 'New');
    const resolvedServiceType = liveService?.service_type || (params.serviceType as string) || 'In-Person';
    bookingStore.setAllowedServiceType(resolvedServiceType);

    // Register real backend add-ons & packages into bookingStore so Review & Payment resolve real UUIDs
    bookingStore.setAvailableAddOns(
      liveAddons.map((addon) => {
        const addonPrice = Number(addon.price || 0);
        const addonDur =
          typeof addon.duration === 'number'
            ? formatDuration(addon.duration)
            : addon.duration || '15 min';
        return {
          id: String(addon.id),
          name: addon.name || 'Add-on',
          category: category || 'Add-on',
          price: addonPrice,
          originalPrice: addonPrice,
          duration: addonDur,
          rating: 5.0,
          reviewsCount: 'New',
          image: addon.image ? { uri: addon.image } : topSalonImages[0] ? { uri: topSalonImages[0] } : null,
          salonId: salonId || undefined,
          serviceIds: serviceId ? [serviceId] : undefined,
        };
      })
    );
    bookingStore.setAvailablePackages(
      livePackages.map((pkg) => {
        const features = (pkg.description || '')
          .split(/\r?\n|,/)
          .map((line) => line.trim())
          .filter(Boolean);
        return {
          id: String(pkg.id),
          name: pkg.name || `${styleName} Package`,
          description: pkg.description || '',
          price: Number(pkg.price || 0),
          category: category || 'Package',
          images: (pkg.images || []).filter(Boolean).map((u) => ({ uri: u })),
          features: features.length > 0 ? features : [pkg.name || 'Service Package'],
        };
      })
    );

    // Only open Add-Ons modal if this Business Owner actually added add-ons; otherwise skip straight to Appointment Type
    if (liveAddons.length > 0) {
      setIsAddOnsModalVisible(true);
    } else {
      safeRouter.push({
        pathname: '/appointment-type',
        params: {
          serviceId,
          serviceName: styleName,
          servicePrice: stylePrice,
          serviceType: resolvedServiceType,
          duration: duration || '1hr',
          salonName,
          salonId,
        },
      } as any);
    }
  };

  const handleSuggestedAddOnsConfirm = (selectedIds: string[], totalPrice: number) => {
    bookingStore.setSelectedIds(selectedIds);
    setIsAddOnsModalVisible(false);

    // Proceed to full page appointment type selection
    const resolvedServiceType = liveService?.service_type || (params.serviceType as string) || bookingStore.getAllowedServiceType() || 'In-Person';
    safeRouter.push({
      pathname: '/appointment-type',
      params: {
        serviceId: serviceId,
        serviceName: styleName,
        servicePrice: stylePrice,
        serviceType: resolvedServiceType,
        duration: duration,
        salonName: salonName,
        salonId: salonId,
      },
    } as any);
  };

  const handleSelectAppointmentType = (type: AppointmentBookingType) => {
    setSelectedAppointmentType(type);
    bookingStore.setAppointmentType(type);
    setIsAppointmentTypeModalOpen(false);

    safeRouter.push({
      pathname: '/appointment-time',
      params: {
        serviceId: serviceId,
        serviceName: styleName,
        servicePrice: stylePrice,
        duration: duration,
        salonName: salonName,
        salonId: salonId,
        appointmentType: type,
      },
    } as any);
  };

  const renderStars = (ratingNum: number) => {
    return (
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={14}
            color={star <= ratingNum ? '#F5950F' : 'rgba(217, 217, 217, 0.6)'}
            fill={star <= ratingNum ? '#F5950F' : 'none'}
            strokeWidth={star <= ratingNum ? 0 : 1.2}
          />
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ─── Top Header (Figma: page header with Back, Title, Verified Badge, Share) ─── */}
      <View style={styles.headerContainer}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => (safeRouter.canGoBack() ? safeRouter.back() : safeRouter.replace((salonId ? `/salon/${salonId}` : '/home') as any))}
          activeOpacity={0.7}
        >
          <ArrowLeft size={24} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.8} />
        </TouchableOpacity>

        {/* Title (verified shield hidden app-wide for now, kept intact for later) */}
        <View style={styles.headerTitleRow}>
          <Text style={styles.headerTitleText} numberOfLines={1}>{styleName || salonName}</Text>
          {false && (
            <View style={styles.verifiedShield}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M12 2L3 6V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V6L12 2Z"
                  fill="rgba(26, 130, 255, 0.9)"
                />
                <Path
                  d="M9 12L11 14L15 10"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={styles.iconButton}
          activeOpacity={0.7}
          onPress={() =>
            shareStore.openShare({
              title: styleName,
              status: 'Available',
              statusColor: 'rgba(12, 121, 12, 0.96)',
              url: `https://trend.org.ng/service/${serviceId}`,
              avatar: topSalonImages[0],
            })
          }
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        decelerationRate="normal"
        nestedScrollEnabled={true}
        removeClippedSubviews={Platform.OS !== 'web'}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 90 },
        ]}
      >
        {/* ─── 1. Real BO Uploaded Service Photos Grid ─── */}
        {topSalonImages.length > 0 && (
          <View style={styles.salonGridContainer}>
            {topSalonImages.map((img: string, idx: number) => (
              <TouchableOpacity
                key={`${img}-${idx}`}
                style={styles.salonGridImageWrapper}
                activeOpacity={0.88}
                onPress={() => handleOpenTopImagePreview(idx)}
              >
                <SafeImage source={{ uri: img }} style={styles.salonGridImage} resizeMode="cover" />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* ─── 2. Style Info Card (Figma: Frame 1000006204) ─── */}
        <View style={styles.styleInfoCard}>
          <View style={styles.styleInfoMain}>
            <View style={styles.styleTitleHeader}>
              <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width={140} height={22} borderRadius={6}>
                <Text style={styles.styleTitleText}>{styleName}</Text>
              </TextSkeleton>
              <TouchableOpacity
                onPress={handleToggleWishlist}
                activeOpacity={0.7}
                style={styles.heartButton}
              >
                <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                  <Heart
                    size={20}
                    color={isSaved ? '#E11D48' : 'rgba(96, 96, 102, 0.96)'}
                    fill={isSaved ? '#E11D48' : 'none'}
                    strokeWidth={1.5}
                  />
                </Animated.View>
              </TouchableOpacity>
            </View>

            {/* Sub Row: Duration & Rating */}
            <View style={styles.metaRow}>
              {duration ? (
                <View style={styles.metaItem}>
                  <Clock size={14} color="rgba(96, 96, 102, 0.96)" strokeWidth={1.5} />
                  <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width={50} height={16} borderRadius={4}>
                    <Text style={styles.metaText}>{duration}</Text>
                  </TextSkeleton>
                </View>
              ) : null}

              <View style={styles.ratingMetaItem}>
                <Star size={14} color="#F5950F" fill="#F5950F" />
                <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width={65} height={16} borderRadius={4}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {liveReviewsCount > 0 && rating ? (
                      <>
                        <Text style={styles.metaRatingScore}>{rating}</Text>
                        <Text style={styles.metaRatingCount}>({liveReviewsCount})</Text>
                      </>
                    ) : (
                      <Text style={styles.metaRatingCount}>New</Text>
                    )}
                  </View>
                </TextSkeleton>
              </View>
            </View>

            {/* Price Row */}
            <View style={styles.priceRow}>
              <View style={styles.priceGroup}>
                <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width={110} height={20} borderRadius={6}>
                  <Text style={styles.priceMainText}>{stylePrice}</Text>
                </TextSkeleton>
              </View>
            </View>
          </View>
        </View>

        {/* ─── 3. Segmented Tab Switcher (Show Package tab only when salon has real packages) ─── */}
        {livePackages.length > 0 && (
          <View style={styles.tabBarContainer}>
            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'about' && styles.tabButtonActive]}
              activeOpacity={0.8}
              onPress={() => setActiveTab('about')}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'about' && styles.tabButtonTextActive,
                ]}
              >
                About Style
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, activeTab === 'package' && styles.tabButtonActive]}
              activeOpacity={0.8}
              onPress={() => setActiveTab('package')}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  activeTab === 'package' && styles.tabButtonTextActive,
                ]}
              >
                Package
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ─── 4. Dynamic Tab View ─── */}
        {activeTab === 'package' && livePackages.length > 0 ? (
          /* ── Real Backend Package Tab View ── */
          <View style={styles.packageContainer}>
            <View
              style={{ width: '100%' }}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 0 && Math.abs(w - packageWidth) > 1) {
                  setPackageWidth(w);
                }
              }}
            >
              <ScrollView
                ref={packageCarouselRef}
                horizontal
                pagingEnabled
                snapToInterval={packageWidth > 0 ? packageWidth : undefined}
                snapToAlignment="start"
                decelerationRate="fast"
                disableIntervalMomentum={true}
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled={true}
                scrollEventThrottle={16}
                onScroll={(e) => {
                  const offsetX = e.nativeEvent.contentOffset.x;
                  const w = e.nativeEvent.layoutMeasurement?.width || packageWidth;
                  if (w > 0) {
                    const idx = Math.min(livePackages.length - 1, Math.max(0, Math.round(offsetX / w)));
                    if (idx !== activePackageDot) {
                      setActivePackageDot(idx);
                    }
                  }
                }}
              >
                {livePackages.map((pkg) => {
                  const allPkgImages = (pkg.images || []).filter(Boolean);
                  const pkgImages = allPkgImages.slice(0, 4);
                  const includedItems = (pkg.description || '')
                    .split(/\r?\n|,/)
                    .map((line) => line.trim())
                    .filter(Boolean);
                  const isExpanded = Boolean(expandedPackageIds[pkg.id]);
                  const visibleItems = isExpanded ? includedItems : includedItems.slice(0, 4);
                  const hasMoreItems = includedItems.length > 4;
                  return (
                    <View key={pkg.id} style={{ width: packageWidth || SCREEN_WIDTH - 64, gap: 16 }}>
                      {pkgImages.length > 0 && (
                        <View style={styles.packageImagesGrid}>
                          {pkgImages.map((imgUrl, index) => (
                            <TouchableOpacity
                              key={`${pkg.id}-img-${index}`}
                              style={styles.packageImageCard}
                              activeOpacity={0.88}
                              onPress={() => {
                                previewStore.setPreviewImages(
                                  allPkgImages,
                                  pkg.name || `${styleName} Package`,
                                  undefined,
                                  index
                                );
                                safeRouter.push({
                                  pathname: '/professional/gallery-preview',
                                  params: {
                                    index: index.toString(),
                                    initialIndex: index.toString(),
                                    source: 'package-images',
                                    title: pkg.name || `${styleName} Package`,
                                    salonName: salonName,
                                    standalone: 'true',
                                  },
                                });
                              }}
                            >
                              <SafeImage source={{ uri: imgUrl }} style={styles.packageImg} resizeMode="cover" />
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                      {livePackages.length > 1 && (
                        <View style={styles.packageDotsContainer}>
                          {livePackages.map((dotPkg, dotIdx) => (
                            <TouchableOpacity
                              key={dotPkg.id}
                              activeOpacity={0.7}
                              onPress={() => {
                                const w = packageWidth || SCREEN_WIDTH - 64;
                                setActivePackageDot(dotIdx);
                                packageCarouselRef.current?.scrollTo({ x: w * dotIdx, animated: true });
                              }}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <View
                                style={[
                                  styles.packageDot,
                                  activePackageDot === dotIdx ? styles.packageDotActive : styles.packageDotInactive,
                                ]}
                              />
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                      <Text style={styles.packagePriceText}>{formatNaira(pkg.price)}</Text>
                      {visibleItems.length > 0 && (
                        <View style={styles.packageServicesList}>
                          {visibleItems.map((itemText, sIdx) => (
                            <View key={sIdx} style={styles.packageServiceItem}>
                              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                                <Circle cx="12" cy="12" r="10" fill="rgba(0, 8, 20, 0.96)" />
                                <Path
                                  d="M8 12.5L10.5 15L16 9.5"
                                  stroke="#FFFFFF"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </Svg>
                              <Text style={styles.packageServiceName}>{itemText}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                      {hasMoreItems && (
                        <View style={styles.packageMoreRow}>
                          <Text style={styles.packageMoreCount}>
                            {includedItems.length}+ Services
                          </Text>
                          <TouchableOpacity
                            style={styles.packageSeeAllBtn}
                            activeOpacity={0.7}
                            onPress={() =>
                              setExpandedPackageIds((prev) => ({
                                ...prev,
                                [pkg.id]: !prev[pkg.id],
                              }))
                            }
                          >
                            <Text style={styles.packageSeeAllText}>
                              {isExpanded ? 'Show Less' : 'See All'}
                            </Text>
                            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                              <Path
                                d={isExpanded ? 'M18 15L12 9L6 15' : 'M6 9L12 15L18 9'}
                                stroke="rgba(26, 130, 255, 0.9)"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </Svg>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        ) : (
          /* ── About Style Tab View (100% Real Backend Description & Optional Specs) ── */
          <View style={styles.aboutContainer}>
            <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width="96%" height={40} borderRadius={6} style={{ marginBottom: 12 }}>
              <Text style={styles.aboutDescriptionText}>
                {liveService?.description?.trim()
                  ? liveService.description.trim()
                  : `${styleName} offered by ${salonName}${salonLocation ? ` in ${salonLocation}` : ''}.`}
              </Text>
            </TextSkeleton>

            {/* Cut / Service Time */}
            {(liveService?.service_time_details?.trim() || duration) ? (
              <View style={styles.aboutSpecRow}>
                <View style={styles.aboutSpecIconCircle}>
                  <Timer size={18} color="#141B34" strokeWidth={1.8} />
                </View>
                <View style={styles.aboutSpecTextCol}>
                  <Text style={styles.aboutSpecTitle}>Service time</Text>
                  <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width={160} height={24} borderRadius={4}>
                    <Text style={styles.aboutSpecDesc}>
                      {liveService?.service_time_details?.trim() || duration}
                    </Text>
                  </TextSkeleton>
                </View>
              </View>
            ) : null}

            {/* Maintenance (shown only when BO provided it) */}
            {liveService?.maintenance?.trim() ? (
              <View style={styles.aboutSpecRow}>
                <View style={styles.aboutSpecIconCircle}>
                  <Scissors size={18} color="#141B34" strokeWidth={1.8} />
                </View>
                <View style={styles.aboutSpecTextCol}>
                  <Text style={styles.aboutSpecTitle}>Maintenance</Text>
                  <Text style={styles.aboutSpecDesc}>{liveService.maintenance.trim()}</Text>
                </View>
              </View>
            ) : null}

            {/* Who is this style for? */}
            {(liveService?.audience?.trim() || liveService?.business_gender?.trim()) ? (
              <View style={styles.aboutSpecRow}>
                <View style={styles.aboutSpecIconCircle}>
                  <Users size={18} color="#141B34" strokeWidth={1.8} />
                </View>
                <View style={styles.aboutSpecTextCol}>
                  <Text style={styles.aboutSpecTitle}>Who is this style for?</Text>
                  <Text style={styles.aboutSpecDesc}>
                    {liveService?.audience?.trim() || liveService?.business_gender?.trim()}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Style Types (shown only when BO provided it) */}
            {liveService?.style_types?.trim() ? (
              <View style={styles.aboutSpecRow}>
                <View style={styles.aboutSpecIconCircle}>
                  <Sparkles size={18} color="#141B34" strokeWidth={1.8} />
                </View>
                <View style={styles.aboutSpecTextCol}>
                  <Text style={styles.aboutSpecTitle}>Style types</Text>
                  <Text style={styles.aboutSpecDesc}>{liveService.style_types.trim()}</Text>
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* ─── 5. Real Salon & Staff Gallery (hidden cleanly if none uploaded yet) ─── */}
        {liveGallery.length > 0 && (
          <View style={styles.gallerySection}>
            <Text style={styles.sectionHeaderTitle}>Gallery</Text>
            <View style={styles.galleryGrid}>
              <View style={styles.galleryColumn}>
                {liveGallery.filter((_, i) => i % 2 === 0).map((imgUrl, idx) => (
                  <TouchableOpacity
                    key={`left-${idx}`}
                    style={styles.galleryCard}
                    activeOpacity={0.88}
                    onPress={() => {
                      const originalIndex = liveGallery.indexOf(imgUrl);
                      const items = liveGallery.map((u, i) => ({
                        image: u,
                        title: `${salonName} • Photo ${i + 1}`,
                        price: stylePrice,
                        duration,
                        rating: rating || 'New',
                      }));
                      previewStore.setPreviewImages(liveGallery, `${salonName} Gallery`, items, originalIndex);
                      safeRouter.push({
                        pathname: '/professional/gallery-preview',
                        params: { index: originalIndex, initialIndex: originalIndex, source: 'gallery', title: `${salonName} Gallery` },
                      } as any);
                    }}
                  >
                    <SafeImage source={{ uri: imgUrl }} style={styles.galleryImage} resizeMode="cover" />
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.galleryColumn}>
                {liveGallery.filter((_, i) => i % 2 === 1).map((imgUrl, idx) => (
                  <TouchableOpacity
                    key={`right-${idx}`}
                    style={styles.galleryCard}
                    activeOpacity={0.88}
                    onPress={() => {
                      const originalIndex = liveGallery.indexOf(imgUrl);
                      const items = liveGallery.map((u, i) => ({
                        image: u,
                        title: `${salonName} • Photo ${i + 1}`,
                        price: stylePrice,
                        duration,
                        rating: rating || 'New',
                      }));
                      previewStore.setPreviewImages(liveGallery, `${salonName} Gallery`, items, originalIndex);
                      safeRouter.push({
                        pathname: '/professional/gallery-preview',
                        params: { index: originalIndex, initialIndex: originalIndex, source: 'gallery', title: `${salonName} Gallery` },
                      } as any);
                    }}
                  >
                    <SafeImage source={{ uri: imgUrl }} style={styles.galleryImage} resizeMode="cover" />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* ─── 6. Real Customer Reviews Section ─── */}
        <View style={styles.reviewsSection}>
          <View style={styles.reviewsHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>
              Reviews {liveReviewsCount > 0 ? `(${liveReviewsCount})` : ''}
            </Text>
            {liveReviews.length > 0 && (
              <TouchableOpacity
                style={styles.reviewForwardCircle}
                activeOpacity={0.8}
                onPress={() =>
                  safeRouter.push({
                    pathname: '/professional/reviews',
                    params: { serviceId, salonId, serviceName: styleName },
                  } as any)
                }
              >
                <ArrowRight size={20} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.8} />
              </TouchableOpacity>
            )}
          </View>

          {liveReviews.length === 0 ? (
            <View style={[styles.reviewCard, { justifyContent: 'center', paddingVertical: 20 }]}>
              <Text style={styles.reviewCommentText}>
                No reviews yet. Completed client reviews for this service will appear here.
              </Text>
            </View>
          ) : (
            <View style={styles.reviewsList}>
              {liveReviews.slice(0, 5).map((rev) => {
                const createdDate = rev.created_at ? new Date(rev.created_at) : null;
                const dateStr = createdDate && !isNaN(createdDate.getTime())
                  ? createdDate.toLocaleDateString()
                  : '';
                return (
                  <View key={rev.id} style={styles.reviewCard}>
                    {rev.client_image ? (
                      <SafeImage source={{ uri: rev.client_image }} style={styles.reviewAvatar} resizeMode="cover" />
                    ) : (
                      <View
                        style={[
                          styles.reviewAvatar,
                          {
                            backgroundColor: '#000814',
                            alignItems: 'center',
                            justifyContent: 'center',
                          },
                        ]}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 14 }}>
                          {(rev.client || 'C').slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.reviewBody}>
                      <View style={styles.reviewNameRow}>
                        <Text style={styles.reviewerName}>{rev.client || 'Verified Customer'}</Text>
                        <View style={styles.nameDot} />
                        {renderStars(Number(rev.rating || 5))}
                      </View>
                      <Text style={styles.reviewCommentText}>{rev.comment || 'Great service!'}</Text>
                      {dateStr ? (
                        <View style={styles.reviewTimeRow}>
                          <Text style={styles.reviewTimeText}>{dateStr}</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ─── 7. Sticky Bottom Action Bar (Figma: height 65px, padding: 8px 16px, gap: 32px) ─── */}
      <View style={[styles.bottomBar, { paddingBottom: getSafeBottomPadding(insets, 16, 8) }]}>
        <View style={styles.bottomPriceCol}>
          <TextSkeleton loading={isSkeletonLoading || isFetchingDetails} width={100} height={20} borderRadius={4}>
            <Text style={styles.bottomPriceValue}>{stylePrice}</Text>
          </TextSkeleton>
          <Text style={styles.bottomSubtext}>Free Cancellation</Text>
        </View>

        <TouchableOpacity
          style={styles.bookNowButton}
          activeOpacity={0.85}
          onPress={handleBookNow}
        >
          <Text style={styles.bookNowButtonText}>Book Now</Text>
        </TouchableOpacity>
      </View>

      {/* ─── Real Backend Suggested Add-Ons Bottom Sheet Modal ─── */}
      <SuggestedAddOnsModal
        visible={isAddOnsModalVisible}
        basePrice={numericPrice}
        serviceId={serviceId}
        salonId={salonId}
        addons={liveAddons}
        serviceFallbackImage={topSalonImages[0]}
        initialSelectedIds={bookingStore.getSelectedIds()}
        onClose={() => setIsAddOnsModalVisible(false)}
        onConfirm={handleSuggestedAddOnsConfirm}
      />

      {/* ─── Appointment Type Bottom Sheet Modal (Figma: In-Person / Home Service) ─── */}
      <AppointmentTypeModal
        visible={isAppointmentTypeModalOpen}
        selectedType={selectedAppointmentType}
        onSelectType={handleSelectAppointmentType}
        onClose={() => setIsAppointmentTypeModalOpen(false)}
      />

      {/* ─── 1:1 Figma Bookmark / Wishlist Bottom Sheet Modal ─── */}
      <BookmarkBottomSheetModal
        visible={isBookmarkModalOpen}
        onClose={() => setIsBookmarkModalOpen(false)}
        onOpenWishlist={() => {
          setIsBookmarkModalOpen(false);
          safeRouter.push('/wishlist' as any);
        }}
        serviceName={styleName}
        images={topSalonImages.slice(0, 3)}
      />

      {/* ─── Sign Up / Sign In Authentication Prompt Modal ─── */}
      <AuthPromptModal
        visible={isAuthPromptOpen}
        onClose={() => setIsAuthPromptOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    backgroundColor: '#FFFFFF',
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
    letterSpacing: 0.2,
  },
  verifiedShield: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 24,
  },

  // 1. Salon Images Grid (3 x 2)
  salonGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 11,
    rowGap: 14,
    justifyContent: 'flex-start',
  },
  salonGridImageWrapper: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(247, 247, 247, 0.98)',
  },
  salonGridImage: {
    width: '100%',
    height: '100%',
  },

  // 2. Style Info Card
  styleInfoCard: {
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 24,
    padding: 16,
  },
  styleInfoMain: {
    gap: 8,
  },
  styleTitleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  styleTitleText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    flex: 1,
  },
  heartButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.3,
  },
  ratingMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaRatingScore: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
    fontWeight: '400',
  },
  metaRatingCount: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priceMainText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.5,
  },
  priceStrikethrough: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.5,
    textDecorationLine: 'line-through',
  },
  saveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 6,
    backgroundColor: 'rgba(242, 233, 218, 0.96)',
    borderRadius: 16,
  },
  saveBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(245, 149, 15, 0.96)',
    fontWeight: '500',
    letterSpacing: 0.5,
  },

  // 3. Tab Switcher
  tabBarContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderRadius: 32,
    height: 56,
    padding: 4,
    alignItems: 'center',
  },
  tabButton: {
    flex: 1,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
  },
  tabButtonActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },
  tabButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    textTransform: 'capitalize',
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },

  // 4. Package Tab View
  packageContainer: {
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 24,
    padding: 16,
    gap: 20,
  },
  packageImagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    justifyContent: 'space-between',
  },
  packageImageCard: {
    width: '48%',
    aspectRatio: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  packageImg: {
    width: '100%',
    height: '100%',
  },
  packageDotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  packageDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  packageDotActive: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
  },
  packageDotInactive: {
    backgroundColor: 'rgba(192, 192, 204, 0.96)',
  },
  packagePriceText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
    letterSpacing: 0.1,
  },
  packageServicesList: {
    gap: 12,
  },
  packageServiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  packageServiceName: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
  },
  packageMoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(235, 235, 245, 0.96)',
  },
  packageMoreCount: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
  },
  packageSeeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  packageSeeAllText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(26, 130, 255, 0.9)',
    fontWeight: '500',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
  },

  // 4b. About Style Tab View
  aboutContainer: {
    backgroundColor: '#F7F7F7',
    borderRadius: 24,
    padding: 16,
    gap: 20,
  },
  aboutDescriptionText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.5,
  },
  aboutSpecRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  aboutSpecIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  aboutSpecTextCol: {
    flex: 1,
    gap: 4,
  },
  aboutSpecTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: '#000000',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
  },
  aboutSpecDesc: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.5,
  },

  // 5. Gallery
  gallerySection: {
    gap: 16,
  },
  sectionHeaderTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
    letterSpacing: 0.3,
  },
  galleryGrid: {
    flexDirection: 'row',
    gap: 16,
  },
  galleryColumn: {
    flex: 1,
    gap: 16,
  },
  galleryCard: {
    width: '100%',
    height: 214,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'rgba(247, 247, 247, 0.98)',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },

  // 6. Reviews
  reviewsSection: {
    gap: 16,
  },
  reviewsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewForwardCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewsList: {
    gap: 16,
  },
  reviewCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 24,
    padding: 16,
    gap: 12,
  },
  reviewAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  reviewBody: {
    flex: 1,
    gap: 8,
  },
  reviewNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewerName: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: 'rgba(0, 8, 20, 0.96)',
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
  },
  nameDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  reviewCommentText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.5,
  },
  reviewTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewTimeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.5,
  },
  timeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
  },

  // 7. Sticky Bottom Bar (Figma: height 65px, padding 8px 16px, gap 32px, shadow 0px -8px 20px rgba(133, 139, 148, 0.12))
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 16, // Reduced from 32 to prevent overflow
    backgroundColor: '#FFFFFF',
    shadowColor: '#858B94',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  bottomPriceCol: {
    flex: 1, // Replaced fixed width 165
    height: 48,
    justifyContent: 'center',
    gap: 4,
  },
  bottomPriceValue: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '500',
    color: '#000000',
    letterSpacing: 0.2,
  },
  bottomSubtext: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
    color: 'rgba(96, 96, 102, 0.96)',
    letterSpacing: 0.4,
  },
  bookNowButton: {
    flex: 1.2, // Replaced fixed width 193
    height: 48,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: 'rgba(133, 139, 148, 0.2)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 4,
  },
  bookNowButtonText: {
    ...typography.button,
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
});
