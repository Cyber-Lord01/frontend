import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import Svg, { Path } from 'react-native-svg';
import {
  Accessibility,
  Bus,
  Filter,
  Flame,
  LocateFixed,
  MapPin as MapPinIcon,
  Minus,
  Plus,
  Search,
  Star,
  TrendingUp,
  Waves,
  Wifi,
} from 'lucide-react-native';
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeImage } from '../../components/ui/SafeImage';
import { ExploreSkeleton } from '../../components/ui/ExploreSkeleton';
import { SmoothFadeIn } from '../../components/ui/MotionPrimitives';
import { useTabSkeleton } from '../../utils/tabSkeletonStore';
import { FilterModal, FilterState, PRICE_STEPS } from '../../components/FilterModal';
import { useLiveCatalog } from '../../hooks/useLiveCatalog';
import { typography } from '../../constants/theme';
import { LiveMap, type LiveMapHandle, type LiveMapPin } from '../../components/map/LiveMap';
import { useUserGeo } from '../../hooks/useUserGeo';

const { width, height } = Dimensions.get('window');

// ── Custom Dog Icon Matching Figma lucide:dog ──
const DogIcon = ({ color = 'rgba(0, 8, 20, 0.96)', size = 20 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M10 5.172C10 3.791 8.88 2 7.5 2S5 3.791 5 5.172c0 .878.47 1.674 1.22 2.083l-2.028 4.056A3.003 3.003 0 004 12.656V19a3 3 0 003 3h10a3 3 0 003-3v-6.344c0-.462-.07-.922-.208-1.345l-2.028-4.056C18.53 6.846 19 6.05 19 5.172 19 3.791 17.88 2 16.5 2S14 3.791 14 5.172c0 .666.27 1.282.72 1.734L12 8.5 9.28 6.906c.45-.452.72-1.068.72-1.734z"
      stroke={color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path d="M9 14h.01M15 14h.01" stroke={color} strokeWidth={2} strokeLinecap="round" />
    <Path d="M12 16.5c-.75 0-1.5-.5-1.5-1h3c0 .5-.75 1-1.5 1z" fill={color} />
  </Svg>
);

// ── Custom Parking Icon (Figma: car-parking-01 - garage shelter over car) ──
const CarParkingIcon = ({ color = 'rgba(0, 8, 20, 0.96)', size = 20 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 4H21" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    <Path d="M4 4V19" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    <Path d="M7 14L8.5 9.5H16.5L18 14" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M6 14H19C19.5523 14 20 14.4477 20 15V17.5C20 18.0523 19.5523 18.5 19 18.5H6C5.44772 18.5 5 18.0523 5 17.5V15C5 14.4477 5.44772 14 6 14Z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    <Path d="M8 18.5V20.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Path d="M17 18.5V20.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Path d="M8 16H9" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    <Path d="M16 16H17" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
  </Svg>
);

// ── Custom Filter Pill Matching Figma & Screenshot ──
const FilterPill = ({
  label,
  icon,
  isSelected,
  onPress,
}: {
  label: string;
  icon?: (color: string) => React.ReactNode;
  isSelected?: boolean;
  onPress?: () => void;
}) => {
  const activeColor = isSelected ? '#FFFFFF' : 'rgba(0, 8, 20, 0.96)';
  return (
    <TouchableOpacity
      style={[styles.filterPill, isSelected && styles.filterPillSelected]}
      activeOpacity={0.7}
      onPress={onPress}
    >
      <Text style={[styles.filterPillText, isSelected && styles.filterPillTextSelected]}>
        {label}
      </Text>
      {icon ? icon(activeColor) : null}
    </TouchableOpacity>
  );
};

// ── Price Pin on Map (Figma: height 21.89px, radius 16px, background rgba(255,255,255,0.96)) ──
const PricePin = ({
  price,
  top,
  left,
  right,
  isSelected,
  onPress,
}: {
  price: string;
  top: number;
  left?: number;
  right?: number;
  isSelected?: boolean;
  onPress?: () => void;
}) => (
  <TouchableOpacity
    style={[styles.pricePinContainer, { top, left, right }]}
    activeOpacity={0.8}
    onPress={onPress}
  >
    <View style={[styles.pricePinBubble, isSelected && styles.pricePinBubbleSelected]}>
      <Text style={[styles.pricePinText, isSelected && styles.pricePinTextSelected]}>{price}</Text>
    </View>
    <View style={[styles.pricePinTriangle, isSelected && styles.pricePinTriangleSelected]} />
  </TouchableOpacity>
);

// ── Verified Blue Badge (Figma: checkmark-badge-02, 16x16, accent background with white check) ──
const VerifiedBadge = () => (
  <Svg width={16} height={16} viewBox="0 0 16 16" fill="none">
    <Path
      d="M8 0.5C3.85786 0.5 0.5 3.85786 0.5 8C0.5 12.1421 3.85786 15.5 8 15.5C12.1421 15.5 15.5 12.1421 15.5 8C15.5 3.85786 12.1421 0.5 8 0.5Z"
      fill="rgba(26, 130, 255, 0.9)"
    />
    <Path
      d="M5.2 8.2L7.1 10L10.8 6.2"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// ── Place Card Item Matching 1:1 Figma & Screenshot ──
const PlaceCard = ({
  image,
  title,
  isVerified,
  rating,
  reviews,
  currentPrice,
  location,
  hasBookingTag,
  status,
  hasDots,
  imageHeight = 144,
  imageBorderRadius = 16,
  titleSize = 17,
  onPress,
}: {
  image: any;
  title: string;
  isVerified?: boolean;
  rating: string;
  reviews: string;
  currentPrice: string;
  location: string;
  hasBookingTag?: boolean;
  status?: 'Open' | 'Closed';
  hasDots?: boolean;
  imageHeight?: number;
  imageBorderRadius?: number;
  titleSize?: number;
  onPress?: () => void;
}) => {
  return (
    <TouchableOpacity
      style={styles.placeCard}
      activeOpacity={0.9}
      onPress={onPress}
    >
      {/* Image Container */}
      <View style={[styles.placeImageContainer, { height: imageHeight, borderRadius: imageBorderRadius }]}>
        <SafeImage source={image} style={styles.placeImage} resizeMode="cover" />

        {/* Optional "Bookings" Tag */}
        {hasBookingTag && (
          <View style={styles.bookingTag}>
            <Text style={styles.bookingTagText}>Bookings</Text>
          </View>
        )}

        {/* Carousel Indicator Dots */}
        {hasDots && (
          <View style={styles.carouselIndicator}>
            <View style={[styles.carouselDot, styles.carouselDotActive]} />
            <View style={styles.carouselDot} />
            <View style={styles.carouselDot} />
            <View style={styles.carouselDot} />
          </View>
        )}
      </View>

      {/* Place Details */}
      <View style={styles.placeInfo}>
        {/* Name & Rates Row */}
        <View style={styles.nameAndRateRow}>
          <View style={styles.verifiedSalonRow}>
            <Text style={[styles.placeTitle, { fontSize: titleSize }]} numberOfLines={1}>
              {title}
            </Text>
            {isVerified && <VerifiedBadge />}
          </View>
          <View style={styles.ratesRow}>
            <Star size={18} color="rgba(248, 155, 24, 0.96)" fill="rgba(248, 155, 24, 0.96)" />
            <Text style={styles.ratingText}>
              {rating} ({reviews})
            </Text>
          </View>
        </View>

        {/* Price Row (Only the real price, cleanly spaced) */}
        <View style={styles.priceRow}>
          <Text style={styles.currentPrice}>{currentPrice}</Text>
        </View>

        {/* Location & Status Row */}
        <View style={styles.locationAndStatusRow}>
          <View style={styles.locationRow}>
            <MapPinIcon size={18} color="rgba(192, 192, 204, 0.96)" strokeWidth={1.5} />
            <Text style={styles.locationText}>{location}</Text>
          </View>
          {status === 'Open' ? (
            <View style={styles.openBadge}>
              <Text style={styles.openBadgeText}>Open</Text>
            </View>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

interface ExplorePlace {
  id: string;
  title: string;
  isVerified?: boolean;
  rating: string;
  reviews: string;
  currentPrice: string;
  oldPrice?: string;
  location: string;
  status?: 'Open' | 'Closed';
  hasDots?: boolean;
  hasBookingTag?: boolean;
  image: any;
  imageHeight?: number;
  imageBorderRadius?: number;
  titleSize?: number;
  amenities: string[];
  pinPrice: string;
  mapCoord: { top: number; left?: number; right?: number };
  lat?: number | null;
  lng?: number | null;
}

const EXPLORE_PLACES: ExplorePlace[] = [
  {
    id: 'salon2',
    title: 'Luminious Lux',
    isVerified: true,
    rating: '4.5',
    reviews: '102',
    currentPrice: '₦27,000',
    oldPrice: '₦41,000',
    location: 'Asokoro, Abuja. (5km)',
    status: 'Open',
    hasDots: true,
    image: require('../../../assets/images/map1.jpg'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Wifi', 'Sauna'],
    pinPrice: '₦27,000',
    mapCoord: { top: 340, left: 340 },
  },
  {
    id: 'green_vail',
    title: 'Green Vail Clinic',
    isVerified: false,
    rating: '4.0',
    reviews: '91',
    currentPrice: '₦32,000',
    oldPrice: '₦41,000',
    location: 'Asokoro, Abuja.',
    hasBookingTag: true,
    image: require('../../../assets/images/map2.jpg'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 16,
    amenities: ['Parking Space'],
    pinPrice: '₦3,750.00',
    mapCoord: { top: 295, left: 190 },
  },
  {
    id: 'aesthetic_flow',
    title: 'Aesthetic Flow',
    isVerified: true,
    rating: '4.4',
    reviews: '70',
    currentPrice: '₦82,000',
    oldPrice: '₦41,000',
    location: 'Maitama, Abuja.',
    hasBookingTag: true,
    image: require('../../../assets/images/map3.jpg'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 16,
    amenities: ['Pool', 'Wheel Chair Accessible'],
    pinPrice: '₦78,900.00',
    mapCoord: { top: 430, left: 420 },
  },
  {
    id: 'glamour_glow',
    title: 'Glamour & Glow Studio',
    isVerified: true,
    rating: '4.8',
    reviews: '115',
    currentPrice: '₦18,500',
    oldPrice: '₦25,000',
    location: 'Wuse II, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/search_salon1.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Wifi', 'Public Transport'],
    pinPrice: '₦18,500',
    mapCoord: { top: 310, left: 270 },
  },
  {
    id: 'velvet_chair',
    title: 'The Velvet Chair Lounge',
    isVerified: true,
    rating: '4.9',
    reviews: '142',
    currentPrice: '₦35,000',
    oldPrice: '₦45,000',
    location: 'Maitama, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/custom/gallery_salon_chairs.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Wifi', 'Parking Space', 'Sauna'],
    pinPrice: '₦35,000',
    mapCoord: { top: 460, left: 300 },
  },
  {
    id: 'urban_waves',
    title: 'Urban Waves Barbers',
    isVerified: false,
    rating: '4.6',
    reviews: '88',
    currentPrice: '₦15,000',
    oldPrice: '₦20,000',
    location: 'Gwarinpa, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/custom/gallery_barber_haircut.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Wifi', 'Public Transport'],
    pinPrice: '₦15,000',
    mapCoord: { top: 260, left: 380 },
  },
  {
    id: 'luxe_haven',
    title: 'Luxe Haven Spa & Salon',
    isVerified: true,
    rating: '4.7',
    reviews: '96',
    currentPrice: '₦22,000',
    oldPrice: '₦30,000',
    location: 'Maitama, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/packages/stone_massage.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Parking Space', 'Sauna'],
    pinPrice: '₦22,000',
    mapCoord: { top: 410, left: 210 },
  },
  {
    id: 'metro_style',
    title: 'Metro Style Lounge',
    isVerified: false,
    rating: '4.3',
    reviews: '64',
    currentPrice: '₦14,000',
    oldPrice: '₦18,000',
    location: 'Wuse Zone 4, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/search_salon2.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Public Transport', 'Wheel Chair Accessible'],
    pinPrice: '₦14,000',
    mapCoord: { top: 370, left: 240 },
  },
  {
    id: 'serene_oasis',
    title: 'Serene Oasis Wellness',
    isVerified: true,
    rating: '4.9',
    reviews: '120',
    currentPrice: '₦65,000',
    oldPrice: '₦85,000',
    location: 'Asokoro, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/custom/salon_pilatius_hero.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Pool', 'Sauna', 'Parking Space'],
    pinPrice: '₦65,000',
    mapCoord: { top: 350, left: 410 },
  },
  {
    id: 'paws_posh',
    title: 'Paws & Posh Grooming & Salon',
    isVerified: false,
    rating: '4.7',
    reviews: '52',
    currentPrice: '₦16,000',
    oldPrice: '₦22,000',
    location: 'Guzape, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/map1.jpg'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Pets', 'Parking Space'],
    pinPrice: '₦16,000',
    mapCoord: { top: 470, left: 370 },
  },
  {
    id: 'friendly_snip',
    title: 'Friendly Snip & Spa',
    isVerified: true,
    rating: '4.5',
    reviews: '47',
    currentPrice: '₦24,500',
    oldPrice: '₦32,000',
    location: 'Wuse II, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/packages/back_massage.png'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Pets', 'Wifi'],
    pinPrice: '₦24,500',
    mapCoord: { top: 280, left: 320 },
  },
  {
    id: 'inclusive_care',
    title: 'Inclusive Care Wellness',
    isVerified: true,
    rating: '4.8',
    reviews: '83',
    currentPrice: '₦30,000',
    oldPrice: '₦40,000',
    location: 'Jabi, Abuja.',
    status: 'Open',
    image: require('../../../assets/images/custom/gallery_barber_facial.jpg'),
    imageHeight: 144,
    imageBorderRadius: 16,
    titleSize: 17,
    amenities: ['Wheel Chair Accessible', 'Parking Space'],
    pinPrice: '₦30,000',
    mapCoord: { top: 390, left: 160 },
  },
];

export default function ExploreScreen() {
  const safeRouter = useSafeRouter();
  const isLoading = useTabSkeleton('explore', 1100);
  const params = useLocalSearchParams<{ filter?: string; q?: string }>();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [hasAppliedFilters, setHasAppliedFilters] = useState(false);

  // Active single-amenity filter and active map price pin filter
  const [activeAmenity, setActiveAmenity] = useState<string | null>(null);
  const [activePricePin, setActivePricePin] = useState<string | null>(null);
  const [recentFilters, setRecentFilters] = useState<string[]>([]);
  const [selectedFilters, setSelectedFilters] = useState<string[]>([]);

  // Filter mode from navigation params (e.g. 'trending' | 'popular' | 'near_you' | null)
  const [filterMode, setFilterMode] = useState<'trending' | 'popular' | 'near_you' | null>(
    params.filter === 'trending'
      ? 'trending'
      : params.filter === 'popular'
      ? 'popular'
      : params.filter === 'near_you'
      ? 'near_you'
      : null
  );

  React.useEffect(() => {
    if (params.filter === 'trending') {
      setFilterMode('trending');
    } else if (params.filter === 'popular') {
      setFilterMode('popular');
    } else if (params.filter === 'near_you') {
      setFilterMode('near_you');
    }
  }, [params.filter]);

  // Track how many times user has clicked a filter (increments on each filter click/apply)
  const [filterTimes, setFilterTimes] = useState<number>(0);

  // ── Live OpenStreetMap (Leaflet) — real streets, real salon coordinates ──
  const mapRef = useRef<LiveMapHandle>(null);
  const { coords: userCoords, locating: isLocating, requestLocation } = useUserGeo();
  const [geoToast, setGeoToast] = useState<string | null>(null);
  const geoToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const placesScrollRef = useRef<ScrollView>(null);
  const cardOffsets = useRef<Record<string, number>>({});

  const showGeoToast = (msg: string) => {
    setGeoToast(msg);
    if (geoToastTimer.current) clearTimeout(geoToastTimer.current);
    geoToastTimer.current = setTimeout(() => setGeoToast(null), 4000);
  };

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleRecenter = async () => {
    if (userCoords) {
      mapRef.current?.recenter(userCoords);
    }
    const res = await requestLocation();
    if (res.coords) {
      mapRef.current?.recenter(res.coords);
    } else if (res.error) {
      showGeoToast(res.error);
    }
  };

  const [filterState, setFilterState] = useState<FilterState>({
    recentFilters: [],
    amenities: [],
    verification: 'all',
    openingTime: '',
    closingTime: '',
    minPrice: PRICE_STEPS[0],
    maxPrice: PRICE_STEPS[22],
    distance: 'all',
    gender: 'all',
    rating: 0,
  });

  const handleAmenityFilter = (amenity: string) => {
    setFilterTimes((prev) => prev + 1);
    if (activeAmenity === amenity || selectedFilters.includes(amenity)) {
      // Toggle off
      setActiveAmenity(null);
      setSelectedFilters((prev) => prev.filter((item) => item !== amenity));
      setActivePricePin(null);
      setSelectedSalonId(null);
    } else {
      setActiveAmenity(amenity);
      setActivePricePin(null);
      setSelectedSalonId(null);
      setSelectedFilters([amenity]);
      // Add to recent filters so it appears in FilterModal
      setRecentFilters((prev) => [amenity, ...prev.filter((item) => item !== amenity)]);
      animateToHeight(DEFAULT_HEIGHT);
    }
  };

  // Tapping a real map pin highlights that salon and scrolls the sheet to its card
  const handlePricePinPress = (salonId: string) => {
    if (selectedSalonId === salonId) {
      setSelectedSalonId(null);
      return;
    }
    setSelectedSalonId(salonId);
    animateToHeight(DEFAULT_HEIGHT);
    const y = cardOffsets.current[salonId];
    if (y != null) {
      placesScrollRef.current?.scrollTo({ y: Math.max(0, y - 4), animated: true });
    }
  };

  const handleResetFilters = () => {
    setActiveAmenity(null);
    setActivePricePin(null);
    setSelectedSalonId(null);
    setFilterTimes(0);
    setFilterUsageCount(0);
    setHasAppliedFilters(false);
    setSelectedFilters([]);
    setFilterMode(null);
    setFilterState({
      recentFilters,
      amenities: [],
      verification: 'all',
      openingTime: '',
      closingTime: '',
      minPrice: PRICE_STEPS[0],
      maxPrice: PRICE_STEPS[22],
      distance: 'all',
      gender: 'all',
      rating: 0,
    });
  };

  // Track how many times user has used the filter page for filtering
  const [filterUsageCount, setFilterUsageCount] = useState<number>(0);
  const [selectedSalonId, setSelectedSalonId] = useState<string | null>(null);
  const { salons: liveSalons } = useLiveCatalog();

  const liveExplorePlaces = useMemo<ExplorePlace[]>(() => {
    const MAP_PIN_SLOTS = [
      { top: 300, left: 190 },
      { top: 340, left: 320 },
      { top: 410, left: 240 },
      { top: 445, left: 380 },
      { top: 280, left: 290 },
      { top: 375, left: 165 },
    ];
    return liveSalons.map((s, idx) => ({
      id: s.id,
      title: s.name,
      isVerified: Boolean(s.isVerified),
      rating: s.rating ? s.rating.toFixed(1) : 'New',
      reviews: String(s.reviews || 0),
      currentPrice: s.priceFrom || '₦0',
      location:
        s.distance && s.numericDistance < 999
          ? `${s.location || 'Nigeria'} (${s.distance})`
          : s.location || 'Nigeria',
      status: s.isOpen ? 'Open' : 'Closed',
      image: s.images?.[0] ? { uri: s.images[0] } : null,
      imageHeight: 144,
      imageBorderRadius: 16,
      titleSize: 17,
      amenities: s.amenities || [],
      pinPrice: s.priceFrom || 'Book',
      mapCoord: MAP_PIN_SLOTS[idx % MAP_PIN_SLOTS.length],
      lat: s.lat ?? null,
      lng: s.lng ?? null,
    }));
  }, [liveSalons]);

  // Dynamic filtered places strictly from live backend salons
  const filteredPlaces = useMemo(() => {
    let list = [...liveExplorePlaces];

    if (activeAmenity) {
      list = list.filter((place) => place.amenities.includes(activeAmenity));
    }
    if (activePricePin) {
      list = list.filter((place) => place.pinPrice === activePricePin);
    }
    if (selectedFilters.length > 0) {
      list = list.filter((place) =>
        selectedFilters.every((filter) => place.amenities.includes(filter))
      );
    }

    if (filterMode === 'trending') {
      list.sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0));
    } else if (filterMode === 'popular') {
      list.sort((a, b) => parseInt(b.reviews, 10) - parseInt(a.reviews, 10));
    }

    return list;
  }, [liveExplorePlaces, activeAmenity, activePricePin, selectedFilters, filterMode]);

  // Real map pins mirror exactly what the list shows (chips / search / filters apply to both).
  // Salons whose backend lat/lng hasn't been geocoded yet get a deterministic city/district fallback
  // so every live salon renders a tappable ₦ price-tag pin on the map.
  const mapPins = useMemo<LiveMapPin[]>(() => {
    const CITY_CENTERS: Array<[RegExp, number, number]> = [
      [/gwarinpa/i, 9.1099, 7.4042],
      [/maitama/i, 9.0882, 7.4934],
      [/asokoro/i, 9.0479, 7.5155],
      [/wuse/i, 9.0765, 7.4759],
      [/jahi/i, 9.0867, 7.4484],
      [/kado/i, 9.0764, 7.4342],
      [/utako/i, 9.0677, 7.4426],
      [/garki/i, 9.0331, 7.4898],
      [/kubwa/i, 9.1538, 7.3220],
      [/lugbe/i, 8.9868, 7.3761],
      [/abuja|fct/i, 9.0765, 7.3986],
      [/lekki/i, 6.4698, 3.5852],
      [/victoria island|\bvi\b/i, 6.4281, 3.4219],
      [/ikoyi/i, 6.4549, 3.4346],
      [/ikeja/i, 6.6018, 3.3515],
      [/yaba/i, 6.5095, 3.3711],
      [/surulere/i, 6.4969, 3.3553],
      [/lagos/i, 6.5244, 3.3792],
      [/anambra|awka|onitsha/i, 6.2107, 7.0741],
      [/port harcourt|rivers/i, 4.8156, 7.0498],
      [/enugu/i, 6.4584, 7.5464],
      [/kano/i, 12.0022, 8.5920],
      [/ibadan|oyo/i, 7.3775, 3.9470],
      [/kaduna/i, 10.5105, 7.4165],
      [/benin|edo/i, 6.3350, 5.6037],
      [/uyo|akwa ibom/i, 5.0377, 7.9128],
      [/owerri|imo/i, 5.4836, 7.0333],
      [/asaba|delta/i, 6.2059, 6.6959],
    ];

    const resolveFallback = (place: ExplorePlace): { lat: number; lng: number } => {
      const loc = place.location || '';
      let baseLat = 9.0765;
      let baseLng = 7.3986;
      for (const [re, lat, lng] of CITY_CENTERS) {
        if (re.test(loc)) {
          baseLat = lat;
          baseLng = lng;
          break;
        }
      }
      // Small deterministic offset per salon id so multiple salons in the same district don't overlap
      let hash = 0;
      for (let i = 0; i < place.id.length; i++) {
        hash = (hash * 31 + place.id.charCodeAt(i)) | 0;
      }
      const dLat = (((hash & 0xff) / 255) - 0.5) * 0.018;
      const dLng = ((((hash >> 8) & 0xff) / 255) - 0.5) * 0.018;
      return { lat: baseLat + dLat, lng: baseLng + dLng };
    };

    return filteredPlaces.map((place) => {
      const hasRealCoords =
        place.lat != null &&
        place.lng != null &&
        Number.isFinite(Number(place.lat)) &&
        Number.isFinite(Number(place.lng)) &&
        !(Number(place.lat) === 0 && Number(place.lng) === 0);
      const coords = hasRealCoords
        ? { lat: Number(place.lat), lng: Number(place.lng) }
        : resolveFallback(place);
      return {
        id: place.id,
        lat: coords.lat,
        lng: coords.lng,
        label: place.pinPrice || place.currentPrice || 'Book',
        variant: 'price' as const,
      };
    });
  }, [filteredPlaces]);

  // Check if any filter is active
  const hasActiveFilter = Boolean(activeAmenity || activePricePin || selectedFilters.length > 0 || hasAppliedFilters || filterMode);

  // The number in red on the filter button will always show when any filter is active
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (activeAmenity) count++;
    if (activePricePin) count++;
    if (selectedFilters.length > 0 && !activeAmenity) count += selectedFilters.length;
    if (hasAppliedFilters && filterUsageCount > 0) count = Math.max(count, filterUsageCount);
    if (filterMode) count++;
    return Math.max(count, hasActiveFilter ? 1 : 0);
  }, [activeAmenity, activePricePin, selectedFilters, hasAppliedFilters, filterUsageCount, hasActiveFilter, filterMode]);

  // Safe bottom padding for sheet accounting for bottom navigation bar
  const tabBarHeight = Platform.OS === 'ios' ? 100 : 74;
  const bottomNavHeight = insets.bottom + tabBarHeight;

  const EXPANDED_TOP = Math.max(insets.top, 14) + 136;
  const EXPANDED_HEIGHT = Math.max(360, height - EXPANDED_TOP);
  // Half-screen state: calibrated to 54% of screen height so plenty of map & price pins stay visible
  const DEFAULT_HEIGHT = Math.min(EXPANDED_HEIGHT - 30, Math.max(360, Math.round(height * 0.54)));
  // COLLAPSED_HEIGHT: Sheet rests safely at bottom with drag handle accessible above tab bar
  const COLLAPSED_HEIGHT = bottomNavHeight + 72;

  // GPU-accelerated translateY offsets (0 = expanded, larger = lower on screen)
  const SNAP_EXPANDED = 0;
  const SNAP_DEFAULT = Math.max(0, EXPANDED_HEIGHT - DEFAULT_HEIGHT);
  const SNAP_COLLAPSED = Math.max(SNAP_DEFAULT, EXPANDED_HEIGHT - COLLAPSED_HEIGHT);

  const sheetTranslateY = useRef(new Animated.Value(SNAP_DEFAULT)).current;
  const currentTranslateY = useRef(SNAP_DEFAULT);
  const startDragY = useRef(SNAP_DEFAULT);

  // Keep refs to snap anchors so PanResponder always uses fresh screen dimensions
  const snapAnchors = useRef({
    expanded: SNAP_EXPANDED,
    half: SNAP_DEFAULT,
    collapsed: SNAP_COLLAPSED,
  });
  snapAnchors.current = {
    expanded: SNAP_EXPANDED,
    half: SNAP_DEFAULT,
    collapsed: SNAP_COLLAPSED,
  };

  React.useEffect(() => {
    const id = sheetTranslateY.addListener(({ value }) => {
      currentTranslateY.current = value;
    });
    return () => sheetTranslateY.removeListener(id);
  }, [sheetTranslateY]);

  const animateToTranslateY = (toValue: number) => {
    Animated.spring(sheetTranslateY, {
      toValue,
      useNativeDriver: true,
      stiffness: 280,
      damping: 30,
      mass: 0.85,
    }).start();
  };

  const animateToHeight = (targetHeight: number) => {
    const targetY = Math.max(0, EXPANDED_HEIGHT - targetHeight);
    animateToTranslateY(targetY);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 3,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        sheetTranslateY.stopAnimation((val) => {
          startDragY.current = typeof val === 'number' ? val : currentTranslateY.current;
        });
      },
      onPanResponderMove: (_, gestureState) => {
        const { expanded, collapsed } = snapAnchors.current;
        let nextY = startDragY.current + gestureState.dy;
        if (nextY < expanded - 16) nextY = expanded - 16;
        if (nextY > collapsed + 16) nextY = collapsed + 16;
        sheetTranslateY.setValue(nextY);
      },
      onPanResponderRelease: (_, gestureState) => {
        const { expanded, half, collapsed } = snapAnchors.current;
        const current = currentTranslateY.current;

        // Tap gesture: cycle smoothly (collapsed -> half -> expanded -> half)
        if (Math.abs(gestureState.dy) < 8 && Math.abs(gestureState.dx) < 8) {
          const isNearCollapsed = Math.abs(current - collapsed) < 40;
          const isNearExpanded = Math.abs(current - expanded) < 40;
          if (isNearCollapsed || isNearExpanded) {
            animateToTranslateY(half);
          } else {
            animateToTranslateY(collapsed);
          }
          return;
        }

        const projected = current + gestureState.vy * 90;
        let targetY = half;
        if (gestureState.vy < -0.45) {
          // Upward flick -> expand
          targetY = current > half ? half : expanded;
        } else if (gestureState.vy > 0.45) {
          // Downward flick -> collapse
          targetY = current < half ? half : collapsed;
        } else {
          const distExpanded = Math.abs(projected - expanded);
          const distHalf = Math.abs(projected - half);
          const distCollapsed = Math.abs(projected - collapsed);
          if (distCollapsed <= distHalf && distCollapsed <= distExpanded) {
            targetY = collapsed;
          } else if (distExpanded <= distHalf && distExpanded <= distCollapsed) {
            targetY = expanded;
          } else {
            targetY = half;
          }
        }
        animateToTranslateY(targetY);
      },
    })
  ).current;

  // ── Collapsible Search Bar on Scroll (slides Search + Filter up, pinning Suggested Filters at top) ──
  const SEARCH_ROW_COLLAPSE_DIST = 60; // 48px search bar + 12px gap
  const headerCollapse = useRef(new Animated.Value(0)).current;
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);
  const headerCollapsedRef = useRef(false);
  const lastScrollY = useRef(0);

  const setHeaderCollapsed = (collapsed: boolean) => {
    if (headerCollapsedRef.current === collapsed) return;
    headerCollapsedRef.current = collapsed;
    setIsHeaderCollapsed(collapsed);
    Animated.timing(headerCollapse, {
      toValue: collapsed ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  };

  const headerTranslateY = headerCollapse.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -SEARCH_ROW_COLLAPSE_DIST],
  });
  const searchRowOpacity = headerCollapse.interpolate({
    inputRange: [0, 0.75, 1],
    outputRange: [1, 0.15, 0],
  });

  const handlePlacesScroll = (e: any) => {
    const y = e?.nativeEvent?.contentOffset?.y ?? 0;
    const dy = y - lastScrollY.current;
    lastScrollY.current = y;
    if (y <= 10) {
      setHeaderCollapsed(false);
    } else if (dy > 6 && y > 24) {
      setHeaderCollapsed(true);
    } else if (dy < -6) {
      setHeaderCollapsed(false);
    }
  };

  const handleMapPress = () => {
    setHeaderCollapsed(false);
    animateToTranslateY(snapAnchors.current.collapsed);
  };

  if (isLoading) {
    return <ExploreSkeleton />;
  }

  return (
    <SmoothFadeIn style={styles.container}>
      {/* ─── Live Map Viewport (OpenStreetMap · real salon coordinates) ─── */}
      <View style={styles.mapViewport}>
        <LiveMap
          ref={mapRef}
          pins={mapPins}
          user={userCoords}
          selectedId={selectedSalonId}
          topInset={Math.max(insets.top, 14) + 136}
          bottomInset={DEFAULT_HEIGHT}
          onPinPress={handlePricePinPress}
          onMapPress={handleMapPress}
          fallbackImage={require('../../../assets/images/map_bg.png')}
        />

        {/* Floating Zoom & Recenter Controls on Map */}
        <View style={[styles.zoomControlsContainer, { top: Math.max(insets.top, 14) + 144 }]}>
          <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn} activeOpacity={0.8}>
            <Plus size={18} color="#000814" strokeWidth={2} />
          </TouchableOpacity>
          <View style={styles.zoomDivider} />
          <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut} activeOpacity={0.8}>
            <Minus size={18} color="#000814" strokeWidth={2} />
          </TouchableOpacity>
          <View style={styles.zoomDivider} />
          <TouchableOpacity
            style={styles.zoomButton}
            onPress={handleRecenter}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Center on my location"
          >
            {isLocating ? (
              <ActivityIndicator size="small" color="#1A82FF" />
            ) : (
              <LocateFixed size={18} color="#1A82FF" strokeWidth={2} />
            )}
          </TouchableOpacity>
        </View>

        {geoToast && (
          <View style={[styles.geoToast, { top: Math.max(insets.top, 14) + 144 }]}>
            <Text style={styles.geoToastText}>{geoToast}</Text>
          </View>
        )}
      </View>

      {/* ─── Solid Top Safe-Area Mask so sliding Search Bar hides cleanly behind it ─── */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: Math.max(insets.top, 14) + 6,
          backgroundColor: '#FFFFFF',
          zIndex: 110,
        }}
      />

      {/* ─── Map Search Bar & Filter Header (Search + Filter slide up on scroll, leaving Suggested Filters pinned) ─── */}
      <Animated.View
        style={[
          styles.headerContainer,
          {
            paddingTop: Math.max(insets.top, 14) + 6,
            transform: [{ translateY: headerTranslateY }],
          },
        ]}
      >
        {/* Search Bar & Independent Filter Button Row */}
        <Animated.View
          pointerEvents={isHeaderCollapsed ? 'none' : 'auto'}
          style={[styles.searchRow, { opacity: searchRowOpacity }]}
        >
          {/* Search Bar (flex-expanded) */}
          <TouchableOpacity
            style={styles.searchBar}
            activeOpacity={0.8}
            onPress={() => safeRouter.push('/search')}
          >
            <Search size={22} color="#000000" strokeWidth={1.5} />
            <Text style={styles.searchPlaceholder}>
              {filterMode === 'trending'
                ? 'Trending Near You'
                : filterMode === 'popular'
                ? 'Popular places'
                : filterMode === 'near_you'
                ? 'Near You'
                : 'Search here..'}
            </Text>
          </TouchableOpacity>

          {/* Filter Button (48x48px circle with Funnel Icon) - Red badge shows number of filter times */}
          <TouchableOpacity
            style={styles.filterButton}
            activeOpacity={0.7}
            onPress={() => setIsFilterModalOpen(true)}
          >
            <Filter size={22} color="#141B34" strokeWidth={1.5} />
            {(filterTimes > 0 || activeFilterCount > 0) && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>
                  {filterTimes > 0 ? (filterTimes > 99 ? '99+' : filterTimes) : activeFilterCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Filter Option Horizontal Scroll (height: 40px) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersScroll}
          contentContainerStyle={styles.filtersContent}
        >
          {filterMode === 'trending' && (
            <FilterPill
              label="Trending Near You"
              icon={(color) => <TrendingUp size={18} color={color} strokeWidth={1.8} />}
              isSelected={true}
              onPress={() => setFilterMode(null)}
            />
          )}
          {filterMode === 'popular' && (
            <FilterPill
              label="Popular"
              icon={(color) => <Star size={18} color={color} strokeWidth={1.8} />}
              isSelected={true}
              onPress={() => setFilterMode(null)}
            />
          )}
          {filterMode === 'near_you' && (
            <FilterPill
              label="Near You"
              icon={(color) => <MapPinIcon size={18} color={color} strokeWidth={1.8} />}
              isSelected={true}
              onPress={() => setFilterMode(null)}
            />
          )}
          <FilterPill
            label="Parking Space"
            icon={(color) => <CarParkingIcon color={color} size={20} />}
            isSelected={activeAmenity === 'Parking Space' || selectedFilters.includes('Parking Space')}
            onPress={() => handleAmenityFilter('Parking Space')}
          />
          <FilterPill
            label="Wifi"
            icon={(color) => <Wifi size={20} color={color} strokeWidth={1.8} />}
            isSelected={activeAmenity === 'Wifi' || selectedFilters.includes('Wifi')}
            onPress={() => handleAmenityFilter('Wifi')}
          />
          <FilterPill
            label="Public Transport"
            icon={(color) => <Bus size={20} color={color} strokeWidth={1.8} />}
            isSelected={activeAmenity === 'Public Transport' || selectedFilters.includes('Public Transport')}
            onPress={() => handleAmenityFilter('Public Transport')}
          />
          <FilterPill
            label="Pool"
            icon={(color) => <Waves size={20} color={color} strokeWidth={1.8} />}
            isSelected={activeAmenity === 'Pool' || selectedFilters.includes('Pool')}
            onPress={() => handleAmenityFilter('Pool')}
          />
          <FilterPill
            label="Sauna"
            icon={(color) => <Flame size={20} color={color} strokeWidth={1.8} />}
            isSelected={activeAmenity === 'Sauna' || selectedFilters.includes('Sauna')}
            onPress={() => handleAmenityFilter('Sauna')}
          />
          <FilterPill
            label="Pets"
            icon={(color) => <DogIcon color={color} size={20} />}
            isSelected={activeAmenity === 'Pets' || selectedFilters.includes('Pets')}
            onPress={() => handleAmenityFilter('Pets')}
          />
          <FilterPill
            label="Wheel Chair Accessible"
            icon={(color) => <Accessibility size={20} color={color} strokeWidth={1.8} />}
            isSelected={activeAmenity === 'Wheel Chair Accessible' || selectedFilters.includes('Wheel Chair Accessible')}
            onPress={() => handleAmenityFilter('Wheel Chair Accessible')}
          />
        </ScrollView>
      </Animated.View>

      {/* ─── Bottom Sheet / Hover Cards (GPU-accelerated translateY for smooth 60fps drag) ── */}
      <Animated.View
        style={[
          styles.bottomSheetContainer,
          {
            height: EXPANDED_HEIGHT,
            transform: [{ translateY: sheetTranslateY }],
          },
        ]}
      >
        <View
          style={[
            styles.dragArea,
            Platform.OS === 'web'
              ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as any)
              : null,
          ]}
          {...panResponder.panHandlers}
        >
          <View style={styles.dragHandleContainer}>
            <View style={styles.dragHandle} />
          </View>
          <Text style={styles.dragHeaderText}>
            {hasActiveFilter
              ? `${filteredPlaces.length} Popular ${filteredPlaces.length === 1 ? 'Place' : 'Places'} according filtered option`
              : `${filteredPlaces.length} Popular ${filteredPlaces.length === 1 ? 'Place' : 'Places'} Near You`}
          </Text>
        </View>

        <ScrollView
          ref={placesScrollRef}
          style={styles.placesList}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={handlePlacesScroll}
          contentContainerStyle={{ paddingBottom: bottomNavHeight + 40, gap: 10 }}
        >
          {filteredPlaces.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Search size={28} color="rgba(96, 96, 102, 0.7)" strokeWidth={1.5} />
              </View>
              <Text style={styles.emptyTitle}>Filtered option is not available</Text>
              <Text style={styles.emptySubtitle}>
                There are no salons or places near you matching {activeAmenity || selectedFilters.join(', ')} at this time.
              </Text>
              <TouchableOpacity
                style={styles.clearFilterButton}
                activeOpacity={0.8}
                onPress={handleResetFilters}
              >
                <Text style={styles.clearFilterButtonText}>Clear Filter</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredPlaces.map((place) => (
              <View
                key={place.id}
                onLayout={(e) => {
                  cardOffsets.current[place.id] = e.nativeEvent.layout.y;
                }}
                style={[styles.placeCardWrap, selectedSalonId === place.id && styles.placeCardWrapSelected]}
              >
              <PlaceCard
                image={place.image}
                title={place.title}
                isVerified={place.isVerified}
                rating={place.rating}
                reviews={place.reviews}
                currentPrice={place.currentPrice}
                location={place.location}
                status={place.status}
                hasDots={place.hasDots}
                hasBookingTag={place.hasBookingTag}
                imageHeight={place.imageHeight}
                imageBorderRadius={place.imageBorderRadius}
                titleSize={place.titleSize}
                onPress={() =>
                  safeRouter.push({
                    pathname: '/salon/[id]',
                    params: { id: place.id, name: place.title },
                  } as any)
                }
              />
              </View>
            ))
          )}
        </ScrollView>
      </Animated.View>

      {/* ── Filter Modal Bottom Sheet ── */}
      <FilterModal
        visible={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        onApply={(appliedFilters) => {
          setFilterState(appliedFilters);
          setHasAppliedFilters(true);
          setSelectedFilters(appliedFilters.amenities || []);
          if (appliedFilters.amenities && appliedFilters.amenities.length > 0) {
            setActiveAmenity(appliedFilters.amenities[0]);
          } else {
            setActiveAmenity(null);
          }
          setIsFilterModalOpen(false);
          animateToHeight(DEFAULT_HEIGHT);

          const hasFilters =
            (appliedFilters.amenities && appliedFilters.amenities.length > 0) ||
            appliedFilters.verification !== 'all' ||
            appliedFilters.distance !== 'all' ||
            appliedFilters.gender !== 'all' ||
            appliedFilters.rating > 0 ||
            appliedFilters.minPrice > PRICE_STEPS[0] ||
            appliedFilters.maxPrice < PRICE_STEPS[22];

          setFilterTimes((prev) => prev + 1);
          if (hasFilters) {
            setFilterUsageCount((prev) => prev + 1);
          } else {
            setFilterUsageCount(0);
          }

          if (appliedFilters.recentFilters && appliedFilters.recentFilters.length > 0) {
            setRecentFilters(appliedFilters.recentFilters);
          }
        }}
        currentFilters={{
          ...filterState,
          recentFilters,
          amenities: activeAmenity ? [activeAmenity] : filterState.amenities,
        }}
        hasAppliedFilters={hasAppliedFilters || hasActiveFilter}
        onReset={handleResetFilters}
        items={liveSalons}
      />
    </SmoothFadeIn>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  mapViewport: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    zIndex: 1,
  },
  placeCardWrap: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  placeCardWrapSelected: {
    borderColor: 'rgba(0, 8, 20, 0.96)',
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

  // ── Floating Search & Filter Header (Figma: Map search bar and sort, 136px height) ──
  headerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 16,
    backgroundColor: '#FFFFFF',
    shadowColor: 'rgba(133, 139, 148, 1)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    zIndex: 100,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 48,
    gap: 8,
  },
  searchBar: {
    flex: 1,
    height: 48,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  searchPlaceholder: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  filterButton: {
    width: 48,
    height: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#CC2929',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  filterBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold',
    fontWeight: '600',
    fontSize: 11,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 14,
  },

  // ── Filter Options Scroll (height: 40px, gap: 12px) ──
  filtersScroll: {
    maxHeight: 40,
  },
  filtersContent: {
    gap: 12,
    paddingRight: 16,
  },
  filterPill: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 24,
  },
  filterPillSelected: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderColor: 'rgba(0, 8, 20, 0.96)',
  },
  filterPillText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  filterPillTextSelected: {
    color: '#FFFFFF',
  },

  // ── User Pin Location ──
  userPinContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  userAddressBox: {
    width: 40,
    height: 25,
    backgroundColor: 'rgba(26, 130, 255, 0.9)',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAddressText: {
    fontFamily: typography.button.fontFamily,
    fontWeight: '500',
    fontSize: 11,
    lineHeight: 13,
    color: '#FFFFFF',
  },
  userAddressArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'rgba(26, 130, 255, 0.9)',
    marginBottom: 2,
  },
  userMarkerOuterRing: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(26, 130, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userMarkerCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#1A82FF',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: 'rgba(26, 130, 255, 0.9)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  userMarkerDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFFFFF',
  },

  // ── Map Price Pin ──
  pricePinContainer: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 40,
  },
  pricePinBubble: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    borderRadius: 16,
    shadowColor: 'rgba(133, 139, 148, 1)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  pricePinText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  pricePinTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'rgba(255, 255, 255, 0.96)',
    marginTop: -1,
  },
  pricePinBubbleSelected: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderColor: 'rgba(0, 8, 20, 0.96)',
  },
  pricePinTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  pricePinTriangleSelected: {
    borderTopColor: 'rgba(0, 8, 20, 0.96)',
  },

  // ── Bottom Sheet Container (Figma: hover, radius: 24px 24px 0 0) ──
  bottomSheetContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: 'rgba(110, 109, 109, 1)',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 16,
    zIndex: 200,
  },
  dragArea: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 10,
  },
  geoToast: {
    position: 'absolute',
    left: 16,
    right: 68,
    backgroundColor: 'rgba(0, 8, 20, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    zIndex: 120,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  geoToastText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: '#FFFFFF',
  },
  dragHandleContainer: {
    width: 72,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dragHandle: {
    width: 56,
    height: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(192, 192, 204, 0.96)',
  },
  dragHeaderText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
    marginTop: 4,
  },
  placesList: {
    paddingHorizontal: 16,
    flex: 1,
  },

  // ── Place Card Item ──
  placeCard: {
    width: '100%',
    gap: 8,
    marginBottom: 16,
  },
  placeImageContainer: {
    width: '100%',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E5E5E5',
    shadowColor: 'rgba(133, 139, 148, 1)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  placeImage: {
    width: '100%',
    height: '100%',
  },
  bookingTag: {
    position: 'absolute',
    left: 8,
    top: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(229, 229, 229, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 16,
  },
  bookingTagText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  carouselIndicator: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  carouselDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  carouselDotActive: {
    backgroundColor: '#FFFFFF',
  },

  // ── Place Info Section ──
  placeInfo: {
    width: '100%',
    gap: 6,
    paddingTop: 2,
  },
  nameAndRateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 24,
  },
  verifiedSalonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  placeTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    lineHeight: 24,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  ratesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },

  // Price Row
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 22,
    marginVertical: 1,
  },
  currentPrice: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // Location & Status
  locationAndStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 22,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  locationText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  openBadge: {
    height: 22,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(238, 248, 238, 0.8)',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  openBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
    color: 'rgba(12, 121, 12, 0.96)',
  },

  // ── Empty State Styles ──
  emptyContainer: {
    paddingTop: 36,
    paddingBottom: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(247, 247, 248, 1)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_600SemiBold',
    fontWeight: '600',
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
    maxWidth: 290,
  },
  clearFilterButton: {
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  clearFilterButtonText: {
    ...typography.button,
    fontSize: 14,
    lineHeight: 20,
    color: '#FFFFFF',
  },
});

