import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, Stack } from 'expo-router';

const TREND_ICON = require('../../assets/images/icon.png');

export default function NotFoundScreen() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'Page Not Found — TREND';
      const meta = document.querySelector('meta[name="description"]');
      if (meta) {
        meta.setAttribute(
          'content',
          'The page you are looking for could not be found. Return to TREND to discover top salons and beauty professionals near you.'
        );
      }
    }
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen options={{ headerShown: false, title: 'Page Not Found — TREND' }} />

      <View style={styles.content}>
        <View style={styles.logoBadge}>
          <Image
            source={TREND_ICON}
            style={styles.logoImage}
            resizeMode="cover"
            accessibilityLabel="TREND logo"
          />
        </View>

        <View style={styles.codePill}>
          <Text style={styles.codeText}>404</Text>
        </View>

        <Text style={styles.title}>Page not found</Text>
        <Text style={styles.subtitle}>
          The link you followed may be broken, expired, or moved. Let&apos;s get you back to discovering top salons and beauty pros.
        </Text>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.primaryButton}
            activeOpacity={0.85}
            onPress={() => router.replace('/home' as any)}
          >
            <Text style={styles.primaryButtonText}>Go to Home</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.8}
            onPress={() => router.replace('/partner' as any)}
          >
            <Text style={styles.secondaryButtonText}>Explore Trend Business</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  logoBadge: {
    width: 76,
    height: 76,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000814',
    marginBottom: 24,
    shadowColor: '#000814',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  codePill: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 14,
  },
  codeText: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_600SemiBold',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: '#4B5563',
  },
  title: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_700Bold',
    fontSize: 26,
    fontWeight: '700',
    color: '#000814',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: Platform.OS === 'web' ? '"Inter", sans-serif' : 'Inter_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: '#5A6070',
    textAlign: 'center',
    marginBottom: 32,
  },
  actions: {
    width: '100%',
    gap: 12,
  },
  primaryButton: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    backgroundColor: '#000814',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_600SemiBold',
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryButton: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    backgroundColor: '#F5F6F8',
    borderWidth: 1,
    borderColor: '#D8DCE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_600SemiBold',
    fontSize: 15,
    fontWeight: '600',
    color: '#000814',
  },
});
