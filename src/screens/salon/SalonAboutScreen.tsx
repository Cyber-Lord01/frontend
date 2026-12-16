import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Car,
  Handshake,
  MapPin,
  ShieldCheck,
  Star,
  Tv,
  User,
  UserCheck,
  Users,
  Wifi,
  Wind,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import {
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ShareIcon } from '../../components/ShareIcon';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { SafeImage } from '../../components/ui/SafeImage';
import { SmoothFadeIn, SmoothListSkeleton } from '../../components/ui/MotionPrimitives';
import { previewStore } from '../../utils/previewStore';
import { shareStore } from '../../utils/shareStore';
import { trendApi } from '../../api/trendApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── Verified Blue Shield Icon (Figma: width 20px / 40px, fill/stroke #1A82FF, white checkmark) ──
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
      strokeWidth={size >= 30 ? 2.5 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// ── Office Building Icon (Figma: 16x16, border 1px solid rgba(192, 192, 204, 0.96)) ──
const OfficeBuildingIcon = ({ size = 16, color = 'rgba(192, 192, 204, 0.96)' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 9h1M9 13h1M9 17h1M14 9h1M14 13h1M14 17h1" />
  </Svg>
);

// ── White Play Triangle (Figma: Polygon 4, 32x32) ──
const PlayTriangleIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
    <Path d="M7 4V20L20 12L7 4Z" fill="#FFFFFF" />
  </Svg>
);

// ── Clean Address Formatter (zero fake street overrides) ──
const formatSalonAddress = (rawAddress?: string): string => {
  const raw = (rawAddress || '').trim();
  if (!raw) return 'Location available on request';
  return raw;
};

// ── Map real business amenity labels to matching icons ──
const getAmenityIcon = (label: string) => {
  const lower = label.toLowerCase();
  if (lower.includes('wi-fi') || lower.includes('wifi')) {
    return <Wifi size={20} color="rgba(0, 8, 20, 0.96)" />;
  }
  if (lower.includes('air') || lower.includes('ac') || lower.includes('cool')) {
    return <Wind size={22} color="#141B34" />;
  }
  if (lower.includes('tv') || lower.includes('tele') || lower.includes('screen')) {
    return <Tv size={22} color="#141B34" />;
  }
  if (lower.includes('park') || lower.includes('car')) {
    return <Car size={20} color="rgba(0, 8, 20, 0.96)" />;
  }
  return <ShieldCheck size={20} color="#141B34" />;
};

export const SalonAboutScreen = () => {
  const params = useLocalSearchParams();
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();

  const salonId = (params.salonId || params.id || '') as string;
  const [liveBusiness, setLiveBusiness] = React.useState<any | null>(null);
  const [isHydrating, setIsHydrating] = React.useState(true);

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
          }, 120);
        }
      });
    return () => {
      active = false;
      clearTimeout(minTimer);
    };
  }, [salonId]);

  const salon = useMemo(() => {
    if (liveBusiness) {
      const addr = [liveBusiness.address, liveBusiness.city].filter(Boolean).join(', ');
      const rawGallery: string[] = [];
      const pushUrl = (u: any) => {
        if (typeof u === 'string' && u.trim() && !rawGallery.includes(u.trim())) {
          rawGallery.push(u.trim());
        }
      };
      if (Array.isArray(liveBusiness.gallery)) liveBusiness.gallery.forEach(pushUrl);
      if (Array.isArray(liveBusiness.photos)) liveBusiness.photos.forEach(pushUrl);
      if (Array.isArray(liveBusiness.services)) {
        liveBusiness.services.forEach((s: any) => {
          if (Array.isArray(s.images)) s.images.forEach(pushUrl);
          pushUrl(s.image);
        });
      }
      const createdDate = liveBusiness.created_at ? new Date(liveBusiness.created_at) : null;
      const joinedYear =
        createdDate && !isNaN(createdDate.getTime())
          ? createdDate.getFullYear()
          : new Date().getFullYear();

      return {
        id: String(liveBusiness.id || salonId),
        name: liveBusiness.name || (params.name as string) || 'TREND Salon',
        rating: liveBusiness.average_rating != null ? Number(liveBusiness.average_rating) : 0,
        reviews: Number(liveBusiness.reviews_count || 0),
        location: addr || (params.address as string) || (params.location as string) || '',
        time: (params.time as string) || (params.workTime as string) || 'See schedule',
        workDays: (params.workDays as string) || 'See schedule',
        isOpen: liveBusiness.is_open !== false && liveBusiness.is_open !== 0,
        isVerified: Boolean(liveBusiness.verified_badge),
        gender: String(liveBusiness.gender || 'unisex').toLowerCase() as any,
        images: rawGallery,
        avatarUrl: liveBusiness.image || rawGallery[0] || null,
        description: liveBusiness.description || '',
        joinedYear,
      };
    }
    return {
      id: salonId,
      name: (params.name as string) || 'TREND Salon',
      rating: 0,
      reviews: 0,
      location: (params.address as string) || (params.location as string) || '',
      time: (params.time as string) || (params.workTime as string) || 'See schedule',
      workDays: (params.workDays as string) || 'See schedule',
      isOpen: true,
      isVerified: false,
      gender: 'unisex' as const,
      images: [] as string[],
      avatarUrl: null as string | null,
      description: '',
      joinedYear: new Date().getFullYear(),
    };
  }, [salonId, params, liveBusiness]);

  const fullAddress = useMemo(() => {
    const rawAddress = salon.location || (params.address as string) || (params.location as string);
    return formatSalonAddress(rawAddress);
  }, [params.address, params.location, salon.location]);

  const handleNavigateToLocation = () => {
    safeRouter.push({
      pathname: '/salon/location',
      params: {
        salonId: salon.id,
        name: salon.name,
        address: fullAddress,
        rating: salon.rating,
      },
    } as any);
  };

  const handleShare = () => {
    shareStore.openShare({
      title: salon.name,
      status: salon.isOpen ? 'Available' : 'Closed',
      statusColor: salon.isOpen ? 'rgba(12, 121, 12, 0.96)' : 'rgba(204, 41, 41, 0.9)',
      url: `https://trend.org.ng/salon/${salon.id}/about`,
      avatar: salon.avatarUrl ? { uri: salon.avatarUrl } : undefined,
    });
  };

  // ── Live Amenities from backend business profile ──
  const AMENITIES = useMemo(() => {
    const raw = liveBusiness?.amenities;
    const list: string[] = Array.isArray(raw)
      ? raw.map((x: any) => String(x || '').trim()).filter(Boolean)
      : typeof raw === 'string'
        ? raw.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    return list.map((label) => ({
      label,
      width: Math.max(145, Math.min(200, label.length * 10 + 64)),
      icon: getAmenityIcon(label),
    }));
  }, [liveBusiness?.amenities]);

  // ── Live Portfolio Photos from backend (zero stock mockups) ──
  const livePortfolioItems = useMemo(
    () =>
      salon.images.slice(0, 6).map((url, idx) => ({
        image: { uri: url },
        title: `${salon.name} Photo ${idx + 1}`,
        price: '',
        duration: '',
        rating: salon.rating > 0 ? salon.rating.toFixed(1) : 'New',
        isVideo: false,
      })),
    [salon.images, salon.name, salon.rating]
  );
  const livePortfolioImages = useMemo(
    () => livePortfolioItems.map((item) => item.image),
    [livePortfolioItems]
  );

  // ── Live Business Facts (zero fabricated numbers) ──
  const TRUST_STATS = useMemo(() => {
    const items: Array<{ id: string; text: string; icon: React.ReactNode }> = [];
    const servicesCount = Array.isArray(liveBusiness?.services) ? liveBusiness.services.length : 0;
    const staffCount = Array.isArray(liveBusiness?.staff) ? liveBusiness.staff.length : 0;
    const reviewsCount = salon.reviews;

    if (servicesCount > 0) {
      items.push({
        id: 'services',
        text: `${servicesCount} ${servicesCount === 1 ? 'Service' : 'Services'} offered`,
        icon: <Briefcase size={22} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />,
      });
    }
    if (staffCount > 0) {
      items.push({
        id: 'staff',
        text: `${staffCount} ${staffCount === 1 ? 'Specialist' : 'Specialists'} on team`,
        icon: <Users size={22} color="#141B34" strokeWidth={1.5} />,
      });
    }
    if (reviewsCount > 0) {
      items.push({
        id: 'reviews',
        text: `${reviewsCount} Verified customer ${reviewsCount === 1 ? 'review' : 'reviews'}`,
        icon: <UserCheck size={22} color="#141B34" strokeWidth={1.5} />,
      });
    }
    if (salon.isVerified) {
      items.push({
        id: 'verified',
        text: `Verified on TREND (${salon.joinedYear})`,
        icon: <ShieldCheck size={22} color="#141B34" strokeWidth={1.5} />,
      });
    } else {
      items.push({
        id: 'joined',
        text: `Member on TREND since ${salon.joinedYear}`,
        icon: <Award size={22} color="#141B34" strokeWidth={1.5} />,
      });
    }
    return items;
  }, [liveBusiness?.services, liveBusiness?.staff, salon.reviews, salon.isVerified, salon.joinedYear]);

  // ── Services Chips (Figma: Frame 1000006347, height 44px, background rgba(247, 247, 247, 0.96)) ──
  const SERVICES_LIST: string[] = useMemo(() => {
    if (liveBusiness && Array.isArray(liveBusiness.services)) {
      return Array.from(
        new Set(liveBusiness.services.map((s: any) => String(s.category || s.name || '')).filter(Boolean))
      );
    }
    return [];
  }, [liveBusiness]);

  const STAFFS = useMemo<
    Array<{
      id: string;
      name: string;
      experience: string;
      salonName: string;
      rating: string;
      reviews: string;
      role: string;
      image: any;
      available: boolean;
    }>
  >(() => {
    if (liveBusiness && Array.isArray(liveBusiness.staff)) {
      return liveBusiness.staff.map((st: any) => ({
        id: String(st.id),
        name: String(st.name || 'Specialist'),
        experience: '',
        salonName: salon.name || 'TREND Salon',
        rating: st.rating != null ? String(st.rating) : 'New',
        reviews: st.reviews_count ? `${st.reviews_count} Reviews` : 'No reviews yet',
        role: String(st.title || 'Specialist'),
        image: st.image ? { uri: st.image } : null,
        available: true,
      }));
    }
    return [];
  }, [liveBusiness, salon.name]);

  const REVIEW_TAGS: Array<{ emoji: string; label: string; count: string }> = [];

  const REVIEWS = useMemo<
    Array<{
      id: string;
      name: string;
      comment: string;
      date: string;
      time: string;
      avatar: any;
    }>
  >(() => {
    if (liveBusiness && Array.isArray(liveBusiness.reviews)) {
      return liveBusiness.reviews.slice(0, 5).map((r: any, idx: number) => {
        const created = r.created_at ? new Date(r.created_at) : null;
        return {
          id: String(r.id || `rev_${idx}`),
          name: String(r.client || 'Verified Customer'),
          comment: String(r.comment || ''),
          date: created && !isNaN(created.getTime()) ? created.toLocaleDateString() : '',
          time: created && !isNaN(created.getTime()) ? created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
          avatar: r.client_image ? { uri: r.client_image } : null,
        };
      });
    }
    return [];
  }, [liveBusiness]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Page Header (Figma: height: 64px, padding: 8px 16px, border-bottom: 1px solid rgba(235, 235, 245, 0.96)) ── */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (safeRouter.canGoBack() ? safeRouter.back() : safeRouter.replace(`/salon/${salon.id}` as any))}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeft size={24} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
        </TouchableOpacity>

        <View style={styles.headerTitleRow}>
          <Text style={styles.headerTitle} numberOfLines={1} selectable={false}>
            About {salon.name ? salon.name.split(' ')[0] : 'Salon'}
          </Text>
          {salon.isVerified && <VerifiedShieldIcon size={20} />}
        </View>

        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      {/* ── Main Scroll Content (Figma: 40px gap between major sections) ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 }]}
      >
        {isHydrating ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 12, width: '100%' }}>
            <SmoothListSkeleton count={3} variant="card" />
          </View>
        ) : (
        <SmoothFadeIn style={{ width: '100%', alignItems: 'center', gap: 40 }}>
        {/* ── 1. Salon Profile Card (Figma: width 358px, height 226px, padding 16px, gap 24px, radius 24px) ── */}
        <View style={styles.profileCard}>
          <View style={styles.profileCardTop}>
            {/* Left: Avatar Frame (104x104, radius 72px/circle) + live Open/Closed text */}
            <View style={styles.profileFrame}>
              <View style={styles.avatarImageFrame}>
                {salon.avatarUrl ? (
                  <SafeImage
                    source={{ uri: salon.avatarUrl }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.avatarImage, { backgroundColor: '#F1F2F6', alignItems: 'center', justifyContent: 'center' }]}>
                    <Text style={{ fontSize: 32, fontWeight: '600', color: '#000814' }}>
                      {(salon.name || 'T').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                {salon.isVerified && (
                  <View style={styles.avatarShieldContainer} pointerEvents="none">
                    <VerifiedShieldIcon size={40} />
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.openText,
                  !salon.isOpen && { color: 'rgba(204, 41, 41, 0.92)' },
                ]}
              >
                {salon.isOpen ? 'Open' : 'Closed'}
              </Text>
            </View>

            {/* Line 168: Vertical Divider (height: 97px, border 1px solid rgba(235, 235, 245, 0.96)) */}
            <View style={styles.verticalDivider} />

            {/* Right: Content Information (width: 166px, height: 146px, gap: 8px) */}
            <View style={styles.contentInformation}>
              <Text style={styles.salonNameText} numberOfLines={1} adjustsFontSizeToFit={false}>
                {salon.name}
              </Text>
              <View style={styles.dateAndTimeCol}>
                <Text style={styles.metaLabelText}>{salon.time || 'See schedule'}</Text>
                <View style={styles.ratingRow}>
                  <Star size={16} color="rgba(248, 155, 24, 0.96)" fill="rgba(248, 155, 24, 0.96)" />
                  <Text style={styles.metaLabelText}>
                    {salon.rating > 0 ? salon.rating.toFixed(1) : 'New'}
                  </Text>
                  <Text style={styles.metaLabelText}>({salon.reviews})</Text>
                </View>
                <Text style={styles.metaLabelText}>{salon.workDays || 'See schedule'}</Text>
                <Text style={styles.metaLabelText}>
                  {salon.gender === 'female'
                    ? 'Women Only Salon'
                    : salon.gender === 'male'
                      ? 'Men Only Salon'
                      : 'Unisex Salon'}
                </Text>
              </View>
            </View>
          </View>

          {/* Address Pill (Figma: minHeight 24px, padding: 2px 8px, gap 4px, background rgba(248, 249, 250, 0.98), radius 16px) */}
          <TouchableOpacity
            style={styles.addressPill}
            activeOpacity={0.7}
            onPress={handleNavigateToLocation}
          >
            <MapPin size={16} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
            <Text style={styles.addressText} numberOfLines={2}>
              {fullAddress}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── 2. Live Amenities (shown only when business configured amenities) ── */}
        {AMENITIES.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.amenitiesScroll}
          >
            {AMENITIES.map((am, idx) => (
              <View key={idx} style={[styles.amenityCard, { width: am.width }]}>
                <Text style={styles.amenityText}>{am.label}</Text>
                {am.icon}
              </View>
            ))}
          </ScrollView>
        )}

        {/* ── 3. Trust & Experience Stats (Figma: Frame 1000006340, width 278px, gap 8px, each row 40px) ── */}
        <View style={styles.trustStatsSection}>
          {TRUST_STATS.map((item) => (
            <View key={item.id} style={styles.statRow}>
              {item.icon}
              <Text style={styles.statText}>{item.text}</Text>
            </View>
          ))}
        </View>

        {/* ── 4. Portfolio (Figma: height 302.67px, header 40px, 3x2 grid, 103.33x103.33 images, radius 24px) ── */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Portfolio</Text>
            <TouchableOpacity
              style={styles.seeAllIconButton}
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
          </View>

          {livePortfolioImages.length > 0 ? (
            <View style={styles.portfolioGrid}>
              {[livePortfolioImages.slice(0, 3), livePortfolioImages.slice(3, 6)]
                .filter((row) => row.length > 0)
                .map((rowImages, rowIndex) => (
                  <View key={rowIndex} style={styles.portfolioRow}>
                    {rowImages.map((img, colIndex) => {
                      const idx = rowIndex * 3 + colIndex;
                      return (
                        <TouchableOpacity
                          key={idx}
                          style={styles.portfolioCell}
                          activeOpacity={0.88}
                          onPress={() => {
                            previewStore.setPreviewImages(
                              livePortfolioImages,
                              `${salon.name} Portfolio`,
                              livePortfolioItems,
                              idx
                            );
                            safeRouter.push({
                              pathname: '/professional/gallery-preview',
                              params: { index: idx, initialIndex: idx, source: 'salon', title: `${salon.name} Portfolio` },
                            } as any);
                          }}
                        >
                          <SafeImage source={img} style={styles.portfolioImage} resizeMode="cover" />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ))}
            </View>
          ) : (
            <Text style={styles.metaLabelText}>No portfolio photos uploaded yet.</Text>
          )}
        </View>

        {/* ── 5. Services (Figma: Frame 1000006347, chips height 44px, radius 24px, background rgba(247, 247, 247, 0.96)) ── */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Services</Text>
          </View>

          <View style={styles.servicesPillsContainer}>
            {SERVICES_LIST.map((srv, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.servicePillChip}
                activeOpacity={0.8}
                onPress={() =>
                  safeRouter.push({
                    pathname: '/salon/services',
                    params: {
                      salonId: salon.id,
                      name: salon.name,
                      serviceType: srv,
                    },
                  } as any)
                }
              >
                <Text style={styles.servicePillText}>{srv}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── 6. Staffs (Figma: height 304px, cards 358x104px, radius 24px, background rgba(248, 249, 250, 0.98)) ── */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Staffs</Text>
            <TouchableOpacity
              style={styles.seeAllIconButton}
              activeOpacity={0.7}
              onPress={() =>
                safeRouter.push({
                  pathname: '/salon/staffs',
                  params: { salonId: salon.id, name: salon.name },
                } as any)
              }
            >
              <ArrowRight size={20} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
            </TouchableOpacity>
          </View>

          <View style={styles.staffsList}>
            {STAFFS.map((st) => (
              <TouchableOpacity
                key={st.id}
                style={styles.staffCard}
                activeOpacity={0.88}
                onPress={() =>
                  safeRouter.push({
                    pathname: `/professional/${st.id}`,
                    params: {
                      id: st.id,
                      name: st.name,
                      role: st.role,
                      salonName: salon.name,
                      workplace: salon.name,
                      experience: st.experience,
                      rating: st.rating,
                      reviewsCount: st.reviews,
                      status: 'available',
                    },
                  } as any)
                }
              >
                {/* 80x80 Avatar with bottom Available badge (94x24px, radius 16px, rgba(238, 248, 238, 0.8)) */}
                <View style={styles.staffImageWrapper}>
                  <SafeImage source={st.image} style={styles.staffImage} resizeMode="cover" />
                  <View style={styles.staffStatusTag} pointerEvents="none">
                    <Briefcase size={14} color="rgba(12, 121, 12, 0.96)" strokeWidth={1.5} />
                    <Text style={styles.staffStatusTagText}>Available</Text>
                  </View>
                </View>

                {/* Staff Details (230x80px, gap 8px) */}
                <View style={styles.staffInfoColumn}>
                  <Text style={styles.staffNameText} numberOfLines={1}>
                    {st.name}
                  </Text>

                  {/* Row 2: Briefcase + experience + dot + Office + salon name */}
                  <View style={styles.staffMetaRow}>
                    <Briefcase size={14} color="rgba(192, 192, 204, 0.96)" strokeWidth={1.5} />
                    <Text style={styles.staffMetaText}>{st.experience}</Text>
                    <View style={styles.metaDot} />
                    <OfficeBuildingIcon size={14} color="rgba(192, 192, 204, 0.96)" />
                    <Text style={styles.staffMetaText} numberOfLines={1}>
                      {st.salonName}
                    </Text>
                  </View>

                  {/* Row 3: Star + rating + User + role/reviews */}
                  <View style={styles.staffMetaRow}>
                    <Star size={16} color="rgba(248, 155, 24, 0.96)" fill="rgba(248, 155, 24, 0.96)" />
                    <Text style={styles.staffMetaText}>{st.rating}</Text>
                    <View style={styles.metaDot} />
                    <User size={14} color="rgba(192, 192, 204, 0.96)" strokeWidth={1.5} />
                    <Text style={styles.staffMetaText} numberOfLines={1}>
                      {st.role}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── 7. Based on Customers Review (only shown when live review tags exist) ── */}
        {REVIEW_TAGS.length > 0 && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeaderTitle}>Based on customers review</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reviewTagsScroll}
            >
              {REVIEW_TAGS.map((tag, idx) => (
                <View key={idx} style={styles.reviewTagCard}>
                  <Text style={styles.tagEmoji}>{tag.emoji}</Text>
                  <Text style={styles.tagLabel}>{tag.label}</Text>
                  <Text style={styles.tagCount}>{tag.count}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── 8. Review & Rating (Figma: Frame 1000006350, card 316x112px, vertical divider Line 129) ── */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Review & Rating</Text>
            <TouchableOpacity
              style={styles.seeAllIconButton}
              activeOpacity={0.7}
              onPress={() =>
                safeRouter.push({
                  pathname: '/salon/reviews',
                  params: { salonId: salon.id, salonName: salon.name },
                } as any)
              }
            >
              <ArrowRight size={20} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
            </TouchableOpacity>
          </View>

          {REVIEWS.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reviewsScroll}
            >
              {REVIEWS.map((rev, idx) => (
                <React.Fragment key={rev.id}>
                  <View style={styles.reviewItem}>
                    {rev.avatar ? (
                      <SafeImage source={rev.avatar} style={styles.reviewerAvatar} />
                    ) : (
                      <View style={[styles.reviewerAvatar, { backgroundColor: '#F1F2F6', alignItems: 'center', justifyContent: 'center' }]}>
                        <Text style={{ fontSize: 16, fontWeight: '600', color: '#000814' }}>
                          {(rev.name || 'C').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.reviewContentCol}>
                      <View style={styles.reviewerHeaderRow}>
                        <Text style={styles.reviewerName}>{rev.name}</Text>
                        <View style={styles.metaDotSmall} />
                        <View style={styles.starsCluster}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              size={16}
                              color="rgba(248, 155, 24, 0.96)"
                              fill="rgba(248, 155, 24, 0.96)"
                            />
                          ))}
                        </View>
                      </View>

                      <Text style={styles.reviewComment}>{rev.comment}</Text>

                      <View style={styles.reviewDateRow}>
                        <Text style={styles.reviewDateText}>{rev.date}</Text>
                        {rev.time ? (
                          <>
                            <View style={styles.metaDotSmall} />
                            <Text style={styles.reviewDateText}>{rev.time}</Text>
                          </>
                        ) : null}
                      </View>
                    </View>
                  </View>
                  {idx < REVIEWS.length - 1 && <View style={styles.reviewVerticalDivider} />}
                </React.Fragment>
              ))}
            </ScrollView>
          ) : (
            <Text style={styles.metaLabelText}>No customer reviews yet.</Text>
          )}
        </View>

        {/* ── 9. Courtesy Footer (Live joined year & verification status) ── */}
        <View style={styles.courtesyFooter}>
          <View style={styles.courtesyRow}>
            <Handshake size={20} color="rgba(96, 96, 102, 0.96)" strokeWidth={1.5} />
            <Text style={styles.courtesyJoinedText}>Joined since {salon.joinedYear}</Text>
          </View>
          <Text style={styles.courtesyVerifiedText}>
            {salon.isVerified ? `${salon.name} is verified by TREND` : `${salon.name} is listed on TREND`}
          </Text>
        </View>
        </SmoothFadeIn>
        )}
      </ScrollView>
      <NativeDockSpacer />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // ── Page Header (Figma: height: 64px, padding: 8px 16px, borderBottom: 1px solid rgba(235, 235, 245, 0.96)) ──
  headerRow: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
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
  headerTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  shareButton: {
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Main Scroll Content (Figma: 40px gap between all major sections) ──
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 40,
  },

  // ── 1. Salon Profile Card (Figma: width 358px, height 226px, padding 16px, gap 24px, radius 24px) ──
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    borderRadius: 24,
    padding: 16,
    gap: 24,
    shadowColor: 'rgba(133, 139, 148, 0.16)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4,
  },
  profileCardTop: {
    height: 146,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  profileFrame: {
    width: 104,
    height: 132,
    alignItems: 'center',
    gap: 8,
  },
  avatarImageFrame: {
    width: 104,
    height: 104,
    borderRadius: 52,
    position: 'relative',
  },
  avatarImage: {
    width: 104,
    height: 104,
    borderRadius: 52,
  },
  avatarShieldContainer: {
    position: 'absolute',
    left: 74,
    top: 67,
    width: 40,
    height: 40,
  },
  openText: {
    width: 104,
    height: 20,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    textAlign: 'center',
    color: 'rgba(12, 121, 12, 0.96)',
  },
  verticalDivider: {
    width: 1,
    height: 97,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  contentInformation: {
    width: 166,
    height: 146,
    gap: 8,
    justifyContent: 'center',
  },
  salonNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  dateAndTimeCol: {
    gap: 8,
  },
  metaLabelText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addressPill: {
    width: '100%',
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  addressText: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    textDecorationLine: 'underline',
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // ── 2. Amenities Scroll (Figma: height 72px, radius 24px, gap 16px) ──
  amenitiesScroll: {
    gap: 16,
  },
  amenityCard: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  amenityText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // ── 3. Trust Stats List (Figma: Frame 1000006340, width 278px, gap 8px, each row 40px) ──
  trustStatsSection: {
    width: 278,
    gap: 8,
  },
  statRow: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 8,
  },
  statText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // ── Sections Universal ──
  sectionBlock: {
    gap: 16,
  },
  sectionHeaderRow: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeaderTitle: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
  },
  seeAllIconButton: {
    width: 40,
    height: 40,
    borderRadius: 24,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── 4. Portfolio Grid (Figma: width 358px, height 238.67px, 103.33x103.33, rowGap 32px, colGap 24px) ──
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

  // ── 5. Services Pills (Figma: Frame 1000006347, height 44px, background rgba(247, 247, 247, 0.96), border rgba(192, 192, 204, 0.96), gap 12px, rowGap 16px) ──
  servicesPillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    rowGap: 16,
  },
  servicePillChip: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  servicePillText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // ── 6. Staffs (Figma: height 104px, background rgba(248, 249, 250, 0.98), radius 24px, gap 16px) ──
  staffsList: {
    gap: 16,
  },
  staffCard: {
    height: 104,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 16,
    borderRadius: 24,
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
  },
  staffImageWrapper: {
    width: 80,
    height: 80,
    borderRadius: 16,
    position: 'relative',
    alignItems: 'center',
  },
  staffImage: {
    width: 80,
    height: 80,
    borderRadius: 16,
  },
  staffStatusTag: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    width: 94,
    height: 24,
    borderRadius: 16,
    backgroundColor: 'rgba(238, 248, 238, 0.8)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  staffStatusTagText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(12, 121, 12, 0.96)',
  },
  staffInfoColumn: {
    flex: 1,
    height: 80,
    justifyContent: 'center',
    gap: 8,
  },
  staffNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  staffMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  staffMetaText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  metaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(192, 192, 204, 0.96)',
  },

  // ── 7. Based on Customers Review (Figma: height 44px, gap 24px) ──
  reviewTagsScroll: {
    gap: 24,
  },
  reviewTagCard: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  tagEmoji: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 18,
  },
  tagLabel: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  tagCount: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },

  // ── 8. Review & Rating (Figma: width 316px, height 112px, vertical divider Line 129) ──
  reviewsScroll: {
    gap: 20,
    alignItems: 'center',
  },
  reviewItem: {
    width: 316,
    height: 112,
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 8,
    gap: 8,
  },
  reviewerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  reviewContentCol: {
    width: 260,
    height: 96,
    gap: 8,
  },
  reviewerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    height: 24,
  },
  reviewerName: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: Platform.OS === 'ios' ? 0.4 : 0.2,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  metaDotSmall: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
  },
  starsCluster: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewComment: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
    height: 40,
  },
  reviewDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 16,
  },
  reviewDateText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    color: 'rgba(96, 96, 102, 0.96)',
  },
  reviewVerticalDivider: {
    width: 1,
    height: 100,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
    alignSelf: 'center',
  },

  // ── 9. Courtesy Footer (Figma: Coutesy, height 58px, gap 2px) ──
  courtesyFooter: {
    height: 58,
    alignItems: 'center',
    gap: 2,
    marginTop: 8,
    marginBottom: 8,
  },
  courtesyRow: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    gap: 10,
  },
  courtesyJoinedText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  courtesyVerifiedText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },
});

export default SalonAboutScreen;
