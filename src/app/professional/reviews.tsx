import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import { ArrowLeft, Star, StarHalf } from 'lucide-react-native';
import { ShareIcon } from '../../components/ShareIcon';
import { NativeDockSpacer } from '../../components/ui/NativeDockSpacer';
import { previewStore } from '../../utils/previewStore';
import { SafeImage } from '../../components/ui/SafeImage';
import { shareStore } from '../../utils/shareStore';
import { trendApi, extractArray } from '../../api/trendApi';

interface ReviewItem {
  id: string;
  name: string;
  avatar: any;
  comment: string;
  stars: number;
  hasHalfStar: boolean;
  time: string;
  date: string;
  attachments?: any[];
}

export default function BisolaReviewsScreen() {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams();
  const serviceId = (params.serviceId as string) || '';
  const salonId = (params.salonId as string) || '';
  const specialistId = (params.id as string) || '';
  const headerTitle =
    (params.title as string) ||
    (params.serviceName
      ? `${params.serviceName} Reviews`
      : params.name
        ? `${params.name} Reviews`
        : params.salonName
          ? `${params.salonName} Reviews`
          : 'Reviews');

  const [reviewsList, setReviewsList] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let rows: any[] = [];
        if (serviceId) {
          const res = await trendApi.services.getReviews(serviceId);
          if (res.ok && res.data) rows = extractArray<any>(res.data, ['reviews']);
        } else if (salonId) {
          const res = await trendApi.businesses.getById(salonId);
          if (res.ok && res.data && Array.isArray(res.data.reviews)) rows = res.data.reviews;
        }
        if (!active) return;
        const mapped: ReviewItem[] = rows.map((r: any, idx: number) => {
          const ratingVal = Number(r.rating || 5);
          const created = r.created_at ? new Date(r.created_at) : null;
          return {
            id: String(r.id || `rev_${idx}`),
            name: String(r.client || r.client_name || 'Verified Customer'),
            avatar: r.client_image ? { uri: r.client_image } : null,
            comment: String(r.comment || ''),
            stars: Math.floor(ratingVal),
            hasHalfStar: ratingVal - Math.floor(ratingVal) >= 0.5,
            time: created && !isNaN(created.getTime()) ? created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
            date: created && !isNaN(created.getTime()) ? created.toLocaleDateString() : '',
          };
        });
        setReviewsList(mapped);
      } catch {
        if (active) setReviewsList([]);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [serviceId, salonId]);

  const handlePreviewAttachment = (attachments: any[], index: number) => {
    previewStore.setPreviewImages(attachments, 'Review Photos', undefined, index);
    safeRouter.push({
      pathname: '/professional/gallery-preview',
      params: { index, initialIndex: index, source: 'review' },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.headerContainer}>
          <TouchableOpacity 
            style={styles.iconButton} 
            onPress={() => {
              if (safeRouter.canGoBack()) {
                safeRouter.back();
              } else if (params.salonId) {
                safeRouter.replace(`/salon/${params.salonId}` as any);
              } else {
                safeRouter.replace(`/professional/${specialistId}` as any);
              }
            }} 
            activeOpacity={0.7}
          >
            <ArrowLeft size={24} color="rgba(0, 8, 20, 0.96)" strokeWidth={1.5} />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle} numberOfLines={1}>{headerTitle}</Text>
          
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.7}
            onPress={() =>
              shareStore.openShare({
                title: headerTitle,
                status: 'Available',
                statusColor: 'rgba(12, 121, 12, 0.96)',
                url: `https://trend.org.ng/professional/${specialistId}/reviews`,
              })
            }
          >
            <ShareIcon size={24} color="#141B34" />
          </TouchableOpacity>
        </View>

        {/* Reviews List */}
        <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={styles.scrollContent}>
          {!isLoading && reviewsList.length === 0 ? (
            <View style={{ padding: 24, borderRadius: 16, backgroundColor: '#F7F7F9', alignItems: 'center', marginTop: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: '#000814', marginBottom: 4 }}>
                No reviews yet
              </Text>
              <Text style={{ fontSize: 13, color: 'rgba(96, 96, 102, 0.96)', textAlign: 'center' }}>
                Verified customer reviews will appear here after completed appointments.
              </Text>
            </View>
          ) : (
            reviewsList.map((review) => (
              <View key={review.id} style={styles.reviewItem}>
                {/* Avatar */}
                {review.avatar ? (
                  <SafeImage source={review.avatar} style={styles.reviewerAvatar} resizeMode="cover" />
                ) : (
                  <View
                    style={[
                      styles.reviewerAvatar,
                      { backgroundColor: '#000814', alignItems: 'center', justifyContent: 'center' },
                    ]}
                  >
                    <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 14 }}>
                      {review.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}

                {/* Review Content */}
              <View style={styles.reviewContent}>
                {/* Header Row: Name on Left, Dot & Stars on Right */}
                <View style={styles.nameRatingRow}>
                  <Text style={styles.reviewerName}>{review.name}</Text>
                  
                  <View style={styles.rightRating}>
                    <View style={styles.metaDot} />
                    <View style={styles.starsRow}>
                      {Array.from({ length: review.stars }).map((_, i) => (
                        <Star key={i} size={16} color="rgba(245, 149, 15, 0.96)" fill="rgba(245, 149, 15, 0.96)" />
                      ))}
                      {review.hasHalfStar && (
                        <StarHalf size={16} color="rgba(245, 149, 15, 0.96)" fill="rgba(245, 149, 15, 0.96)" />
                      )}
                    </View>
                  </View>
                </View>

                {/* Review Text */}
                <Text style={styles.reviewComment}>{review.comment}</Text>

                {/* Attached Review Thumbnails (Frame 1000006468) */}
                {review.attachments && review.attachments.length > 0 && (
                  <View style={styles.reviewAttachmentsRow}>
                    {review.attachments.map((attImg, attIdx) => (
                      <React.Fragment key={attIdx}>
                        {attIdx > 0 && <View style={styles.reviewAttachmentDivider} />}
                        <TouchableOpacity
                          activeOpacity={0.8}
                          style={styles.reviewAttachmentWrapper}
                          onPress={() => handlePreviewAttachment(review.attachments!, attIdx)}
                        >
                          <SafeImage source={attImg} style={styles.reviewAttachmentImage} resizeMode="cover" />
                        </TouchableOpacity>
                      </React.Fragment>
                    ))}
                  </View>
                )}

                {/* Date & Time Row */}
                <View style={styles.dateTimeRow}>
                  {review.attachments ? (
                    <>
                      <Text style={styles.dateTimeText}>{review.time}</Text>
                      <View style={styles.metaDot} />
                      <Text style={styles.dateTimeText}>{review.date}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.dateTimeText}>{review.date}</Text>
                      <View style={styles.metaDot} />
                      <Text style={styles.dateTimeText}>{review.time}</Text>
                    </>
                  )}
                </View>
              </View>
            </View>
          ))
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
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 17,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },

  // Review Item
  reviewItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
  },
  reviewerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  reviewContent: {
    flex: 1,
    gap: 10,
  },
  nameRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewerName: {
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 22,
    color: 'rgba(0, 8, 20, 0.96)',
  },
  rightRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D9D9D9',
  },
  reviewComment: {
    fontWeight: '400',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(96, 96, 102, 0.96)',
    marginTop: 2,
    marginBottom: 2,
  },
  reviewAttachmentsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginVertical: 4,
  },
  reviewAttachmentWrapper: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
  },
  reviewAttachmentImage: {
    width: '100%',
    height: '100%',
  },
  reviewAttachmentDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(235, 235, 245, 0.96)',
  },
  dateTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  dateTimeText: {
    fontWeight: '400',
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(96, 96, 102, 0.96)',
  },
});
