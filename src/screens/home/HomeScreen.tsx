import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ImageBackground, 
  TouchableOpacity, 
  ScrollView, 
  Image, 
  Dimensions, 
  Platform,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  StatusBar as RNStatusBar,
  Animated,
  BackHandler,
  ToastAndroid,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapPin, Search, BellRing, LayoutGrid, Check, User } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useSafeRouter } from '../../utils/safeNavigation';
import { useUserContext } from '../../store/UserContext';
import { SmartImage } from '../../components/ui/SmartImage';
import { bookingStore } from '../../utils/bookingStore';
import { parsePrice } from '../../utils/parsePrice';
import { useNativeDock } from '../../utils/useNativeDock';
import { useNativeBackExitGuard } from '../../utils/exitAppGuard';
import { trendApi, getAuthToken, extractArray } from '../../api/trendApi';

import { GridCardList } from '../../components/ui/GridCardList';
import { HorizontalCardList } from '../../components/ui/HorizontalCardList';
import { PagedCardCarousel } from '../../components/ui/PagedCardCarousel';
import { PromoBanner } from '../../components/ui/PromoBanner';
import { VideoCard } from '../../components/ui/VideoCard';
import { DiscountServiceCard } from '../../components/ui/DiscountServiceCard';
import { CompactServiceCard } from '../../components/ui/CompactServiceCard';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { RankedPlaceCard } from '../../components/ui/RankedPlaceCard';
import { ProfessionalCard } from '../../components/ui/ProfessionalCard';
import { ServiceCard } from '../../components/ui/ServiceCard';
import { HomeSkeleton } from '../../components/ui/HomeSkeleton';
import { SmoothFadeIn } from '../../components/ui/MotionPrimitives';
import { AuthPromptModal } from '../../components/AuthPromptModal';
import { useTabSkeleton } from '../../utils/tabSkeletonStore';
import { formatDisplayLocation } from '../../utils/locationFormatter';
import {
  MEN_SERVICES,
  WOMEN_SERVICES,
  WEEKEND_DEAL,
  TRENDING_DATA,
  POPULAR_DATA,
  MORE_TO_SEE_DATA,
  BODY_WORK_DATA,
  WEEKEND_SPECIALS_DATA,
  HAIR_REMOVAL_DATA,
  BODY_TREATMENT_DATA,
  TOP_RATED_DATA,
  SPECIAL_LADIES_DATA,
  PROFESSIONALS_DATA,
  BEAUTY_PLUS_DATA,
  NON_SURGICAL_DATA,
  PREMIUM_LADIES_LOOKS_DATA,
  MALE_AESTHETIC_DATA,
  Category
} from './mockData';
import { previewStore } from '../../utils/previewStore';
import { useLiveCatalog } from '../../hooks/useLiveCatalog';

// Helper to chunk data into columns
const chunkData = (data: any[], size: number) => {
  const chunked = [];
  for (let i = 0; i < data.length; i += size) {
    chunked.push(data.slice(i, i + size));
  }
  return chunked;
};

export interface DealSlide {
  id: string;
  label: string;
  title: string;
  buttonText: string;
  image: any;
  route: string;
}

export const DEAL_SLIDES: DealSlide[] = [
  {
    id: 'deal-1',
    label: 'Beauty & Nails',
    title: 'SPECIAL DEAL',
    buttonText: 'Book Now',
    image: require('../../../assets/images/banner/hero_beauty_nails.jpg'),
    route: '/popular-men?section=ladies',
  },
  {
    id: 'deal-2',
    label: 'Luxury Hair Salon',
    title: 'SPECIAL DEAL',
    buttonText: 'Book Now',
    image: require('../../../assets/images/banner/hero_hair_salon.jpg'),
    route: '/popular-men?section=ladies',
  },
  {
    id: 'deal-3',
    label: 'Spa & Wellness',
    title: 'SPECIAL DEAL',
    buttonText: 'Book Now',
    image: require('../../../assets/images/banner/hero_spa_wellness.jpg'),
    route: '/popular-men?section=wellness',
  },
  {
    id: 'deal-4',
    label: "Men's Grooming",
    title: 'SPECIAL DEAL',
    buttonText: 'Book Now',
    image: require('../../../assets/images/banner/hero_mens_grooming.jpg'),
    route: '/popular-men',
  },
  {
    id: 'deal-5',
    label: 'Makeup & Glam',
    title: 'SPECIAL DEAL',
    buttonText: 'Book Now',
    image: require('../../../assets/images/banner/hero_makeup_glam.jpg'),
    route: '/popular-men?section=ladies',
  },
];

export const DEAL_CAROUSEL_IMAGES: any[] = DEAL_SLIDES.map((s) => s.image);

export const HERO_DEAL: DealSlide = DEAL_SLIDES[0];

const DEAL_IMAGES = DEAL_CAROUSEL_IMAGES;

import Svg, { Path } from 'react-native-svg';

const SearchList02Icon = ({ color, size = 24, strokeWidth = 1.8, fill = 'none', ...props }: any) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" color={color} fill={fill} {...props}>
    <Path d="M2.5 9.5H6.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M2.5 14.5H6.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M2.5 19.5H18.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M18.5355 13.0355L21.5 16M20 9.5C20 6.73858 17.7614 4.5 15 4.5C12.2386 4.5 10 6.73858 10 9.5C10 12.2614 12.2386 14.5 15 14.5C17.7614 14.5 20 12.2614 20 9.5Z" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

// --- COMPONENTS ---

const ServiceCategoryGrid = ({ category }: { category: Category }) => {
  const data = category === 'men' ? MEN_SERVICES : WOMEN_SERVICES;
  const safeRouter = useSafeRouter();
  
  return (
    <View style={styles.gridContainer}>
      {data.map((item) => (
        <TouchableOpacity
          key={item.id}
          style={styles.gridItem}
          activeOpacity={0.7}
          onPress={() => {
            if (item.isMore) {
              safeRouter.push('/home/category');
            } else {
              const salonTitle = item.name.toLowerCase().includes('salon')
                ? item.name
                : `${item.name} Salons`;
              safeRouter.push({
                pathname: `/salon-listing/${item.id}`,
                params: { id: item.id, name: salonTitle },
              } as any);
            }
          }}
        >
          <View style={styles.gridIconContainer}>
            {item.isMore ? (
              <SearchList02Icon size={24} color={theme.colors.barberPrimary} strokeWidth={1.8} />
            ) : (
              <Image 
                source={typeof item.icon === 'string' ? { uri: item.icon } : item.icon} 
                style={styles.gridImage} 
                resizeMode="cover" 
              />
            )}
          </View>
          <Text style={[styles.gridLabel, item.isMore && styles.gridLabelMore]} numberOfLines={1}>{item.name}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

// Persisted Home scroll position so returning from a service/salon restores where the user left off
let lastHomeScrollY = 0;

export const HomeScreen = () => {
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();
  const topInset = insets.top > 0 ? insets.top : (Platform.OS === 'android' ? (RNStatusBar.currentHeight || 28) : 20);
  const { hasDock, dockHeight } = useNativeDock();
  const bottomTabBarHeight = 58 + (hasDock ? dockHeight + (Platform.OS === 'ios' ? 4 : 6) : (Platform.OS === 'ios' ? 32 : 8));
  const { profileData } = useUserContext();
  const { width: windowWidth } = useWindowDimensions();
  const screenWidth = windowWidth || Dimensions.get('window').width || 390;

  const [selectedCategory, setSelectedCategory] = useState<Category>('men');
  const [currentDealImageIndex, setCurrentDealImageIndex] = useState(0);
  const isLoading = useTabSkeleton('home', 1100);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const [isAuthPromptOpen, setIsAuthPromptOpen] = useState<boolean>(false);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);

  const refreshUnreadNotifications = useCallback(async () => {
    try {
      if (!profileData.isLoggedIn) {
        setUnreadNotificationsCount(0);
        return;
      }
      const token = await getAuthToken();
      if (!token) {
        setUnreadNotificationsCount(0);
        return;
      }
      const res = await trendApi.notifications.list();
      if (!res.ok || !res.data) {
        setUnreadNotificationsCount(0);
        return;
      }
      const items = extractArray<any>(res.data, ['notifications']);
      const unread = items.filter(
        (n: any) =>
          n.is_read === 0 ||
          n.is_read === false ||
          n.read === 0 ||
          n.read === false
      ).length;
      setUnreadNotificationsCount(unread);
    } catch {
      setUnreadNotificationsCount(0);
    }
  }, [profileData.isLoggedIn]);

  useFocusEffect(
    useCallback(() => {
      refreshUnreadNotifications();
    }, [refreshUnreadNotifications])
  );

  const scrollY = useRef(new Animated.Value(0)).current;
  const mainScrollRef = useRef<ScrollView>(null);
  const dealCarouselRef = useRef<ScrollView>(null);
  const autoScrollTimer = useRef<NodeJS.Timeout | null>(null);
  const programmaticScrollTimer = useRef<NodeJS.Timeout | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const [bannerWidth, setBannerWidth] = useState(screenWidth);
  const effectiveBannerWidth = bannerWidth > 0 ? bannerWidth : screenWidth;
  const heroHeight = 385 + (topInset > 16 ? topInset - 16 : 0);
  const activeSlide = DEAL_SLIDES[currentDealImageIndex] || HERO_DEAL;

  const statusBarOpacity = scrollY.interpolate({
    inputRange: [0, 40, 90],
    outputRange: [0, 0.6, 1],
    extrapolate: 'clamp',
  });

  const handleMainScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    lastHomeScrollY = y;
    scrollY.setValue(y);
    if (y > 100 && !isScrolled) {
      setIsScrolled(true);
    } else if (y <= 100 && isScrolled) {
      setIsScrolled(false);
    }
  };

  // Restore last scroll position when returning to Home (after skeleton finishes or focus returns)
  useEffect(() => {
    if (isLoading || lastHomeScrollY <= 0) return;
    const y = lastHomeScrollY;
    const raf = requestAnimationFrame(() => {
      mainScrollRef.current?.scrollTo({ y, animated: false });
    });
    const timer = setTimeout(() => {
      mainScrollRef.current?.scrollTo({ y, animated: false });
    }, 60);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [isLoading]);

  const scrollToSlide = (targetIndex: number) => {
    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimer.current) clearTimeout(programmaticScrollTimer.current);
    setCurrentDealImageIndex(targetIndex);
    dealCarouselRef.current?.scrollTo({
      x: targetIndex * effectiveBannerWidth,
      animated: true,
    });
    programmaticScrollTimer.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 650);
  };

  const startAutoScroll = () => {
    if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
    autoScrollTimer.current = setInterval(() => {
      setCurrentDealImageIndex((prev) => {
        const nextIndex = (prev + 1) % DEAL_SLIDES.length;
        isProgrammaticScrollRef.current = true;
        if (programmaticScrollTimer.current) clearTimeout(programmaticScrollTimer.current);
        dealCarouselRef.current?.scrollTo({
          x: nextIndex * effectiveBannerWidth,
          animated: true,
        });
        programmaticScrollTimer.current = setTimeout(() => {
          isProgrammaticScrollRef.current = false;
        }, 650);
        return nextIndex;
      });
    }, 4500);
  };

  useEffect(() => {
    startAutoScroll();
    return () => {
      if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
      if (programmaticScrollTimer.current) clearTimeout(programmaticScrollTimer.current);
    };
  }, [effectiveBannerWidth]);

  // Android Native Back Button Guard for Home:
  // - Prompts user with in-built Exit Confirmation Dialog; NEVER pops back to login/signup/onboarding!
  useNativeBackExitGuard();
  const { feedCards: liveFeedCards, salons: liveSalons, isLoading: isCatalogLoading } = useLiveCatalog();

  const trendingFeedData = liveFeedCards;

  const popularMenFeed = useMemo(
    () =>
      liveFeedCards.filter((c) => {
        const aud = String(c.audience || '').toLowerCase();
        const isUnisex = /\b(unisex|all|both|everyone)\b/.test(aud);
        const isFemaleOnly = /\b(female|women|woman|ladies|lady)\b/.test(aud) && !isUnisex;
        if (isFemaleOnly) return false;

        const isMaleAudience = /\b(male|men|man|gentlemen)\b/.test(aud);
        if (isMaleAudience || isUnisex) return true;

        // If audience was not specified, match strictly by word-boundary men's service terms (never female-only)
        const text = `${c.category || ''} ${c.title || ''}`.toLowerCase();
        if (/\b(makeup|make-up|lash|wig|braid|female|women|ladies)\b/.test(text)) return false;
        return /\b(men|male|barber|fade|shave|beard|hair\s?cut)\b/.test(text);
      }),
    [liveFeedCards]
  );

  const bodyWellnessFeed = useMemo(
    () =>
      liveFeedCards.filter((c) => {
        const hay = `${c.category || ''} ${c.title || ''}`.toLowerCase();
        return /\b(massage|spa|facial|skin|body|scrub|therapy|wellness)\b/.test(hay);
      }),
    [liveFeedCards]
  );

  const ladiesFeed = useMemo(
    () =>
      liveFeedCards.filter((c) => {
        const aud = String(c.audience || '').toLowerCase();
        const isUnisex = /\b(unisex|all|both|everyone)\b/.test(aud);
        const isFemaleAudience = /\b(female|women|woman|ladies|lady)\b/.test(aud);
        const isMaleOnly = /\b(male|men|man|gentlemen)\b/.test(aud) && !isFemaleAudience && !isUnisex;
        if (isMaleOnly) return false;
        if (isFemaleAudience || isUnisex) return true;

        const text = `${c.category || ''} ${c.title || ''}`.toLowerCase();
        return /\b(women|female|ladies|lady|braid|nail|manicure|pedicure|makeup|make-up|lash|wig)\b/.test(text);
      }),
    [liveFeedCards]
  );

  const rankedSalonsFeed = useMemo(
    () =>
      liveSalons.slice(0, 6).map((s, idx) => ({
        id: s.id,
        rank: idx + 1,
        title: s.name,
        categories: (s.categories || []).join(' • ') || 'Beauty & Grooming',
        rating: s.rating || 0,
        location: s.location,
        image: s.images?.[0] || '',
      })),
    [liveSalons]
  );

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (isProgrammaticScrollRef.current) return;
    const offsetX = e.nativeEvent.contentOffset.x;
    const width = e.nativeEvent.layoutMeasurement?.width || effectiveBannerWidth;
    if (width > 0) {
      const newIndex = Math.min(
        DEAL_SLIDES.length - 1,
        Math.max(0, Math.round(offsetX / width))
      );
      if (newIndex !== currentDealImageIndex) {
        setCurrentDealImageIndex(newIndex);
      }
    }
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    isProgrammaticScrollRef.current = false;
    handleScroll(e);
    startAutoScroll();
  };

  const handleDotPress = (index: number) => {
    scrollToSlide(index);
    startAutoScroll();
  };

  const handleServiceCardPress = (item: any, categoryTitle?: string) => {
    if (item.route) {
      safeRouter.push(item.route as any);
      return;
    }

    // Check if this is a Salon place (has rank or categories)
    if (item.rank !== undefined || item.categories !== undefined) {
      handleRankedPlacePress(item);
      return;
    }

    const title = item.title || item.name || 'Service';
    let numPrice = 15000;
    if (typeof item.price === 'number') {
      numPrice = item.price;
    } else if (typeof item.price === 'string') {
      const parsed = parsePrice(item.price, 0);
      if (parsed > 0) numPrice = parsed;
    }

    const formattedPrice = typeof item.price === 'number' ? `₦${item.price.toLocaleString()}` : (item.price || `₦${numPrice.toLocaleString()}`);
    const originalPrice = item.originalPrice ? (typeof item.originalPrice === 'number' ? `₦${item.originalPrice.toLocaleString()}` : item.originalPrice) : undefined;
    const rating = typeof item.rating === 'number' && item.rating > 0 ? item.rating.toFixed(1) : (item.rating && item.rating !== '0' ? String(item.rating) : 'New');

    let serviceCategory = categoryTitle || item.category;
    if (!serviceCategory) {
      const lower = title.toLowerCase();
      if (lower.includes('facial') || lower.includes('face') || lower.includes('pore')) serviceCategory = 'Facials';
      else if (lower.includes('massage') || lower.includes('spa') || lower.includes('scrub')) serviceCategory = 'Massage';
      else if (lower.includes('pedicure') || lower.includes('manicure') || lower.includes('nail')) serviceCategory = 'Nails';
      else if (lower.includes('shave') || lower.includes('cut') || lower.includes('groom') || lower.includes('hair')) serviceCategory = 'Hair Cut';
      else serviceCategory = 'Service';
    }

    const salonName = item.salonName || item.business_name || 'TREND Salon';
    const salonId = item.businessId || item.business_id || '';
    const location = item.providerLocation || item.location || '';
    const itemImages: string[] = Array.isArray(item.images)
      ? item.images
      : typeof item.image === 'string' && item.image
        ? [item.image]
        : [];

    // Seed booking context
    bookingStore.setServiceName(title);
    bookingStore.setServiceId(item.serviceId || item.id || '');
    bookingStore.setBasePrice(numPrice);
    bookingStore.setSalonName(salonName);
    if (salonId) bookingStore.setSalonId(salonId);
    bookingStore.setRating(rating);
    bookingStore.setDuration(item.duration || '1hr');

    // Route to Style Details for Services
    safeRouter.push({
      pathname: '/professional/style-details',
      params: {
        id: item.serviceId || item.id || '',
        serviceId: item.serviceId || item.id || '',
        name: title,
        title: title,
        serviceName: title,
        price: formattedPrice,
        originalPrice: originalPrice,
        rating: rating,
        duration: item.duration || '1hr',
        category: serviceCategory,
        salonName: salonName,
        salonId: salonId,
        location: location,
        image: itemImages[0] || '',
        images: JSON.stringify(itemImages),
      },
    } as any);
  };

  const handleRankedPlacePress = (item: any) => {
    const salonId = item.id || 'tr1';
    safeRouter.push({
      pathname: '/salon/[id]',
      params: {
        id: salonId,
        name: item.title,
        rating: item.rating ? item.rating.toString() : '4.8',
        location: item.location || '',
      },
    } as any);
  };

  if (isLoading) {
    return <HomeSkeleton />;
  }

  return (
    <SmoothFadeIn style={styles.rootContainer}>
      <StatusBar style={isScrolled ? 'dark' : 'light'} />

      <ScrollView
        ref={mainScrollRef}
        style={styles.container}
        contentContainerStyle={[
          styles.contentContainer,
          {
            paddingBottom: bottomTabBarHeight + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={handleMainScroll}
        decelerationRate="normal"
        nestedScrollEnabled={true}
        removeClippedSubviews={Platform.OS !== 'web'}
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
        bounces={true}
      >
        
        {/* FULL TOP BACKGROUND AREA */}
        <View
          style={[styles.topBackground, { height: heroHeight }]}
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && Math.abs(w - bannerWidth) > 1) {
              setBannerWidth(w);
            }
          }}
        >
          {/* Dynamic background carousel (User can swipe/slide horizontally, auto-scrolls) */}
          <ScrollView
            ref={dealCarouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled={true}
            directionalLockEnabled={true}
            scrollEventThrottle={16}
            onScrollBeginDrag={() => {
              isProgrammaticScrollRef.current = false;
              if (autoScrollTimer.current) clearInterval(autoScrollTimer.current);
            }}
            onScroll={handleScroll}
            onMomentumScrollEnd={handleScrollEnd}
            onScrollEndDrag={handleScrollEnd}
            style={StyleSheet.absoluteFill}
          >
            {DEAL_SLIDES.map((slide, index) => (
              <View
                key={slide.id || index}
                style={{
                  width: effectiveBannerWidth,
                  height: heroHeight,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <Image 
                  source={typeof slide.image === 'string' ? { uri: slide.image } : slide.image} 
                  style={{ width: effectiveBannerWidth, height: heroHeight }}
                  resizeMode="cover"
                />
              </View>
            ))}
          </ScrollView>

          {/* Subtle tint overlay so bright sunlit photos shine while white text remains crisp */}
          <View style={styles.topOverlay} pointerEvents="none" />

          {/* STATIC DEAL CARD OVERLAY - Remains completely static in place while background images move */}
          <View 
            style={[styles.weekendDealWrapper, { top: topInset + 130 }]} 
            pointerEvents="box-none"
          >
            {/* Text Content aligned to the right */}
            <View style={styles.dealTextContainer} pointerEvents="box-none">
              <Text style={styles.dealLabel}>{activeSlide.label}</Text>
              <Text style={styles.dealDiscount}>{activeSlide.title}</Text>
              <TouchableOpacity 
                style={styles.dealButton} 
                onPress={() => safeRouter.push(activeSlide.route as any)} 
                activeOpacity={0.8}
              >
                <Text style={styles.dealButtonText}>{activeSlide.buttonText}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* FIXED HEADER & SEARCH BAR ON TOP */}
          <View 
            style={[styles.topFixedControls, { paddingTop: topInset + 12 }]} 
            pointerEvents="box-none"
          >
          {/* HEADER ROW */}
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.userInfo}
              activeOpacity={0.8}
              onPress={() => {
                if (profileData.isLoggedIn) {
                  safeRouter.push('/profile' as any);
                } else {
                  setIsAuthPromptOpen(true);
                }
              }}
            >
              <View style={styles.avatarWrapper}>
                {profileData.isLoggedIn ? (
                  <>
                    <SmartImage
                      source={profileData.avatarUri}
                      fallbackInitials={profileData.username || profileData.fullName || 'U'}
                      rejectBlob
                      category="avatar"
                      screen="HomeScreen"
                      style={styles.avatar}
                    />
                    {/* Verification badge hidden for now (kept intact for later) */}
                    {false && (
                      <View style={styles.verifiedBadge}>
                        <Check size={10} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </>
                ) : (
                  <View style={[styles.avatar, styles.guestAvatar]}>
                    <User size={20} color="#FFFFFF" strokeWidth={1.8} />
                  </View>
                )}
              </View>

              <View style={styles.userTextContainer}>
                <Text style={[styles.greetingText, !profileData.isLoggedIn && styles.guestGreetingText]}>
                  {profileData.isLoggedIn
                    ? `Hello! ${profileData.username || 'Fabulous'}`
                    : 'Welcome to TREND'}
                </Text>
                {profileData.isLoggedIn ? (
                  <View style={styles.locationRow}>
                    <MapPin size={14} color={theme.colors.appBackground} />
                    <Text style={styles.locationText} numberOfLines={1} ellipsizeMode="tail">
                      {formatDisplayLocation(profileData.location)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.notificationButton} activeOpacity={0.7} onPress={() => safeRouter.push('/notifications')}>
              <BellRing size={20} color={theme.colors.appBackground} strokeWidth={1.5} />
              {unreadNotificationsCount > 0 && <View style={styles.notificationBadge} />}
            </TouchableOpacity>
          </View>

          {/* SEARCH BAR ROW */}
          <View style={styles.searchRow}>
            <TouchableOpacity 
              style={styles.searchBar} 
              activeOpacity={0.7}
              onPress={() => safeRouter.push('/search')}
            >
              <Search size={20} color={theme.colors.barberPrimary} />
              <Text style={styles.searchText}>Search</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Banner Pagination Dots */}
        <View style={styles.bannerDots} pointerEvents="box-none">
          {DEAL_CAROUSEL_IMAGES.map((_, index) => (
            <TouchableOpacity
              key={index}
              activeOpacity={0.7}
              onPress={() => handleDotPress(index)}
              style={styles.dotTouchArea}
            >
              <View 
                style={index === currentDealImageIndex ? styles.dotActive : styles.dotInactive} 
              />
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.bottomContent}>
        {/* SERVICES SECTION */}
        <View style={styles.servicesSection}>
          <View style={styles.servicesHeader}>
            <Text style={styles.servicesTitle}>Services</Text>
            <View style={styles.tabsContainer}>
              <TouchableOpacity 
                style={styles.tabButton} 
                onPress={() => setSelectedCategory('men')}
                activeOpacity={0.7}
              >
                <Text style={[styles.tabText, selectedCategory === 'men' && styles.tabTextActive]}>Men</Text>
                {selectedCategory === 'men' && <View style={[styles.activeIndicator, { width: 36 }]} />}
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.tabButton} 
                onPress={() => setSelectedCategory('women')}
                activeOpacity={0.7}
              >
                <Text style={[styles.tabText, selectedCategory === 'women' && styles.tabTextActive]}>Women</Text>
                {selectedCategory === 'women' && <View style={[styles.activeIndicator, { width: 56 }]} />}
              </TouchableOpacity>
            </View>
          </View>

          <ServiceCategoryGrid category={selectedCategory} />
        </View>

        {/* FEEDS — 100% Real Backend Data Only (empty sections auto-hide) */}
        {trendingFeedData.length === 0 && !isCatalogLoading ? (
          <View
            style={{
              marginHorizontal: 16,
              marginTop: 12,
              marginBottom: 24,
              padding: 24,
              borderRadius: 20,
              backgroundColor: '#F7F7F9',
              borderWidth: 1,
              borderColor: 'rgba(0, 8, 20, 0.08)',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: '600', color: '#000814', textAlign: 'center' }}>
              Salons &amp; services are going live
            </Text>
            <Text style={{ fontSize: 14, color: 'rgba(96, 96, 102, 0.96)', textAlign: 'center', lineHeight: 20 }}>
              New verified salons and beauty professionals on TREND will appear right here as soon as they publish services.
            </Text>
          </View>
        ) : null}

        {trendingFeedData.length > 0 && (
          <HorizontalCardList
            title="Now Trending"
            icon="fire"
            cardGap={37}
            data={trendingFeedData}
            onItemPress={handleServiceCardPress}
          />
        )}

        {popularMenFeed.length > 0 && (
          <HorizontalCardList
            title="Popular Amongst Men"
            subtitle="Join the groove with others"
            showSeeAll={true}
            onSeeAllPress={() => safeRouter.push('/popular-men')}
            cardGap={32}
            data={popularMenFeed}
            onItemPress={handleServiceCardPress}
          />
        )}

        {trendingFeedData.length > 2 && (
          <PagedCardCarousel
            title="Try Something New"
            subtitle="Experience Other Services"
            data={trendingFeedData}
            onItemPress={handleServiceCardPress}
          />
        )}

        <PromoBanner 
          image={require('../../../assets/images/banner/promo_salon.png')}
          title={"Get quality\ncustomer services"}
          buttonText="Explore"
          onPress={() => safeRouter.push('/home/category')}
        />

        {bodyWellnessFeed.length > 0 && (
          <HorizontalCardList
            title="Body & Wellness"
            subtitle="Spa, skincare & relaxation treatments"
            showSeeAll={true}
            onSeeAllPress={() => safeRouter.push('/popular-men?section=wellness' as any)}
            cardGap={32}
            data={bodyWellnessFeed}
            onItemPress={handleServiceCardPress}
          />
        )}

        {rankedSalonsFeed.length > 0 && (
          <View>
            <SectionHeader 
              title="Salons Near You" 
              subtitle="Discover verified salons on TREND"
            />
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false} 
              scrollEventThrottle={16}
              nestedScrollEnabled={true}
              removeClippedSubviews={Platform.OS !== 'web'}
              overScrollMode="never"
              contentContainerStyle={{ paddingRight: 16, paddingBottom: 24 }}
              snapToInterval={Math.min(screenWidth - 48, 420) + 24}
              decelerationRate="fast"
            >
              {chunkData(rankedSalonsFeed, 2).map((columnItems, columnIndex) => (
                <View key={columnIndex} style={{ marginRight: 24, gap: 32 }}>
                  {columnItems.map((item: any) => (
                    <RankedPlaceCard
                      key={item.id}
                      rank={item.rank}
                      title={item.title}
                      categories={item.categories}
                      rating={item.rating}
                      location={item.location}
                      image={item.image}
                      onPress={() => handleRankedPlacePress(item)}
                    />
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {ladiesFeed.length > 0 && (
          <HorizontalCardList 
            title="Special For The Ladies" 
            subtitle="Top choices for women"
            showSeeAll={true}
            onSeeAllPress={() => safeRouter.push('/popular-men?section=ladies' as any)}
            data={ladiesFeed}
            onItemPress={handleServiceCardPress}
          />
        )}

        <View style={{ height: 20 }} /> 
      </View>

      </ScrollView>

      {/* Auth Prompt Modal (Sign In / Sign Up) */}
      <AuthPromptModal
        visible={isAuthPromptOpen}
        onClose={() => setIsAuthPromptOpen(false)}
        title="Sign In or Sign Up"
        subtitle="Create an account or sign in to connect with top beauty specialists and book appointments."
      />
    </SmoothFadeIn>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: theme.colors.appBackground,
    position: 'relative',
  },
  statusBarCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    zIndex: 999,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0, 0, 0, 0.06)',
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.appBackground,
  },
  contentContainer: {
    paddingBottom: Platform.OS === 'ios' ? 110 : 90,
  },
  // --- TOP BACKGROUND SECTION ---
  topBackground: {
    width: '100%',
    height: 385,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#1E1E1E',
  },
  topFixedControls: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 10,
  },
  topOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
  },
  // --- HEADER ROW ---
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    zIndex: 2,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.appBackground,
  },
  guestAvatar: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: 'rgba(26, 130, 255, 0.9)', // Blue badge color from CSS
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 10,
  },
  userTextContainer: {
    gap: 4,
    maxWidth: 260,
  },
  greetingText: {
    ...theme.typography.bodyRegular,
    color: theme.colors.appBackground,
  },
  guestGreetingText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: '#FFFFFF',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 240,
  },
  locationText: {
    ...theme.typography.label,
    color: theme.colors.appBackground,
    flexShrink: 1,
  },
  notificationButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FF383C',
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  // --- SEARCH ROW ---
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24, // Reduced gap
    zIndex: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.layerBg,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 48,
    gap: 10,
    flex: 1,
  },
  searchText: {
    ...theme.typography.label,
    color: theme.colors.barberPrimarySupport,
  },

  // --- WEEKEND DEAL ---
  weekendDealWrapper: {
    position: 'absolute',
    right: 16,
    height: 176,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  dealBarberImage: {
    position: 'absolute',
    width: 280,
    height: 208,
    left: -40,
    top: 0,
    borderRadius: 16,
    opacity: 0.8,
  },
  dealTextContainer: {
    width: 176,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'transparent',
  },
  dealLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    color: '#FFFFFF',
    letterSpacing: 0.2,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.85)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 6,
  },
  dealDiscount: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '800',
    fontSize: 34,
    lineHeight: 40,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 0.3,
    textShadowColor: 'rgba(0, 0, 0, 0.95)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  dealButton: {
    width: 134, // Exact width 134px requested
    height: 42,
    borderColor: '#FFFFFF',
    borderWidth: 1.5,
    borderRadius: 21,
    backgroundColor: 'rgba(0, 8, 20, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
    elevation: 4,
  },
  dealButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 20,
    color: '#FFFFFF',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  bannerDots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    bottom: 16,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  dotTouchArea: {
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dotInactive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  dotActive: {
    width: 18,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  // --- BOTTOM CONTENT (Figma: /* home content */ padding: 0px, gap: 40px, left: 16px) ---
  bottomContent: {
    paddingHorizontal: 16,
    paddingTop: 24, // 24px spacing from the image carousel
    paddingBottom: 40,
    gap: 40, // 40px vertical gap between each service section
    backgroundColor: theme.colors.appBackground,
    width: '100%',
    alignSelf: 'stretch',
  },
  videoSectionContainer: {
    width: '100%',
    alignSelf: 'stretch',
  },
  tagsContainer: {
    gap: 32, // was 24, +8 = 32px between vertical card items
  },
  servicesSection: {
    width: '100%',
  },
  servicesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  servicesTitle: {
    ...theme.typography.homeHeader,
    color: theme.colors.barberPrimary,
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tabButton: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  tabText: {
    ...theme.typography.bodyMed,
    color: theme.colors.barberPrimarySupport,
  },
  tabTextActive: {
    fontWeight: '500',
    color: theme.colors.barberPrimary,
  },
  activeIndicator: {
    height: 2,
    backgroundColor: theme.colors.barberPrimary,
    borderRadius: 2,
    marginTop: 4,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  gridItem: {
    width: 78,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 10,
  },
  gridIconContainer: {
    width: 56,
    height: 56,
    backgroundColor: theme.colors.layerBg,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  gridImage: {
    width: 48,
    height: 48,
    borderRadius: 4,
  },
  gridLabel: {
    ...theme.typography.label,
    color: theme.colors.barberPrimary,
    textAlign: 'center',
    height: 20,
  },
  gridLabelMore: {
    ...theme.typography.labelMed,
    color: theme.colors.barberPrimary,
  },
});
