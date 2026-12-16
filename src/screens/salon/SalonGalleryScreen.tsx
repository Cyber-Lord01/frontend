import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Platform,
  Dimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { ArrowLeft } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
import { ShareIcon } from '../../components/ShareIcon';
import { SafeImage } from '../../components/ui/SafeImage';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { previewStore } from '../../utils/previewStore';
import { shareStore } from '../../utils/shareStore';
import { trendApi } from '../../api/trendApi';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ── Verified Blue Shield Check Icon ──
const VerifiedShieldIcon = ({ size = 18 }: { size?: number }) => null;
const _DisabledVerifiedShieldIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2L4 5V11C4 16.52 7.41 21.62 12 22.95C16.59 21.62 20 16.52 20 11V5L12 2Z"
      fill="#1A82FF"
      stroke="#1A82FF"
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

export const SALON_MASONRY_IMAGES: Array<{
  id: string;
  col: 'left' | 'right';
  height: number;
  source: any;
  title: string;
  price: string;
  duration: string;
  rating: string;
}> = [];

export const SalonGalleryScreen = () => {
  const params = useLocalSearchParams();
  const safeRouter = useSafeRouter();
  const insets = useSafeAreaInsets();

  const salonId = (params.salonId as string) || '';
  const [liveGallery, setLiveGallery] = React.useState<string[]>([]);
  const [liveSalonName, setLiveSalonName] = React.useState<string>('');
  const [liveVerified, setLiveVerified] = React.useState<boolean>(false);

  React.useEffect(() => {
    let active = true;
    if (!salonId) return;
    trendApi.businesses
      .getById(salonId)
      .then((res) => {
        if (!active || !res.ok || !res.data) return;
        if (res.data.name) setLiveSalonName(res.data.name);
        setLiveVerified(Boolean(res.data.verified_badge));
        const urls: string[] = [];
        const pushUrl = (u: any) => {
          if (typeof u === 'string' && u.trim() && !urls.includes(u.trim())) urls.push(u.trim());
        };
        if (Array.isArray(res.data.gallery)) res.data.gallery.forEach(pushUrl);
        if (Array.isArray(res.data.photos)) res.data.photos.forEach(pushUrl);
        setLiveGallery(urls);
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
      isVerified: liveVerified,
    };
  }, [salonId, params, liveSalonName, liveVerified]);

  const mappedGallery = useMemo(
    () =>
      liveGallery.map((url, idx) => ({
        id: `live_${idx}`,
        col: idx % 2 === 0 ? ('left' as const) : ('right' as const),
        height: idx % 3 === 0 ? 220 : 185,
        source: { uri: url },
        title: `${salon.name} • Photo ${idx + 1}`,
        price: '',
        duration: '',
        rating: '',
      })),
    [liveGallery, salon.name]
  );

  const leftColumnImages = mappedGallery.filter((img) => img.col === 'left');
  const rightColumnImages = mappedGallery.filter((img) => img.col === 'right');

  const orderedGalleryImages = mappedGallery;

  const handleShare = () => {
    shareStore.openShare({
      title: `${salon.name} Gallery`,
      status: 'Available',
      statusColor: 'rgba(12, 121, 12, 0.96)',
      url: `https://trend.org.ng/salon/${salon.id}/gallery`,
    });
  };

  const handleImagePress = (index: number) => {
    previewStore.setPreviewImages(
      orderedGalleryImages.map((img) => img.source),
      `${salon.name} Gallery`,
      orderedGalleryImages.map((img) => ({
        image: img.source,
        title: img.title,
        price: img.price,
        duration: img.duration,
        rating: img.rating,
      })),
      index
    );
    safeRouter.push({
      pathname: '/professional/gallery-preview',
      params: { index, initialIndex: index, source: 'salon', title: `${salon.name} Gallery` },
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

        <View style={styles.headerTitleRow}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {salon.name}
          </Text>
          {salon.isVerified && <VerifiedShieldIcon size={18} />}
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

      {/* ── Masonry 2-Column Scroll Area ──────────────────────────────────── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 }]}
      >
        <View style={styles.masonryContainer}>
          {/* Left Column (167px width) */}
          <View style={styles.masonryColumn}>
            {leftColumnImages.map((item, idx) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.imageCard, { height: item.height }]}
                activeOpacity={0.88}
                onPress={() => handleImagePress(idx * 2)}
              >
                <SafeImage source={item.source} style={styles.masonryImage} resizeMode="cover" />
              </TouchableOpacity>
            ))}
          </View>

          {/* Right Column (167px width) */}
          <View style={styles.masonryColumn}>
            {rightColumnImages.map((item, idx) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.imageCard, { height: item.height }]}
                activeOpacity={0.88}
                onPress={() => handleImagePress(idx * 2 + 1)}
              >
                <SafeImage source={item.source} style={styles.masonryImage} resizeMode="cover" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
      <NativeDockSpacer />
    </SafeAreaView>
  );
};

const columnWidth = (SCREEN_WIDTH - 32 - 16) / 2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Header (Figma: height: 64px, padding: 8px 16px)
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

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
  },

  masonryContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  masonryColumn: {
    width: columnWidth,
    gap: 24,
  },
  imageCard: {
    width: '100%',
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
  },
  masonryImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
});

export default SalonGalleryScreen;
