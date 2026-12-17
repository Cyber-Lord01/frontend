import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../utils/safeNavigation';
import { ArrowLeft } from 'lucide-react-native';
import { ShareIcon } from '../components/ShareIcon';
import { theme } from '../constants/theme';
import { useLiveCatalog } from '../hooks/useLiveCatalog';
import { HorizontalSeeAllCard } from '../components/ui/HorizontalSeeAllCard';
import { NativeDockSpacer } from '../components/ui/NativeDockSpacer';
import { shareStore } from '../utils/shareStore';

export default function PopularMenScreen() {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams();
  const section = String(params.section || 'men').toLowerCase();
  const { feedCards, isLoading } = useLiveCatalog();

  const sectionMeta = useMemo(() => {
    if (section === 'ladies') {
      return {
        title: 'Special For The Ladies',
        emptyTitle: 'No women\'s services published yet',
        emptySub: 'Verified beauty studios and salons for women will appear here as soon as they publish services.',
        shareUrl: 'https://trend.org.ng/popular-men?section=ladies',
      };
    }
    if (section === 'wellness') {
      return {
        title: 'Body & Wellness',
        emptyTitle: 'No body & wellness services published yet',
        emptySub: 'Verified spas, skincare studios, and wellness specialists will appear here as soon as they publish services.',
        shareUrl: 'https://trend.org.ng/popular-men?section=wellness',
      };
    }
    return {
      title: 'Popular Amongst Men',
      emptyTitle: 'No men\'s services published yet',
      emptySub: 'Verified barbershops and men\'s grooming studios will appear here as soon as they publish services.',
      shareUrl: 'https://trend.org.ng/popular-men',
    };
  }, [section]);

  const filteredServices = useMemo(
    () =>
      feedCards.filter((c) => {
        const aud = String(c.audience || '').toLowerCase();
        const isUnisex = /\b(unisex|all|both|everyone)\b/.test(aud);
        const isFemaleAudience = /\b(female|women|woman|ladies|lady)\b/.test(aud);
        const isMaleAudience = /\b(male|men|man|gentlemen)\b/.test(aud);
        const text = `${c.category || ''} ${c.title || ''}`.toLowerCase();

        if (section === 'ladies') {
          const isMaleOnly = isMaleAudience && !isFemaleAudience && !isUnisex;
          if (isMaleOnly) return false;
          if (isFemaleAudience || isUnisex) return true;
          return /\b(women|female|ladies|lady|braid|nail|manicure|pedicure|makeup|make-up|lash|wig)\b/.test(text);
        }

        if (section === 'wellness') {
          return /\b(massage|spa|facial|skin|body|scrub|therapy|wellness)\b/.test(text);
        }

        // Default: Popular Amongst Men — strictly NEVER Female-only
        const isFemaleOnly = isFemaleAudience && !isUnisex;
        if (isFemaleOnly) return false;
        if (isMaleAudience || isUnisex) return true;
        if (/\b(makeup|make-up|lash|wig|braid|female|women|ladies)\b/.test(text)) return false;
        return /\b(men|male|barber|fade|shave|beard|hair\s?cut)\b/.test(text);
      }),
    [feedCards, section]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => (safeRouter.canGoBack() ? safeRouter.back() : safeRouter.replace('/home' as any))}
        >
          <ArrowLeft size={24} color={theme.colors.barberPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{sectionMeta.title}</Text>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() =>
            shareStore.openShare({
              title: sectionMeta.title,
              status: 'Available',
              statusColor: 'rgba(12, 121, 12, 0.96)',
              url: sectionMeta.shareUrl,
            })
          }
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
        {filteredServices.length === 0 && !isLoading ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>{sectionMeta.emptyTitle}</Text>
            <Text style={styles.emptySub}>
              {sectionMeta.emptySub}
            </Text>
          </View>
        ) : (
          filteredServices.map((item) => (
            <HorizontalSeeAllCard
              key={item.id}
              item={item}
              showFavorite={false}
              onPress={() => {
                safeRouter.push({
                  pathname: '/professional/style-details',
                  params: {
                    id: item.serviceId,
                    serviceId: item.serviceId,
                    name: item.title,
                    title: item.title,
                    serviceName: item.title,
                    price: `₦${item.price.toLocaleString()}`,
                    rating: item.rating ? item.rating.toString() : '',
                    duration: item.duration,
                    category: item.category,
                    salonName: item.salonName,
                    salonId: item.businessId,
                    location: item.location,
                    image: item.image,
                    images: JSON.stringify(item.images || []),
                  },
                } as any);
              }}
            />
          ))
        )}
      </ScrollView>
      <NativeDockSpacer />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
    backgroundColor: '#FFFFFF',
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...theme.typography.h2Med,
    color: theme.colors.barberPrimary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },
  emptyBox: {
    marginTop: 24,
    padding: 24,
    borderRadius: 16,
    backgroundColor: '#F7F7F9',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000814',
  },
  emptySub: {
    fontSize: 14,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
    lineHeight: 20,
  },
});
