import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ShieldCheck } from 'lucide-react-native';
import { useSafeRouter } from '../../utils/safeNavigation';

/**
 * PCI-DSS Compliance Notice:
 * Raw card numbers (PAN), CVV, and card PINs are intentionally NOT collected in
 * custom React Native inputs. Online card payments will launch exclusively via a
 * certified hosted checkout / SDK (Paystack or Flutterwave) with server-side
 * webhook verification.
 */
export const AddCardScreen: React.FC = () => {
  const safeRouter = useSafeRouter();

  const handleGoBack = () => {
    if (safeRouter.canGoBack()) {
      safeRouter.back();
    } else {
      safeRouter.replace('/payment' as any);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleGoBack}
          style={styles.backButton}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <ArrowLeft size={24} color="rgba(0, 8, 20, 0.96)" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Card Payment</Text>
        <View style={styles.headerPlaceholder} />
      </View>

      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <ShieldCheck size={34} color="#000814" />
        </View>

        <Text style={styles.title}>Online Card Payments Coming Soon</Text>
        <Text style={styles.subtitle}>
          For your security, TREND never collects raw card details or PINs directly in-app. Certified Paystack / Flutterwave checkout is currently being finalized.
        </Text>
        <Text style={styles.note}>
          Please return and complete your booking using Pay at Salon (Cash) or verified Bank Transfer.
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          activeOpacity={0.85}
          onPress={handleGoBack}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>Choose Another Payment Method</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default AddCardScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(235, 235, 245, 0.96)',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_600SemiBold',
    fontSize: 18,
    fontWeight: '600',
    color: 'rgba(0, 8, 20, 0.96)',
  },
  headerPlaceholder: {
    width: 40,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_700Bold',
    fontSize: 22,
    fontWeight: '700',
    color: '#000814',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontFamily: Platform.OS === 'web' ? '"Inter", sans-serif' : 'Inter_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 12,
  },
  note: {
    fontFamily: Platform.OS === 'web' ? '"Inter", sans-serif' : 'Inter_500Medium',
    fontSize: 14,
    lineHeight: 20,
    color: '#111827',
    textAlign: 'center',
    marginBottom: 28,
  },
  primaryButton: {
    width: '100%',
    height: 52,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontFamily: Platform.OS === 'web' ? '"DM Sans", sans-serif' : 'DMSans_600SemiBold',
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
