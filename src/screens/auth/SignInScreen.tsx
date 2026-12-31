/**
 * SignInScreen — Allows returning users to sign in to the "Trend" app.
 *
 * Flow: SignInScreen → Home (on success)
 *       SignInScreen → ForgotPasswordScreen (via "Forgotten password?" link)
 *       SignInScreen → SignUpScreen (via "Don't have an account? Sign Up")
 *
 * Uses shared components: FormInput, PrimaryButton, SocialAuthSection, AuthFooter
 *
 * NOTE: The Figma design had "Already have an account? Sign Up" on this screen,
 * which is a copy-paste typo from SignUpScreen — it doesn't make sense on the
 * Sign In screen. This has been corrected to "Don't have an account? Sign Up".
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  BackHandler,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { Check } from 'lucide-react-native';
import { colors, typography, spacing } from '../../constants/theme';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { ShakeOnError } from '../../components/ui/MotionPrimitives';
import { SocialAuthSection } from '../../components/SocialAuthSection';
import { AuthFooter } from '../../components/AuthFooter';
import { trendApi } from '../../api/trendApi';
import { signInWithGoogle, consumeGoogleRedirectResult } from '../../api/firebaseAuth';
import { useSafeRouter } from '../../utils/safeNavigation';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserContext } from '../../store/UserContext';

// ─────────────────────────────────────────────────────────────────────────────
// STUB FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Handles the sign-in submission.
 * 
 * TODO (Backend):
 * 1. POST request to `/api/auth/login`
 *    Payload: { "usernameOrPhone": _usernameOrPhone, "password": _password }
 * 2. On Success (200 OK):
 *    - Store the returned JWT access token in SecureStore/AsyncStorage
 *    - If a refresh token is provided, store it securely
 *    - Return { success: true } to navigate to the Home screen
 * 3. On Error (401 Unauthorized, 404 Not Found):
 *    - Determine if the error is due to "user not found" or "invalid password"
 *    - Return { success: false, error: 'username' } or { success: false, error: 'password' }
 *      to highlight the specific field that failed validation on the UI.
 * 
 * @param _usernameOrPhone - Username or phone number entered by the user
 * @param _password - Password entered by the user
 * @returns Object with `success` flag and optional `error` ('username' | 'password')
 */
const onSignIn = async (
  _usernameOrPhone: string,
  _password: string
): Promise<{ success: boolean; error?: 'username' | 'password' }> => {
  return { success: true }; // Mock: always succeeds
};

const SAVED_LOGIN_KEY = '@trend_saved_login_v1';

// ─────────────────────────────────────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

export const SignInScreen = ({ navigation }: { navigation?: any }) => {
  const safeRouter = useSafeRouter();
  const { updateProfile } = useUserContext();

  // Hardware back press on SignInScreen returns cleanly to root role-selection screen
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        safeRouter.resetRoot('/role-selection' as any);
        return true;
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [safeRouter])
  );

  // ── Form State ──────────────────────────────────────────────────────────
  const [usernameOrPhone, setUsernameOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [saveLogins, setSaveLogins] = useState(true);

  // Hydrate saved login identifier if user previously opted into Save logins
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(SAVED_LOGIN_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (typeof parsed?.saveLogins === 'boolean') {
            setSaveLogins(parsed.saveLogins);
          }
          if (parsed?.saveLogins !== false && typeof parsed?.identifier === 'string' && parsed.identifier.trim()) {
            setUsernameOrPhone(parsed.identifier);
          }
        } catch {}
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // ── Validation State ────────────────────────────────────────────────────
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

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

  // Simple check: both fields must have content to enable the button
  const formValid = usernameOrPhone.trim().length > 0 && password.length > 0;

  // ── Handlers ────────────────────────────────────────────────────────────

  /**
   * Called when the username/phone field loses focus.
   * Basic presence check — the real "incorrect username" error
   * comes from the server after a sign-in attempt.
   */
  const handleUsernameBlur = useCallback(() => {
    setUsernameTouched(true);
    if (usernameOrPhone.trim().length === 0) {
      setUsernameError('Please enter your username or phone number');
    } else {
      setUsernameError(null);
    }
  }, [usernameOrPhone]);

  /**
   * Called when the password field loses focus.
   * Basic presence check — the real "incorrect password" error
   * comes from the server after a sign-in attempt.
   */
  const handlePasswordBlur = useCallback(() => {
    setPasswordTouched(true);
    if (password.length === 0) {
      setPasswordError('Please enter your password');
    } else {
      setPasswordError(null);
    }
  }, [password]);

  /**
   * Handles the "Sign In" button press via live Trend REST API.
   */
  const handleSignIn = useCallback(async () => {
    if (!formValid || isSubmitting) return;

    // Reset previous errors
    setUsernameError(null);
    setPasswordError(null);
    setIsSubmitting(true);

    try {
      const identifier = usernameOrPhone.trim();
      const res = await trendApi.auth.login({
        identifier,
        password,
        role: 'client',
      });

      if (!res.ok) {
        const msg = (res.error || '').toLowerCase();
        if (
          msg.includes('incorrect password') ||
          (msg.includes('password') && !msg.includes('google') && !msg.includes('credentials'))
        ) {
          setPasswordTouched(true);
          setPasswordError(res.error || 'Incorrect password. Please try again.');
        } else if (res.status === 403) {
          setUsernameTouched(true);
          setUsernameError(res.error || 'Please sign in through the matching section for this account.');
        } else if (res.status === 404 || msg.includes('no account found') || msg.includes('not found')) {
          setUsernameTouched(true);
          setUsernameError(res.error || 'No account found with that username, email, or phone number.');
        } else if (res.status === 401) {
          setUsernameTouched(true);
          setUsernameError(res.error || 'Incorrect username, phone number, or password.');
        } else {
          setUsernameTouched(true);
          setUsernameError(res.error || 'Unable to sign in right now. Please try again.');
        }
        return;
      }

      const user = res.data?.user || res.data || {};
      const looksLikePhone = /^[+\d\s()-]{7,}$/.test(identifier);
      try {
        if (saveLogins) {
          await AsyncStorage.setItem(
            SAVED_LOGIN_KEY,
            JSON.stringify({ saveLogins: true, identifier })
          );
        } else {
          await AsyncStorage.removeItem(SAVED_LOGIN_KEY);
        }
      } catch {}
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.sessionStorage?.removeItem('trend_logged_out_client');
        }
      } catch {}

      await updateProfile({
        isLoggedIn: true,
        phone: user.phone || (looksLikePhone ? identifier : null),
        email: user.email || (identifier.includes('@') ? identifier : null),
        fullName: user.name || null,
        username: user.username || user.name || identifier,
        avatarUri: user.image || null,
      });

      if (
        Platform.OS === 'web' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        import('../../utils/webPush')
          .then(({ registerCustomerWebPush }) => registerCustomerWebPush())
          .catch(() => {});
      }

      const { consumePendingPostAuth } = await import('../../utils/pendingPostAuth');
      const pending = await consumePendingPostAuth('client');
      if (pending?.pathname) {
        safeRouter.resetRoot(
          pending.params
            ? ({ pathname: pending.pathname, params: pending.params } as any)
            : (pending.pathname as any)
        );
      } else if (navigation?.navigate) {
        navigation.navigate('Home');
      } else {
        safeRouter.resetRoot('/home' as any);
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [formValid, isSubmitting, usernameOrPhone, password, saveLogins, navigation, safeRouter, updateProfile]);

  const finishGoogleAuth = useCallback(
    async (res: Awaited<ReturnType<typeof signInWithGoogle>>) => {
      if (!res.ok) {
        if (!res.cancelled && !res.redirecting && res.error) {
          setUsernameTouched(true);
          setUsernameError(res.error);
        }
        return;
      }
      const user = res.user || {};
      await updateProfile({
        isLoggedIn: true,
        email: user.email || null,
        fullName: user.name || null,
        username: user.name || user.email?.split('@')[0] || 'User',
        avatarUri: user.image || null,
        signupMethod: 'email',
      });
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.sessionStorage?.removeItem('trend_logged_out_client');
        }
      } catch {}

      if (res.created) {
        safeRouter.push('/user-location' as any);
      } else {
        const { consumePendingPostAuth } = await import('../../utils/pendingPostAuth');
        const pending = await consumePendingPostAuth('client');
        if (pending?.pathname) {
          safeRouter.resetRoot(
            pending.params
              ? ({ pathname: pending.pathname, params: pending.params } as any)
              : (pending.pathname as any)
          );
        } else if (navigation?.navigate) {
          navigation.navigate('Home');
        } else {
          safeRouter.resetRoot('/home' as any);
        }
      }
    },
    [navigation, safeRouter, updateProfile]
  );

  useEffect(() => {
    consumeGoogleRedirectResult('client').then(async (res) => {
      if (res) {
        setIsGoogleLoading(true);
        try {
          await finishGoogleAuth(res);
        } finally {
          setIsGoogleLoading(false);
        }
      }
    });
  }, [finishGoogleAuth]);

  const handleGoogleSignIn = useCallback(async () => {
    if (isGoogleLoading) return;
    setUsernameError(null);
    setPasswordError(null);
    setIsGoogleLoading(true);
    let redirecting = false;
    try {
      const res = await signInWithGoogle('client');
      redirecting = !!res.redirecting;
      await finishGoogleAuth(res);
    } finally {
      if (!redirecting) {
        setIsGoogleLoading(false);
      }
    }
  }, [isGoogleLoading, finishGoogleAuth]);

  /**
   * Navigates to the Forgot Password screen.
   */
  const handleForgotPassword = () => {
    if (navigation) {
      navigation.navigate('ForgotPassword');
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: isKeyboardVisible ? 320 : 40 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          {/* ─── Header ─────────────────────────────────────────────────── */}
          <View style={styles.headerContainer}>
            <Text style={styles.headerTitle}>Sign In</Text>
            <Text style={styles.headerSubtext}>
              Hello again, welcome back to <Text style={{ fontWeight: 'bold', color: '#000000' }}>TREND.</Text>
            </Text>
          </View>

          {/* ─── Username & Password Fields (with tactile error shake) ─── */}
          <ShakeOnError trigger={usernameError || passwordError}>
          <FormInput
            label="Username or Phone Number"
            value={usernameOrPhone}
            onChangeText={(text) => {
              setUsernameOrPhone(text);
              if (usernameError) setUsernameError(null);
              if (passwordError) setPasswordError(null);
            }}
            placeholder="Enter username, email, or phone number"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            error={usernameError}
            isValid={usernameOrPhone.trim().length > 0 && !usernameError}
            touched={usernameTouched}
            onBlur={handleUsernameBlur}
          />

          {/* ─── Password Field ─────────────────────────────────────────── */}
          <FormInput
            label="Enter Password"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (passwordError) setPasswordError(null);
              if (usernameError) setUsernameError(null);
            }}
            placeholder="Enter password"
            secureTextEntry
            showPasswordToggle
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSignIn}
            error={passwordError}
            isValid={password.length > 0 && !passwordError}
            touched={passwordTouched}
            onBlur={handlePasswordBlur}
          />
          </ShakeOnError>

          {/* ─── Save Logins Checkbox & Forgotten Password Link Row ────── */}
          <View style={styles.optionsRow}>
            <TouchableOpacity
              style={styles.saveLoginsButton}
              activeOpacity={0.75}
              onPress={() => setSaveLogins((prev) => !prev)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: saveLogins }}
              accessibilityLabel="Save logins"
            >
              <View style={[styles.checkboxBox, saveLogins && styles.checkboxBoxChecked]}>
                {saveLogins && <Check size={13} color="#FFFFFF" strokeWidth={3} />}
              </View>
              <Text style={styles.saveLoginsText}>Save logins</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleForgotPassword}
              style={styles.forgotPasswordContainer}
              activeOpacity={0.7}
            >
              <Text style={styles.forgotPasswordText}>Forgotten password?</Text>
            </TouchableOpacity>
          </View>

          {/* ─── Sign In Button ─────────────────────────────────────────── */}
          <PrimaryButton
            title={isSubmitting ? 'Signing in...' : 'Sign In'}
            onPress={handleSignIn}
            loading={isSubmitting}
            disabled={!formValid}
          />

          {/* ─── Social Login ───────────────────────────────────────────── */}
          <SocialAuthSection
            dividerText="Sign in with"
            onGooglePress={handleGoogleSignIn}
            loading={isGoogleLoading}
          />

          {/* ─── Footer ─────────────────────────────────────────────────── */}
          {/*
            TYPO FIX: The Figma design had "Already have an account? Sign Up"
            which is a copy-paste error from SignUpScreen. Corrected to:
            "Don't have an account? Sign Up"
          */}
          <AuthFooter
            promptText="Don't have an account? "
            linkText="Sign Up"
            onLinkPress={() => {
              navigation?.navigate('SignUpScreen');
            }}
            onTermsPress={() => {
              safeRouter.push('/terms-policy' as any);
            }}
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
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.appBackground,
  },
  scrollContent: {
    paddingHorizontal: spacing.buttonPadding,
    paddingTop: Platform.OS === 'web' ? 32 : 48,
    paddingBottom: 40,
  },

  // ── Header ──────────────────────────────────────────────────────────────
  headerContainer: {
    marginBottom: 24,
    alignItems: 'center',
  },
  headerTitle: {
    ...typography.h1,
    color: '#141A33',
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  headerSubtext: {
    ...typography.bodyRegular,
    color: 'rgba(96, 96, 102, 0.96)',
    textAlign: 'center',
  },

  // ── Save Logins & Forgotten Password Row ───────────────────────────────
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -12,
    marginBottom: 24,
  },
  saveLoginsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(192, 192, 204, 0.96)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxChecked: {
    backgroundColor: 'rgba(0, 8, 20, 0.96)',
    borderColor: 'rgba(0, 8, 20, 0.96)',
  },
  saveLoginsText: {
    ...typography.label,
    color: '#141A33',
  },
  forgotPasswordContainer: {
    paddingVertical: 4,
  },
  forgotPasswordText: {
    ...typography.label,
    color: colors.primary,
  },
});
