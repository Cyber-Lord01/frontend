import React, { useState } from 'react';
import { adminLogin, AdminUser } from '../api/adminApi';

interface LoginPageProps {
  onSuccess: (user: AdminUser) => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await adminLogin(email, password);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-lg">
      <div className="w-full max-w-md bg-surface border border-outline rounded-card p-3xl shadow-[0_8px_32px_rgba(0,8,20,0.05)] flex flex-col gap-2xl">
        <header className="flex flex-col gap-sm">
          <div className="flex items-center gap-sm">
            <img
              src="/trend-logo.png"
              alt="TREND"
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
            <span className="font-display text-headline-lg tracking-tight text-primary font-bold">
              TREND
            </span>
            <span className="inline-flex items-center px-sm py-xs rounded-full bg-surface-muted text-on-surface-variant font-label text-label-sm">
              Admin Console
            </span>
          </div>
          <div>
            <h1 className="font-headline text-headline-md text-on-surface">
              Sign in to Admin Console
            </h1>
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              Real-time analytics, funnels, payment verification &amp; marketplace governance
            </p>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="px-lg py-md rounded-md bg-error-container text-on-error-container font-body text-body-md flex items-center gap-sm"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              error
            </span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-lg">
          <div className="flex flex-col gap-xs">
            <label htmlFor="admin-email" className="font-label text-label-md text-on-surface">
              Admin Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@trend.org.ng"
              className="w-full px-lg py-md rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0"
            />
          </div>

          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="admin-password" className="font-label text-label-md text-on-surface">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                className="font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors"
              >
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
            </div>
            <input
              id="admin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              enterKeyHint="done"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="w-full px-lg py-md rounded-md bg-surface-subtle border border-outline font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-0"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-md px-xl rounded-full bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 transition-opacity duration-state-change flex items-center justify-center gap-sm"
          >
            {loading ? (
              <>
                <span className="material-symbols-outlined text-[18px] animate-spin" aria-hidden="true">
                  progress_activity
                </span>
                <span>Signing In…</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>

        <footer className="pt-md border-t border-outline flex items-center justify-between text-on-surface-variant font-body text-body-sm">
          <span>Protected by TREND JWT Auth</span>
          <span className="inline-flex items-center gap-xs text-success font-label text-label-sm">
            <span className="w-2 h-2 rounded-full bg-success" />
            Cloudflare D1 Live
          </span>
        </footer>
      </div>
    </div>
  );
}
