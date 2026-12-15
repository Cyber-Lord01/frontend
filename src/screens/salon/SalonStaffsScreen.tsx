import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import {
  ArrowLeft,
  Briefcase,
  Star,
  User,
  Building2,
} from 'lucide-react-native';
import { ShareIcon } from '../../components/ShareIcon';
import { SafeImage } from '../../components/ui/SafeImage';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { shareStore } from '../../utils/shareStore';
import { trendApi } from '../../api/trendApi';

export interface SalonStaffMember {
  id: string;
  name: string;
  role?: string;
  experience: string;
  salonName: string;
  rating: string;
  reviews: string;
  image: any;
  available: boolean;
}

export const SalonStaffsScreen = () => {
  const params = useLocalSearchParams();
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();

  const salonId = (params.salonId || params.id || '') as string;
  const [liveStaff, setLiveStaff] = React.useState<any[]>([]);
  const [liveSalonName, setLiveSalonName] = React.useState<string>('');
  const [liveSalonLogo, setLiveSalonLogo] = React.useState<string>('');

  React.useEffect(() => {
    let active = true;
    if (!salonId) return;
    trendApi.businesses
      .getById(salonId)
      .then((res) => {
        if (!active || !res.ok || !res.data) return;
        if (res.data.name) setLiveSalonName(res.data.name);
        if (Array.isArray(res.data.photos) && res.data.photos[0]) setLiveSalonLogo(res.data.photos[0]);
        if (Array.isArray(res.data.staff)) setLiveStaff(res.data.staff);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [salonId]);

  const salon = useMemo(() => {
    return {
      id: salonId,
      name: liveSalonName || (params.name as string) || 'TREND Salon',
      images: liveSalonLogo ? [liveSalonLogo] : [],
    };
  }, [salonId, params, liveSalonName, liveSalonLogo]);

  const staffMembers = useMemo<SalonStaffMember[]>(() => {
    return liveStaff.map((st: any) => ({
      id: String(st.id),
      name: String(st.name || 'Specialist'),
      role: String(st.title || 'Specialist'),
      experience: '',
      salonName: salon.name,
      rating: st.rating != null ? String(st.rating) : 'New',
      reviews: st.reviews_count ? `${st.reviews_count} Reviews` : 'No reviews yet',
      image: st.image ? { uri: st.image } : null,
      available: true,
    }));
  }, [liveStaff, salon.name]);

  const headerTitle = `${salon.name} Staff`;

  const handleShare = () => {
    shareStore.openShare({
      title: `${salon.name} Staff`,
      status: 'Available',
      statusColor: 'rgba(12, 121, 12, 0.96)',
      url: `https://trend.org.ng/salon/${salon.id}/staffs`,
      avatar: 'images' in salon && salon.images?.[0] ? { uri: salon.images[0] } : undefined,
    });
  };

  const handleStaffPress = (staff: SalonStaffMember) => {
    safeRouter.push({
      pathname: `/professional/${staff.id}`,
      params: {
        id: staff.id,
        name: staff.name,
        role: staff.role,
        salonName: salon.name,
        workplace: salon.name,
        experience: staff.experience,
        rating: staff.rating,
        reviewsCount: staff.reviews,
        status: staff.available ? 'available' : 'unavailable',
      },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Page Header (Figma: height: 64px, padding: 8px 16px) ─────────── */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (safeRouter.canGoBack() ? safeRouter.back() : safeRouter.replace(`/salon/${salon.id}` as any))}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ArrowLeft size={24} color="rgba(0, 8, 20, 0.96)" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {headerTitle}
        </Text>

        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      {/* ── Staff Members List (Figma: gap 40px between cards) ───────────── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 40 + insets.bottom },
        ]}
      >
        <View style={styles.staffsList}>
          {staffMembers.map((st, idx) => (
            <TouchableOpacity
              key={`${st.id}-${idx}`}
              style={styles.staffCard}
              activeOpacity={0.88}
              onPress={() => handleStaffPress(st)}
            >
              {/* Staff Thumbnail (80x80) with dynamic Available/Unavailable badge */}
              <View style={styles.staffImageWrapper}>
                <SafeImage source={st.image} style={styles.staffImage} resizeMode="cover" />
                <View style={styles.statusBadgeAnchor} pointerEvents="none">
                  <View
                    style={[
                      styles.statusBadge,
                      st.available ? styles.statusBadgeAvailable : styles.statusBadgeUnavailable,
                    ]}
                  >
                    <Briefcase
                      size={12}
                      color={st.available ? 'rgba(12, 121, 12, 0.96)' : 'rgba(204, 41, 41, 0.96)'}
                    />
                    <Text
                      style={[
                        styles.statusBadgeText,
                        st.available ? styles.statusBadgeTextAvailable : styles.statusBadgeTextUnavailable,
                      ]}
                      numberOfLines={1}
                    >
                      {st.available ? 'Available' : 'Unavailable'}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Staff Details (Figma: location information, width: 230px, height: 84px, gap: 8px) */}
              <View style={styles.staffInfoCol}>
                {/* Staff Name (Figma: 16px, line-height 24px, letter-spacing 0.4px) */}
                <Text style={styles.staffNameText} numberOfLines={1}>
                  {st.name}
                </Text>

                {/* Line 1: Experience • Workplace (Figma: Frame 1000006254, gap: 8px) */}
                <View style={styles.experienceRow}>
                  <View style={styles.experienceGroup}>
                    <Briefcase size={16} color="rgba(192, 192, 204, 0.96)" />
                    <Text style={styles.metaText}>{st.experience}</Text>
                  </View>

                  {/* Ellipse 188 (Dot: 6x6, bg: rgba(192, 192, 204, 0.96)) */}
                  <View style={styles.ellipseDot} />

                  <View style={styles.workplaceGroup}>
                    <Building2 size={16} color="rgba(192, 192, 204, 0.96)" />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {salon.name}
                    </Text>
                  </View>
                </View>

                {/* Line 2: Rates & Reviews (Figma: Frame 1000006253, gap: 16px) */}
                <View style={styles.ratesReviewsRow}>
                  {/* Rates (Figma: gap: 8px) */}
                  <View style={styles.rateGroup}>
                    <Star
                      size={20}
                      color="rgba(248, 155, 24, 0.96)"
                      fill="rgba(248, 155, 24, 0.96)"
                    />
                    <Text style={styles.ratingText}>{st.rating}</Text>
                  </View>

                  {/* Reviews (Figma: gap: 8px) */}
                  <View style={styles.reviewGroup}>
                    <User size={16} color="rgba(192, 192, 204, 0.96)" />
                    <Text style={styles.metaText}>{st.reviews}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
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

  // Header (Figma: height: 64px, padding: 8px 16px, border-bottom: 1px solid rgba(235, 235, 245, 0.96))
  headerRow: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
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

  // Main Scroll View (Figma: top offset 24px below header, gap 40px between cards)
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  staffsList: {
    gap: 40,
  },

  // Staff Card (Figma: width: 358px, height: 104px, padding: 16px, gap: 16px, radius: 24px, bg: rgba(248, 249, 250, 0.98))
  staffCard: {
    width: '100%',
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    padding: 16,
    gap: 16,
  },

  // Frame 1000006248 (width: 80px, height: 80px, radius: 16px)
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

  // Dynamic Staff Status Tag (centered horizontally with no clipping)
  statusBadgeAnchor: {
    position: 'absolute',
    bottom: -8,
    left: -24,
    right: -24,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 8,
    gap: 4,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  statusBadgeAvailable: {
    backgroundColor: 'rgba(238, 248, 238, 0.96)',
    borderColor: 'rgba(12, 121, 12, 0.22)',
  },
  statusBadgeUnavailable: {
    backgroundColor: 'rgba(254, 242, 242, 0.96)',
    borderColor: 'rgba(204, 41, 41, 0.22)',
  },
  statusBadgeText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
  },
  statusBadgeTextAvailable: {
    color: 'rgba(12, 121, 12, 0.96)',
  },
  statusBadgeTextUnavailable: {
    color: 'rgba(204, 41, 41, 0.96)',
  },

  // Location Information Column (Figma: width: 230px, height: 84px, gap: 8px)
  staffInfoCol: {
    flex: 1,
    height: 84,
    justifyContent: 'space-between',
    gap: 8,
  },

  // Staff Name (Figma: 16px, line-height 24px, letter-spacing 0.4px)
  staffNameText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.4,
    color: 'rgba(0, 8, 20, 0.96)',
  },

  // Frame 1000006254 (gap: 8px, height: 20px)
  experienceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 20,
  },
  experienceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  workplaceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  metaText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: 'rgba(96, 96, 102, 0.96)',
  },

  // Ellipse 188 (width: 6px, height: 6px, bg: rgba(192, 192, 204, 0.96), radius: 3px)
  ellipseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(192, 192, 204, 0.96)',
  },

  // Frame 1000006253 (gap: 16px, height: 24px)
  ratesReviewsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    height: 24,
  },
  rateGroup: {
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
  reviewGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

export default SalonStaffsScreen;
