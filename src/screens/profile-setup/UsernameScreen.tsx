/**
 * UsernameScreen — Step 4 (final step) of the profile setup wizard.
 *
 * Flow: UserGenderScreen → UsernameScreen → Home
 *
 * This is the last screen in the signup flow. After creating a username,
 * the user's account setup is complete and they are navigated to the Home screen.
 *
 * Features:
 * - Username text input with green checkmark when valid/available
 * - Error state for duplicate usernames (backend check stubbed)
 * - "Create Account" button disabled until username is valid
 *
 * Uses shared components: ProfileSetupHeader, FormInput, PrimaryButton
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeRouter } from '../../utils/safeNavigation';
import { colors, spacing } from '../../constants/theme';
import { ProfileSetupHeader } from '../../components/ProfileSetupHeader';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { UploadProgressBar } from '../../components/ui/MotionPrimitives';
import { useUserContext } from '../../store/UserContext';
import {
  trendApi,
  getPendingAuthDraft,
  clearPendingAuthDraft,
  getAuthToken,
  setAuthToken,
  extractToken,
} from '../../api/trendApi';

// ─────────────────────────────────────────────────────────────────────────────
// DUPLICATE USERNAME CHECK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Checks whether the username is already taken via live backend API
 * and returns system suggestions if taken.
 */
const checkUsernameAvailability = async (
  rawUsername: string
): Promise<{ available: boolean; suggestions: string[] }> => {
  const trimmed = rawUsername.trim();
  if (!trimmed) return { available: false, suggestions: [] };
  try {
    const res = await trendApi.auth.checkUsername({ username: trimmed, role: 'client' });
    if (res.ok && res.data) {
      return {
        available: Boolean(res.data.available),
        suggestions: Array.isArray(res.data.suggestions) ? res.data.suggestions : [],
      };
    }
  } catch {
    // Allow proceeding if offline
  }
  return { available: true, suggestions: [] };
};

/**
 * Handles the account creation submission.
 */
const onCreateAccount = async (_username: string): Promise<boolean> => {
  return true; // Mock: always succeeds
};

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export const UsernameScreen = ({ navigation }: { navigation?: any }) => {
  // ── State ───────────────────────────────────────────────────────────────
  const safeRouter = useSafeRouter();
  const { setUsername: setContextUsername, updateProfile, profileData } = useUserContext();
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Any username of user's choice is allowed — only requirement is non-empty & non-duplicate
  const hasContent = username.trim().length > 0;
  const usernameValid = hasContent && !usernameError;

  // ── Handlers ────────────────────────────────────────────────────────────

  /**
   * Called when the username field loses focus.
   * Checks backend availability for duplicates.
   */
  const handleUsernameBlur = useCallback(async () => {
    setUsernameTouched(true);
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameError('Please enter a username');
      return;
    }

    const { available, suggestions: nextSuggestions } = await checkUsernameAvailability(trimmed);
    if (!available) {
      setUsernameError('That username is already taken. Try one of these suggestions:');
      setSuggestions(nextSuggestions);
    } else {
      setUsernameError(null);
      setSuggestions([]);
    }
  }, [username]);

  /**
   * Handles the "Create Account" button press.
   * Navigates to Phone Verification upon success.
   */
  const handleCreateAccount = useCallback(async () => {
    if (isSubmitting) return;
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameError('Please enter a username');
      return;
    }

    const { available, suggestions: nextSuggestions } = await checkUsernameAvailability(trimmed);
    if (!available) {
      setUsernameError('That username is already taken. Try one of these suggestions:');
      setSuggestions(nextSuggestions);
      return;
    }

    setIsSubmitting(true);
    try {
      const draft = getPendingAuthDraft();
      const rawPhone = (draft.phone || (!draft.email ? profileData?.phone : '') || '').replace(/\s+/g, '');
      const rawEmail = (draft.email || (!draft.phone ? profileData?.email : '') || '').trim();
      const isGoogleSignup = !draft.password && profileData?.signupMethod === 'email';

      const syncSignupProfileAndAvatar = async () => {
        const localAvatar = profileData?.avatarUri?.trim();
        if (localAvatar) {
          if (/^https?:\/\//i.test(localAvatar)) {
            await trendApi.profile.update({ name: trimmed, image: localAvatar }).catch(() => null);
            await updateProfile({ avatarUri: localAvatar, isLoggedIn: true });
            return;
          }
          try {
            const up = await trendApi.uploads.uploadMedia(localAvatar, 'avatar.jpg');
            const url = up.data?.url || up.data?.secure_url;
            if (up.ok && url) {
              await trendApi.profile.update({ name: trimmed, image: url });
              await updateProfile({ avatarUri: url, isLoggedIn: true });
              return;
            }
          } catch (err) {
            console.warn('[UsernameScreen] Avatar upload failed during signup:', err);
          }
        }
        await trendApi.profile.update({ name: trimmed }).catch(() => null);
        await updateProfile({ isLoggedIn: true });
      };

      if (draft.password && (rawPhone || rawEmail)) {
        const locParts = String(profileData?.location || '')
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
        const parsedCountry = locParts.length >= 2 ? locParts[locParts.length - 1] : '';
        const parsedState = locParts.length >= 2 ? locParts[locParts.length - 2] : locParts[0] || '';
        const parsedAddress = locParts.length >= 3 ? locParts.slice(0, -2).join(', ') : profileData?.location || '';

        const registerRes = await trendApi.auth.register({
          role: 'client',
          name: trimmed,
          phone: rawPhone || undefined,
          email: rawEmail || undefined,
          password: draft.password,
          gender: profileData?.gender || undefined,
          country: parsedCountry || undefined,
          state: parsedState || undefined,
          address: parsedAddress || undefined,
        });

        if (!registerRes.ok) {
          setUsernameError(
            registerRes.error ||
              (registerRes.status === 409
                ? 'Account already exists'
                : 'Unable to create account right now. Please try again.')
          );
          return;
        }

        const regToken = extractToken(registerRes.data);
        if (regToken) {
          await setAuthToken(regToken);
        }
        const verifiedToken = await getAuthToken();
        if (!verifiedToken) {
          setUsernameError('Account created, but session could not be saved. Please sign in to continue.');
          return;
        }

        clearPendingAuthDraft();
        await syncSignupProfileAndAvatar();
      } else if (isGoogleSignup) {
        const existingToken = await getAuthToken();
        if (!existingToken) {
          setUsernameError('Your signup session expired. Please go back to Sign Up and try again.');
          return;
        }
        await syncSignupProfileAndAvatar();
      } else {
        setUsernameError('Your signup session expired. Please go back to Sign Up and try again.');
        return;
      }

      const success = await onCreateAccount(trimmed);

      if (success) {
        try {
          if (Platform.OS === 'web' && typeof window !== 'undefined') {
            window.sessionStorage?.removeItem('trend_logged_out_client');
          }
        } catch {}
        setContextUsername(trimmed);
        // Reset stack into congratulatory screen so Back cannot re-enter the signup wizard
        safeRouter.resetRoot('/sign-up-success' as any);
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, username, setContextUsername, updateProfile, profileData, safeRouter]);

  const handleBack = () => {
    if (navigation?.goBack) {
      safeRouter.back();
    } else {
      safeRouter.back();
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: isKeyboardVisible ? 320 : 40 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          {/* ─── Header ─────────────────────────────────────────────────── */}
          <ProfileSetupHeader
            onBack={handleBack}
            title="Add Username"
            subtitle="Create a unique username to complete your profile."
            currentStep={4}
            totalSteps={4}
          />

          {/* ─── Username Field ───────────────────────────────────────── */}
          <FormInput
            label="Username"
            value={username}
            onChangeText={(text) => {
              setUsername(text);
              // Clear error & suggestions as user re-types
              if (usernameError) setUsernameError(null);
              if (suggestions.length > 0) setSuggestions([]);
            }}
            placeholder="Enter your username"
            autoCapitalize="none"
            autoCorrect={false}
            error={usernameError}
            isValid={hasContent && usernameTouched && !usernameError}
            touched={usernameTouched}
            onBlur={handleUsernameBlur}
          />

          {/* ─── System Username Suggestions Popup Card ────────────────── */}
          {suggestions.length > 0 && (
            <View
              style={{
                marginTop: 12,
                padding: 14,
                borderRadius: 16,
                backgroundColor: '#F7F7FA',
                borderWidth: 1,
                borderColor: 'rgba(192, 192, 204, 0.7)',
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '500',
                  color: 'rgba(0, 8, 20, 0.85)',
                  marginBottom: 10,
                }}
              >
                Available suggestions (tap to use):
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {suggestions.map((sug) => (
                  <TouchableOpacity
                    key={sug}
                    activeOpacity={0.75}
                    onPress={() => {
                      setUsername(sug);
                      setUsernameError(null);
                      setSuggestions([]);
                      setUsernameTouched(true);
                    }}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 20,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: 'rgba(0, 8, 20, 0.18)',
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '500', color: '#000814' }}>
                      {sug}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* ─── Spacer to push button down ───────────────────────────── */}
          <View style={styles.spacer} />

          {/* ─── Saving Progress Bar ──────────────────────────────────── */}
          <UploadProgressBar
            visible={isSubmitting}
            label="Saving your profile & creating account..."
            style={{ marginBottom: 14 }}
          />

          {/* ─── Create Account Button ────────────────────────────────── */}
          <PrimaryButton
            title={isSubmitting ? 'Saving...' : 'Create Account'}
            onPress={handleCreateAccount}
            disabled={!usernameValid || isSubmitting}
            loading={isSubmitting}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.buttonPadding,
    paddingTop: 60,
  },
  spacer: {
    flex: 1,
    minHeight: 24,
  },
});
