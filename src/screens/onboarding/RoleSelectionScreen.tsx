import React, { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  BackHandler,
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '../../utils/safeNavigation';
import { OnboardingHeroVideo } from '../../components/OnboardingHeroVideo';
import { WebMobileViewport } from '../../components/WebMobileViewport';
import { useUserContext } from '../../store/UserContext';
import { getAuthToken } from '../../api/trendApi';

/**
 * Unified Role-Selection / Onboarding Screen (1:1 Figma CSS Converter Tokens)
 * - Hero video frame (520px on 844 viewport) with soft bottom fade into #FFFFFF
 * - Top-left frosted brand pill: circular TREND logo (24x24) + "Trend" (20px Med)
 * - Primary CTA: "Client" (358x48, radius 24, rgba(0, 8, 20, 0.96)) -> /sign-up
 * - Secondary Row (gap 24): "Business owner" -> /partner | "Staff" -> /partner/staff-login-code
 * - Bottom link: "Terms of service" (14px underlined) -> /terms-policy
 */
export const RoleSelectionScreen: React.FC = () => {
  const safeRouter = useSafeRouter();
  const { updateProfile } = useUserContext();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const screenHeight = windowHeight > 0 ? windowHeight : 844;

  const handleSkip = useCallback(async () => {
    const token = await getAuthToken().catch(() => null);
    if (!token) {
      await updateProfile({ isLoggedIn: false });
    }
    safeRouter.replace('/home' as any);
  }, [safeRouter, updateProfile]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;
      const onBackPress = () => {
        BackHandler.exitApp();
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [])
  );

  // Exact Figma 390x844 video frame height: 520 / 844 = 61.6%
  const heroHeight = Math.min(screenHeight * 0.616, 520);

  return (
    <WebMobileViewport>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          {/* Looping muted hero video with soft bottom fade into #FFFFFF */}
          <OnboardingHeroVideo
            height={heroHeight}
            showBottomGradient={true}
            bottomGradientHeight={80}
          >
            <View
              style={[
                styles.brandPill,
                { top: Platform.OS === 'web' ? 48 : Math.max(insets.top + 18, 54) },
              ]}
            >
              <Image
                source={require('../../../assets/images/trend-beauty-logo.jpg')}
                style={styles.brandLogo}
                resizeMode="cover"
              />
              <Text style={styles.brandText}>Trend</Text>
            </View>

            <TouchableOpacity
              style={[
                styles.skipPill,
                { top: Platform.OS === 'web' ? 48 : Math.max(insets.top + 18, 54) },
              ]}
              activeOpacity={0.8}
              onPress={handleSkip}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Skip and browse as guest"
            >
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          </OnboardingHeroVideo>

          {/* Lower action controls matching 1:1 Figma */}
          <SafeAreaView style={styles.contentSection} edges={['bottom']}>
            <View style={styles.actionsStack}>
              {/* Primary CTA: Client (358x48, radius 24, dark primary) */}
              <TouchableOpacity
                style={styles.primaryButton}
                activeOpacity={0.85}
                onPress={() => safeRouter.push('/sign-up' as any)}
                accessibilityRole="button"
                accessibilityLabel="Client"
              >
                <Text style={styles.primaryButtonText}>Client</Text>
              </TouchableOpacity>

              {/* Secondary Row: Business owner | Staff (gap: 24px, height: 48px) */}
              <View style={styles.secondaryRow}>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  activeOpacity={0.82}
                  onPress={() => safeRouter.push('/partner' as any)}
                  accessibilityRole="button"
                  accessibilityLabel="Business owner"
                >
                  <Text style={styles.secondaryButtonText}>Business owner</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryButton}
                  activeOpacity={0.82}
                  onPress={() => safeRouter.push('/partner/staff-login-code' as any)}
                  accessibilityRole="button"
                  accessibilityLabel="Staff"
                >
                  <Text style={styles.secondaryButtonText}>Staff</Text>
                </TouchableOpacity>
              </View>

              {/* Bottom link: Terms of service */}
              <TouchableOpacity
                style={styles.termsButton}
                activeOpacity={0.7}
                onPress={() => safeRouter.push('/terms-policy' as any)}
                accessibilityRole="link"
                accessibilityLabel="Terms of service"
              >
                <Text style={styles.termsText}>Terms of service</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </ScrollView>
      </View>
    </WebMobileViewport>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#FFFFFF',
    paddingBottom: 28,
  },
  brandPill: {
    position: 'absolute',
    left: 8,
    height: 39,
    paddingHorizontal: 9,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' } as any)
      : {}),
  },
  brandLogo: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  brandText: {
    fontFamily: Platform.select({
      ios: 'SF Pro',
      android: 'DMSans_500Medium',
      web: '"DM Sans", sans-serif',
      default: 'DMSans_500Medium',
    }),
    fontWeight: '500',
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.2,
    color: '#000000',
    includeFontPadding: false,
  },
  skipPill: {
    position: 'absolute',
    right: 16,
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 8, 20, 0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' } as any)
      : {}),
  },
  skipText: {
    fontFamily: Platform.select({
      ios: 'SF Pro',
      android: 'DMSans_500Medium',
      web: '"DM Sans", sans-serif',
      default: 'DMSans_500Medium',
    }),
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  contentSection: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 35,
    alignItems: 'center',
  },
  actionsStack: {
    width: '100%',
    maxWidth: 358,
    alignItems: 'center',
  },
  primaryButton: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(133, 139, 148, 1)',
    shadowOffset: { width: 4, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4,
  },
  primaryButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  secondaryRow: {
    width: '100%',
    marginTop: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 24,
  },
  secondaryButton: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(247, 247, 247, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryButtonText: {
    fontFamily: Platform.OS === 'ios' ? 'Inter' : 'Inter_500Medium',
    fontWeight: '500',
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
  termsButton: {
    marginTop: 61,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  termsText: {
    fontFamily: Platform.select({
      ios: 'SF Pro',
      android: 'DMSans_400Regular',
      web: '"DM Sans", sans-serif',
      default: 'DMSans_400Regular',
    }),
    fontWeight: '400',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.4,
    textDecorationLine: 'underline',
    color: 'rgba(0, 8, 20, 0.96)',
    includeFontPadding: false,
  },
});

export default RoleSelectionScreen;
