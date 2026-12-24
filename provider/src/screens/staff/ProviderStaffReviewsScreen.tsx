import React, { useEffect, useState } from 'react';
import { trendApi } from '../../api/trendApi';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '../../utils/safeNavigation';
import Svg, { Path } from 'react-native-svg';
import { ShareIcon } from '../../components/ShareIcon';
import { NativeDockSpacer } from '../../components/NativeDockSpacer';
import { previewStore } from '../../utils/previewStore';
import { shareStore } from '../../utils/shareStore';

import { SafeImage } from '../../components/SafeImage';

function ArrowLeft02Icon({
  size = 24,
  color = 'rgba(0, 8, 20, 0.96)',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.57 5.93L3.5 12L9.57 18.07"
        stroke={color}
        strokeWidth={1.5}
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M20.5 12H3.67"
        stroke={color}
        strokeWidth={1.5}
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function StarGoldIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1 1 5.79L10 14.77l-5.21 2.74 1-5.79-4.21-4.1 5.82-.85L10 1.5z"
        fill="rgba(245, 149, 15, 0.96)"
      />
    </Svg>
  );
}

function StarHalfGoldIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1 1 5.79L10 14.77V1.5z"
        fill="rgba(245, 149, 15, 0.96)"
      />
      <Path
        d="M10 14.77l-5.21 2.74 1-5.79-4.21-4.1 5.82-.85L10 1.5v13.27z"
        fill="rgba(235, 235, 245, 0.96)"
      />
    </Svg>
  );
}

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

export function ProviderStaffReviewsScreen() {
  const safeRouter = useSafeRouter();
  const params = useLocalSearchParams();

  const staffId = (params.id as string) || (params.staffId as string) || '';
  const staffName = (params.name as string) || 'Specialist';
  const firstName = staffName.split(' ')[0] || 'Specialist';
  const headerTitle = (params.title as string) || `${firstName} Reviews`;

  const [reviewsList, setReviewsList] = useState<ReviewItem[]>([]);

  useEffect(() => {
    if (!staffId) return;
    let active = true;
    trendApi.business
      .getStaffReviews(staffId)
      .then((res) => {
        if (!active || !res.ok || !Array.isArray(res.data?.reviews)) return;
        const mapped: ReviewItem[] = res.data.reviews.map((r: any, i: number) => {
          const ratingNum = Math.max(0, Math.min(5, Number(r.rating) || 0));
          const stars = Math.floor(ratingNum);
          const hasHalfStar = ratingNum - stars >= 0.5;
          const dt = r.created_at ? new Date(r.created_at) : null;
          return {
            id: String(r.id || i),
            name: r.client_name || 'Client',
            avatar: r.client_image ? { uri: r.client_image } : null,
            comment: r.comment || '',
            stars,
            hasHalfStar,
            time: dt && !isNaN(dt.getTime()) ? dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
            date: dt && !isNaN(dt.getTime()) ? dt.toLocaleDateString() : '',
          };
        });
        setReviewsList(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [staffId]);

  const handlePreviewAttachment = (attachments: any[], index: number) => {
    previewStore.setPreviewImages(attachments, 'Review Photos', undefined, index);
    safeRouter.push({
      pathname: '/gallery-preview' as any,
      params: { index, initialIndex: index, source: 'review', title: 'Review Photos' },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── 1:1 Figma Header ── */}
      <View style={styles.headerContainer}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => safeRouter.back()}
          activeOpacity={0.7}
        >
          <ArrowLeft02Icon size={24} color="rgba(0, 8, 20, 0.96)" />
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
              url: `https://trend.app/provider/staff/reviews`,
            })
          }
        >
          <ShareIcon size={24} color="#141B34" />
        </TouchableOpacity>
      </View>

      {/* ── Reviews List ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
      >
        {reviewsList.length === 0 ? (
          <View style={{ paddingVertical: 48, alignItems: 'center' }}>
            <Text style={{ fontSize: 15, color: 'rgba(96, 96, 102, 0.96)' }}>
              No customer reviews yet.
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
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
                    {(review.name || 'C').charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}

            {/* Content Column */}
            <View style={styles.reviewContent}>
              {/* Name & Stars Row */}
              <View style={styles.nameRatingRow}>
                <Text style={styles.reviewerName}>{review.name}</Text>

                <View style={styles.rightRating}>
                  <View style={styles.metaDot} />
                  <View style={styles.starsRow}>
                    {Array.from({ length: review.stars }).map((_, i) => (
                      <StarGoldIcon key={i} size={16} />
                    ))}
                    {review.hasHalfStar && <StarHalfGoldIcon size={16} />}
                  </View>
                </View>
              </View>

              {/* Comment */}
              <Text style={styles.reviewComment}>{review.comment}</Text>

              {/* Attachments (if any) */}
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
                <Text style={styles.dateTimeText}>{review.date}</Text>
                <View style={styles.metaDot} />
                <Text style={styles.dateTimeText}>{review.time}</Text>
              </View>
            </View>
          </View>
          ))
        )}
      </ScrollView>

      <NativeDockSpacer />
    </SafeAreaView>
  );
}

export default ProviderStaffReviewsScreen;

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
