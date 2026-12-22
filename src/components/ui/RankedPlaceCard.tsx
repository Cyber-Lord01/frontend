import React from 'react';
import { Platform, View, Text, StyleSheet, TouchableOpacity, useWindowDimensions, Dimensions } from 'react-native';
import { Star, MapPin } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { SafeImage } from './SafeImage';
import { formatShortLocation } from '../../utils/formatLocation';

export interface RankedPlaceCardProps {
  rank?: number;
  title: string;
  categories: string;
  rating: number;
  location: string;
  image: any;
  onPress?: () => void;
  style?: any;
}

export function RankedPlaceCard({
  title,
  categories,
  rating,
  location,
  image,
  onPress,
  style,
}: RankedPlaceCardProps) {
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.min((windowWidth || Dimensions.get('window').width || 390) - 48, 420);
  const shortLocation = formatShortLocation(location);
  const ratingLabel = Number.isFinite(rating) && rating > 0 ? rating.toFixed(1) : 'New';

  return (
    <TouchableOpacity style={[styles.container, { width: cardWidth }, style]} activeOpacity={0.8} onPress={onPress}>
      <View style={styles.imageContainer}>
        <SafeImage
          source={image}
          style={styles.image}
          resizeMode="cover"
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">{title}</Text>
        <Text style={styles.categoriesText} numberOfLines={1} ellipsizeMode="tail">{categories}</Text>

        <View style={styles.row}>
          <View style={styles.ratingGroup}>
            <Star size={14} color={theme.colors.tertiaryVibrant} fill={theme.colors.tertiaryVibrant} />
            <Text style={styles.ratingText}>{ratingLabel}</Text>
          </View>
          {shortLocation ? (
            <View style={styles.locationGroup}>
              <MapPin size={14} color={theme.colors.barberPrimarySupport} />
              <Text style={styles.subText} numberOfLines={1} ellipsizeMode="tail">
                {shortLocation}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(248, 249, 250, 0.98)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(235, 235, 245, 0.96)',
    padding: 16,
    minHeight: 112,
    overflow: 'hidden',
    ...theme.shadows.complexCard,
  },
  imageContainer: {
    position: 'relative',
    marginRight: 16,
  },
  image: {
    width: 80,
    height: 80,
    borderRadius: 16,
  },
  content: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500',
    color: theme.colors.barberPrimary,
  },
  categoriesText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.barberPrimarySupport,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  ratingGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  ratingText: {
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_500Medium',
    fontSize: 13,
    fontWeight: '500',
    color: theme.colors.barberPrimary,
    marginLeft: 5,
  },
  locationGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  subText: {
    flexShrink: 1,
    fontFamily: Platform.OS === 'ios' ? 'SF Pro' : 'DMSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    color: theme.colors.barberPrimarySupport,
  },
});
