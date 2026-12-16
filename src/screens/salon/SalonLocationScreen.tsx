import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  Platform,
  Linking,
  Animated,
  PanResponder,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { parsePrice } from '../../utils/parsePrice';
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Star,
  Plus,
  Minus,
  LocateFixed,
} from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { ShareIcon } from '../../components/ShareIcon';
import { SafeImage } from '../../components/ui/SafeImage';
import { SmoothFadeIn, SmoothListSkeleton } from '../../components/ui/MotionPrimitives';
import { previewStore } from '../../utils/previewStore';
import { shareStore } from '../../utils/shareStore';
import { toastStore } from '../../utils/toastStore';
import { useFavoritesContext } from '../../store/FavoritesContext';
import { bookmarkStore } from '../../utils/bookmarkStore';
import { useNativeDock } from '../../utils/useNativeDock';
import { trendApi } from '../../api/trendApi';
import { formatNaira } from '../../hooks/useLiveCatalog';
import { LiveMap, type LiveMapHandle, type LiveMapPin, type LiveMapRouteInfo } from '../../components/map/LiveMap';
import { useUserGeo } from '../../hooks/useUserGeo';

const { width, height } = Dimensions.get('window');

// ── Verified Blue Shield Check Badge (1:1 Figma: 20x20) ──
const VerifiedShieldIcon = ({ size = 20 }: { size?: number }) => null;
const _DisabledVerifiedShieldIcon = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2L4 5V11C4 16.52 7.41 21.62 12 22.95C16.59 21.62 20 16.52 20 11V5L12 2Z"
      fill="rgba(26, 130, 255, 0.9)"
      stroke="rgba(26, 130, 255, 0.9)"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9 12L11 14L15 10"
      stroke="#FFFFFF"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// ── Show Direction Arrow Icon (1:1 Figma SVG from founder) ──
const ShowDirectionArrowIcon = ({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="68 56 20 20" fill="none">
    <Path
      d="M75.1585 61.1499L71.8842 68.6171C70.3313 72.1585 69.5549 73.9292 70.2651 74.64C70.3556 74.7306 70.4577 74.8098 70.5688 74.8756C71.4402 75.3918 73.058 74.2738 76.2936 72.0379C77.0739 71.4987 77.464 71.2291 77.9067 71.2031C77.9689 71.1995 78.0313 71.1995 78.0935 71.2031C78.5362 71.2291 78.9263 71.4987 79.7066 72.0379C82.9421 74.2738 84.5598 75.3917 85.4312 74.8755C85.5424 74.8097 85.6444 74.7305 85.735 74.6399C86.4451 73.9291 85.6687 72.1584 84.1158 68.6172L80.8415 61.15C79.6283 58.3833 79.0217 57 78 57C76.9783 57 76.3717 58.3833 75.1585 61.1499Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
  </Svg>
);


// ── Bookmark Heart Icon (1:1 Figma: favourite) ──
const BookmarkHeartIcon = ({ isBookmarked, size = 24 }: { isBookmarked: boolean; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill={isBookmarked ? '#E11D48' : 'rgba(0, 0, 0, 0.2)'}
      stroke={isBookmarked ? '#E11D48' : '#FFFFFF'}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);


// ── Play Video Triangle Icon (1:1 Figma: Polygon 4, 32x32) ──
const PlayTriangleIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
    <Path d="M8 5V19L19 12L8 5Z" fill="#FFFFFF" />
  </Svg>
);

// ── Nigerian City / State / District Coordinate Centers (Fallback when lat/lng not stored) ──
const NIGERIA_CITY_CENTERS: Array<[RegExp, number, number]> = [
  [/maitama/i, 9.0882, 7.4934],
  [/wuse/i, 9.0765, 7.4821],
  [/asokoro/i, 9.0488, 7.5245],
  [/jabi/i, 9.0695, 7.4243],
  [/gwarinpa/i, 9.1088, 7.405],
  [/garki/i, 9.0332, 7.4898],
  [/guzape/i, 9.0185, 7.5162],
  [/kado/i, 9.0842, 7.4295],
  [/utako/i, 9.0684, 7.4455],
  [/lugbe/i, 8.9835, 7.3724],
  [/kubwa/i, 9.1538, 7.322],
  [/awka/i, 6.2107, 7.0741],
  [/onitsha/i, 6.1498, 6.7857],
  [/nnewi/i, 6.0199, 6.9148],
  [/anambra/i, 6.2209, 6.937],
  [/lekki/i, 6.4698, 3.5852],
  [/victoria island|\bvi\b/i, 6.4281, 3.4219],
  [/ikoyi/i, 6.4549, 3.4346],
  [/ikeja/i, 6.6018, 3.3515],
  [/yaba|surulere/i, 6.5095, 3.3711],
  [/lagos/i, 6.5244, 3.3792],
  [/abuja|fct|f\.c\.t/i, 9.0765, 7.3986],
  [/port harcourt|rivers/i, 4.8156, 7.0498],
  [/kano/i, 12.0022, 8.592],
  [/ibadan|oyo/i, 7.3775, 3.947],
  [/enugu/i, 6.4584, 7.5464],
  [/kaduna/i, 10.5105, 7.4165],
  [/benin|edo/i, 6.335, 5.6037],
  [/warri|delta|asaba/i, 5.5544, 5.7932],
  [/uyo|akwa ibom/i, 5.0377, 7.9128],
  [/owerri|imo/i, 5.4836, 7.0333],
  [/calabar|cross river/i, 4.9757, 8.3417],
  [/abeokuta|ogun/i, 7.1475, 3.3619],
  [/ilorin|kwara/i, 8.4799, 4.5418],
  [/jos|plateau/i, 9.8965, 8.8583],
];

function resolveFallbackCoords(address: string): { lat: number; lng: number } {
  for (const [re, lat, lng] of NIGERIA_CITY_CENTERS) {
    if (re.test(address)) {
      return { lat, lng };
    }
  }
  return { lat: 9.0765, lng: 7.3986 };
}

export const SalonLocationScreen = () => {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { isFavorite, toggleFavorite, removeFavorite } = useFavoritesContext();

  const [activeDot, setActiveDot] = useState(0);

  const salonId = (params.salonId as string) || (params.id as string) || '';
  const isBookmarked = isFavorite(salonId);
  const [liveBusiness, setLiveBusiness] = useState<any | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  React.useEffect(() => {
    let active = true;
    const minTimer = setTimeout(() => {
      if (active) setIsHydrating(false);
    }, 380);
    if (!salonId) {
      return () => {
        active = false;
        clearTimeout(minTimer);
      };
    }
    trendApi.businesses
      .getById(salonId)
      .then((res) => {
        if (active && res.ok && res.data) {
          setLiveBusiness(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) {
          setTimeout(() => {
            if (active) setIsHydrating(false);
          }, 100);
        }
      });
    return () => {
      active = false;
      clearTimeout(minTimer);
    };
  }, [salonId]);

  const salon = useMemo(() => {
    if (liveBusiness) {
      const bizServices: any[] = Array.isArray(liveBusiness.services) ? liveBusiness.services : [];
      const prices = bizServices.map((s) => Number(s.price || 0)).filter((p) => p > 0);
      const minP = prices.length ? Math.min(...prices) : 0;
      const maxP = prices.length ? Math.max(...prices) : minP;
      const addr = [liveBusiness.address, liveBusiness.city].filter(Boolean).join(', ');
      const rawGallery: string[] = [];
      const pushUrl = (u: any) => {
        if (typeof u === 'string' && u.trim() && !rawGallery.includes(u.trim())) {
          rawGallery.push(u.trim());
        }
      };
      if (Array.isArray(liveBusiness.gallery)) liveBusiness.gallery.forEach(pushUrl);
      if (Array.isArray(liveBusiness.photos)) liveBusiness.photos.forEach(pushUrl);
      bizServices.forEach((s: any) => {
        if (Array.isArray(s.images)) s.images.forEach(pushUrl);
        pushUrl(s.image);
      });
      return {
        id: String(liveBusiness.id || salonId),
        name: liveBusiness.name || (params.name as string) || 'TREND Salon',
        rating: liveBusiness.average_rating != null ? Number(liveBusiness.average_rating) : 0,
        reviews: Number(liveBusiness.reviews_count || 0),
        location: addr || (params.address as string) || '',
        priceFrom: minP > 0 ? formatNaira(minP) : (params.price as string) || '',
        priceTo: maxP > 0 ? formatNaira(maxP) : '',
        isOpen: liveBusiness.is_open !== false && liveBusiness.is_open !== 0,
        isVerified: Boolean(liveBusiness.verified_badge),
        images: rawGallery,
      };
    }
    return {
      id: salonId,
      name: (params.name as string) || 'TREND Salon',
      rating: 0,
      reviews: 0,
      location: (params.address as string) || '',
      priceFrom: (params.price as string) || '',
      priceTo: '',
      isOpen: true,
      isVerified: false,
      images: [] as string[],
    };
  }, [salonId, params, liveBusiness]);

  const liveReviews = useMemo(() => {
    if (liveBusiness && Array.isArray(liveBusiness.reviews)) {
      return liveBusiness.reviews.slice(0, 5).map((r: any, idx: number) => {
        const created = r.created_at ? new Date(r.created_at) : null;
        return {
          id: String(r.id || `rev_${idx}`),
          author: String(r.client || 'Verified Customer'),
          avatar: r.client_image ? { uri: r.client_image } : null,
          rating: Number(r.rating || 5),
          comment: String(r.comment || ''),
          date: created && !isNaN(created.getTime()) ? created.toLocaleDateString() : '',
          time: created && !isNaN(created.getTime()) ? created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
        };
      });
    }
    return [];
  }, [liveBusiness]);

  // Live rating string (zero fake 4.5 fallback)
  const formattedRating = useMemo(() => {
    const r = Number(salon.rating);
    if (Number.isFinite(r) && r > 0) return r.toFixed(1);
    return 'New';
  }, [salon.rating]);

  const salonAddress = useMemo(() => {
    const raw = (salon.location || (params.address as string) || '').trim();
    return raw || 'Nigeria';
  }, [params.address, salon.location]);

  // ── Live OpenStreetMap (Leaflet): real salon pin + your GPS dot + real driving route (OSRM) ──
  const mapRef = useRef<LiveMapHandle>(null);
  const { coords: userCoords, requestLocation } = useUserGeo();
  const [geocodedCoords, setGeocodedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [routeInfo, setRouteInfo] = useState<LiveMapRouteInfo | null>(null);

  // If the backend business record doesn't have stored lat/lng yet, geocode its real address via Nominatim
  useEffect(() => {
    const lat = Number(liveBusiness?.lat);
    const lng = Number(liveBusiness?.lng);
    const hasBackendCoords =
      liveBusiness?.lat != null &&
      liveBusiness?.lng != null &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      !(lat === 0 && lng === 0);
    if (hasBackendCoords) {
      setGeocodedCoords(null);
      return;
    }
    const query = (salonAddress || '').trim();
    if (!query || query.toLowerCase() === 'nigeria') return;

    let cancelled = false;
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
      query.toLowerCase().includes('nigeria') ? query : `${query}, Nigeria`
    )}`;
    fetch(url, { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: any[]) => {
        if (cancelled || !Array.isArray(rows) || rows.length === 0) return;
        const gLat = Number(rows[0]?.lat);
        const gLng = Number(rows[0]?.lon);
        if (Number.isFinite(gLat) && Number.isFinite(gLng)) {
          setGeocodedCoords({ lat: gLat, lng: gLng });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [liveBusiness?.lat, liveBusiness?.lng, salonAddress]);

  const salonCoords = useMemo(() => {
    const lat = Number(liveBusiness?.lat);
    const lng = Number(liveBusiness?.lng);
    if (
      liveBusiness?.lat != null &&
      liveBusiness?.lng != null &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      !(lat === 0 && lng === 0)
    ) {
      return { lat, lng };
    }
    if (geocodedCoords) return geocodedCoords;
    return resolveFallbackCoords(salonAddress);
  }, [liveBusiness?.lat, liveBusiness?.lng, geocodedCoords, salonAddress]);

  // Open native navigation/directions (Google Maps / Apple Maps turn-by-turn directions)
  const handleShowDirections = async () => {
    const encoded = salonCoords
      ? `${salonCoords.lat},${salonCoords.lng}`
      : encodeURIComponent(salonAddress);
    const googleDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encoded}&travelmode=driving`;
    const googleNavUrl = `google.navigation:q=${encoded}&mode=d`;
    const geoUrl = `geo:${salonCoords ? encoded : '0,0'}?q=${encoded}`;
    const appleMapsUrl = `maps://?daddr=${encoded}&dirflg=d`;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(googleDirectionsUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (Platform.OS === 'android') {
      try {
        await Linking.openURL(googleNavUrl);
        return;
      } catch {
        try {
          await Linking.openURL(geoUrl);
          return;
        } catch {
          await Linking.openURL(googleDirectionsUrl);
          return;
        }
      }
    } else if (Platform.OS === 'ios') {
      try {
        if (await Linking.canOpenURL(appleMapsUrl)) {
          await Linking.openURL(appleMapsUrl);
          return;
        }
      } catch {}
      Linking.openURL(googleDirectionsUrl);
    } else {
      Linking.openURL(googleDirectionsUrl);
    }
  };

  // ── 100% Live Salon Carousel & Gallery Images (zero mock photos) ──
  const bannerImages = useMemo(() => {
    if (Array.isArray(salon.images) && salon.images.length > 0) {
      return salon.images.map((img) => (typeof img === 'string' ? { uri: img } : img));
    }
    return [];
  }, [salon.images]);

  const liveGalleryItems = useMemo(
    () =>
      salon.images.slice(0, 6).map((url, idx) => ({
        id: `live_g_${idx}`,
        image: { uri: url },
        title: `${salon.name} Photo ${idx + 1}`,
        price: salon.priceFrom || '',
        duration: '',
        rating: formattedRating,
      })),
    [salon.images, salon.name, salon.priceFrom, formattedRating]
  );

  const serviceHeroImage = bannerImages[0];
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [bannerWidth, setBannerWidth] = useState<number>(() => (Dimensions.get('window').width || 390) - 32);

  const handleBannerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const w = e.nativeEvent.layoutMeasurement?.width || bannerWidth;
    if (w > 0 && bannerImages.length > 0) {
      const idx = Math.min(
        bannerImages.length - 1,
        Math.max(0, Math.round(offsetX / w))
      );
      if (idx !== activeBannerIndex) {
        setActiveBannerIndex(idx);
      }
    }
  };

  const handleBannerMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const w = e.nativeEvent.layoutMeasurement?.width || bannerWidth;
    if (w > 0 && bannerImages.length > 0) {
      const idx = Math.min(
        bannerImages.length - 1,
        Math.max(0, Math.round(offsetX / w))
      );
      setActiveBannerIndex(idx);
    }
  };

  const handleToggleWishlist = async () => {
    const heroImage = serviceHeroImage;
    const galleryImages = liveGalleryItems.map((g) => g.image);
    const numPrice = parsePrice(salon.priceFrom, 0);

    if (!isBookmarked) {
      await toggleFavorite({
        id: salon.id,
        name: salon.name || 'TREND Salon',
        price: numPrice,
        rating: formattedRating,
        location: salonAddress,
        category: 'Salon',
        imageUri: heroImage,
        images: heroImage ? [heroImage, ...galleryImages] : galleryImages,
      });
      bookmarkStore.openBookmark({
        serviceName: salon.name || 'TREND Salon',
        images: [heroImage, galleryImages[0], galleryImages[1]].filter(Boolean),
      });
    } else {
      await removeFavorite(salon.id);
      toastStore.showToast({
        message: 'Removed from wishlist',
        type: 'wishlist',
      });
    }
  };

  const handleShare = () => {
    shareStore.openShare({
      title: salon.name,
      status: salon.isOpen ? 'Available' : 'Closed',
      statusColor: salon.isOpen ? 'rgba(12, 121, 12, 0.96)' : 'rgba(204, 41, 41, 0.9)',
      url: `https://trend.org.ng/salon/${salon.id}/location`,
      avatar: salon.images?.[0] ? { uri: salon.images[0] } : undefined,
    });
  };

  const handleGoBack = () => {
    if (safeRouter.canGoBack()) {
      safeRouter.back();
    } else {
      safeRouter.replace(`/salon/${salonId}` as any);
    }
  };

  const salonPins = useMemo<LiveMapPin[]>(
    () => [
      {
        id: salonId || 'salon',
        lat: salonCoords.lat,
        lng: salonCoords.lng,
        label: salon.name,
        variant: 'salon',
      },
    ],
    [salonCoords.lat, salonCoords.lng, salonId, salon.name]
  );

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = async () => {
    const { coords, error } = await requestLocation();
    if (coords) {
      mapRef.current?.recenter(coords);
    } else {
      mapRef.current?.recenter(null);
      if (error) {
        toastStore.showToast({ message: error, type: 'info' });
      }
    }
  };

  // ── Animated Draggable Bottom Sheet (Half-screen draggable matching Explore) ──
  const safeTop = typeof insets?.top === 'number' && !isNaN(insets.top) ? insets.top : 0;
  const safeBottom = typeof insets?.bottom === 'number' && !isNaN(insets.bottom) ? insets.bottom : 0;
  const winWidth = typeof windowWidth === 'number' && windowWidth > 0 ? windowWidth : (Dimensions.get('window').width || 390);
  const winHeight = typeof windowHeight === 'number' && windowHeight > 0 ? windowHeight : (Dimensions.get('window').height || 800);

  const screenH = winHeight;
  const HEADER_TOTAL_HEIGHT = Math.max(safeTop, 14) + 64;
  // Leave room for header + floating buttons (64px + 16px gap) so buttons don't collide with header at full expansion
  const EXPANDED_TOP = HEADER_TOTAL_HEIGHT + 68;
  const EXPANDED_HEIGHT = Math.max(screenH - EXPANDED_TOP, 300);
  const DEFAULT_HEIGHT = Math.round(screenH * 0.52); // Default half-screen
  const COLLAPSED_HEIGHT = 160;

  const SNAP_EXPANDED = 0;
  const SNAP_HALF = Math.max(0, EXPANDED_HEIGHT - DEFAULT_HEIGHT);
  const SNAP_COLLAPSED = Math.max(0, EXPANDED_HEIGHT - COLLAPSED_HEIGHT);

  const { hasDock, dockHeight } = useNativeDock();
  const effectiveBottom = hasDock ? Math.max(safeBottom, dockHeight) : Math.max(safeBottom, 16);
  // Full bottom padding compensating for SNAP_HALF offset and native dock so reviews/ratings are fully visible
  const scrollBottomPadding = SNAP_HALF + effectiveBottom + 140;

  const panY = useRef(new Animated.Value(SNAP_HALF)).current;
  const currentPanY = useRef(SNAP_HALF);
  const startDragY = useRef(SNAP_HALF);

  useEffect(() => {
    const id = panY.addListener((val: any) => {
      currentPanY.current = typeof val === 'number' ? val : (val?.value ?? SNAP_HALF);
    });
    return () => {
      try {
        if (typeof (panY as any).removeListener === 'function') {
          panY.removeListener(id);
        } else if (typeof (panY as any).removeAllListeners === 'function') {
          panY.removeAllListeners();
        }
      } catch {}
    };
  }, [panY, SNAP_HALF]);

  const animateToSnap = (toValue: number, velocity?: number) => {
    Animated.spring(panY, {
      toValue,
      velocity: velocity ?? 0,
      tension: 80,
      friction: 9,
      useNativeDriver: false,
    }).start();
  };

  const cycleSnapState = () => {
    const current = currentPanY.current;
    const isNearCollapsed = Math.abs(current - SNAP_COLLAPSED) < 40;
    const isNearExpanded = Math.abs(current - SNAP_EXPANDED) < 40;

    if (isNearCollapsed) {
      animateToSnap(SNAP_HALF);
    } else if (isNearExpanded) {
      animateToSnap(SNAP_HALF);
    } else {
      animateToSnap(SNAP_EXPANDED);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dy) > 3 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.2,
      onMoveShouldSetPanResponderCapture: (_, gestureState) =>
        Math.abs(gestureState.dy) > 3 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.2,
      onPanResponderGrant: () => {
        panY.stopAnimation((val) => {
          startDragY.current = typeof val === 'number' ? val : currentPanY.current;
        });
      },
      onPanResponderMove: (_, gestureState) => {
        let newY = startDragY.current + gestureState.dy;
        if (newY < SNAP_EXPANDED) {
          // Rubber band resistance past top expanded limit
          const overdrag = SNAP_EXPANDED - newY;
          newY = SNAP_EXPANDED - Math.pow(overdrag, 0.75);
        } else if (newY > SNAP_COLLAPSED) {
          // Rubber band resistance past collapsed bottom limit
          const overdrag = newY - SNAP_COLLAPSED;
          newY = SNAP_COLLAPSED + Math.pow(overdrag, 0.75);
        }
        panY.setValue(newY);
      },
      onPanResponderRelease: (_, gestureState) => {
        const current = currentPanY.current;
        const vy = gestureState.vy;

        // Tapping the handle cycles snap state
        if (Math.abs(gestureState.dy) < 6 && Math.abs(gestureState.dx) < 6) {
          cycleSnapState();
          return;
        }

        let targetSnap = SNAP_HALF;
        // Directional momentum based on velocity
        if (vy > 0.25) {
          // Fling downward
          targetSnap = current < SNAP_HALF - 20 ? SNAP_HALF : SNAP_COLLAPSED;
        } else if (vy < -0.25) {
          // Fling upward
          targetSnap = current > SNAP_HALF + 20 ? SNAP_HALF : SNAP_EXPANDED;
        } else {
          // Positional snapping with projection
          const projected = current + vy * 60;
          const distToExpanded = Math.abs(projected - SNAP_EXPANDED);
          const distToHalf = Math.abs(projected - SNAP_HALF);
          const distToCollapsed = Math.abs(projected - SNAP_COLLAPSED);

          if (distToCollapsed <= distToHalf && distToCollapsed <= distToExpanded) {
            targetSnap = SNAP_COLLAPSED;
          } else if (distToExpanded <= distToHalf && distToExpanded <= distToCollapsed) {
            targetSnap = SNAP_EXPANDED;
          } else {
            targetSnap = SNAP_HALF;
          }
        }

        animateToSnap(targetSnap, vy);
      },
    })
  ).current;

  return (
    <View style={styles.container}>
      {/* ─── 1. Fixed Top Header (1:1 Figma: page header) ─── */}
      <View style={[styles.pageHeader, { paddingTop: safeTop > 0 ? safeTop : 14 }]}>
        <View style={styles.headerContent}>
          {/* Back Button */}
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.7}
            onPress={handleGoBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ArrowLeft size={24} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
          </TouchableOpacity>

          {/* Header Title */}
          <Text style={styles.headerTitle}>Location</Text>

          {/* Share Button */}
          <TouchableOpacity
            style={styles.shareButton}
            activeOpacity={0.7}
            onPress={handleShare}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ShareIcon size={24} color="#141B34" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── 2. Zoomable & Pannable Map View Area (Matching Explore Screen) ─── */}
      <View style={styles.mapViewport}>
        <LiveMap
          ref={mapRef}
          pins={salonPins}
          user={userCoords}
          routeToPinId={salonPins[0]?.id ?? null}
          topInset={HEADER_TOTAL_HEIGHT}
          bottomInset={DEFAULT_HEIGHT + 64}
          onMapPress={() => animateToSnap(SNAP_COLLAPSED)}
          onRouteInfo={setRouteInfo}
          fallbackImage={require('../../../assets/images/salon_map_google.jpg')}
        />

        {/* Floating Zoom & Recenter Controls on Map (Top Right beneath header) */}
        <View style={[styles.zoomControlsContainer, { top: Math.max(safeTop, 14) + 72 }]}>
          <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn} activeOpacity={0.8}>
            <Plus size={18} color="#000814" strokeWidth={2} />
          </TouchableOpacity>
          <View style={styles.zoomDivider} />
          <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut} activeOpacity={0.8}>
            <Minus size={18} color="#000814" strokeWidth={2} />
          </TouchableOpacity>
          <View style={styles.zoomDivider} />
          <TouchableOpacity style={styles.zoomButton} onPress={handleRecenter} activeOpacity={0.8}>
            <LocateFixed size={18} color="#000814" strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── 3. Draggable Bottom Sheet (1:1 Figma: salon information) ─── */}
      <Animated.View
        style={[
          styles.bottomSheetContainer,
          {
            height: EXPANDED_HEIGHT + 64,
            transform: [{ translateY: panY }],
          },
        ]}
      >
        {/* Floating Action Buttons over Map (Positioned inside container bounds, moves with sheet, 100% touchable on Android) */}
        <View
          style={styles.floatingButtonsWrapper}
          pointerEvents="box-none"
        >
          {/* Filled action Button: Show Direction (Centered horizontally) */}
          <TouchableOpacity
            style={styles.filledActionButton}
            activeOpacity={0.85}
            onPress={handleShowDirections}
          >
            <ShowDirectionArrowIcon size={20} color="#FFFFFF" />
            <Text style={styles.filledActionButtonText}>Show Direction</Text>
          </TouchableOpacity>
        </View>

        {/* White Rounded Sheet Card Body */}
        <View style={styles.sheetCard}>
          {/* Drag Touch Area Header */}
          <TouchableOpacity
            style={styles.dragArea}
            activeOpacity={0.9}
            onPress={cycleSnapState}
            {...panResponder.panHandlers}
          >
            <View style={styles.dragHandleContainer}>
              <View style={styles.dragHandle} />
            </View>
          </TouchableOpacity>

          {/* Scrollable Sheet Content (1:1 Figma: Frame 1000006524) */}
          <ScrollView
            style={styles.sheetScroll}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled={true}
            contentContainerStyle={[
              styles.sheetContentContainer,
              { paddingBottom: scrollBottomPadding },
            ]}
          >
          {isHydrating ? (
            <SmoothListSkeleton count={2} variant="card" />
          ) : (
          <SmoothFadeIn style={{ gap: 32, width: '100%' }}>
          {/* ──────── SECTION 1: Service Center Banner & Details ──────── */}
          <View style={styles.serviceCenterSection}>
            {/* Banner Image Frame (Horizontal Image Carousel — 100% live photos) */}
            <View
              style={styles.imageFrame}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 0 && Math.abs(w - bannerWidth) > 1) {
                  setBannerWidth(w);
                }
              }}
            >
              {bannerImages.length > 0 ? (
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  nestedScrollEnabled={true}
                  directionalLockEnabled={true}
                  decelerationRate="fast"
                  snapToInterval={bannerWidth}
                  snapToAlignment="center"
                  disableIntervalMomentum={true}
                  scrollEventThrottle={16}
                  onScroll={handleBannerScroll}
                  onMomentumScrollEnd={handleBannerMomentumEnd}
                  style={{ width: '100%', height: '100%' }}
                  contentContainerStyle={{ alignItems: 'center' }}
                >
                  {bannerImages.map((img, idx) => (
                    <View key={`banner-${idx}`} style={{ width: bannerWidth, height: 176 }}>
                      <SafeImage
                        source={img}
                        style={styles.bannerImage}
                        resizeMode="cover"
                      />
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F5F7' }}>
                  <MapPin size={28} color="rgba(96, 96, 102, 0.6)" strokeWidth={1.5} />
                  <Text style={{ marginTop: 8, fontSize: 13, color: 'rgba(96, 96, 102, 0.8)' }}>
                    No salon photos uploaded yet
                  </Text>
                </View>
              )}

              {/* "Open" / "Closed" Status Tag (Bottom Left) */}
              <View
                style={[
                  styles.openStatusBadge,
                  !salon.isOpen && styles.closedStatusBadge,
                ]}
                pointerEvents="none"
              >
                <Text
                  style={[
                    styles.openStatusText,
                    !salon.isOpen && styles.closedStatusText,
                  ]}
                >
                  {salon.isOpen ? 'Open' : 'Closed'}
                </Text>
              </View>

              {/* Carousel Indicator Dots (Bottom Center) */}
              {bannerImages.length > 1 && (
                <View style={styles.carouselIndicator} pointerEvents="none">
                  {bannerImages.map((_, idx) => (
                    <View
                      key={`dot-${idx}`}
                      style={[
                        styles.carouselDot,
                        idx === activeBannerIndex && styles.carouselDotActive,
                      ]}
                    />
                  ))}
                </View>
              )}
            </View>

            {/* Service Center Details */}
            <View style={styles.serviceCenterDetails}>
              {/* Name and Rating Row */}
              <View style={styles.nameAndRateRow}>
                <View style={styles.verifiedSalonRow}>
                  <Text style={styles.salonNameText} numberOfLines={1}>
                    {salon.name}
                  </Text>
                  {salon.isVerified && <VerifiedShieldIcon size={20} />}
                </View>

                <View style={styles.ratesRow}>
                  <Star size={20} color="rgba(248, 155, 24, 0.96)" fill="rgba(248, 155, 24, 0.96)" />
                  <Text style={styles.ratingText}>
                    {formattedRating} ({salon.reviews})
                  </Text>
                </View>
              </View>

              {/* Price and Location Container */}
              <View style={styles.priceAndLocationContainer}>
                {/* Price Row (only shown when salon has live priced services) */}
                {salon.priceFrom ? (
                  <View style={styles.priceRow}>
                    <View style={styles.priceGroup}>
                      <Text style={styles.primaryPriceText}>{salon.priceFrom}</Text>
                    </View>
                  </View>
                ) : null}

                {/* Location and Route ETA Row */}
                <TouchableOpacity
                  style={styles.locationRow}
                  activeOpacity={0.7}
                  onPress={handleShowDirections}
                >
                  <MapPin size={20} color="rgba(192, 192, 204, 0.96)" strokeWidth={1.5} />
                  <Text style={styles.addressText} numberOfLines={2}>
                    {salonAddress}
                    {routeInfo ? ` • ${Math.round(routeInfo.durationMin)} min (${routeInfo.distanceKm.toFixed(1)} km)` : ''}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* ──────── SECTION 2: Salon Portfolio (Gallery — 100% live photos) ──────── */}
          <View style={styles.gallerySection}>
            {/* Gallery Header */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.galleryHeading}>Gallery</Text>
              {liveGalleryItems.length > 0 && (
                <TouchableOpacity
                  style={styles.seeAllCircleBtn}
                  activeOpacity={0.7}
                  onPress={() =>
                    safeRouter.push({
                      pathname: '/salon/gallery',
                      params: { salonId: salon.id, name: salon.name },
                    } as any)
                  }
                >
                  <ArrowRight size={20} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
                </TouchableOpacity>
              )}
            </View>

            {liveGalleryItems.length > 0 ? (
              <View style={styles.portfolioGrid}>
                {[liveGalleryItems.slice(0, 3), liveGalleryItems.slice(3, 6)]
                  .filter((row) => row.length > 0)
                  .map((rowItems, rowIndex) => (
                    <View key={`row-${rowIndex}`} style={styles.portfolioRow}>
                      {rowItems.map((item, colIdx) => {
                        const actualIdx = rowIndex * 3 + colIdx;
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={styles.portfolioCell}
                            activeOpacity={0.88}
                            onPress={() => {
                              previewStore.setPreviewImages(
                                liveGalleryItems.map((g) => g.image),
                                `${salon.name} Portfolio`,
                                liveGalleryItems.map((g) => ({
                                  image: g.image,
                                  title: g.title,
                                  price: g.price,
                                  duration: g.duration,
                                  rating: g.rating,
                                })),
                                actualIdx
                              );
                              safeRouter.push({
                                pathname: '/professional/gallery-preview',
                                params: {
                                  index: actualIdx,
                                  initialIndex: actualIdx,
                                  source: 'salon',
                                  title: `${salon.name} Portfolio`,
                                },
                              } as any);
                            }}
                          >
                            <SafeImage source={item.image} style={styles.portfolioImage} resizeMode="cover" />
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
              </View>
            ) : (
              <Text style={styles.addressText}>No gallery photos uploaded yet.</Text>
            )}
          </View>

          {/* ──────── SECTION 3: Reviews (100% live reviews) ──────── */}
          <View style={styles.reviewsSection}>
            <View style={styles.reviewCardsSection}>
              {/* Header */}
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.reviewsHeading}>Reviews</Text>
                {liveReviews.length > 0 && (
                  <TouchableOpacity
                    style={styles.seeAllCircleBtn}
                    activeOpacity={0.7}
                    onPress={() =>
                      safeRouter.push({
                        pathname: '/salon/reviews',
                        params: { salonId: salon.id, name: salon.name },
                      } as any)
                    }
                  >
                    <ArrowRight size={20} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
                  </TouchableOpacity>
                )}
              </View>

              {liveReviews.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.reviewCardsScrollContent}
                >
                  {liveReviews.map((rev: any, index: number) => (
                    <React.Fragment key={rev.id}>
                      <View style={styles.userReviewCard}>
                        {rev.avatar ? (
                          <Image source={rev.avatar} style={styles.userAvatar} />
                        ) : (
                          <View style={[styles.userAvatar, { backgroundColor: '#F1F2F6', alignItems: 'center', justifyContent: 'center' }]}>
                            <Text style={{ fontSize: 16, fontWeight: '600', color: '#000814' }}>
                              {(rev.author || 'C').charAt(0).toUpperCase()}
                            </Text>
                          </View>
                        )}

                        <View style={styles.reviewTextCol}>
                          {/* Username and Star Rating */}
                          <View style={styles.userNameAndRateRow}>
                            <Text style={styles.userNameText} numberOfLines={1}>
                              {rev.author}
                            </Text>
                            <View style={styles.dotDivider} />
                            <View style={styles.fiveStarsRow}>
                              {[1, 2, 3, 4, 5].map((starVal) => (
                                <Star
                                  key={starVal}
                                  size={16}
                                  color="rgba(248, 155, 24, 0.96)"
                                  fill={starVal <= Math.round(rev.rating || 5) ? 'rgba(248, 155, 24, 0.96)' : 'none'}
                                />
                              ))}
                            </View>
                          </View>

                          {/* Review Comment */}
                          <Text style={styles.reviewCommentText} numberOfLines={2}>
                            {rev.comment}
                          </Text>

                          {/* Date and Time */}
                          <View style={styles.dateTimeRow}>
                            <Text style={styles.dateTimeText}>{rev.date}</Text>
                            {rev.time ? (
                              <>
                                <View style={styles.dotDividerSmall} />
                                <Text style={styles.dateTimeText}>{rev.time}</Text>
                              </>
                            ) : null}
                          </View>
                        </View>
                      </View>

                      {/* Vertical Divider line between review cards */}
                      {index < liveReviews.length - 1 && (
                        <View style={styles.cardVerticalDivider} />
                      )}
                    </React.Fragment>
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.addressText}>No customer reviews yet.</Text>
              )}
            </View>
          </View>
          </SmoothFadeIn>
          )}
        </ScrollView>
      </View>
    </Animated.View>
  </View>
);
};

// ── 1:1 React Native Stylesheet Passed Through Figma CSS Converter Rules ──
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    position: 'relative',
  },

  // ── 1. Page Header (Figma: page header, height: 64px) ──
  pageHeader: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    zIndex: 100,
  },
  headerContent: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  },
  shareButton: {
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── 2. Map Area (Zoomable matching Explore) ──
  mapViewport: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
    zIndex: 1,
  },
  mapCanvas: {
    position: 'absolute',
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  zoomControlsContainer: {
    position: 'absolute',
    right: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.4)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
    zIndex: 45,
  },
  zoomButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  zoomDivider: {
    height: 1,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
    width: '100%',
  },
  floatingButtonsWrapper: {
    width: '100%',
    height: 48,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 60,
  },
  filledActionButton: {
    width: 184,
    height: 40,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderRadius: 20,
    shadowColor: 'rgba(133, 139, 148, 0.04)',
    shadowOffset: { width: 4, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 18,
  },
  filledActionButtonText: {
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: '#FFFFFF',
  },

  // ── 3. Draggable Bottom Sheet (Figma: salon information) ──
  bottomSheetContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    overflow: 'visible',
    zIndex: 50,
  },
  sheetCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 0,
    borderBottomLeftRadius: 0,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 16,
    overflow: 'hidden',
  },
  dragArea: {
    width: '100%',
    paddingTop: 12,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'grab' } as any) : {}),
  },
  dragHandleContainer: {
    paddingVertical: 4,
  },
  dragHandle: {
    width: 44,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(192, 192, 204, 0.96)',
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContentContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 32,
  },

  // ── Section 1: Service Center (Figma: service center, gap: 24px) ──
  serviceCenterSection: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 24,
    width: '100%',
  },
  imageFrame: {
    width: '100%',
    height: 176,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'rgba(247, 247, 247, 0.98)',
    shadowColor: 'rgba(133, 139, 148, 0.08)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 9,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bookmarkButton: {
    position: 'absolute',
    right: 16,
    top: 8,
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  openStatusBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    width: 64,
    height: 28,
    borderRadius: 16,
    backgroundColor: 'rgba(238, 248, 238, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  openStatusText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: 'rgba(12, 121, 12, 0.96)',
  },
  closedStatusBadge: {
    backgroundColor: 'rgba(254, 242, 242, 0.8)',
  },
  closedStatusText: {
    color: 'rgba(204, 41, 41, 0.96)',
  },
  carouselIndicator: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    zIndex: 10,
  },
  carouselDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(192, 192, 204, 0.96)',
  },
  carouselDotActive: {
    backgroundColor: '#FFFFFF',
  },

  serviceCenterDetails: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 8,
    width: '100%',
  },
  nameAndRateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    height: 28,
  },
  verifiedSalonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  salonNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  ratesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ratingText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },

  priceAndLocationContainer: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 8,
    width: '100%',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    height: 24,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  primaryPriceText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  discountPriceContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  discountPriceText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
  },
  strikethroughLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(96, 96, 102, 0.96)',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 32,
  },
  addressText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    textDecorationLine: 'underline',
    color: 'rgba(96, 96, 102, 0.96)',
    flex: 1,
  },

  // ── Section 2: Salon Portfolio / Gallery (Figma: salon protfolio, gap: 24px) ──
  gallerySection: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 24,
    width: '100%',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    height: 40,
  },
  galleryHeading: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
  },
  seeAllCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  portfolioGrid: {
    width: '100%',
    flexDirection: 'column',
    gap: 32,
  },
  portfolioRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  portfolioCell: {
    width: 103.33,
    height: 103.33,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
  },
  portfolioImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  playButtonOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -16,
    marginLeft: -16,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Section 3: Reviews (Figma: reviews, gap: 40px) ──
  reviewsSection: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 40,
    width: '100%',
  },
  efficiencyTagsContainer: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
    width: '100%',
  },
  efficiencyHeading: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
  },
  reviewTagsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 16,
  },
  reviewTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 8,
    height: 44,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 24,
  },
  tagEmoji: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 16,
  },
  tagNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  tagCountText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },

  reviewCardsSection: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 24,
    width: '100%',
  },
  reviewsHeading: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
  },
  reviewCardsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingRight: 16,
  },
  userReviewCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 8,
    gap: 8,
    width: 316,
    minHeight: 112,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  reviewTextCol: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 6,
  },
  userNameAndRateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  userNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
    maxWidth: 120,
  },
  dotDivider: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
  },
  fiveStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  reviewCommentText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dotDividerSmall: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
  },
  dateTimeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  cardVerticalDivider: {
    width: 1,
    height: 100,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
});

export default SalonLocationScreen;
