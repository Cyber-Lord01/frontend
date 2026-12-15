/**
 * Route: /sign-in
 */

import { useSafeRouter } from '../utils/safeNavigation';
import { SignInScreen } from '../screens/auth/SignInScreen';

export default function SignInRoute() {
  const safeRouter = useSafeRouter();

  return (
    <SignInScreen
      navigation={{
        navigate: (screen: string) => {
          if (screen === 'Home' || screen === 'SignInSuccess') {
            safeRouter.resetRoot('/home' as any);
          }
          if (screen === 'ForgotPassword') safeRouter.push('/forgot-password');
          if (screen === 'SignUpScreen') safeRouter.push('/sign-up');
          if (screen === 'TermsScreen') safeRouter.push('/terms-policy' as any);
        },
        goBack: () => safeRouter.back(),
      }}
    />
  );
}
