import React, { useEffect, useRef } from 'react';
import {
  View,
  Image,
  StyleSheet,
  Platform,
  StatusBar,
  Animated,
  TouchableOpacity,
  BackHandler,
} from 'react-native';
import { useSafeRouter } from '../../utils/safeNavigation';
import { WebMobileViewport } from '../../components/WebMobileViewport';

/**
 * 1:1 Figma Logo Splash Front Page (/)
 * Converted from Figma CSS tokens:
 * - Canvas: #FFFFFF, full viewport centered
 * - Frame 1000006458: 164x164px circular TREND logo (borderRadius: 82 / 184)
 * - Auto-transitions smoothly into /role-selection
 */
export const OnboardingScreen = ({
  onGetStarted,
}: {
  onSignUp?: () => void;
  onSignIn?: () => void;
  onDismiss?: () => void;
  onGetStarted?: () => void;
  navigation?: any;
}) => {
  const safeRouter = useSafeRouter();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const hasNavigatedRef = useRef(false);

  const navigateNext = () => {
    if (hasNavigatedRef.current) return;
    hasNavigatedRef.current = true;
    if (onGetStarted) {
      onGetStarted();
    } else {
      safeRouter.replace('/role-selection' as any);
    }
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 420,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();

    const timer = setTimeout(() => {
      navigateNext();
    }, 1400);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const onBackPress = () => {
      BackHandler.exitApp();
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, []);

  return (
    <WebMobileViewport>
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={navigateNext}
          accessibilityRole="imagebutton"
          accessibilityLabel="TREND"
        >
          <Animated.View
            style={[
              styles.logoFrame,
              {
                opacity: fadeAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            <Image
              source={require('../../../assets/images/trend-beauty-logo.jpg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </WebMobileViewport>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* Frame 1000006458: 164x164px circular logo */
  logoFrame: {
    width: 164,
    height: 164,
    borderRadius: 82,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  logoImage: {
    width: 164,
    height: 164,
  },
});

export default OnboardingScreen;
