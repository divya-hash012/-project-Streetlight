import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lightbulb,
  Lock,
  Mail,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AuthUser } from '../shared/types';
import { api, getAuthErrorCode } from '../lib/api';
import { FIREBASE_AUTH_PROVIDERS_URL } from '../lib/firebase';

export type AuthMode = 'login' | 'register' | 'forgot' | 'confirm-reset';

interface AuthPageProps {
  initialMode?: AuthMode;
  notice?: string | null;
  resetOobCode?: string | null;
  onClearResetCode?: () => void;
  onSuccess: (user: AuthUser, options?: { isNewRegistration?: boolean }) => void;
  onNavigateAdmin: () => void;
}

function extractOobCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('oobCode=')) {
      const url = trimmed.includes('://')
        ? new URL(trimmed)
        : new URL(`https://placeholder.local/?${trimmed.replace(/^\?/, '')}`);
      const code = url.searchParams.get('oobCode');
      if (code) return code.trim();
    }
  } catch {
    // Fall back to regex/raw value
  }
  const match = trimmed.match(/oobCode=([^&\s]+)/);
  if (match && match[1]) {
    return decodeURIComponent(match[1]).trim();
  }
  return trimmed;
}

export function AuthPage({
  initialMode = 'login',
  notice,
  resetOobCode,
  onClearResetCode,
  onSuccess,
  onNavigateAdmin,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(resetOobCode ? 'confirm-reset' : initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [activeOobCode, setActiveOobCode] = useState(resetOobCode ?? '');
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [showManualCodeBox, setShowManualCodeBox] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resetTargetEmail, setResetTargetEmail] = useState('');

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resetOobCode) {
      setMode('confirm-reset');
      setActiveOobCode(resetOobCode);
      setError(null);
      setErrorCode(null);
      setSuccessMsg(null);
      setPassword('');
      setConfirmPassword('');
      setVerifyingCode(true);
      api
        .verifyResetCode(resetOobCode)
        .then((res) => {
          setResetTargetEmail(res.email);
          setEmail(res.email);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Invalid or expired reset link.');
          setErrorCode(getAuthErrorCode(err));
        })
        .finally(() => {
          setVerifyingCode(false);
        });
      return;
    }
    setMode(initialMode);
    setError(null);
    setErrorCode(null);
    setSuccessMsg(null);
  }, [initialMode, resetOobCode]);

  const switchMode = (next: AuthMode) => {
    if (next !== 'confirm-reset' && onClearResetCode) {
      onClearResetCode();
    }
    setMode(next);
    setError(null);
    setErrorCode(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setErrorCode(null);
    setSuccessMsg(null);
    setGoogleLoading(true);
    try {
      const res = await api.signInWithGoogle('citizen');
      onSuccess(res.user, { isNewRegistration: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setErrorCode(getAuthErrorCode(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleVerifyPastedCode = async () => {
    const extracted = extractOobCode(manualCodeInput);
    if (!extracted) {
      setError('Paste the password reset link or code from your email first.');
      setErrorCode('auth/invalid-action-code');
      return;
    }
    setError(null);
    setErrorCode(null);
    setVerifyingCode(true);
    try {
      const res = await api.verifyResetCode(extracted);
      setActiveOobCode(extracted);
      setResetTargetEmail(res.email);
      setEmail(res.email);
      setPassword('');
      setConfirmPassword('');
      setMode('confirm-reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired reset code.');
      setErrorCode(getAuthErrorCode(err));
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);
    setSuccessMsg(null);

    if (mode === 'confirm-reset') {
      if (password.length < 6) {
        setError('New password must be at least 6 characters long.');
        setErrorCode('auth/weak-password');
        return;
      }
      if (password !== confirmPassword) {
        setError('New Password and Confirm Password do not match.');
        setErrorCode('auth/password-mismatch');
        return;
      }
      setLoading(true);
      try {
        const res = await api.confirmResetPassword({
          oobCode: activeOobCode,
          newPassword: password,
          confirmPassword,
        });
        if (onClearResetCode) {
          onClearResetCode();
        }
        setSuccessMsg(res.message);
        setMode('login');
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not update password.');
        setErrorCode(getAuthErrorCode(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid email address (for example, name@example.com).');
      setErrorCode('auth/invalid-email');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      const cleanedMobile = mobile.replace(/[\s().-]/g, '').trim();
      if (!/^\+?[0-9]{7,15}$/.test(cleanedMobile)) {
        setError('Please enter a valid mobile number (7 to 15 digits).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        setErrorCode('auth/weak-password');
        return;
      }
      if (password !== confirmPassword) {
        setError('Password and Confirm Password do not match.');
        setErrorCode('auth/password-mismatch');
        return;
      }

      setLoading(true);
      try {
        const res = await api.registerCitizen({
          fullName: fullName.trim(),
          email: trimmedEmail,
          mobile: cleanedMobile,
          password,
          confirmPassword,
        });
        onSuccess(res.user, { isNewRegistration: true });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Registration failed.');
        setErrorCode(getAuthErrorCode(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        const res = await api.forgotPassword({ email: trimmedEmail });
        setSuccessMsg(res.message);
        setShowManualCodeBox(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not send password reset email.');
        setErrorCode(getAuthErrorCode(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    // Login
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.loginCitizen({ email: trimmedEmail, password });
      onSuccess(res.user, { isNewRegistration: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
      setErrorCode(getAuthErrorCode(err));
    } finally {
      setLoading(false);
    }
  };

  const activeTab = mode === 'confirm-reset' ? 'forgot' : mode;

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {/* Left Civic Context Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-blue-900 via-indigo-950 to-violet-950 text-white p-8 sm:p-10 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="h-11 w-11 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center">
              <Lightbulb className="h-5 w-5 text-violet-300" aria-hidden="true" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Citizen Streetlight Portal
            </h1>
            <p className="text-sm text-blue-100/90 leading-relaxed">
              Sign in with Google or register with your email and mobile number to submit geo-tagged
              fault complaints, attach photo evidence, and track repair progress permanently across
              web and mobile.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-indigo-800/80 text-xs text-blue-100/80">
            <p className="font-semibold text-white">Cloud Persistence & Privacy</p>
            <p>Accounts and complaints are saved permanently in cloud storage.</p>
            <p>Your submitted complaints remain strictly linked to your verified account.</p>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="mt-3 inline-flex items-center gap-1.5 text-violet-300 hover:text-violet-200 font-medium underline underline-offset-2 cursor-pointer"
            >
              <span>Municipal Administrator? Go to Admin Login</span>
            </button>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-10">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'login'
                  ? 'bg-white text-blue-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Citizen Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'register'
                  ? 'bg-white text-violet-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register Account
            </button>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'forgot'
                  ? 'bg-white text-blue-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reset Password
            </button>
          </div>

          {notice && (
            <div className="mb-5 rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-xs font-medium text-blue-900">
              {notice}
            </div>
          )}

          {successMsg && (
            <div className="mb-5 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p>{successMsg}</p>
                {mode === 'forgot' && (
                  <p className="text-emerald-800/90">
                    When you click the link in that email, this website will let you set your{' '}
                    <strong>New Password</strong> and <strong>Confirm Password</strong>. Or paste the
                    reset link/code below.
                  </p>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-900 space-y-2.5"
            >
              <p>{error}</p>

              {/* Contextual One-Click Recovery Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {(errorCode === 'auth/operation-not-allowed' ||
                  errorCode === 'auth/email-already-in-use' ||
                  errorCode === 'auth/invalid-credential' ||
                  errorCode === 'auth/wrong-password' ||
                  errorCode === 'auth/user-not-found') && (
                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={handleGoogleSignIn}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-slate-900 border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                  >
                    <span>Continue with Google</span>
                  </button>
                )}

                {errorCode === 'auth/email-already-in-use' && (
                  <>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-600 rounded-md transition-colors cursor-pointer"
                    >
                      <span>Sign In with This Email</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-violet-700 text-white hover:bg-violet-600 rounded-md transition-colors cursor-pointer"
                    >
                      <span>Reset Password</span>
                    </button>
                  </>
                )}

                {(errorCode === 'auth/invalid-credential' ||
                  errorCode === 'auth/wrong-password' ||
                  errorCode === 'auth/user-not-found') && (
                  <>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-violet-700 text-white hover:bg-violet-600 rounded-md transition-colors cursor-pointer"
                    >
                      <span>Reset Password</span>
                    </button>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-600 rounded-md transition-colors cursor-pointer"
                      >
                        <span>Create New Account</span>
                      </button>
                    )}
                  </>
                )}

                {errorCode === 'auth/operation-not-allowed' && (
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white hover:bg-blue-600 rounded-md transition-colors"
                  >
                    <span>Enable Email/Password in Firebase Console</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}

                {(errorCode === 'auth/expired-action-code' ||
                  errorCode === 'auth/invalid-action-code') &&
                  mode === 'confirm-reset' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-violet-700 text-white hover:bg-violet-600 rounded-md transition-colors cursor-pointer"
                    >
                      <span>Request New Reset Email</span>
                    </button>
                  )}
              </div>
            </div>
          )}

          {mode !== 'confirm-reset' && (
            <div className="mb-6">
              <button
                type="button"
                disabled={googleLoading || loading}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {googleLoading ? 'Connecting to Google...' : 'Continue with Google (Instant Sign-In)'}
                </span>
              </button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white px-3 text-slate-500">
                    {mode === 'forgot' ? 'or reset email password' : 'or with email & password'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {mode === 'confirm-reset' ? (
            verifyingCode ? (
              <div className="py-10 text-center space-y-3">
                <div className="h-8 w-8 mx-auto rounded-full border-2 border-violet-600 border-t-transparent animate-spin" />
                <p className="text-sm font-medium text-slate-700">
                  Verifying your password reset link...
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="mb-2">
                  <h2 className="text-xl font-bold text-slate-900">Set Your New Password</h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {resetTargetEmail
                      ? `Setting a new password for ${resetTargetEmail}.`
                      : 'Enter and confirm your new password below.'}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-password"
                      name="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reset-confirm-password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{loading ? 'Saving Password...' : 'Save New Password'}</span>
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-600 underline underline-offset-2 cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="mb-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {mode === 'login'
                    ? 'Sign in with email'
                    : mode === 'register'
                      ? 'Create your citizen account'
                      : 'Reset your password'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'login'
                    ? 'Use the email and password you registered with.'
                    : mode === 'register'
                      ? 'Fill out all fields below to create a permanent cloud account.'
                      : 'We will email you a secure link where you can enter a New Password and Confirm Password.'}
                </p>
              </div>

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-fullname"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Priya Nair"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-mobile" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    id="auth-mobile"
                    name="mobile"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="e.g., 9876543210"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                  />
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-medium text-violet-700 hover:text-violet-600 underline underline-offset-2 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'}
                      className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    id="auth-confirm"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 focus:border-violet-600"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {mode === 'forgot' ? (
                  <Mail className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {loading
                    ? 'Please wait...'
                    : mode === 'login'
                      ? 'Sign In'
                      : mode === 'register'
                        ? 'Create Account'
                        : 'Send Password Reset Email'}
                </span>
              </button>

              {mode === 'forgot' && (
                <div className="pt-2 border-t border-slate-200 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowManualCodeBox((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-violet-600 underline underline-offset-2 cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {showManualCodeBox
                        ? 'Hide reset link / code box'
                        : 'Already have a reset link or code? Enter New Password here'}
                    </span>
                  </button>

                  {showManualCodeBox && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5">
                      <label
                        htmlFor="manual-reset-code"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Paste Password Reset Link or Code from Email
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="manual-reset-code"
                          type="text"
                          value={manualCodeInput}
                          onChange={(e) => setManualCodeInput(e.target.value)}
                          placeholder="Paste email link or oobCode..."
                          className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600 bg-white"
                        />
                        <button
                          type="button"
                          disabled={verifyingCode}
                          onClick={handleVerifyPastedCode}
                          className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-600 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {verifyingCode ? 'Checking...' : 'Set New Password'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 text-center text-xs text-slate-600">
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-violet-700 hover:text-violet-600 underline underline-offset-2 cursor-pointer"
                  >
                    New user? Register an account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-blue-700 hover:text-blue-600 underline underline-offset-2 cursor-pointer"
                  >
                    Already have an account? Sign in
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
