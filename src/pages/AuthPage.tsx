import React, { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import { useClerk, useUser } from '@clerk/react';
import { apiRequest, setAuthToken, setShopAuthToken, shopRequest } from '../lib/api';
import type { User } from '../types';
import { MadeByVishal } from '../components/MadeByVishal';

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

function ClerkGoogleAction({
  onTriggerRef,
  onSignedIn,
}: {
  onTriggerRef: React.MutableRefObject<(() => void) | null>;
  onSignedIn: (profile: { email: string; name: string; avatarUrl: string }) => void;
}) {
  const { openSignIn } = useClerk();
  const { isLoaded, isSignedIn, user } = useUser();
  const syncedRef = useRef(false);
  const onSignedInRef = useRef(onSignedIn);
  onSignedInRef.current = onSignedIn;

  useEffect(() => {
    if (isLoaded && isSignedIn && user && !syncedRef.current) {
      const email = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress;
      if (email) {
        syncedRef.current = true;
        onSignedInRef.current({
          email,
          name: user.fullName || user.firstName || email.split('@')[0],
          avatarUrl: user.imageUrl || '',
        });
      }
    }
  }, [isLoaded, isSignedIn, user]);

  useEffect(() => {
    onTriggerRef.current = () => {
      if (isLoaded && isSignedIn && user) {
        const email = user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress;
        if (email) {
          onSignedInRef.current({
            email,
            name: user.fullName || user.firstName || email.split('@')[0],
            avatarUrl: user.imageUrl || '',
          });
          return;
        }
      }
      openSignIn({ forceRedirectUrl: window.location.origin });
    };
  }, [openSignIn, isLoaded, isSignedIn, user, onTriggerRef]);

  return null;
}

interface AuthPageProps {
  onAuthenticated: (user: User, token: string, openAdmin?: boolean) => void;
  onCustomerLogin?: (user: User, token: string) => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

type AuthMode = 'login' | 'admin' | 'register';

export function AuthPage({ onAuthenticated, onCustomerLogin, darkMode, onToggleDark }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [hasUsers, setHasUsers] = useState<boolean>(true);
  const [totalCustomers, setTotalCustomers] = useState<number>(180);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'analyst'>('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const clerkOpenSignInRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    apiRequest<{ hasUsers: boolean; totalCustomers: number }>('/api/auth/status')
      .then((res) => {
        setHasUsers(res.hasUsers);
        setTotalCustomers(res.totalCustomers);
        if (!res.hasUsers) {
          setMode('register');
        }
      })
      .catch(() => {
        // Ignore transient boot error
      });
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { name, email, password, role }
          : { email, password, adminOnly: mode === 'admin' };
      const res = await apiRequest<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.user.role === 'customer' && onCustomerLogin) {
        setAuthToken(res.token);
        setShopAuthToken(res.token);
        onCustomerLogin(res.user, res.token);
        return;
      }
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token, mode === 'admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    if (!clerkPublishableKey) {
      setError(
        'Clerk is installed! Add VITE_CLERK_PUBLISHABLE_KEY=pk_test_... to your .env file and restart the server to enable Google Sign-In.'
      );
      return;
    }
    setGoogleLoading(true);
    try {
      if (clerkOpenSignInRef.current) {
        clerkOpenSignInRef.current();
      } else {
        setError('Clerk Sign-In is still loading. Please try again in a moment.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/demo', {
        method: 'POST',
      });
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleClerkSignedIn = async (profile: {
    email: string;
    name: string;
    avatarUrl: string;
  }) => {
    setError(null);
    setGoogleLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: User }>('/api/auth/clerk', {
        method: 'POST',
        body: JSON.stringify({
          email: profile.email,
          name: profile.name,
          avatarUrl: profile.avatarUrl,
          adminOnly: mode === 'admin',
        }),
      });
      if (res.user.role === 'customer' && onCustomerLogin) {
        setAuthToken(res.token);
        setShopAuthToken(res.token);
        onCustomerLogin(res.user, res.token);
        return;
      }
      setAuthToken(res.token);
      onAuthenticated(res.user, res.token, mode === 'admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clerk sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F6F6FB] dark:bg-[#0B0F1A]">
      {clerkPublishableKey && (
        <ClerkGoogleAction
          onTriggerRef={clerkOpenSignInRef}
          onSignedIn={handleClerkSignedIn}
        />
      )}
      {/* Left visual architectural panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 overflow-hidden bg-[#1D0838]">
        {!imgError && (
          <img
            src="/src/assets/images/login_retail_backdrop_1798196708940.jpg"
            alt="Modern retail boutique architecture at dusk"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-br from-[#2E0249]/90 via-[#1E1B4B]/75 to-[#0F172A]/90" />

        <div className="relative z-10 flex items-center gap-3 text-white">
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 backdrop-blur-sm flex items-center justify-center">
            <BrainCircuit className="w-5 h-5 text-teal-300" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight">RetailIQ</span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <h1 className="font-display text-4xl xl:text-[42px] font-bold leading-[1.15] tracking-tight text-white">
            Retail Customer Segmentation and Behavior-Based Marketing Intelligence
          </h1>
          <p className="text-base text-purple-100/85 leading-relaxed">
            Turn transaction history into actionable segments using K-Means++ clustering, RFM scoring, and automated campaign recommendations — all powered by a live SQLite analytics engine.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/20">
            <div>
              <div className="font-mono text-2xl font-semibold text-teal-300 tabular-nums">
                {totalCustomers}
              </div>
              <div className="text-xs text-purple-100/75 mt-1">Seeded Retail Profiles</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">6</div>
              <div className="text-xs text-purple-100/75 mt-1">ML Customer Segments</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums">RFM</div>
              <div className="text-xs text-purple-100/75 mt-1">Quintile Behavior Matrix</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-purple-200/70">
          K-Means++ Clustering · RFM Analysis · Campaign Management · Admin Portal
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5 text-[#2E0249] dark:text-white">
            <div className="w-9 h-9 rounded-xl bg-[#45066F] flex items-center justify-center">
              <BrainCircuit className="w-5 h-5 text-teal-300" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight">RetailIQ</span>
          </div>
          <div className="hidden lg:block" />
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131A2A] text-slate-600 dark:text-slate-300 hover:text-purple-700 dark:hover:text-teal-300 transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-[430px] mx-auto my-6">
          <div className="mb-6">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1A153A] dark:text-white tracking-tight">
              {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
              {mode === 'login'
                ? 'Continue with Google or enter your email and password.'
                : 'Register to start shopping, track orders, and get personalized picks.'}
            </p>
          </div>

          {/* 2-tab Segmented Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 mb-5">
            {(
              [
                ['login', 'Sign In'],
                ['register', 'Register'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMode(key);
                  setError(null);
                }}
                className={`h-9 rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  mode === key
                    ? 'bg-white dark:bg-[#131A2A] text-[#37055B] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Official-style Continue with Google button */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={googleLoading || loading || demoLoading}
              onClick={handleGoogleSignIn}
              className="w-full h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131A2A] hover:bg-slate-50 dark:hover:bg-slate-800/90 disabled:opacity-60 text-sm font-medium text-slate-800 dark:text-slate-100 flex items-center justify-center gap-3 transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
              ) : (
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  className="w-[18px] h-[18px] shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>
          </div>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or use email</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-300/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-600"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {mode === 'admin' ? 'Admin Email Address' : 'Email Address'}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'admin' ? 'admin@company.com' : 'name@company.com'}
                className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-300/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-600"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-300/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && hasUsers && (
              <div>
                <label
                  htmlFor="auth-role"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Workspace Role
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'admin' | 'analyst')}
                  className="w-full h-11 px-3.5 rounded-xl bg-white dark:bg-[#131A2A] border border-slate-300/80 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-600"
                >
                  <option value="admin">Admin Dashboard Access</option>
                  <option value="analyst">Marketing Analyst</option>
                </select>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full h-11 rounded-xl bg-[#4C1D95] hover:bg-[#3B0764] disabled:opacity-60 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'admin'
                      ? 'Sign In as Admin'
                      : mode === 'login'
                      ? 'Sign In to Dashboard'
                      : !hasUsers
                      ? 'Create Admin Account'
                      : 'Create Account'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="w-full max-w-[430px] mx-auto pt-4 space-y-2.5">
          <p className="text-xs text-center text-slate-500 dark:text-slate-400 leading-relaxed">
            Supports Google Sign-In and salted scrypt email authentication with SQLite sessions.
          </p>
          <div className="flex justify-center">
            <MadeByVishal />
          </div>
        </div>
      </div>
    </div>
  );
}
